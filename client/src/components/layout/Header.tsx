import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ConnectionStatus } from "../common/ConnectionStatus";
import { ThemeToggle } from "../common/ThemeToggle";
import { Room, GameEvent, GameState, EndTurnData } from "../../types";
import { socket } from "../../services/socket";
import { useRoom } from "../../context/RoomContext";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Pause, Home, MessageCircle, Copy, Check, Music, Plus, Settings, Maximize, Minimize } from "lucide-react";
import useIsMobile from "../../hooks/useIsMobile";
import { cn } from "../../utils/utils";
import { voiceService } from "../../services/voiceService";
import Logo from "./Logo";
import { getAvatarUrl } from "../../utils/avatarUtils";
import MusicPlayerModal from "../common/MusicPlayerModal";
import SettingsModal from "../common/SettingsModal";
import socketService from "../../services/socket";
import { useMusicStore } from "../../store/musicStore";
import { useFullscreenStore } from "../../store/fullscreenStore";
import { toggleFullscreen, isFullscreenSupported, addFullscreenChangeListener, isCurrentlyFullscreen } from "../../utils/fullscreenUtils";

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
  const isMusicPlaying = useMusicStore((s) => s.isPlaying);

  // Game-related states (only used when type is 'game')
  const [word, setWord] = useState<string | number[]>("");
  const [timerEndAtServerMs, setTimerEndAtServerMs] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [hintLetters, setHintLetters] = useState<{ letter: string; index: number }[]>([]);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const { isFullscreen, setIsFullscreen } = useFullscreenStore();
  const [localIsFullscreen, setLocalIsFullscreen] = useState(isCurrentlyFullscreen());
  const [fullscreenSupported] = useState(isFullscreenSupported());

  // Get room context if available
  let settings, currentRound, me, phaseEndsAtMs;
  try {
    const roomContext = useRoom();
    settings = roomContext.settings;
    currentRound = roomContext.currentRound;
    me = roomContext.me;
    phaseEndsAtMs = roomContext.phaseEndsAtMs;
  } catch {
    // Not in room context, use defaults
    settings = room?.settings || { drawTime: 80, rounds: 3 };
    currentRound = room?.gameState.currentRound || 0;
    me = room?.players.find(p => p.playerId === socket.id) || null;
    phaseEndsAtMs = typeof (room?.gameState as any)?.phaseEndsAtMs === "number"
      ? (room?.gameState as any).phaseEndsAtMs
      : null;
  }

  const setTimerFromServer = (payload: {
    timeSeconds?: number;
    timerStartedAtMs?: number;
    phaseEndsAtMs?: number;
  }) => {
    if (typeof payload.phaseEndsAtMs === "number") {
      setTimerEndAtServerMs(payload.phaseEndsAtMs);
      return;
    }

    const timeSeconds =
      typeof payload.timeSeconds === "number"
        ? payload.timeSeconds
        : (settings?.drawTime || 0);
    const startAt =
      typeof payload.timerStartedAtMs === "number"
        ? payload.timerStartedAtMs
        : socketService.getServerNowMs();
    setTimerEndAtServerMs(startAt + timeSeconds * 1000);
  };

  // Game timer functions (server authoritative)
  function initTimer({
    word,
    time,
    timerStartedAtMs,
    phaseEndsAtMs,
  }: {
    word: string | number[];
    time: number;
    timerStartedAtMs?: number;
    phaseEndsAtMs?: number;
  }) {
    setTimerFromServer({ timeSeconds: time, timerStartedAtMs, phaseEndsAtMs });
    setWord(word);
    setHintLetters([]);
  }

  function initTimerForWord({
    time,
    timerStartedAtMs,
    phaseEndsAtMs,
  }: {
    time: number;
    timerStartedAtMs?: number;
    phaseEndsAtMs?: number;
  }) {
    setTimerFromServer({ timeSeconds: time, timerStartedAtMs, phaseEndsAtMs });
    setHintLetters([]);
  }

  function endTurn(_room: Room, data: EndTurnData) {
    setWord("");
    // End-turn countdown is a new phase; treat as duration from "now" if no end timestamp provided
    setTimerFromServer({ timeSeconds: data.time });
  }

  function hintLetter(data: { letter: string; index: number }) {
    setHintLetters((e) => [...e, data]);
  }

  function gameStateUpdate({
    gameState,
  }: {
    gameState: GameState & {
      time: number;
      timerStartedAtMs?: number;
      serverNowMs?: number;
      phaseEndsAtMs?: number;
    };
  }) {
    setTimerFromServer({
      timeSeconds: gameState.time,
      timerStartedAtMs: (gameState as any).timerStartedAtMs,
      phaseEndsAtMs: (gameState as any).phaseEndsAtMs,
    });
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
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  // Keep the header timer synced even if socket events fire before Header mounts.
  useEffect(() => {
    if (type !== "game") return;
    if (typeof phaseEndsAtMs === "number") {
      setTimerEndAtServerMs(phaseEndsAtMs);
    }
  }, [type, phaseEndsAtMs]);

  // Render tick: keep UI updated without drifting timer (no local decrementing)
  useEffect(() => {
    if (type !== "game") return;
    const t = setInterval(() => setTick((v) => v + 1), 250);
    return () => clearInterval(t);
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

  const timer = (() => {
    if (type !== "game") return 0;
    if (!timerEndAtServerMs) return 0;
    const msLeft = timerEndAtServerMs - socketService.getServerNowMs();
    return Math.max(0, Math.ceil(msLeft / 1000));
  })();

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

  const handleToggleFullscreen = async () => {
    if (!fullscreenSupported) return;
    const success = await toggleFullscreen();
    if (success) {
      const newState = isCurrentlyFullscreen();
      setLocalIsFullscreen(newState);
      setIsFullscreen(newState);
    }
  };

  // Listen for fullscreen changes
  useEffect(() => {
    if (!fullscreenSupported) return;
    const cleanup = addFullscreenChangeListener((fsState) => {
      setLocalIsFullscreen(fsState);
      setIsFullscreen(fsState);
    });
    setLocalIsFullscreen(isCurrentlyFullscreen());
    return cleanup;
  }, [setIsFullscreen, fullscreenSupported]);

  // Render different header content based on type
  const renderHeaderContent = () => {
    // HOME PAGE HEADER
    if (type === 'home') {
      return (
        <>
          <div className="flex items-center gap-4">
            <Logo />
            <ConnectionStatus />
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/add-words"
              className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white font-medium transition-all shadow-lg hover:shadow-xl"
              title="Add New Words"
            >
              <Plus className="w-4 h-4" />
              <span className="text-sm">Add Words</span>
            </Link>
            <Link
              to="/add-words"
              className="md:hidden p-2 rounded-xl bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white transition-all shadow-lg hover:shadow-xl"
              title="Add New Words"
            >
              <Plus className="w-5 h-5" />
            </Link>
            
            {/* Mobile: Settings button with all options */}
            {isMobile ? (
              <button
                onClick={() => setShowSettings(true)}
                className="p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
                title="Settings"
              >
                <Settings className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </button>
            ) : (
              /* Desktop: Individual buttons */
              <>
                <button
                  onClick={() => setShowMusicPlayer(true)}
                  className="p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
                  title="Music Player"
                >
                  {isMusicPlaying ? (
                    <div className="flex items-end gap-0.5 h-5">
                      <span className="w-0.5 h-2 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "0ms" }} />
                      <span className="w-0.5 h-4 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "120ms" }} />
                      <span className="w-0.5 h-3 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "240ms" }} />
                      <span className="w-0.5 h-5 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "360ms" }} />
                    </div>
                  ) : (
                    <Music className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  )}
                </button>
                {fullscreenSupported && (
                  <button
                    onClick={handleToggleFullscreen}
                    className="p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
                    title={localIsFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                  >
                    {localIsFullscreen ? (
                      <Minimize className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                    ) : (
                      <Maximize className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                    )}
                  </button>
                )}
                <div className="scale-75 md:scale-100 origin-center">
                  <ThemeToggle />
                </div>
              </>
            )}
          </div>
        </>
      );
    }

    // LOBBY HEADER
    if (type === 'lobby') {
      return (
        <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Left */}
          <div className="flex items-center gap-2 md:gap-4">
            <h1 className="text-xl md:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              LOBBY
            </h1>
          </div>

          {/* Center (perfectly centered even when right side changes width) */}
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-1 md:gap-2 px-2 py-1 md:px-2.5 md:py-1.5 bg-white/50 dark:bg-black/30 border border-white/30 dark:border-white/10 rounded-xl shadow-sm">
              <span className="text-sm md:text-base font-mono font-bold text-gray-700 dark:text-gray-200">
                #{room?.roomId.toUpperCase()}
              </span>
              <button
                onClick={handleCopyUrl}
                className="p-1 hover:bg-white/40 dark:hover:bg-white/10 rounded-lg transition-colors"
                title="Copy room link"
              >
                {copied ? (
                  <Check className="w-3 h-3 md:w-3.5 md:h-3.5 text-green-600" />
                ) : (
                  <Copy className="w-3 h-3 md:w-3.5 md:h-3.5 text-gray-600 dark:text-gray-300" />
                )}
              </button>
            </div>
          </div>

          {/* Right */}
          <div className="flex items-center justify-end gap-1.5" ref={chatRef}>
            <div className="relative">
              <button
                onClick={() => setShowChat?.(!showChat)}
                className="relative p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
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
            
            {/* Mobile: Settings button */}
            {isMobile ? (
              <button
                onClick={() => setShowSettings(true)}
                className="p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
                title="Settings"
              >
                <Settings className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </button>
            ) : (
              /* Desktop: Individual buttons */
              <>
                <button
                  onClick={() => setShowMusicPlayer(true)}
                  className="p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
                  title="Music Player"
                >
                  {isMusicPlaying ? (
                    <div className="flex items-end gap-0.5 h-5">
                      <span className="w-0.5 h-2 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "0ms" }} />
                      <span className="w-0.5 h-4 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "120ms" }} />
                      <span className="w-0.5 h-3 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "240ms" }} />
                      <span className="w-0.5 h-5 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: "360ms" }} />
                    </div>
                  ) : (
                    <Music className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  )}
                </button>
                {fullscreenSupported && (
                  <button
                    onClick={handleToggleFullscreen}
                    className="p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
                    title={localIsFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                  >
                    {localIsFullscreen ? (
                      <Minimize className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                    ) : (
                      <Maximize className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                    )}
                  </button>
                )}
                <div className="ml-1 scale-75 md:scale-100 origin-center">
                  <ThemeToggle />
                </div>
              </>
            )}
          </div>
        </div>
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
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={showPauseModal ? handleResume : handlePauseClick}
              className="px-3 py-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors font-semibold text-sm flex items-center gap-2"
              title={showPauseModal ? "Resume" : "Menu"}
            >
              <Pause className="h-4 w-4" />
              {showPauseModal ? "Resume" : "Menu"}
            </button>
            <button
              onClick={() => setShowMusicPlayer(true)}
              className="p-2 hover:bg-white/20 dark:hover:bg-black/20 rounded-lg transition-colors group"
              title="Music Player"
            >
              <Music className="w-5 h-5 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
            </button>
            {fullscreenSupported && (
              <button
                onClick={handleToggleFullscreen}
                className="p-2 rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
                title={localIsFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
              >
                {localIsFullscreen ? (
                  <Minimize className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                ) : (
                  <Maximize className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                )}
              </button>
            )}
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
        className={cn(
          "border-b border-white/20 dark:border-white/10",
          "bg-gradient-to-r from-purple-500/10 via-pink-500/10 to-blue-500/10",
          "dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20",
          "backdrop-blur-md",
          className
        )}
      >
        <div className="container mx-auto px-3 md:px-4 py-2 flex items-center justify-between">
          {renderHeaderContent()}
        </div>
      </header>

      {/* Chat Dropdown - Only for lobby mode */}
      {type === 'lobby' && showChat && (
        <div ref={chatDropdownRef} className="fixed right-2 top-[52px] md:right-4 md:top-[60px] w-[calc(100vw-1rem)] md:w-80 z-[9999]">
          {/* Arrow/caret pointing to the chat button */}
          <div className="absolute -top-2 right-12 md:right-10 w-4 h-4 rotate-45 bg-white/90 dark:bg-gray-950/90 border border-white/30 dark:border-white/10" />

          <div
            className={cn(
              "max-h-[420px] md:max-h-[520px] overflow-hidden rounded-2xl shadow-2xl",
              "border border-white/30 dark:border-white/10",
              "bg-gradient-to-br from-white/90 via-purple-50/80 to-pink-50/80 dark:from-gray-950/90 dark:via-purple-950/30 dark:to-pink-950/30 backdrop-blur-md"
            )}
          >
            <div className="p-2.5 md:p-3 border-b border-white/20 dark:border-white/10 bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600">
              <h3 className="text-xs md:text-sm font-bold text-white tracking-wide">Lobby Chat</h3>
            </div>

            <div className="h-52 md:h-64 overflow-y-auto p-2.5 md:p-3 space-y-2 bg-white/40 dark:bg-black/30">
              {chatMessages.length === 0 ? (
                <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 text-center py-6 md:py-8">
                  No messages yet. Start chatting!
                </p>
              ) : (
                chatMessages.map((msg, idx) => {
                  const isMine = msg.playerId === socketId
                  const player = room?.players.find(p => p.playerId === msg.playerId);
                  const avatarId = player?.appearance?.[0] ?? 0;
                  const avatarSvg = getAvatarUrl(avatarId);

                  return (
                    <div
                      key={idx}
                      className={cn("flex", isMine ? "justify-end" : "justify-start")}
                    >
                      <div
                        className={cn(
                          "flex items-start gap-2 p-2 rounded-2xl text-[10px] md:text-xs shadow-sm border",
                          "w-fit max-w-[78%]",
                          isMine
                            ? "bg-blue-500/10 dark:bg-blue-500/10 border-blue-400/30 dark:border-blue-400/20"
                            : "bg-white/70 dark:bg-gray-900/40 border-black/5 dark:border-white/10"
                        )}
                      >
                        {!isMine && (
                          <img
                            src={avatarSvg}
                            alt={msg.player}
                            className="w-5 h-5 md:w-6 md:h-6 rounded-full flex-shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className={cn("flex items-baseline gap-1", isMine && "justify-end")}>
                            <span className="font-bold text-gray-900 dark:text-white">
                              {msg.player}
                            </span>
                          </div>
                          <div className="text-gray-800 dark:text-gray-100 break-words">
                            {msg.message}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-2.5 md:p-3 border-t border-white/20 dark:border-white/10 bg-white/60 dark:bg-black/40 flex gap-2">
              <input
                type="text"
                value={chatMessage}
                onChange={(e) => setChatMessage?.(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage?.()}
                placeholder="Type something..."
                className="flex-1 px-3 py-2 text-[11px] md:text-xs bg-white/80 dark:bg-gray-900/60 border border-black/10 dark:border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              <button
                onClick={handleSendMessage}
                className="px-3 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-[11px] md:text-xs font-bold rounded-xl hover:from-purple-700 hover:to-pink-700 transition-colors shadow-md"
              >
                Send
              </button>
            </div>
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

      {/* Settings Modal */}
      <SettingsModal 
        isOpen={showSettings} 
        onClose={() => setShowSettings(false)}
        onOpenMusicPlayer={() => setShowMusicPlayer(true)}
      />
    </>
  );
};

