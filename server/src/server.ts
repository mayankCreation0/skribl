import express from "express";
import http from "http";
import cors from "cors";
import { setupSocket } from "./socket/socketHandlers";
import { setupCommandLine } from "./utils/commandline";
import { config } from "./config/env";
import { setupAdminRoutes } from "./routes/admin";
import { logger } from "./config/logger";

const app = express();
const server = http.createServer(app);
app.use(cors());
app.use(express.json());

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

const io = require("socket.io")(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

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
process.on("SIGTERM", () => {
  logger.info("SIGTERM received, closing server gracefully");
  server.close(() => {
    logger.info("Server closed");
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  logger.info("SIGINT received, closing server gracefully");
  server.close(() => {
    logger.info("Server closed");
    process.exit(0);
  });
});
