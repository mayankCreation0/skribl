import { Server, Socket } from "socket.io";
import {
  Languages,
  Player,
  PlayerData,
  Room,
  RoomState,
  Settings,
} from "../types";
import {
  deleteRedisRoom,
  getPublicRoom,
  getRedisRoom,
  setRedisRoom,
} from "../utils/redis";
import { GameEvent, RounEndReason } from "../types";
import { convertToUnderscores, getRandomWords } from "../utils/word";
import { generateEmptyRoom } from "./gameController";
import { getRoomFromSocket } from "./gameController";
import {
  BONUS_PER_GUESS,
  DRAWER_POINTS,
  END_ROUND_TIME,
  HINTS_TIME,
  WINNER_SHOW_TIME,
  WORDCHOOSE_TIME,
} from "../constants";
import { GameMetrics } from "../utils/metrics";
import { logger } from "../config/logger";

// Track drawing data saves to avoid excessive Redis writes
const roomDrawSaveTimers = new Map<string, NodeJS.Timeout>();
const DRAW_SAVE_INTERVAL = 2000; // Save every 2 seconds

const timers = new Map();
const hintTimers = new Map();

// This is for new game on public rooms
const startGameTimers = new Map();

function clearTimers(roomId: string) {
  const timer = timers.get(roomId);
  const hintTimer = hintTimers.get(roomId);
  if (timer) {
    clearTimeout(timer);
    timers.delete(roomId);
  }
  if (hintTimer) {
    clearTimeout(hintTimer);
    hintTimers.delete(roomId);
  }
}

export async function startGame(room: Room, io: Server) {
  clearTimers(room.roomId);
  room.gameState.currentRound = 1;
  room.gameState.currentPlayer = 0;
  room.gameState.guessedWords = [];
  room.gameState.drawingData = [];
  room.gameState.hintLetters = [];
  (room.gameState.roomState = RoomState.CHOOSING_WORD),
    await setRedisRoom(room.roomId, room);
  io.to(room.roomId).emit(GameEvent.GAME_STARTED, room);
  await nextRound(room.roomId, io);
  
  // Track metrics
  GameMetrics.trackGameStarted();
  logger.info("Game started", { roomId: room.roomId, players: room.players.length });
  
  return room;
}

export async function endRound(
  roomId: string,
  io: Server,
  reason: RounEndReason = RounEndReason.TIMEUP
) {
  let room = await getRedisRoom(roomId);
  if (!room) return;

  clearTimers(room.roomId);
  if (reason === RounEndReason.LEFT && room.players.length === 2) {
    return;
  }

  room.gameState.currentPlayer += 1;

  // Check if playerCounter needs to be incremented
  if (room.gameState.currentPlayer >= room.players.length) {
    // Round end
    room.gameState.currentRound += 1;
    room.gameState.currentPlayer = 0;
  }
  await setRedisRoom(roomId, room);

  await givePoints(roomId);
  room = await getRedisRoom(roomId);
  if (!room) return;
  room.gameState.drawingData = [];
  room.players = room.players.map((e) => {
    return { ...e, guessed: false, guessedAt: null };
  });
  await setRedisRoom(roomId, room);

  io.to(room.roomId).emit(GameEvent.TURN_END, room, {
    word: room.gameState.word,
    reason,
    time: END_ROUND_TIME,
  });
  room.gameState.word = "";
  room.gameState.roomState = RoomState.CHOOSING_WORD;
  await setRedisRoom(roomId, room);

  setTimeout(async () => {
    if (room.gameState.currentRound > room.settings.rounds) {
      return await endGame(roomId, io);
    }
    await nextRound(roomId, io);
  }, END_ROUND_TIME * 1000);
}

export async function guessWord(
  roomId: string,
  guess: string,
  socket: Socket,
  io: Server
) {
  const room = await getRedisRoom(roomId);
  if (!room) return;

  const player = room.players.find((e) => e.playerId === socket.id);
  if (!player) return;

  const currentPlayer = room.players[room.gameState.currentPlayer];

  if (
    player.playerId !== currentPlayer.playerId &&
    room.gameState.word === guess.toLowerCase() &&
    !player.guessed
  ) {
    // Mark player as guessed
    player.guessed = true;
    player.guessedAt = new Date();

    await setRedisRoom(room.roomId, room);
    io.to(room.roomId).emit(GameEvent.GUESSED, player);

    // Track metrics
    GameMetrics.trackGuess(true);

    // Check if all players (except the current one) have guessed
    if (
      room.players.every(
        (p) => p.guessed || p.playerId === currentPlayer.playerId
      )
    ) {
      await endRound(room.roomId, io, RounEndReason.ALL_GUESSED);
    }
  } else {
    // Track incorrect guess
    if (player.playerId !== currentPlayer.playerId) {
      GameMetrics.trackGuess(false);
    }
    io.to(room.roomId).emit(GameEvent.GUESS, guess, player);
  }
}

export async function nextRound(roomId: string, io: Server) {
  const room = await getRedisRoom(roomId);
  if (!room) return;

  // Set the current player
  const currentPlayer = room.players[room.gameState.currentPlayer];
  if (!currentPlayer) return;

  logger.info("Starting next round", {
    roomId,
    currentPlayerIndex: room.gameState.currentPlayer,
    currentPlayerId: currentPlayer.playerId,
    currentPlayerName: currentPlayer.name
  });

  // Get random words
  const words = await getRandomWords(
    room.settings.wordCount,
    room.settings.language,
    room.settings.onlyCustomWords,
    room.settings.customWords
  );

  logger.info("Emitting CHOOSE_WORD to current player", {
    roomId,
    playerId: currentPlayer.playerId,
    playerName: currentPlayer.name,
    wordsCount: words.length,
    time: WORDCHOOSE_TIME
  });

  // Send words to current player
  io.to(currentPlayer.playerId).emit(GameEvent.CHOOSE_WORD, {
    words,
    time: WORDCHOOSE_TIME,
  });

  logger.info("Emitting CHOOSING_WORD to other players", {
    roomId,
    exceptPlayerId: currentPlayer.playerId,
    time: WORDCHOOSE_TIME
  });

  // Send choosing word event to other players in the room
  io.to(room.roomId)
    .except(currentPlayer.playerId)
    .emit(GameEvent.CHOOSING_WORD, { currentPlayer, time: WORDCHOOSE_TIME });

  room.gameState.timerStartedAt = new Date();
  await setRedisRoom(room.roomId, room);

  const timeOut = setTimeout(async () => {
    const room = await getRedisRoom(roomId);
    if (!room) return;
    if (room.gameState.word != "") return;
    
    // Auto-select a random word from the provided options
    if (words && words.length > 0) {
      const randomWord = words[Math.floor(Math.random() * words.length)];
      logger.info("Auto-selecting word on timeout", { 
        roomId, 
        word: randomWord 
      });
      await wordSelected(roomId, randomWord, io);
    } else {
      logger.error("No words available for auto-selection", { roomId });
    }
  }, WORDCHOOSE_TIME * 1000);
  timers.set(roomId, timeOut);
}

export async function wordSelected(roomId: string, word: string, io: Server) {
  const room = await getRedisRoom(roomId);
  if (!room) return;
  clearTimers(room.roomId);

  room.gameState.word = word;
  room.gameState.roomState = RoomState.DRAWING;
  room.gameState.timerStartedAt = new Date();
  await setRedisRoom(room.roomId, room);

  const player = room.players[room.gameState.currentPlayer];
  if (!player) return;

  // Track metrics
  GameMetrics.trackWordSelected(word.length);

  logger.info("Word selected and drawing phase starting", {
    roomId: room.roomId,
    word,
    drawerId: player.playerId,
    drawerName: player.name
  });

  // Send the selected word to the drawer
  io.to(player.playerId).emit(GameEvent.WORD_CHOSEN, {
    word,
    time: room.settings.drawTime,
  });

  // convert the word into array of letter lengths
  const words_lens = convertToUnderscores(word);
  io.to(room.roomId).except(player.playerId).emit(GameEvent.GUESS_WORD_CHOSEN, {
    word: words_lens,
    time: room.settings.drawTime,
  });

  const timeOut = setTimeout(async () => {
    await endRound(roomId, io, RounEndReason.TIMEUP);
  }, room.settings.drawTime * 1000);
  timers.set(roomId, timeOut);

  if (room.settings.hints > 0) {
    const hintsTimeout = setTimeout(async () => {
      await sendHint(io, roomId);
    }, room.settings.drawTime * 0.5 * 1000);
    hintTimers.set(roomId, hintsTimeout);
  }
}

export async function givePoints(roomId: string) {
  const room = await getRedisRoom(roomId);
  if (!room) return;
  const now = new Date();
  const playersWhoGuessed = room.players.filter((player) => player.guessed);
  if (playersWhoGuessed.length === 0) {
    room.players.forEach((player) => {
      player.score += 0;
    });
    await setRedisRoom(room.roomId, room);
    return;
  }

  playersWhoGuessed.forEach((player, index) => {
    const points = 200;
    const guessTime = Math.abs(
      (now.getTime() - new Date(player.guessedAt ?? now).getTime()) / 1000
    );
    player.score += Math.round(Math.max(points - guessTime, 0));
  });

  const currentPlayer = room.players[room.gameState.currentPlayer];
  if (!currentPlayer) return;
  currentPlayer.score +=
    DRAWER_POINTS + playersWhoGuessed.length * BONUS_PER_GUESS;
  await setRedisRoom(room.roomId, room);
}

export async function endGame(roomId: string, io: Server) {
  const room = await getRedisRoom(roomId);
  if (!room) return;

  clearTimers(room.roomId);

  room.gameState.currentRound = 0;
  room.gameState.word = "";
  room.gameState.guessedWords = [];
  room.gameState.roomState = RoomState.NOT_STARTED;
  room.vote_kickers = [];
  await setRedisRoom(roomId, room);
  io.to(roomId).emit(GameEvent.GAME_ENDED, { room, time: WINNER_SHOW_TIME });

  // Track metrics
  GameMetrics.trackGameEnded(0); // We could track actual duration if needed

  if (!room.isPrivate) {
    const timeOut = setTimeout(async () => {
      await startGame(room, io);
    }, WINNER_SHOW_TIME * 1000);
    startGameTimers.set(roomId, timeOut);
  }
}

export const handleNewRoom = async (
  io: Server,
  socket: Socket,
  playerData: PlayerData,
  language: Languages,
  isPrivate?: boolean
) => {
  let roomId;
  if (isPrivate) {
    roomId = await generateEmptyRoom(socket, isPrivate, language);
  } else {
    const room = await getPublicRoom(language);
    if (!room) {
      roomId = await generateEmptyRoom(socket, false, language);
    } else {
      roomId = room.roomId;
    }
  }

  // Track metrics
  GameMetrics.trackRoomCreated(isPrivate || false);

  handleNewPlayerJoin(roomId, socket, io, playerData, language);
};

// Schedule periodic save of drawing data
function scheduleDrawDataSave(roomId: string, room: Room) {
  // Clear existing timer if any
  if (roomDrawSaveTimers.has(roomId)) {
    clearTimeout(roomDrawSaveTimers.get(roomId)!);
  }

  // Schedule new save
  const timer = setTimeout(async () => {
    await setRedisRoom(roomId, room);
    roomDrawSaveTimers.delete(roomId);
  }, DRAW_SAVE_INTERVAL);

  roomDrawSaveTimers.set(roomId, timer);
}

export async function handleDrawAction(
  socket: Socket,
  action: "DRAW" | "CLEAR" | "UNDO",
  drawData?: any
) {
  const room = await getRoomFromSocket(socket);
  if (!room || room.gameState.currentRound === 0) return;

  const currentPlayer = room.players[room.gameState.currentPlayer];
  if (!currentPlayer || currentPlayer.playerId !== socket.id) return;

  switch (action) {
    case "DRAW":
      if (!drawData) return;
      room.gameState.drawingData.push(drawData);
      
      // Extract the actual draw data from the wrapper if it exists
      const dataToSend = drawData.data || drawData;
      
      // Broadcast immediately to all other players for real-time drawing
      socket.to(room.roomId).emit(GameEvent.DRAW_DATA, dataToSend);
      GameMetrics.trackDrawAction();
      // Schedule periodic save instead of saving on every draw
      scheduleDrawDataSave(room.roomId, room);
      break;

    case "CLEAR":
      room.gameState.drawingData = [];
      socket.to(room.roomId).emit(GameEvent.CLEAR_DRAW);
      await setRedisRoom(room.roomId, room);
      break;

    case "UNDO":
      room.gameState.drawingData.pop();
      socket.to(room.roomId).emit(GameEvent.UNDO_DRAW);
      await setRedisRoom(room.roomId, room);
      break;
  }
}

export const handlePlayerLeft = async (socket: Socket, io: Server) => {
  const room = await getRoomFromSocket(socket);
  if (!room) return;

  const currentPlayer = room.players[room.gameState.currentPlayer];
  if (currentPlayer && currentPlayer.playerId === socket.id) {
    await endRound(room.roomId, io, RounEndReason.LEFT);
  }

  const player = room.players.find((e) => e.playerId === socket.id);
  if (!player) return;
  
  const wasHost = room.creator === player.playerId;
  
  room.players = room.players.filter((e) => e.playerId != socket.id);
  
  // Track metrics
  GameMetrics.trackPlayerLeft();
  
  if (room.players.length === 0) {
    await deleteRedisRoom(room.roomId);
    GameMetrics.trackRoomDeleted();
    return;
  }

  // Transfer host if the leaving player was host
  if (wasHost && room.isPrivate && room.players.length > 0) {
    const { transferHost } = await import("../utils/hostTransfer");
    await transferHost(room, io, player.playerId);
  }

  await setRedisRoom(room.roomId, room);
  socket.to(room.roomId).emit(GameEvent.PLAYER_LEFT, player);
  if (room.players.length === 1 && room.gameState.currentRound >= 1) {
    // No players left in the room
    await endGame(room.roomId, io);

    // not 2 players present so game will not start
    if (!room.isPrivate) {
      if (startGameTimers.has(room.roomId)) {
        clearTimeout(startGameTimers.get(room.roomId));
        startGameTimers.delete(room.roomId);
      }
    }
  }

  if (room.players.length <= 0) {
    await deleteRedisRoom(room.roomId);
    GameMetrics.trackRoomDeleted();
    clearTimers(room.roomId);
    if (startGameTimers.has(room.roomId)) {
      clearTimeout(startGameTimers.get(room.roomId));
      startGameTimers.delete(room.roomId);
    }
  }
};

export const handleSettingsChange = async (
  socket: Socket,
  io: Server,
  setting: keyof Settings,
  value: any
) => {
  if (typeof setting !== "string") return;

  const room = await getRoomFromSocket(socket);
  if (!room) return;

  if (!(setting in room.settings))
    return socket.emit("error", "Invalid setting value");

  const settingType = typeof room.settings[setting];
  if (typeof value !== settingType)
    return socket.emit("error", `Invalid value type for ${setting}`);

  // @ts-ignore
  room.settings[setting] = value as SettingValue;

  await setRedisRoom(room.roomId, room);
  io.to(room.roomId).emit(GameEvent.SETTINGS_CHANGED, setting, value);
};

export async function sendHint(io: Server, roomId: string) {
  const room = await getRedisRoom(roomId);
  if (!room) return;
  const word = room.gameState.word;
  if (!word) return;
  if (room.gameState.hintLetters.length >= room.settings.hints) return;

  if (hintTimers.get(roomId)) clearTimeout(hintTimers.get(roomId));

  // Cannot make the whole word appear randomly
  if (room.gameState.hintLetters.length - 1 >= word.length) return;

  const revealedIndices = new Set<number>();

  // Reveal some characters based on word length
  while (revealedIndices.size < Math.ceil(word.length / 3)) {
    const index = Math.floor(Math.random() * word.length);
    revealedIndices.add(index);
  }

  // Create an array of revealed letters with indices
  const hintArray = Array.from(revealedIndices).map((index) => ({
    index,
    letter: word[index],
  }));
  // Get a random element from the hint array
  const randomIndex = Math.floor(Math.random() * hintArray.length);
  const hint = hintArray[randomIndex];
  room.gameState.hintLetters.push(hint);

  // Emit hint to the room
  io.to(roomId)
    .except(room.players[room.gameState.currentPlayer].playerId)
    .emit(GameEvent.GUESS_HINT, hint);

  if (room.gameState.hintLetters.length !== room.settings.hints) {
    hintTimers.set(roomId, setTimeout(sendHint, HINTS_TIME * 1000, io, roomId));
  }
}

export async function handleNewPlayerJoin(
  roomId: string,
  socket: Socket,
  io: Server,
  playerData: PlayerData,
  language: Languages
) {
  const room = await getRedisRoom(roomId);
  if (!room) {
    return handleNewRoom(io, socket, playerData, language, false);
  }

  if (room.players.length >= room.settings.players) {
    socket.emit("error", "The room you're trying to join is full");
    return socket.disconnect();
  }

  // Check if player with same name already exists in room (refresh/rejoin scenario)
  const existingPlayerIndex = room.players.findIndex(
    (p) => p.name === playerData.name
  );
  
  let wasHost = false;
  
  if (existingPlayerIndex !== -1) {
    const existingPlayer = room.players[existingPlayerIndex];
    wasHost = room.creator === existingPlayer.playerId;
    
    logger.info("Player rejoining room - removing old instance", {
      roomId: room.roomId,
      playerName: playerData.name,
      oldSocketId: existingPlayer.playerId,
      newSocketId: socket.id,
      wasHost,
    });
    
    // If they were the current drawer, end the round
    const currentPlayer = room.players[room.gameState.currentPlayer];
    if (currentPlayer && currentPlayer.playerId === existingPlayer.playerId) {
      logger.info("Rejoining player was current drawer - ending round", {
        roomId: room.roomId,
      });
      await endRound(room.roomId, io, RounEndReason.LEFT);
    }
    
    // Remove old player instance
    room.players.splice(existingPlayerIndex, 1);
    
    // If they were host AND room is private, handle host logic
    if (wasHost && room.isPrivate) {
      if (room.players.length > 0) {
        // Transfer host to someone else (don't give it back)
        const { transferHost } = await import("../utils/hostTransfer");
        await transferHost(room, io, existingPlayer.playerId);
        logger.info("Host transferred after rejoin", {
          roomId: room.roomId,
          oldHost: existingPlayer.playerId,
        });
      } else {
        // Host is the only player - update creator to new socket ID
        room.creator = socket.id;
        logger.info("Host rejoining as sole player - updating creator", {
          roomId: room.roomId,
          oldSocketId: existingPlayer.playerId,
          newSocketId: socket.id,
        });
      }
    }
    
    // Update room after removal
    await setRedisRoom(roomId, room);
    
    // Notify other players that old player left
    io.to(room.roomId).emit(GameEvent.PLAYER_LEFT, existingPlayer);
  }

  const player: Player = {
    ...playerData,
    score: 0,
    playerId: socket.id,
    guessed: false,
    guessedAt: null,
  };

  room.players.push(player);

  await setRedisRoom(roomId, room);

  socket.join(roomId);
  (socket as any).currentRoomId = roomId; // Optional: for debugging
  socket.emit(GameEvent.JOINED_ROOM, room);
  io.to(room.roomId).emit(GameEvent.PLAYER_JOINED, player);

  // Track metrics
  GameMetrics.trackPlayerJoined();

  if (
    !room.isPrivate &&
    room.players.length >= 2 &&
    !startGameTimers.has(roomId) &&
    room.gameState.currentRound === 0
  ) {
    await startGame(room, io);
  }

  if (room.gameState.roomState != RoomState.NOT_STARTED) {
    handleInBetweenJoin(roomId, socket, io);
  }
}

export async function handleInBetweenJoin(
  roomId: string,
  socket: Socket,
  io: Server
) {
  const room = await getRedisRoom(roomId);
  if (!room) return;
  socket.join(roomId);
  (socket as any).currentRoomId = roomId; // Optional: for debugging

  // subtract now from timerStartedAt
  const now = new Date();
  const timeElapsed =
    now.getTime() - new Date(room.gameState.timerStartedAt).getTime();
  const timeLeft =
    (room.gameState.roomState === RoomState.CHOOSING_WORD
      ? WORDCHOOSE_TIME
      : room.settings.drawTime) *
      1000 -
    timeElapsed;
  if (timeLeft < 0) return;
  const time = Math.round(timeLeft / 1000);

  const gameStateWithoutWord = {
    ...room.gameState,
    word: convertToUnderscores(room.gameState.word),
    time,
  };
  
  // Send complete room data with updated game state so client can properly sync UI
  const roomWithGameState = {
    ...room,
    gameState: gameStateWithoutWord,
  };
  
  socket.emit(GameEvent.GAME_STATE, { 
    gameState: gameStateWithoutWord,
    room: roomWithGameState // Include full room data for proper UI sync
  });
  
  logger.info("Player joined game in progress", {
    roomId: room.roomId,
    playerId: socket.id,
    currentRound: room.gameState.currentRound,
    roomState: room.gameState.roomState,
  });
}

export async function handleVoteKick(
  socket: Socket,
  io: Server,
  playerId: string
) {
  const room = await getRoomFromSocket(socket);
  if (!room) return;

  const voteKickers = room.vote_kickers;
  const player = room.players.find((e) => e.playerId === playerId);
  if (!player) return;

  const voter = room.players.find((e) => e.playerId === socket.id);
  if (!voter) return;

  const voteKicker = voteKickers.find((e) => e[0] === playerId);
  if (!voteKicker) {
    voteKickers.push([playerId, [voter.playerId]]);
  } else {
    if (voteKicker[1].includes(voter.playerId)) return;
    voteKicker[1].push(voter.playerId);
  }

  const votesNeeded = Math.ceil(room.players.length / 2);
  const votes = voteKickers.find((e) => e[0] === playerId)?.[1].length ?? 0;

  io.to(room.roomId).emit(GameEvent.KICKING_VOTE, {
    voter: voter.name,
    player: player.name,
    votes,
    votesNeeded,
  });

  // Track metrics
  GameMetrics.trackVoteKick();

  if (votes >= votesNeeded) {
    room.players = room.players.filter((e) => e.playerId !== playerId);
    room.vote_kickers = room.vote_kickers.filter((e) => e[0] !== playerId);
    io.to(room.roomId).emit(GameEvent.PLAYER_LEFT, player);
    io.to(playerId).emit(GameEvent.KICKED);
    io.sockets.sockets.get(playerId)?.leave(room.roomId);
    
    // Track player kicked
    GameMetrics.trackPlayerKicked();
  }
  await setRedisRoom(room.roomId, room);
}
