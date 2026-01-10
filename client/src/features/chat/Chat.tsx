import { useEffect, useRef, useState } from "react";
import socketService, { socket } from "../../services/socket";
import { GameEvent } from "../../types";
import { SendIcon, ThumbsUp, ThumbsDown } from "lucide-react";
import { Button } from "../../components/ui/button";
import useIsMobile from "../../hooks/useIsMobile";
import { AnimatePresence, motion } from "framer-motion";
import Message from "./Message";
import useMessages from "../../hooks/useMessages";
import { useRoom } from "../../context/RoomContext";
import clsx from "clsx";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";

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
  const { me } = useRoom();
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);

  const scrollToBottom = () => {
    if (!messagesBottomDiv || !messagesBottomDiv.current) return;
    messagesBottomDiv.current.scrollTop =
      messagesBottomDiv.current?.scrollHeight;
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Reset reactions when turn ends
  useEffect(() => {
    const handleTurnEnd = () => {
      console.log('Turn ended - resetting reactions');
      setLiked(false);
      setDisliked(false);
    };

    const handleWordChosen = () => {
      console.log('New word chosen - resetting reactions');
      setLiked(false);
      setDisliked(false);
    };

    socket.on(GameEvent.TURN_END, handleTurnEnd);
    socket.on(GameEvent.WORD_CHOSEN, handleWordChosen);
    socket.on(GameEvent.GUESS_WORD_CHOSEN, handleWordChosen);

    return () => {
      socket.off(GameEvent.TURN_END, handleTurnEnd);
      socket.off(GameEvent.WORD_CHOSEN, handleWordChosen);
      socket.off(GameEvent.GUESS_WORD_CHOSEN, handleWordChosen);
    };
  }, []);

  const handleLike = () => {
    const newLikedState = !liked;
    setLiked(newLikedState);
    if (disliked) setDisliked(false);
    
    // Send reaction as a special message using GUESS event (server will broadcast it)
    if (newLikedState && me) {
      socket.emit(GameEvent.GUESS, { guess: `👍 REACTION:LIKE:${me.name}` });
    }
  };

  const handleDislike = () => {
    const newDislikedState = !disliked;
    setDisliked(newDislikedState);
    if (liked) setLiked(false);
    
    // Send reaction as a special message using GUESS event (server will broadcast it)
    if (newDislikedState && me) {
      socket.emit(GameEvent.GUESS, { guess: `👎 REACTION:DISLIKE:${me.name}` });
    }
  };

  return (
    <div className="flex flex-col h-full bg-white/50 dark:bg-black/50">
      {/* Chat Header with Reaction Buttons */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-black/80 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500"></div>
          <h2 className="text-xs font-semibold text-gray-900 dark:text-white">CHAT</h2>
        </div>
        
        {/* Like/Dislike Buttons */}
        <div className="flex items-center gap-1">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleLike}
            className={clsx(
              "p-1 rounded-lg transition-colors",
              liked 
                ? "bg-green-500 text-white" 
                : "bg-white/60 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 hover:bg-green-100 dark:hover:bg-green-900/30"
            )}
            title="Like this drawing"
          >
            <ThumbsUp className="w-3 h-3" />
          </motion.button>
          
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleDislike}
            className={clsx(
              "p-1 rounded-lg transition-colors",
              disliked 
                ? "bg-red-500 text-white" 
                : "bg-white/60 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 hover:bg-red-100 dark:hover:bg-red-900/30"
            )}
            title="Dislike this drawing"
          >
            <ThumbsDown className="w-3 h-3" />
          </motion.button>
        </div>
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
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const { keyboardHeight, isKeyboardVisible } = useKeyboardHeight();

  const handleSend = () => {
    if (message.trim()) {
      socket.emit(GameEvent.GUESS, { guess: message });
      setMessage("");
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
    console.log('Input focused');
  };

  const handleBlur = () => {
    // Delay blur to allow button clicks to register
    setTimeout(() => {
      setIsFocused(false);
      console.log('Input blurred');
    }, 100);
  };

  // Calculate if input should float above keyboard
  const shouldFloat = isFocused && isKeyboardVisible && keyboardHeight > 0;

  // Debug logging
  useEffect(() => {
    console.log('ChatInput state:', { 
      isFocused, 
      isKeyboardVisible, 
      keyboardHeight, 
      shouldFloat 
    });
  }, [isFocused, isKeyboardVisible, keyboardHeight, shouldFloat]);

  return (
    <>
      {/* Backdrop when input is floating - makes it visible over canvas */}
      {/* {shouldFloat && (
        <div 
          className="fixed inset-0 pointer-events-none transition-all duration-300"
          style={{ 
            background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.5) 50%, rgba(0,0,0,0.8) 100%)',
            bottom: `${keyboardHeight}px`,
            zIndex: 99998,
          }}
        />
      )} */}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className={clsx(
          "flex items-center gap-2 w-full transition-all duration-300 ease-out",
          shouldFloat 
            ? "fixed left-0 right-0 p-2" 
            : "p-2 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shrink-0"
        )}
        style={shouldFloat ? {
          bottom: `${keyboardHeight}px`,
          boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.5), 0 -2px 12px rgba(139, 92, 246, 0.4)',
          zIndex: 99999,
        } : {}}
      >
        <input
          ref={inputRef}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder="Type your guess here..."
          inputMode="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          className={clsx(
            "flex-1 px-3 py-2 rounded-lg focus:outline-none transition-all",
            shouldFloat
              ? "bg-white text-gray-900 placeholder:text-gray-500 border-0 shadow-xl ring-2 ring-white/30"
              : "bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 border border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          )}
          style={{ fontSize: '16px' }}
        />
        <Button
          size="icon"
          onMouseDown={(e) => {
            // Prevent input blur when clicking button
            e.preventDefault();
            handleSend();
          }}
          type="button"
          disabled={!message.trim()}
          className={clsx(
            "shrink-0 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all",
              "h-10 w-10 min-w-[2.5rem] bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white"
            )}
          >
            <SendIcon className="h-4 w-4" />
          </Button>
      </form>
    </>
  );
};

export default Chat;
