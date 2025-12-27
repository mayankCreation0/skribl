import Redis from "ioredis";
import { Languages, Room } from "../types";
import { config } from "../config/env";
import { logger } from "../config/logger";

// Create Redis client with proper configuration
const client = new Redis(config.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: true, // Don't connect immediately on creation
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    logger.warn(`Redis retry attempt ${times}, waiting ${delay}ms`);
    return delay;
  },
  reconnectOnError: (err) => {
    const targetError = "READONLY";
    if (err.message.includes(targetError)) {
      // Reconnect when Redis is in READONLY mode
      return true;
    }
    return false;
  },
});

// Redis event handlers
client.on("error", (err) => {
  logger.error("Redis connection error:", { error: err.message, stack: err.stack });
});

client.on("connect", () => {
  logger.info("Connected to Redis successfully");
});

client.on("ready", () => {
  logger.info("Redis client is ready");
});

client.on("reconnecting", () => {
  logger.warn("Reconnecting to Redis...");
});

client.on("end", () => {
  logger.warn("Redis connection closed");
});

// Connect to Redis asynchronously (non-blocking)
client.connect().catch((err) => {
  logger.error("Failed to connect to Redis on startup:", { error: err.message });
  // Don't crash the server, let it retry
});

// Constants
const ROOM_PREFIX = "room:";
const PUBLIC_ROOM_PREFIX = "publicRoom:";
const ROOM_TTL = config.ROOM_TTL_SECONDS;

// Helper to get full key
const getRoomKey = (roomId: string, isPrivate: boolean = false): string => {
  return isPrivate ? `${ROOM_PREFIX}${roomId}` : `${PUBLIC_ROOM_PREFIX}${roomId}`;
};

/**
 * Get room data from Redis
 */
export async function getRedisRoom(roomId: string): Promise<Room | null> {
  try {
    // Try private room first
    let data = await client.get(`${ROOM_PREFIX}${roomId}`);
    
    // If not found, try public room
    if (!data) {
      data = await client.get(`${PUBLIC_ROOM_PREFIX}${roomId}`);
    }
    
    if (!data) {
      return null;
    }
    
    return JSON.parse(data);
  } catch (error) {
    logger.error("Error getting room from Redis:", { roomId, error });
    throw new Error("Failed to retrieve room data");
  }
}

/**
 * Set room data in Redis with TTL
 */
export async function setRedisRoom(roomId: string, roomData: Room): Promise<void> {
  try {
    const key = getRoomKey(roomId, roomData.isPrivate);
    const value = JSON.stringify(roomData);
    
    // Set with TTL to auto-expire inactive rooms
    await client.setex(key, ROOM_TTL, value);
    
    logger.debug("Room data saved to Redis", { roomId, isPrivate: roomData.isPrivate });
  } catch (error) {
    logger.error("Error saving room to Redis:", { roomId, error });
    throw new Error("Failed to save room data");
  }
}

/**
 * Delete room from Redis
 */
export async function deleteRedisRoom(roomId: string): Promise<void> {
  try {
    const pipeline = client.pipeline();
    pipeline.del(`${ROOM_PREFIX}${roomId}`);
    pipeline.del(`${PUBLIC_ROOM_PREFIX}${roomId}`);
    await pipeline.exec();
    
    logger.info("Room deleted from Redis", { roomId });
  } catch (error) {
    logger.error("Error deleting room from Redis:", { roomId, error });
    throw new Error("Failed to delete room");
  }
}

/**
 * Get available public room for a language
 * Uses SCAN instead of KEYS for better performance
 */
export async function getPublicRoom(
  language: Languages = Languages.en
): Promise<Room | null> {
  try {
    const rooms = await getPublicRooms();
    
    if (rooms.length === 0) {
      return null;
    }

    // Check each room for availability
    for (const roomId of rooms) {
      const room = await getRedisRoom(roomId);
      
      if (!room) continue;
      
      // Check if room has space and matches language
      if (
        room.players.length < room.settings.players &&
        room.settings.language === language &&
        room.gameState.currentRound === 0 // Only join rooms that haven't started
      ) {
        return room;
      }
    }
    
    return null;
  } catch (error) {
    logger.error("Error finding public room:", { language, error });
    return null;
  }
}

/**
 * Get all public room IDs using SCAN (more performant than KEYS)
 */
export async function getPublicRooms(): Promise<string[]> {
  try {
    const roomIds: string[] = [];
    let cursor = "0";
    
    // Use SCAN instead of KEYS for better performance
    do {
      const result = await client.scan(
        cursor,
        "MATCH",
        `${PUBLIC_ROOM_PREFIX}*`,
        "COUNT",
        100
      );
      
      cursor = result[0];
      const keys = result[1];
      
      // Remove prefix from keys to get room IDs
      roomIds.push(...keys.map((key) => key.replace(PUBLIC_ROOM_PREFIX, "")));
    } while (cursor !== "0");
    
    return roomIds;
  } catch (error) {
    logger.error("Error getting public rooms:", { error });
    return [];
  }
}

/**
 * Delete all public rooms (for cleanup/testing)
 */
export async function deletePublicRooms(): Promise<number> {
  try {
    const roomIds = await getPublicRooms();
    
    if (roomIds.length === 0) {
      logger.info("No public rooms to delete");
      return 0;
    }

    // Delete in batches using pipeline
    const pipeline = client.pipeline();
    roomIds.forEach((roomId) => {
      pipeline.del(`${PUBLIC_ROOM_PREFIX}${roomId}`);
    });
    
    await pipeline.exec();
    
    logger.info(`Deleted ${roomIds.length} public rooms`);
    return roomIds.length;
  } catch (error) {
    logger.error("Error deleting public rooms:", { error });
    throw new Error("Failed to delete public rooms");
  }
}

/**
 * Extend room TTL (for active rooms)
 */
export async function extendRoomTTL(roomId: string, isPrivate: boolean): Promise<void> {
  try {
    const key = getRoomKey(roomId, isPrivate);
    await client.expire(key, ROOM_TTL);
    logger.debug("Room TTL extended", { roomId });
  } catch (error) {
    logger.error("Error extending room TTL:", { roomId, error });
  }
}

/**
 * Get Redis client health status
 */
export function getRedisStatus(): { connected: boolean; ready: boolean } {
  return {
    connected: client.status === "ready" || client.status === "connect",
    ready: client.status === "ready",
  };
}

// Export client for advanced usage
export { client as redisClient };
export default client;
