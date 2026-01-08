import { useEffect, useRef, useState } from "react";
import socketService, { socket } from "../../services/socket";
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
      socketService.connect();
      socketService.emit(GameEvent.GUESS, { guess: message });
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
      isMobile ? "h-full bg-white/50 dark:bg-black/50" : "h-full"
    )}>
      {/* Chat Header */}
      {isMobile ? (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-black/80 shrink-0">
          <div className="w-2 h-2 rounded-full bg-green-500"></div>
          <h2 className="text-xs font-semibold text-gray-900 dark:text-white">CHAT</h2>
        </div>
      ) : (
        <div className="px-4 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Chat</h2>
        </div>
      )}

      <div
        className={clsx(
          "overflow-y-auto transition-colors duration-200 scroll-smooth",
          isMobile 
            ? "flex-1 p-1.5 bg-white/50 dark:bg-black/50 min-h-0 scrollbar-hide" 
            : "flex-1 p-4 bg-gradient-to-br from-blue-50/30 via-purple-50/30 to-pink-50/30 dark:from-gray-900/20 dark:via-purple-900/10 dark:to-blue-900/10",
          {
            "sm:h-[715px]": myTurn && !isMobile,
          }
        )}
        ref={messagesBottomDiv}
        style={isMobile ? {
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        } : {}}
      >
        <AnimatePresence>
          {messages.map((msg, index) => (
            <Message key={index} message={msg} />
          ))}
        </AnimatePresence>
      </div>

      {/* Input for Desktop only */}
      {!isMobile && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2 p-4 border-t border-gray-200 dark:border-gray-700 bg-white/50 dark:bg-gray-900/50"
        >
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type your guess here..."
            disabled={myTurn}
            className="flex-1 px-4 py-2.5 border-2 border-gray-300 dark:border-gray-600 rounded-xl font-medium text-sm text-gray-900 dark:text-white bg-white dark:bg-gray-800 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <Button
            size="icon"
            onClick={handleSend}
            disabled={myTurn || !message.trim()}
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white h-10 w-10 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            type="button"
          >
            <SendIcon className="h-4 w-4" />
          </Button>
        </form>
      )}
    </div>
  );
};

// Export both the Chat messages component and the input separately
export const ChatMessages = () => {
  const messagesBottomDiv = useRef<HTMLDivElement | null>(null);
  const { messages } = useMessages();

  const scrollToBottom = () => {
    if (!messagesBottomDiv || !messagesBottomDiv.current) return;
    messagesBottomDiv.current.scrollTop =
      messagesBottomDiv.current?.scrollHeight;
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  return (
    <div className="flex flex-col h-full bg-white/50 dark:bg-black/50">
      {/* Chat Header */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-black/80 shrink-0">
        <div className="w-2 h-2 rounded-full bg-green-500"></div>
        <h2 className="text-xs font-semibold text-gray-900 dark:text-white">CHAT</h2>
      </div>

      <div
        className="flex-1 p-1.5 bg-white/50 dark:bg-black/50 min-h-0 scrollbar-hide overflow-y-auto transition-colors duration-200 scroll-smooth"
        ref={messagesBottomDiv}
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        <AnimatePresence>
          {messages.map((msg, index) => (
            <Message key={index} message={msg} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export const ChatInput = () => {
  const [message, setMessage] = useState<string>("");
  const { myTurn } = useRoom();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSend = () => {
    if (message.trim()) {
      socket.emit(GameEvent.GUESS, { guess: message });
      setMessage("");
    }
  };

  const handleFocus = () => {
    // Scroll input into view when keyboard opens on mobile
    setTimeout(() => {
      inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 300); // Delay to allow keyboard to open
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSend();
      }}
      className="flex items-center gap-2 p-2 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shrink-0 w-full"
    >
      <input
        ref={inputRef}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onFocus={handleFocus}
        placeholder="Type your guess here..."
        disabled={myTurn}
        className="flex-1 px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      />
      <Button
        size="icon"
        onClick={handleSend}
        type="button"
        disabled={myTurn || !message.trim()}
        className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white shrink-0 h-10 w-10 min-w-[2.5rem] flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
      >
        <SendIcon className="h-4 w-4 text-white" />
      </Button>
    </form>
  );
};

export default Chat;
