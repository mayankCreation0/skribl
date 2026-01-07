import React, { useEffect, useState } from "react";
import { ConnectionStatus } from "../common/ConnectionStatus";
import { ThemeToggle } from "../common/ThemeToggle";
import { Room, GameEvent, GameState, EndTurnData } from "../../types";
import { socket } from "../../services/socket";
import { useRoom } from "../../context/RoomContext";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Pause, Home, MessageCircle, Copy, Check, Music } from "lucide-react";
import useIsMobile from "../../hooks/useIsMobile";
import { cn } from "../../utils/utils";
import { voiceService } from "../../services/voiceService";
import Logo from "./Logo";
import GlobalSpeakerControl from "../../features/voice/GlobalSpeakerControl";
import { getAvatarUrl } from "../../utils/avatarUtils";
import MusicPlayerModal from "../common/MusicPlayerModal";

interface HeaderProps {
  type?: 'home' | 'lobby' | 'game';
  room?: Room | null;
  className?: string;
  // Lobby-specific props
  showChat?: boolean;
  setShowChat?: (show: boolean) => void;
  chatMessages?: Array<{ player: string; message: string; playerId: string }>;
  chatMessage?: string;
  setChatMessage?: (msg: string) => void;
  handleSendMessage?: () => void;
  chatRef?: React.RefObject<HTMLDivElement>;
  chatDropdownRef?: React.RefObject<HTMLDivElement>;
  copied?: boolean;
  handleCopyUrl?: () => void;
  socketId?: string;
  unreadChatCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  type = 'home',
  room,
  className = "",
  showChat,
  setShowChat,
  chatMessages = [],
  chatMessage = "",
  setChatMessage,
  handleSendMessage,
  chatRef,
  chatDropdownRef,
  copied,
  handleCopyUrl,
  socketId,
  unreadChatCount = 0,
}) => {
  const isMobile = useIsMobile();

  // Game-related states (only used when type is 'game')
  const [word, setWord] = useState<string | number[]>("");
  const [interval, startInterval] = useState<NodeJS.Timeout | null>(null);
  const [timer, setTimer] = useState<number>(0);
  const [hintLetters, setHintLetters] = useState<{ letter: string; index: number }[]>([]);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);

  // Get room context if available
  let settings, currentRound, me;
  try {
    const roomContext = useRoom();
    settings = roomContext.settings;
    currentRound = roomContext.currentRound;
    me = roomContext.me;
  } catch {
    // Not in room context, use defaults
    settings = room?.settings || { drawTime: 80, rounds: 3 };
    currentRound = room?.gameState.currentRound || 0;
    me = room?.players.find(p => p.playerId === socket.id) || null;
  }

  // Game timer functions
  function initTimer({ word, time }: { word: string | number[]; time: number }) {
    if (interval) clearInterval(interval);
    setTimer(time);
    startInterval(
      setInterval(() => {
        setTimer((e) => (e > 0 ? e - 1 : e));
      }, 1000)
    );
    setWord(word);
    setHintLetters([]);
  }

  function initTimerForWord({ time }: { time: number }) {
    if (interval) clearInterval(interval);
    setTimer(time);
    startInterval(
      setInterval(() => {
        setTimer((e) => (e > 0 ? e - 1 : e));
      }, 1000)
    );
    setHintLetters([]);
  }

  function endTurn(_room: Room, data: EndTurnData) {
    setWord("");
    setTimer(data.time);
  }

  function hintLetter(data: { letter: string; index: number }) {
    setHintLetters((e) => [...e, data]);
  }

  function gameStateUpdate({ gameState }: { gameState: GameState & { time: number } }) {
    if (interval) clearInterval(interval);
    setTimer(gameState.time);
    startInterval(
      setInterval(() => {
        setTimer((e) => (e > 0 ? e - 1 : e));
      }, 1000)
    );
    setWord(gameState.word);
    setHintLetters(gameState.hintLetters ?? []);
  }

  useEffect(() => {
    if (type === 'game') {
      socket.on(GameEvent.WORD_CHOSEN, initTimer);
      socket.on(GameEvent.GUESS_WORD_CHOSEN, initTimer);
      socket.on(GameEvent.CHOOSE_WORD, initTimerForWord);
      socket.on(GameEvent.CHOOSING_WORD, initTimerForWord);
      socket.on(GameEvent.TURN_END, endTurn);
      socket.on(GameEvent.GUESS_HINT, hintLetter);
      socket.on(GameEvent.GAME_ENDED, endTurn);
      socket.on(GameEvent.GAME_STATE, gameStateUpdate);

      return () => {
        socket.off(GameEvent.WORD_CHOSEN, initTimer);
        socket.off(GameEvent.GUESS_WORD_CHOSEN, initTimer);
        socket.off(GameEvent.CHOOSE_WORD, initTimerForWord);
        socket.off(GameEvent.CHOOSING_WORD, initTimerForWord);
        socket.off(GameEvent.TURN_END, endTurn);
        socket.off(GameEvent.GAME_ENDED, endTurn);
        socket.off(GameEvent.GUESS_HINT, hintLetter);
        socket.off(GameEvent.GAME_STATE, gameStateUpdate);
        if (interval) clearInterval(interval);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  function renderWord() {
    if (typeof word === "string") return <span>{word}</span>;

    let wordIndex = 0;
    return word.map((length, wordPartIndex) => {
      const wordPart = Array.from({ length }, () => {
        const hint = hintLetters.find((e) => e.index === wordIndex);
        const displayChar = hint ? hint.letter : "_";
        wordIndex++;
        return (
          <motion.span
            key={wordIndex}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: hint ? 0.1 : 0 }}
            className="inline-block"
          >
            {displayChar}
          </motion.span>
        );
      });

      return (
        <span key={wordPartIndex} className="flex items-center gap-1">
          {wordPartIndex > 0 && <span className="px-1"> </span>}
          {wordPart}
        </span>
      );
    });
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const timerPercentage = (timer / (settings?.drawTime || 80)) * 100;
  const getTimerColor = () => {
    if (timerPercentage > 50) {
      return {
        bg: "bg-green-100 dark:bg-green-900/20",
        border: "border-green-200 dark:border-green-900/50",
        text: "text-green-700 dark:text-green-300",
        icon: "text-green-600 dark:text-green-400"
      };
    } else if (timerPercentage > 20) {
      return {
        bg: "bg-yellow-100 dark:bg-yellow-900/20",
        border: "border-yellow-200 dark:border-yellow-900/50",
        text: "text-yellow-700 dark:text-yellow-300",
        icon: "text-yellow-600 dark:text-yellow-400"
      };
    } else {
      return {
        bg: "bg-red-100 dark:bg-red-900/20",
        border: "border-red-200 dark:border-red-900/50",
        text: "text-red-700 dark:text-red-300",
        icon: "text-red-600 dark:text-red-400"
      };
    }
  };

  const timerColors = getTimerColor();
  const totalScore = me?.score || 0;

  const handlePauseClick = () => {
    setShowPauseModal(true);
  };

  const handleReturnHome = () => {
    console.log("🚪 User clicking Go Home button");
    try {
      console.log("🔇 Cleaning up voice chat before leaving");
      voiceService.leaveVoiceChat();
    } catch (error) {
      console.error("Error leaving voice chat:", error);
    }
    socket.emit(GameEvent.LEAVE_ROOM);
    console.log("📤 Emitted LEAVE_ROOM event");
    setTimeout(() => {
      window.location.href = "/";
    }, 100);
  };

  const handleResume = () => {
    setShowPauseModal(false);
  };

  // Render different header content based on type
  const renderHeaderContent = () => {
    // HOME PAGE HEADER
    if (type === 'home') {
      return (
        <>
          <div className="flex items-center gap-4">
            <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent font-heading">
              🎨 Skribl
            </h1>
            <ConnectionStatus />
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowMusicPlayer(true)}
              className="p-2 hover:bg-purple-100 dark:hover:bg-purple-900/30 rounded-lg transition-colors group"
              title="Music Player"
            >
              <Music className="w-5 h-5 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
            </button>
            <div className="scale-75 md:scale-100 origin-center">
              <ThemeToggle />
            </div>
          </div>
        </>
      );
    }

    // LOBBY HEADER
    if (type === 'lobby') {
      return (
        <>
          {/* Left Section - LOBBY text */}
          <div className="flex items-center gap-2 md:gap-4">
            <h1 className="text-xl md:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              LOBBY
            </h1>
          </div>
          
          {/* Center Section - Room ID (centered on mobile) */}
          <div className="flex items-center justify-center flex-1">
            <div className="flex items-center gap-1 md:gap-2 px-2 py-1 md:px-2.5 md:py-1.5 bg-gray-100 dark:bg-gray-800 rounded-lg shadow-sm">
              <span className="text-sm md:text-base font-mono font-bold text-gray-700 dark:text-gray-300">
                #{room?.roomId.toUpperCase()}
              </span>
              <button
                onClick={handleCopyUrl}
                className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded transition-colors"
                title="Copy room link"
              >
                {copied ? (
                  <Check className="w-3 h-3 md:w-3.5 md:h-3.5 text-green-600" />
                ) : (
                  <Copy className="w-3 h-3 md:w-3.5 md:h-3.5 text-gray-600 dark:text-gray-400" />
                )}
              </button>
            </div>
          </div>
          
          {/* Right Section - Icons with consistent sizing */}
          <div className="flex items-center gap-1" ref={chatRef}>
            <button
              onClick={() => setShowMusicPlayer(true)}
              className="p-2 hover:bg-purple-100 dark:hover:bg-purple-900/30 rounded-lg transition-colors group"
              title="Music Player"
            >
              <Music className="w-5 h-5 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
            </button>
            <div className="scale-75 md:scale-100 origin-center">
              <ThemeToggle />
            </div>
            <div className="relative">
              <button
                onClick={() => setShowChat?.(!showChat)}
                className="relative p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                title={unreadChatCount > 0 ? `${unreadChatCount} unread messages` : 'Chat'}
              >
                <MessageCircle className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-500 rounded-full border-2 border-white dark:border-gray-900 shadow-lg animate-pulse">
                    {unreadChatCount > 99 ? '99+' : unreadChatCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </>
      );
    }

    // GAME HEADER (Desktop)
    if (type === 'game' && !isMobile) {
      return (
        <>
          <Logo />
          <div className="flex items-center gap-6 flex-1 justify-center max-w-2xl">
            {/* Timer */}
            <div className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-xl transition-colors duration-300 border",
              timerColors.bg,
              timerColors.border
            )}>
              <Clock className={cn("h-5 w-5", timerColors.icon)} />
              <span className={cn(
                "text-lg font-bold font-mono tracking-wider transition-colors duration-300",
                timerColors.text
              )}>
                {formatTime(timer)}
              </span>
            </div>

            {/* Word Display */}
            <div className="flex-1 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tracking-[0.5em] flex items-center gap-2 relative min-h-[36px] text-gray-900 dark:text-white">
                <AnimatePresence mode="popLayout">{renderWord()}</AnimatePresence>
              </span>
              {typeof word !== "string" && word.length > 0 && (
                <div className="flex gap-2 mt-1 text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-medium">
                  <span className="bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">
                    {word.reduce((a, b) => a + b, 0)} letters
                  </span>
                </div>
              )}
            </div>

            {/* Round & Score Info */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3 bg-white/50 dark:bg-black/50 px-3 py-2 rounded-xl border border-white/20">
                <div className="text-center">
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Round</p>
                  <p className="text-base font-bold text-gray-900 dark:text-white leading-none">{currentRound}/{settings?.rounds}</p>
                </div>
                <div className="w-px h-8 bg-gray-300 dark:bg-gray-600"></div>
                <div className="text-center">
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Score</p>
                  <p className="text-base font-bold text-purple-600 dark:text-purple-400 leading-none">{totalScore}</p>
                </div>
              </div>
              <button 
                onClick={handlePauseClick}
                className="h-10 w-10 flex items-center justify-center rounded-xl bg-white/50 dark:bg-black/50 hover:bg-white dark:hover:bg-black border border-white/20 transition-colors"
              >
                <Pause className="h-5 w-5 text-gray-900 dark:text-white" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowMusicPlayer(true)}
              className="p-2 hover:bg-white/20 dark:hover:bg-black/20 rounded-lg transition-colors group"
              title="Music Player"
            >
              <Music className="w-5 h-5 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
            </button>
            <GlobalSpeakerControl />
            <ConnectionStatus />
            <div className="scale-75 md:scale-100 origin-center">
              <ThemeToggle />
            </div>
          </div>
        </>
      );
    }

    // GAME HEADER (Mobile) - Handled by GameHeader component inside Game
    if (type === 'game' && isMobile) {
      return null; // Mobile game header is rendered inside Game component
    }

    return null;
  };

  return (
    <>
      <header
        className={`bg-background/80 border-border dark:bg-black/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 ${className}`}
      >
        <div className="container mx-auto px-4 py-2 flex items-center justify-between">
          {renderHeaderContent()}
        </div>
      </header>

      {/* Chat Dropdown - Only for lobby mode */}
      {type === 'lobby' && showChat && (
        <div
          ref={chatDropdownRef}
          className="fixed right-2 top-[48px] md:right-4 md:top-[56px] w-[calc(100vw-1rem)] md:w-80 max-h-[400px] md:max-h-[500px] bg-white dark:bg-gray-900 rounded-lg md:rounded-xl shadow-2xl border-2 border-purple-300 dark:border-purple-600 z-[9999] overflow-hidden"
        >
          <div className="p-2 md:p-3 border-b-2 border-purple-300 dark:border-purple-700 bg-gradient-to-r from-purple-500 to-pink-500">
            <h3 className="text-xs md:text-sm font-bold text-white">Chat</h3>
          </div>
          <div className="h-48 md:h-60 overflow-y-auto p-2 md:p-3 space-y-1.5 md:space-y-2 bg-gradient-to-br from-purple-50/50 to-pink-50/50 dark:from-gray-800 dark:to-gray-900">
            {chatMessages.length === 0 ? (
              <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 text-center py-6 md:py-8">
                No messages yet. Start chatting!
              </p>
            ) : (
              chatMessages.map((msg, idx) => {
                const player = room?.players.find(p => p.playerId === msg.playerId);
                const avatarId = player?.appearance?.[0] ?? 0;
                const avatarSvg = getAvatarUrl(avatarId);

                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex items-start gap-1.5 md:gap-2 p-1.5 md:p-2 rounded-lg text-[10px] md:text-xs",
                      msg.playerId === socketId
                        ? "bg-blue-100 dark:bg-blue-900/40 ml-2 md:ml-4 border-2 border-blue-400 dark:border-blue-600"
                        : "bg-white dark:bg-gray-700/80 mr-2 md:mr-4 border-2 border-gray-300 dark:border-gray-600"
                    )}
                  >
                    <img
                      src={avatarSvg}
                      alt={msg.player}
                      className="w-5 h-5 md:w-6 md:h-6 rounded-full flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="font-bold text-gray-900 dark:text-white">
                        {msg.player}:
                      </span>{' '}
                      <span className="text-gray-800 dark:text-gray-100 break-words">{msg.message}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="p-2 md:p-3 border-t-2 border-purple-300 dark:border-purple-700 bg-white dark:bg-gray-900 flex gap-1.5 md:gap-2">
            <input
              type="text"
              value={chatMessage}
              onChange={(e) => setChatMessage?.(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage?.()}
              placeholder="Type something..."
              className="flex-1 px-2 md:px-3 py-1.5 md:py-2 text-[11px] md:text-xs bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              onClick={handleSendMessage}
              className="px-2.5 md:px-3 py-1.5 md:py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[11px] md:text-xs font-bold rounded-md hover:from-purple-600 hover:to-pink-600 transition-colors"
            >
              Send
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal - Only for game mode */}
      {type === 'game' && showPauseModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-border"
          >
            <h2 className="text-xl font-bold mb-4 text-center">Return to Home?</h2>
            <p className="text-sm text-muted-foreground text-center mb-6">
              Are you sure you want to leave the game? Your progress will be lost.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleResume}
                className="flex-1 px-4 py-3 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 font-semibold transition-colors"
              >
                Resume
              </button>
              <button
                onClick={handleReturnHome}
                className="flex-1 px-4 py-3 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <Home className="h-4 w-4" />
                Go Home
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Music Player Modal */}
      <MusicPlayerModal isOpen={showMusicPlayer} onClose={() => setShowMusicPlayer(false)} />
    </>
  );
};

