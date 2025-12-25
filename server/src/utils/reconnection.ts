import { Socket, Server } from "socket.io";
import { redisClient } from "./redis";
import { logger } from "../config/logger";
import { Player, Room } from "../types";
import { getRedisRoom, setRedisRoom } from "./redis";

/**
 * Player reconnection management
 */

interface ReconnectionData {
  playerId: string;
  roomId: string;
  playerData: Player;
  disconnectedAt: number;
}

const RECONNECTION_WINDOW = 5 * 60 * 1000; // 5 minutes
const RECONNECTION_PREFIX = "reconnect:";

/**
 * Store player reconnection data
 */
export async function storeReconnectionData(
  socket: Socket,
  room: Room,
  player: Player
): Promise<void> {
  try {
    const reconnectionData: ReconnectionData = {
      playerId: socket.id,
      roomId: room.roomId,
      playerData: player,
      disconnectedAt: Date.now(),
    };

    const key = `${RECONNECTION_PREFIX}${socket.id}`;
    await redisClient.setex(
      key,
      Math.floor(RECONNECTION_WINDOW / 1000),
      JSON.stringify(reconnectionData)
    );

    logger.info("Reconnection data stored", {
      socketId: socket.id,
      roomId: room.roomId,
    });
  } catch (error) {
    logger.error("Failed to store reconnection data", { error });
  }
}

/**
 * Get player reconnection data
 */
export async function getReconnectionData(
  socketId: string
): Promise<ReconnectionData | null> {
  try {
    const key = `${RECONNECTION_PREFIX}${socketId}`;
    const data = await redisClient.get(key);

    if (!data) {
      return null;
    }

    const reconnectionData: ReconnectionData = JSON.parse(data);

    // Check if reconnection window has expired
    if (Date.now() - reconnectionData.disconnectedAt > RECONNECTION_WINDOW) {
      await redisClient.del(key);
      return null;
    }

    return reconnectionData;
  } catch (error) {
    logger.error("Failed to get reconnection data", { error });
    return null;
  }
}

/**
 * Handle player reconnection
 */
export async function handleReconnection(
  newSocket: Socket,
  oldSocketId: string,
  io: Server
): Promise<boolean> {
  try {
    const reconnectionData = await getReconnectionData(oldSocketId);

    if (!reconnectionData) {
      return false;
    }

    const room = await getRedisRoom(reconnectionData.roomId);

    if (!room) {
      logger.warn("Room not found for reconnection", {
        roomId: reconnectionData.roomId,
      });
      await clearReconnectionData(oldSocketId);
      return false;
    }

    // Find the player in the room
    const playerIndex = room.players.findIndex(
      (p) => p.playerId === reconnectionData.playerId
    );

    if (playerIndex === -1) {
      logger.warn("Player not found in room for reconnection", {
        playerId: reconnectionData.playerId,
        roomId: reconnectionData.roomId,
      });
      await clearReconnectionData(oldSocketId);
      return false;
    }

    // Update player ID to new socket
    room.players[playerIndex].playerId = newSocket.id;

    // Update room in Redis
    await setRedisRoom(room.roomId, room);

    // Join the room
    await newSocket.join(room.roomId);

    // Notify the player of successful reconnection
    newSocket.emit("reconnected", {
      room,
      message: "Successfully reconnected to your game!",
    });

    // Notify other players
    newSocket.to(room.roomId).emit("player_reconnected", {
      player: room.players[playerIndex],
      message: `${room.players[playerIndex].name} reconnected!`,
    });

    // Clear reconnection data
    await clearReconnectionData(oldSocketId);

    logger.info("Player reconnected successfully", {
      oldSocketId,
      newSocketId: newSocket.id,
      roomId: room.roomId,
    });

    return true;
  } catch (error) {
    logger.error("Failed to handle reconnection", { error });
    return false;
  }
}

/**
 * Clear reconnection data
 */
export async function clearReconnectionData(socketId: string): Promise<void> {
  try {
    const key = `${RECONNECTION_PREFIX}${socketId}`;
    await redisClient.del(key);
  } catch (error) {
    logger.error("Failed to clear reconnection data", { error });
  }
}

/**
 * Check if reconnection is available
 */
export async function isReconnectionAvailable(
  socketId: string
): Promise<boolean> {
  const data = await getReconnectionData(socketId);
  return data !== null;
}

/**
 * Clean up expired reconnection data
 */
export async function cleanupExpiredReconnections(): Promise<number> {
  try {
    let cleaned = 0;
    let cursor = "0";

    do {
      const result = await redisClient.scan(
        cursor,
        "MATCH",
        `${RECONNECTION_PREFIX}*`,
        "COUNT",
        100
      );

      cursor = result[0];
      const keys = result[1];

      for (const key of keys) {
        const data = await redisClient.get(key);
        if (data) {
          const reconnectionData: ReconnectionData = JSON.parse(data);
          if (
            Date.now() - reconnectionData.disconnectedAt >
            RECONNECTION_WINDOW
          ) {
            await redisClient.del(key);
            cleaned++;
          }
        }
      }
    } while (cursor !== "0");

    if (cleaned > 0) {
      logger.info("Expired reconnection data cleaned", { count: cleaned });
    }

    return cleaned;
  } catch (error) {
    logger.error("Failed to cleanup reconnection data", { error });
    return 0;
  }
}

// Periodic cleanup
setInterval(() => {
  cleanupExpiredReconnections();
}, 5 * 60 * 1000); // Run every 5 minutes

