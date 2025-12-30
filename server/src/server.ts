import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";
import { setupSocket } from "./socket/socketHandlers";
import { setupCommandLine } from "./utils/commandline";
import { config, getAllowedOrigins } from "./config/env";
import { setupAdminRoutes } from "./routes/admin";
import { logger } from "./config/logger";

const app = express();
const server = http.createServer(app);

// CORS configuration with environment whitelist
const allowedOrigins = getAllowedOrigins();
logger.info("CORS allowed origins", { origins: allowedOrigins });

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin) return callback(null, true);
      
      // Allow ngrok, cloudflare and other tunneling services in development
      if (config.NODE_ENV === 'development') {
        if (origin.includes('.ngrok') || 
            origin.includes('.loca.lt') || 
            origin.includes('.localhost.run') ||
            origin.includes('.trycloudflare.com')) {
          return callback(null, true);
        }
      }
      
      if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        callback(null, true);
      } else {
        logger.warn("CORS blocked request", { origin, allowedOrigins });
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "10kb" })); // Limit JSON body size to 10KB
app.use(express.urlencoded({ extended: true, limit: "10kb" })); // Limit URL-encoded data

// Basic health check endpoint for Cloud Run
app.get("/health", (req, res) => {
  res.status(200).json({ 
    status: "ok", 
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Root endpoint
app.get("/", (req, res) => {
  res.json({ 
    message: "Skrible Server",
    version: "1.0.0",
    status: "running"
  });
});

const io = new Server(server, {
  cors: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true);
      
      // Allow ngrok, cloudflare and other tunneling services in development
      if (config.NODE_ENV === 'development') {
        if (origin.includes('.ngrok') || 
            origin.includes('.loca.lt') || 
            origin.includes('.localhost.run') ||
            origin.includes('.trycloudflare.com')) {
          return callback(null, true);
        }
      }
      
      if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        callback(null, true);
      } else {
        logger.warn("Socket.IO CORS blocked", { origin });
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST"],
  },
  maxHttpBufferSize: 1e6, // 1MB max message size
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Setup Redis Adapter for multi-server support
async function setupRedisAdapter() {
  try {
    const pubClient = createClient({ url: config.REDIS_URL });
    const subClient = pubClient.duplicate();

    await Promise.all([pubClient.connect(), subClient.connect()]);

    io.adapter(createAdapter(pubClient, subClient));

    logger.info("Redis adapter initialized for Socket.IO", {
      redisUrl: config.REDIS_URL,
    });

    // Store clients for graceful shutdown
    (io as any).redisPubClient = pubClient;
    (io as any).redisSubClient = subClient;
  } catch (error) {
    logger.error("Failed to initialize Redis adapter", { error });
    logger.warn("Continuing without Redis adapter (single-server mode)");
  }
}

// Initialize Redis adapter
setupRedisAdapter();

// Setup admin routes
setupAdminRoutes(app, io);

setupSocket(io);
setupCommandLine(io);

const PORT = config.PORT;
const HOST = "0.0.0.0";

server.listen(PORT, HOST, function () {
  logger.info(`Server listening on ${HOST}:${PORT}`);
  console.log(`listening on ${HOST}:${PORT}`);
});

// Graceful shutdown
async function gracefulShutdown(signal: string) {
  logger.info(`${signal} received, closing server gracefully`);
  
  try {
    // Close Socket.IO
    io.close(() => {
      logger.info("Socket.IO closed");
    });

    // Close Redis adapter clients
    const redisPubClient = (io as any).redisPubClient;
    const redisSubClient = (io as any).redisSubClient;
    if (redisPubClient && redisSubClient) {
      await Promise.all([
        redisPubClient.quit(),
        redisSubClient.quit(),
      ]);
      logger.info("Redis adapter clients closed");
    }

    // Close HTTP server
    await new Promise<void>((resolve) => {
      server.close(() => {
        logger.info("HTTP server closed");
        resolve();
      });
    });
    
    // Close main Redis connection
    const { redisClient } = await import("./utils/redis");
    if (redisClient.status === "ready") {
      await redisClient.quit();
      logger.info("Redis connection closed");
    }
    
    logger.info("Graceful shutdown complete");
    process.exit(0);
  } catch (error) {
    logger.error("Error during graceful shutdown", { error });
    process.exit(1);
  }
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
