import { Server, Socket } from "socket.io";
import { getRoomFromSocket } from "../game/gameController";
import { GameEvent, Languages, PlayerData, Settings } from "../types";
import {
  endGame,
  endRound,
  guessWord,
  handleDrawAction,
  handleNewPlayerJoin,
  handleNewRoom,
  handlePlayerLeft,
  handleSettingsChange,
  handleVoteKick,
  startGame,
  wordSelected,
} from "../game/roomController";
import { logger } from "../config/logger";
import {
  playerDataSchema,
  languageSchema,
  roomIdSchema,
  guessSchema,
  drawDataSchema,
  startGameSchema,
  voteKickSchema,
  safeValidate,
} from "../utils/validation";
import { extendRoomTTL } from "../utils/redis";
import { GameMetrics } from "../utils/metrics";
import { AntiCheat } from "../utils/antiCheat";
import { 
  storeReconnectionData, 
  handleReconnection, 
  getReconnectionData 
} from "../utils/reconnection";
import { 
  checkExistingSession, 
  registerSession, 
  removeSession 
} from "../utils/sessionManager";

// Rate limiting per socket
const socketRateLimits = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 1000; // 1 second
const MAX_REQUESTS_PER_WINDOW = 50;

// Specific rate limits for different actions
const guessRateLimits = new Map<string, { count: number; resetTime: number }>();
const GUESS_RATE_LIMIT_WINDOW = 1000; // 1 second
const MAX_GUESS_REQUESTS_PER_WINDOW = 5;

function checkRateLimit(socketId: string): boolean {
  const now = Date.now();
  const limit = socketRateLimits.get(socketId);

  if (!limit || now > limit.resetTime) {
    socketRateLimits.set(socketId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return true;
  }

  if (limit.count >= MAX_REQUESTS_PER_WINDOW) {
    GameMetrics.trackRateLimitHit();
    return false;
  }

  limit.count++;
  return true;
}

function checkGuessRateLimit(socketId: string): boolean {
  const now = Date.now();
  const limit = guessRateLimits.get(socketId);

  if (!limit || now > limit.resetTime) {
    guessRateLimits.set(socketId, { count: 1, resetTime: now + GUESS_RATE_LIMIT_WINDOW });
    return true;
  }

  if (limit.count >= MAX_GUESS_REQUESTS_PER_WINDOW) {
    GameMetrics.trackRateLimitHit();
    return false;
  }

  limit.count++;
  return true;
}

// Clean up rate limits periodically
setInterval(() => {
  const now = Date.now();
  for (const [socketId, limit] of socketRateLimits.entries()) {
    if (now > limit.resetTime) {
      socketRateLimits.delete(socketId);
    }
  }
  for (const [socketId, limit] of guessRateLimits.entries()) {
    if (now > limit.resetTime) {
      guessRateLimits.delete(socketId);
    }
  }
}, 60000); // Clean every minute

export function setupSocket(io: Server) {
  io.on(GameEvent.CONNECT, async (socket: Socket) => {
    const clientIP = socket.handshake.address;
    const auth = socket.handshake.auth as { playerToken?: string };
    
    // Check if IP is banned
    if (AntiCheat.isIPBanned(clientIP)) {
      logger.warn("Banned IP attempted connection", { ip: clientIP });
      socket.emit("error", "You have been banned from this server");
      socket.disconnect(true);
      return;
    }

    logger.info("User connected", { 
      socketId: socket.id, 
      ip: clientIP,
      hasPlayerToken: !!auth?.playerToken 
    });
    
    // Check for reconnection attempt
    if (auth?.playerToken) {
      const reconnectionData = await getReconnectionData(auth.playerToken);
      
      if (reconnectionData) {
        // Attempt automatic reconnection
        const success = await handleReconnection(socket, reconnectionData.playerData.playerId, io);
        if (success) {
          logger.info("Auto-reconnection successful", { 
            socketId: socket.id,
            playerToken: auth.playerToken 
          });
          // Socket is now reconnected, continue with normal handlers
        }
      }
    }

    // Rate limit middleware - EXEMPT DRAW events from rate limiting
    socket.use((packet, next) => {
      const eventName = packet[0];
      
      // Skip rate limiting for DRAW events (they need to be real-time)
      if (eventName === GameEvent.DRAW) {
        return next();
      }
      
      if (!checkRateLimit(socket.id)) {
        logger.warn("Rate limit exceeded", { socketId: socket.id, event: eventName });
        socket.emit("error", "Too many requests. Please slow down.");
        return;
      }
      next();
    });
    // JOIN ROOM with validation
    socket.on(
      GameEvent.JOIN_ROOM,
      async (
        playerData: PlayerData,
        language: Languages = Languages.en,
        roomId?: string,
        isPrivate?: boolean
      ) => {
        try {
          // Track room join for anti-cheat
          if (!AntiCheat.trackRoomJoin(socket.id)) {
            socket.emit("error", "Too many room joins. Please slow down.");
            return;
          }

          // Validate player data
          const playerValidation = safeValidate(playerDataSchema, playerData);
          if (!playerValidation.success) {
            const errors = playerValidation.error.issues.map((e) => e.message).join(", ");
            socket.emit("error", `Invalid player data: ${errors}`);
            logger.warn("Invalid player data", { socketId: socket.id, errors });
            GameMetrics.trackValidationError("player_data");
            return;
          }

          // Validate language
          const langValidation = safeValidate(languageSchema, language);
          if (!langValidation.success) {
            socket.emit("error", "Invalid language selection");
            GameMetrics.trackValidationError("language");
            return;
          }

          // Validate room ID if provided
          if (roomId) {
            const roomValidation = safeValidate(roomIdSchema, roomId);
            if (!roomValidation.success) {
              socket.emit("error", "Invalid room ID");
              GameMetrics.trackValidationError("room_id");
              return;
            }
          }

          // Proceed with join
          if (!roomId) {
            // User is explicitly creating a new room, clear old reconnection data
            if (auth?.playerToken) {
              const { clearReconnectionData } = await import("../utils/reconnection");
              await clearReconnectionData(auth.playerToken);
              logger.info("Cleared reconnection data for new room creation", { 
                socketId: socket.id,
                playerToken: auth.playerToken 
              });
            }
            
            await handleNewRoom(
              io,
              socket,
              playerValidation.data,
              langValidation.data,
              isPrivate
            );
          } else {
            await handleNewPlayerJoin(
              roomId,
              socket,
              io,
              playerValidation.data,
              langValidation.data
            );
          }
          
          // Register session after successful join
          if (auth?.playerToken) {
            const room = await getRoomFromSocket(socket);
            if (room) {
              registerSession(auth.playerToken, socket.id, room.roomId);
            }
          }
        } catch (error) {
          logger.error("Error in JOIN_ROOM", { socketId: socket.id, error });
          socket.emit("error", "Failed to join room. Please try again.");
        }
      }
    );

    // START GAME with validation
    socket.on(GameEvent.START_GAME, async (data: unknown) => {
      try {
        const room = await getRoomFromSocket(socket);
        if (!room) {
          socket.emit("error", "Room not found");
          return;
        }

        // Check permissions
        if (room.creator !== socket.id) {
          socket.emit("error", "You are not the host");
          logger.warn("Non-host tried to start game", { socketId: socket.id, roomId: room.roomId });
          return;
        }

        if (room.gameState.currentRound !== 0) {
          socket.emit("error", "Game already started");
          return;
        }

        if (room.players.length < 2) {
          socket.emit("error", "At least 2 players required to join game");
          return;
        }

        // Validate custom words if provided
        const validation = safeValidate(startGameSchema, data || {});
        if (!validation.success) {
          socket.emit("error", "Invalid game start data");
          return;
        }

        if (validation.data.words) {
          room.settings.customWords = validation.data.words;
        }

        await startGame(room, io);
        logger.info("Game started", { roomId: room.roomId, players: room.players.length });
      } catch (error) {
        logger.error("Error in START_GAME", { socketId: socket.id, error });
        socket.emit("error", "Failed to start game");
      }
    });

    // DRAW with NO validation or restrictions - completely unrestricted
    socket.on(GameEvent.DRAW, async (drawData: unknown) => {
      try {
        // Extract roomId from the data payload or socket rooms
        const data = drawData as any;
        let roomId = data?.roomId;
        
        // If roomId not in data, get it from socket rooms
        if (!roomId) {
          const rooms = Array.from(socket.rooms);
          roomId = rooms.find(r => r !== socket.id);
        }
        
        if (!roomId) {
          logger.warn("Draw event without valid roomId", { socketId: socket.id });
          return;
        }
        
        // Extract the actual drawing data (remove roomId from broadcast payload)
        const dataToSend = data?.data || data;
        if (data?.roomId) {
          delete dataToSend.roomId; // Don't broadcast roomId to clients
        }
        
        // Broadcast immediately to all other users in the room
        socket.to(roomId).emit(GameEvent.DRAW_DATA, dataToSend);
      } catch (error) {
        logger.error("Error in DRAW event", { socketId: socket.id, error });
      }
    });

    // DRAW CLEAR
    socket.on(GameEvent.DRAW_CLEAR, async () => {
      try {
        await handleDrawAction(socket, "CLEAR");
      } catch (error) {
        logger.error("Error in DRAW_CLEAR", { socketId: socket.id, error });
      }
    });

    // DRAW UNDO
    socket.on(GameEvent.DRAW_UNDO, async () => {
      try {
        await handleDrawAction(socket, "UNDO");
      } catch (error) {
        logger.error("Error in DRAW_UNDO", { socketId: socket.id, error });
      }
    });

    // GUESS with validation
    socket.on(GameEvent.GUESS, async (data: unknown) => {
      try {
        // Check guess rate limit
        if (!checkGuessRateLimit(socket.id)) {
          socket.emit("error", "You are guessing too fast. Please slow down.");
          return;
        }

        // Extract guess from data
        const guessData = data as { guess: string };
        const validation = safeValidate(guessSchema, guessData.guess);
        
        if (!validation.success) {
          socket.emit("error", "Invalid guess");
          GameMetrics.trackValidationError("guess");
          return;
        }

        const room = await getRoomFromSocket(socket);
        if (!room) {
          socket.emit("error", "Room not found");
          return;
        }

        // Extend room TTL on activity
        await extendRoomTTL(room.roomId, room.isPrivate);

        // Determine if guess is correct (before processing)
        const player = room.players.find((e) => e.playerId === socket.id);
        const isCorrect =
          player &&
          room.gameState.word === validation.data.toLowerCase() &&
          !player.guessed;

        // Track guess for anti-cheat
        AntiCheat.trackGuess(socket.id, isCorrect || false);
        
        await guessWord(room.roomId, validation.data, socket, io);
      } catch (error) {
        logger.error("Error in GUESS", { socketId: socket.id, error });
        GameMetrics.trackError("guess");
      }
    });

    // WORD SELECT with validation
    socket.on(GameEvent.WORD_SELECT, async (word: unknown) => {
      try {
        if (typeof word !== "string" || !word.trim()) {
          socket.emit("error", "Invalid word selection");
          logger.warn("Invalid word selection - empty or not string", { 
            socketId: socket.id,
            word 
          });
          return;
        }

        const room = await getRoomFromSocket(socket);
        if (!room) {
          socket.emit("error", "Room not found");
          return;
        }

        // Verify it's the current player's turn
        const currentPlayer = room.players[room.gameState.currentPlayer];
        if (!currentPlayer || currentPlayer.playerId !== socket.id) {
          socket.emit("error", "It's not your turn to select a word");
          logger.warn("Word selection attempted by non-current player", {
            socketId: socket.id,
            currentPlayerId: currentPlayer?.playerId
          });
          return;
        }

        // Verify word hasn't already been selected
        if (room.gameState.word && room.gameState.word !== "") {
          logger.warn("Word already selected for this round", { 
            roomId: room.roomId,
            existingWord: room.gameState.word 
          });
          return;
        }

        logger.info("Word selected by player", { 
          roomId: room.roomId,
          playerId: socket.id,
          playerName: currentPlayer.name,
          word 
        });

        await wordSelected(room.roomId, word, io);
      } catch (error) {
        logger.error("Error in WORD_SELECT", { socketId: socket.id, error });
        socket.emit("error", "Failed to select word");
      }
    });

    // CHANGE SETTINGS
    socket.on(
      GameEvent.CHANGE_SETTIING, // Keep typo for backwards compatibility, will fix in types
      async (setting: keyof Settings, value: unknown) => {
        try {
          await handleSettingsChange(socket, io, setting, value);
        } catch (error) {
          logger.error("Error in CHANGE_SETTING", { socketId: socket.id, error });
          socket.emit("error", "Failed to change settings");
        }
      }
    );

    // VOTE KICK with validation
    socket.on(GameEvent.VOTE_KICK, async (playerId: unknown) => {
      try {
        const validation = safeValidate(voteKickSchema, { playerId });
        if (!validation.success) {
          socket.emit("error", "Invalid player ID");
          return;
        }

        await handleVoteKick(socket, io, validation.data.playerId);
      } catch (error) {
        logger.error("Error in VOTE_KICK", { socketId: socket.id, error });
      }
    });

    // DISCONNECT
    socket.on(GameEvent.DISCONNECT, async () => {
      try {
        const auth = socket.handshake.auth as { playerToken?: string };
        
        logger.info("User disconnected", { socketId: socket.id });

        // Get room before handling player left
        const room = await getRoomFromSocket(socket);
        const player = room?.players.find((p) => p.playerId === socket.id);

        // Store reconnection data if player was in a game
        if (room && player) {
          await storeReconnectionData(socket, room, player);
          
          // Don't immediately remove player - give grace period
          // Broadcast "player disconnected" instead of "player left"
          socket.to(room.roomId).emit("player_disconnected", {
            playerName: player.name,
            playerId: socket.id,
          });
          
          // Set timeout to actually remove player if they don't reconnect
          setTimeout(async () => {
            // Check if player reconnected
            const currentRoom = await getRoomFromSocket(socket);
            if (!currentRoom) {
              // Player didn't reconnect, remove them
              await handlePlayerLeft(socket, io);
            }
          }, 60 * 1000); // 60 second grace period
        } else {
          // Not in a game, remove immediately
          await handlePlayerLeft(socket, io);
        }

        // Remove session
        if (auth?.playerToken) {
          removeSession(auth.playerToken);
        }

        // Track disconnect for anti-cheat
        AntiCheat.trackDisconnect(socket.id);
        
        // Clean up rate limits
        socketRateLimits.delete(socket.id);
        guessRateLimits.delete(socket.id);

        // Clean up anti-cheat data after some time
        setTimeout(() => {
          AntiCheat.clearBehavior(socket.id);
        }, 5 * 60 * 1000); // 5 minutes
      } catch (error) {
        logger.error("Error in DISCONNECT", { socketId: socket.id, error });
        GameMetrics.trackError("disconnect");
      }
    });

    // RECONNECT - Handle player reconnection
    socket.on("reconnect_request", async (oldSocketId: string) => {
      try {
        const success = await handleReconnection(socket, oldSocketId, io);
        if (!success) {
          socket.emit("reconnect_failed", {
            message: "Unable to reconnect. Please join a new game.",
          });
        }
      } catch (error) {
        logger.error("Error in RECONNECT", { socketId: socket.id, error });
        socket.emit("reconnect_failed", {
          message: "Reconnection failed. Please try again.",
        });
      }
    });
  });
}
