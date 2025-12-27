import io from "socket.io-client";
import { getPlayerToken } from "../utils/playerStorage";

export const socket = io("http://localhost:8000", {
  autoConnect: false,
  auth: (cb) => {
    // Send player token with connection for reconnection support
    cb({
      playerToken: getPlayerToken(),
    });
  },
});
