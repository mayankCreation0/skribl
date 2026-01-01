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

export function clearTimers(roomId: string) {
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

// Helper function to clear all timers including startGameTimers
export function clearAllRoomTimers(roomId: string) {
  clearTimers(roomId);
  if (startGameTimers.has(roomId)) {
    clearTimeout(startGameTimers.get(roomId));
    startGameTimers.delete(roomId);
  }
}

export async function startGame(room: Room, io: Server) {
  // Allow starting game even with 1 player - no minimum requirement!
  // This lets the game continue if someone is left alone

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

  // Idempotency check: Prevent multiple simultaneous round endings
  if (room.gameState.isRoundEnding) {
    logger.info("Round is already ending, skipping duplicate call", {
      roomId,
      reason,
    });
    return;
  }

  // Set flag to indicate round is ending
  room.gameState.isRoundEnding = true;
  await setRedisRoom(roomId, room);

  clearTimers(room.roomId);
  if (reason === RounEndReason.LEFT && room.players.length === 2) {
    // Reset flag before returning
    room.gameState.isRoundEnding = false;
    await setRedisRoom(roomId, room);
    return;
  }

  // Store the current drawer index BEFORE incrementing
  const previousDrawerIndex = room.gameState.currentPlayer;

  room.gameState.currentPlayer += 1;

  // Check if playerCounter needs to be incremented
  if (room.gameState.currentPlayer >= room.players.length) {
    // Round end
    room.gameState.currentRound += 1;
    room.gameState.currentPlayer = 0;
  }
  await setRedisRoom(roomId, room);

  // Award points using the previous drawer index
  await givePoints(roomId, previousDrawerIndex);
  room = await getRedisRoom(roomId);
  if (!room) return;
  room.gameState.drawingData = [];
  room.players = room.players.map((e) => {
    return { ...e, guessed: false, guessedAt: null };
  });
  
  // Reset flag after round ending is complete
  room.gameState.isRoundEnding = false;
  await setRedisRoom(roomId, room);

  io.to(room.roomId).emit(GameEvent.TURN_END, room, {
    word: room.gameState.word,
    reason,
    time: END_ROUND_TIME,
  });
  room.gameState.word = "";
  room.gameState.roomState = RoomState.CHOOSING_WORD;
  await setRedisRoom(roomId, room);

  // Continue the game even with 1 player - no player count check!
  // Let the game continue regardless of how many players remain

  const roundEndTimer = setTimeout(async () => {
    const currentRoom = await getRedisRoom(roomId);
    if (!currentRoom) {
      logger.info("Room not found during round end timer", { roomId });
      return;
    }
    
    // Check if all rounds completed
    if (currentRoom.gameState.currentRound > currentRoom.settings.rounds) {
      return await endGame(roomId, io);
    }
    
    // Continue to next round regardless of player count
    await nextRound(roomId, io);
  }, END_ROUND_TIME * 1000);
  timers.set(roomId, roundEndTimer); // Track the timer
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
  
  // Normalize guess for comparison
  const normalizedGuess = guess.toLowerCase().trim();

  if (
    player.playerId !== currentPlayer.playerId &&
    room.gameState.word === normalizedGuess &&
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

  // Continue the game even with 1 player - no player count validation!
  // The game will continue regardless of how many players remain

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

  // CRITICAL FIX: Normalize word to lowercase for consistent comparison
  room.gameState.word = word.toLowerCase().trim();
  room.gameState.roomState = RoomState.DRAWING;
  room.gameState.timerStartedAt = new Date();
  await setRedisRoom(room.roomId, room);

  const player = room.players[room.gameState.currentPlayer];
  if (!player) return;

  // Track metrics
  GameMetrics.trackWordSelected(word.length);

  logger.info("Word selected and drawing phase starting", {
    roomId: room.roomId,
    word: room.gameState.word, // Log the normalized word
    drawerId: player.playerId,
    drawerName: player.name
  });

  // Send the selected word to the drawer (send original casing for display)
  io.to(player.playerId).emit(GameEvent.WORD_CHOSEN, {
    word: word, // Send original word with proper casing to drawer
    time: room.settings.drawTime,
  });

  // convert the word into array of letter lengths (use normalized word)
  const words_lens = convertToUnderscores(room.gameState.word);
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

export async function givePoints(roomId: string, drawerIndex: number) {
  const room = await getRedisRoom(roomId);
  if (!room) return;
  
  const roundStartTime = new Date(room.gameState.timerStartedAt);
  const playersWhoGuessed = room.players.filter((player) => player.guessed);
  
  if (playersWhoGuessed.length === 0) {
    // No one guessed - no points awarded
    await setRedisRoom(room.roomId, room);
    return;
  }

  // Award points to guessers based on how quickly they guessed
  playersWhoGuessed.forEach((player) => {
    const basePoints = 200;
    const guessedAtTime = new Date(player.guessedAt ?? roundStartTime);
    const guessTime = Math.abs((guessedAtTime.getTime() - roundStartTime.getTime()) / 1000);
    
    // Points decrease over time: 200 points at start, decreasing by 1 point per second
    // Minimum 50 points if guessed correctly
    const timeBasedPoints = Math.max(basePoints - guessTime, 50);
    player.score += Math.round(timeBasedPoints);
    
    logger.debug("Points awarded to guesser", {
      playerName: player.name,
      guessTime: `${guessTime.toFixed(2)}s`,
      pointsAwarded: Math.round(timeBasedPoints),
    });
  });

  // Award points to drawer using the passed drawer index
  const drawer = room.players[drawerIndex];
  if (drawer) {
    const drawerPoints = DRAWER_POINTS + playersWhoGuessed.length * BONUS_PER_GUESS;
    drawer.score += drawerPoints;
    
    logger.debug("Points awarded to drawer", {
      playerName: drawer.name,
      drawerIndex,
      basePoints: DRAWER_POINTS,
      bonusPoints: playersWhoGuessed.length * BONUS_PER_GUESS,
      totalPoints: drawerPoints,
    });
  }
  
  await setRedisRoom(room.roomId, room);
}

export async function endGame(roomId: string, io: Server) {
  const room = await getRedisRoom(roomId);
  if (!room) return;

  // CRITICAL FIX: Use clearAllRoomTimers to ensure ALL timers are cleared
  clearAllRoomTimers(room.roomId);

  room.gameState.currentRound = 0;
  room.gameState.word = "";
  room.gameState.guessedWords = [];
  room.gameState.roomState = RoomState.NOT_STARTED;
  room.vote_kickers = [];
  await setRedisRoom(roomId, room);
  io.to(roomId).emit(GameEvent.GAME_ENDED, { room, time: WINNER_SHOW_TIME });

  // Track metrics
  GameMetrics.trackGameEnded(0); // We could track actual duration if needed

  // CRITICAL FIX: Only auto-start for public rooms if there are 2+ players
  // This prevents games from auto-starting when only 1 player remains after others leave
  if (!room.isPrivate && room.players.length >= 2) {
    const timeOut = setTimeout(async () => {
      // Re-check player count before starting (in case players left during the delay)
      const updatedRoom = await getRedisRoom(roomId);
      if (updatedRoom && updatedRoom.players.length >= 2 && updatedRoom.gameState.currentRound === 0) {
        await startGame(updatedRoom, io);
      } else {
        logger.info("Skipping auto-start: insufficient players or game already started", {
          roomId,
          playerCount: updatedRoom?.players.length || 0,
          currentRound: updatedRoom?.gameState.currentRound || -1
        });
      }
    }, WINNER_SHOW_TIME * 1000);
    startGameTimers.set(roomId, timeOut);
  } else {
    // Clear any existing auto-start timer if we're not starting a new game
    if (startGameTimers.has(roomId)) {
      clearTimeout(startGameTimers.get(roomId));
      startGameTimers.delete(roomId);
      logger.info("Cleared auto-start timer: insufficient players or private room", {
        roomId,
        playerCount: room.players.length,
        isPrivate: room.isPrivate
      });
    }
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
  action: "DRAW" | "CLEAR" | "UNDO" | "REDO",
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
      socket.to(room.roomId).emit(GameEvent.DRAW_DATA, { type: 'clear' });
      await setRedisRoom(room.roomId, room);
      break;

    case "UNDO":
      room.gameState.drawingData.pop();
      socket.to(room.roomId).emit(GameEvent.DRAW_DATA, { type: 'undo' });
      await setRedisRoom(room.roomId, room);
      break;

    case "REDO":
      // Broadcast redo to all other players
      socket.to(room.roomId).emit(GameEvent.DRAW_DATA, { type: 'redo' });
      await setRedisRoom(room.roomId, room);
      break;
  }
}

export const handlePlayerLeft = async (socket: Socket, io: Server) => {
  let room = await getRoomFromSocket(socket);
  if (!room) return;

  const currentPlayer = room.players[room.gameState.currentPlayer];
  if (currentPlayer && currentPlayer.playerId === socket.id) {
    await endRound(room.roomId, io, RounEndReason.LEFT);
    // Refresh room state after ending round
    room = await getRedisRoom(room.roomId);
    if (!room) return;
  }

  const player = room.players.find((e) => e.playerId === socket.id);
  if (!player) return;
  
  const wasHost = room.creator === player.playerId;
  
  room.players = room.players.filter((e) => e.playerId != socket.id);
  
  // Track metrics
  GameMetrics.trackPlayerLeft();
  
  if (room.players.length === 0) {
    clearAllRoomTimers(room.roomId); // Clear all timers before deletion
    await deleteRedisRoom(room.roomId);
    GameMetrics.trackRoomDeleted();
    return;
  }

  // Transfer host if the leaving player was host (BEFORE saving to Redis)
  if (wasHost && room.isPrivate && room.players.length > 0) {
    const { transferHost } = await import("../utils/hostTransfer");
    await transferHost(room, io, player.playerId);
  }

  // If only 1 player remains in LOBBY (not started), clear auto-start timers
  // But DON'T end the game if it's already in progress - let it continue!
  if (room.players.length === 1 && room.gameState.currentRound === 0) {
    // Only clear auto-start if game hasn't started yet
    if (startGameTimers.has(room.roomId)) {
      clearTimeout(startGameTimers.get(room.roomId));
      startGameTimers.delete(room.roomId);
      logger.info("Cleared auto-start timer: only 1 player in lobby", {
        roomId: room.roomId,
        remainingPlayer: room.players[0]?.name || 'unknown'
      });
    }
  }
  // If game is in progress (currentRound >= 1), let it continue even with 1 player!

  await setRedisRoom(room.roomId, room);
  
  // Emit PLAYER_LEFT event for UI updates
  socket.to(room.roomId).emit(GameEvent.PLAYER_LEFT, player);
  
  // Also emit JOINED_ROOM to sync all clients with authoritative room state
  // This ensures host transfer and game state reset are reflected immediately in all clients
  io.to(room.roomId).emit(GameEvent.JOINED_ROOM, room);

  if (room.players.length <= 0) {
    clearAllRoomTimers(room.roomId);
    await deleteRedisRoom(room.roomId);
    GameMetrics.trackRoomDeleted();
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

  // CRITICAL FIX: Join socket to room IMMEDIATELY after validation
  // This ensures the socket is in the room before ANY operations or broadcasts
  // Leave all other rooms first to prevent cross-room event contamination
  const socketRooms = Array.from(socket.rooms);
  socketRooms.forEach(roomToLeave => {
    if (roomToLeave !== socket.id && roomToLeave !== roomId) {
      socket.leave(roomToLeave);
      logger.info("Socket left old room before join", {
        socketId: socket.id,
        oldRoom: roomToLeave,
        newRoom: roomId
      });
    }
  });

  // Join the socket to the room NOW - before any player operations
  socket.join(roomId);
  (socket as any).currentRoomId = roomId;
  
  logger.info("Socket joined room", {
    socketId: socket.id,
    roomId: roomId,
    socketRooms: Array.from(socket.rooms),
    playerCount: room.players.length
  });

  if (room.players.length >= room.settings.players) {
    socket.emit("error", "The room you're trying to join is full");
    return socket.disconnect();
  }

  // Get player token from auth
  const auth = socket.handshake.auth as { playerToken?: string };
  const playerToken = auth?.playerToken;

  // Check if player with same token already exists (reliable reconnection detection)
  // Fallback to name matching if no token (legacy support)
  let existingPlayerIndex = -1;
  
  if (playerToken) {
    // Primary: Match by playerToken (most reliable)
    existingPlayerIndex = room.players.findIndex(
      (p) => p.playerToken === playerToken
    );
    logger.info("Checking for existing player by token", {
      roomId: room.roomId,
      playerToken,
      foundPlayer: existingPlayerIndex !== -1
    });
  }
  
  if (existingPlayerIndex === -1) {
    // Fallback: Match by name (less reliable, for legacy support)
    existingPlayerIndex = room.players.findIndex(
      (p) => p.name === playerData.name
    );
    if (existingPlayerIndex !== -1) {
      logger.info("Found player by name (no token match)", {
        roomId: room.roomId,
        playerName: playerData.name
      });
    }
  }
  
  let wasHost = false;
  let isReconnection = false;
  let newPlayer: Player; // Declare player outside if/else blocks
  let oldSocketId: string | undefined; // Store old socket ID for logging
  
  if (existingPlayerIndex !== -1) {
    const existingPlayer = room.players[existingPlayerIndex];
    wasHost = room.creator === existingPlayer.playerId;
    oldSocketId = existingPlayer.playerId; // Save for later logging
    
    // Check if this is a reconnection (same player, different socket)
    // vs. a name collision (different player, same name)
    // If we matched by token, it's ALWAYS a reconnection
    if (playerToken && existingPlayer.playerToken === playerToken) {
      // Token match = definitive reconnection
      isReconnection = true;
      logger.info("Reconnection detected via playerToken match", {
        roomId: room.roomId,
        playerName: playerData.name,
        playerToken,
        oldSocketId: existingPlayer.playerId,
        newSocketId: socket.id
      });
    } else {
      // Name match without token - check if it's a recent disconnect (within 60 seconds)
      const timeSinceLastSeen = existingPlayer.lastSeenAt 
        ? Date.now() - existingPlayer.lastSeenAt.getTime()
        : Infinity;
      isReconnection = timeSinceLastSeen < 60000; // 60 seconds grace period
      
      logger.info("Player with same name found (no token match)", {
        roomId: room.roomId,
        playerName: playerData.name,
        oldSocketId: existingPlayer.playerId,
        newSocketId: socket.id,
        wasHost,
        isReconnection,
        timeSinceLastSeen,
        hasToken: !!playerToken
      });
    }
    
    // If they were the current drawer, end the round
    const currentPlayer = room.players[room.gameState.currentPlayer];
    if (currentPlayer && currentPlayer.playerId === existingPlayer.playerId) {
      logger.info("Rejoining player was current drawer - ending round", {
        roomId: room.roomId,
      });
      await endRound(room.roomId, io, RounEndReason.LEFT);
    }
    
    // Preserve score if reconnecting
    const preservedScore = isReconnection ? existingPlayer.score : 0;
    
    // Remove old player instance
    room.players.splice(existingPlayerIndex, 1);
    
    // If they were host AND room is private, handle host logic
    if (wasHost && room.isPrivate) {
      if (room.players.length > 0 && !isReconnection) {
        // Only transfer host if NOT a reconnection
        const { transferHost } = await import("../utils/hostTransfer");
        await transferHost(room, io, existingPlayer.playerId);
        logger.info("Host transferred after player left", {
          roomId: room.roomId,
          oldHost: existingPlayer.playerId,
        });
      } else {
        // Reconnection or sole player - keep/update host
        room.creator = socket.id;
        logger.info("Host updated for reconnection", {
          roomId: room.roomId,
          oldSocketId: existingPlayer.playerId,
          newSocketId: socket.id,
        });
      }
    }
    
    // Update room after removal
    await setRedisRoom(roomId, room);
    
    // Only emit PLAYER_LEFT if this is NOT a reconnection
    if (!isReconnection) {
      io.to(room.roomId).emit(GameEvent.PLAYER_LEFT, existingPlayer);
    }
    
    // Create new player with preserved score
    newPlayer = {
      ...playerData,
      score: preservedScore,
      playerId: socket.id,
      playerToken: playerToken, // Store token for future reconnection detection
      guessed: false,
      guessedAt: null,
      lastSeenAt: new Date(), // Track activity for reconnection timeout
    };

    room.players.push(newPlayer);
  } else {
    // New player joining
    newPlayer = {
      ...playerData,
      score: 0,
      playerId: socket.id,
      playerToken: playerToken, // Store token for future reconnection detection
      guessed: false,
      guessedAt: null,
      lastSeenAt: new Date(), // Track activity for reconnection timeout
    };

    room.players.push(newPlayer);
  }

  await setRedisRoom(roomId, room);

  // Send the room state to the joining player
  socket.emit(GameEvent.JOINED_ROOM, room);
  
  if (isReconnection) {
    // For reconnections, broadcast the updated room state to ALL players
    // This prevents duplicate players by giving everyone the authoritative state
    logger.info("Broadcasting room state update for reconnection", {
      roomId: room.roomId,
      playerName: newPlayer.name,
      oldSocketId: oldSocketId || 'unknown',
      newSocketId: newPlayer.playerId,
      totalPlayers: room.players.length
    });
    
    // Send full room state to all other players (not the reconnecting one)
    socket.to(room.roomId).emit(GameEvent.JOINED_ROOM, room);
    
    // Emit notification event for UI feedback
    io.to(room.roomId).emit("player_reconnected", {
      playerName: newPlayer.name,
      playerId: newPlayer.playerId,
    });
  } else {
    // For new joins, broadcast PLAYER_JOINED event
    logger.info("Broadcasting PLAYER_JOINED event", {
      roomId: room.roomId,
      newPlayerName: newPlayer.name,
      newPlayerId: newPlayer.playerId,
      totalPlayers: room.players.length,
      socketsInRoom: Array.from(io.sockets.adapter.rooms.get(roomId) || []).length
    });
    
    io.to(room.roomId).emit(GameEvent.PLAYER_JOINED, newPlayer);
  }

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
