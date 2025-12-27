import io from "socket.io-client";
import { getPlayerToken } from "../utils/playerStorage";
import { ENV } from "../config/env";

export const socket = io(ENV.SERVER_URL, {
  autoConnect: false,
  auth: (cb) => {
    // Send player token with connection for reconnection support
    cb({
      playerToken: getPlayerToken(),
    });
  },
});
