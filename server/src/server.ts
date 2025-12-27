import express from "express";
import http from "http";
import cors from "cors";
import { setupSocket } from "./socket/socketHandlers";
import { setupCommandLine } from "./utils/commandline";
import { config } from "./config/env";
import { setupAdminRoutes } from "./routes/admin";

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
server.listen(PORT, "0.0.0.0", function () {
  console.log(`listening on 0.0.0.0:${PORT}`);
});
