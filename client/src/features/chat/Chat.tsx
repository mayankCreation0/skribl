import { useEffect, useRef, useState } from "react";
import { socket } from "../../services/socket-handler";
import { GameEvent } from "../../types";
import { SendIcon } from "lucide-react";
import { Button } from "../../components/ui/button";
import useIsMobile from "../../hooks/useIsMobile";
import { AnimatePresence } from "framer-motion";
import Message from "./Message";
import useMessages from "../../hooks/useMessages";
import { useRoom } from "../../context/RoomContext";
import clsx from "clsx";

const Chat = () => {
  const [message, setMessage] = useState<string>("");
  const messagesBottomDiv = useRef<HTMLDivElement | null>(null);
  const { messages } = useMessages();
  const { myTurn } = useRoom();

  const isMobile = useIsMobile();

  const handleSend = () => {
    if (message.trim()) {
      socket.emit(GameEvent.GUESS, { guess: message });
      setMessage("");
    }
  };

  const scrollToBottom = () => {
    if (!messagesBottomDiv || !messagesBottomDiv.current) return;
    messagesBottomDiv.current.scrollTop =
      messagesBottomDiv.current?.scrollHeight;
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  return (
    <div className={clsx(
      "flex flex-col",
      isMobile ? "h-full bg-background" : "h-[400px] sm:h-[650px] bg-gradient-to-br from-primary-100 to-secondary-100 w-1/2 sm:w-auto"
    )}>
      {/* Chat Header for Mobile */}
      {isMobile && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-background shrink-0">
          <div className="w-2 h-2 rounded-full bg-green-500"></div>
          <h2 className="text-sm font-semibold text-foreground">CHAT</h2>
        </div>
      )}

      <div
        className={clsx(
          "overflow-y-auto transition-colors duration-200 scroll-smooth",
          isMobile 
            ? "flex-1 p-2 bg-background min-h-0" 
            : "h-[400px] sm:h-[600px] sm:p-4 bg-background rounded-lg border-2 border-dashed border-primary-300",
          {
            "sm:h-[715px]": myTurn && !isMobile,
          }
        )}
        ref={messagesBottomDiv}
      >
        <AnimatePresence>
          {messages.map((msg, index) => (
            <Message key={index} message={msg} />
          ))}
        </AnimatePresence>
      </div>

      {/* Input for Mobile */}
      {isMobile ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2 p-2 border-t border-border bg-background shrink-0"
        >
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type guess..."
            className="flex-1 p-2 border border-border rounded-lg bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <Button
            size="icon"
            onClick={handleSend}
            type="button"
            className="bg-blue-500 hover:bg-blue-600 shrink-0"
          >
            <SendIcon className="h-4 w-4 text-white" />
          </Button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex relativeflex-col sm:flex-row bottom-0"
        >
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type something fun..."
            className="w-full p-3 pl-4 pr-12 border-2 border-primary-400 rounded-lg sm:rounded-sm font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors duration-200"
          />
          <Button
            endIcon={<SendIcon />}
            onClick={handleSend}
            className="rounded-lg sm:rounded-sm"
            type="button"
          >
            Send
          </Button>
        </form>
      )}
    </div>
  );
};

export default Chat;
