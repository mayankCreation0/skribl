import io from "socket.io-client";
import { getPlayerToken } from "../utils/playerStorage";
export const socket = io(import.meta.env.VITE_SERVER_URL, {
  autoConnect: false,
  auth: (cb) => {
    // Send player token with connection for reconnection support
    cb({
      playerToken: getPlayerToken(),
    });
  },
});
