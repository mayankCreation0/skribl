import io from "socket.io-client";
import { getPlayerToken } from "../utils/playerStorage";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:8000';

export const socket = io(SERVER_URL, {
  autoConnect: false,
  auth: (cb) => {
    // Send player token with connection for reconnection support
    cb({
      playerToken: getPlayerToken(),
    });
  },
});

// Log the server URL being used
console.log('🔌 Socket configured for:', SERVER_URL);
