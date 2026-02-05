import { useEffect, useRef, useState } from "react";
import { EndTurnData, GameEvent, GameState, Room } from "../../types";
import { socket } from "../../services/socket";
import { useRoom } from "../../context/RoomContext";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Pause, Home, Settings, Music, Maximize, Minimize } from "lucide-react";
import useIsMobile from "../../hooks/useIsMobile";
import { useNavigate } from "react-router-dom";
import { cn } from "../../utils/utils";
import { voiceService } from "../../services/voiceService";
import { ThemeToggle } from "../../components/common/ThemeToggle";
import MusicPlayerModal from "../../components/common/MusicPlayerModal";
import SettingsModal from "../../components/common/SettingsModal";
import socketService from "../../services/socket";
import { useMusicStore } from "../../store/musicStore";
import { useFullscreenStore } from "../../store/fullscreenStore";
import { toggleFullscreen, isFullscreenSupported, addFullscreenChangeListener, isCurrentlyFullscreen } from "../../utils/fullscreenUtils";

const GameHeader = () => {
  const [word, setWord] = useState<string | number[]>("");
  const { settings, currentRound, me, phaseEndsAtMs } = useRoom();
  const [timerEndAtServerMs, setTimerEndAtServerMs] = useState<number | null>(null);
  const [hintLetters, setHintLetters] = useState<
    { letter: string; index: number }[]
  >([]);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);
  // Keep global state wired (navbar icon is removed on mobile game header)
  useMusicStore((s) => s.isPlaying);
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { isFullscreen, setIsFullscreen } = useFullscreenStore();
  const [localIsFullscreen, setLocalIsFullscreen] = useState(isCurrentlyFullscreen());
  const [fullscreenSupported] = useState(isFullscreenSupported());

  // Calculate total score
  const totalScore = me?.score || 0;


  const setTimerFromServer = (payload: {
    timeSeconds?: number;
    timerStartedAtMs?: number;
    phaseEndsAtMs?: number;
  }) => {
    if (typeof payload.phaseEndsAtMs === "number") {
      setTimerEndAtServerMs(payload.phaseEndsAtMs);
      return;
    }

    const timeSeconds = typeof payload.timeSeconds === "number" ? payload.timeSeconds : settings.drawTime;
    const startAt = typeof payload.timerStartedAtMs === "number"
      ? payload.timerStartedAtMs
      : socketService.getServerNowMs();
    setTimerEndAtServerMs(startAt + timeSeconds * 1000);
  };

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
      timerStartedAtMs: gameState.timerStartedAtMs,
      phaseEndsAtMs: gameState.phaseEndsAtMs,
    });
    setWord(gameState.word);
    setHintLetters(gameState.hintLetters ?? []);
  }

  useEffect(() => {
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
  // IMPORTANT: register socket listeners once (avoids duplicated intervals / fast timers)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // IMPORTANT: On reconnect/mid-join, socket events can fire before GameHeader mounts.
  // RoomContext persists the authoritative phaseEndsAtMs, so use it as a fallback source.
  useEffect(() => {
    if (typeof phaseEndsAtMs === "number") {
      setTimerEndAtServerMs(phaseEndsAtMs);
    }
  }, [phaseEndsAtMs]);

  // Render tick: keep UI updated without drifting timer
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 250)
    return () => clearInterval(t)
  }, [])

  // Compute on every tick so the UI countdown updates smoothly.
  // (Avoid useMemo here; otherwise it won't recompute on re-render unless deps change.)
  const timer = (() => {
    if (!timerEndAtServerMs) return settings.drawTime
    const msLeft = timerEndAtServerMs - socketService.getServerNowMs()
    return Math.max(0, Math.ceil(msLeft / 1000))
  })()

  function renderWord() {
    if (typeof word === "string") return <span>{word}</span>; // Show full word for drawer

    let wordIndex = 0;
    return word.map((length, wordPartIndex) => {
      const wordPart = Array.from({ length }, () => {
        const hint = hintLetters.find((e) => e.index === wordIndex);
        const displayChar = hint ? hint.letter : "_";
        wordIndex++; // Increment for next letter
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
          {wordPartIndex > 0 && <span className="px-1"> </span>}{" "}
          {/* Space between words */}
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

  // Calculate timer percentage and color
  const timerPercentage = (timer / settings.drawTime) * 100;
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

  const handlePauseClick = () => {
    setShowPauseModal(true);
  };

  const handleReturnHome = () => {
    console.log("🚪 User clicking Go Home button in game");
    
    // Clean up voice chat before leaving (same as lobby)
    try {
      console.log("🔇 Cleaning up voice chat before leaving game");
      voiceService.leaveVoiceChat();
    } catch (error) {
      console.error("Error leaving voice chat:", error);
    }
    
    // Emit leave room event to server (same as lobby)
    socket.emit(GameEvent.LEAVE_ROOM);
    console.log("📤 Emitted LEAVE_ROOM event from game");
    
    // Navigate away after a short delay to allow server to process (same as lobby)
    setTimeout(() => {
      window.location.href = "/";
    }, 100);
  };

  const handleResume = () => {
    setShowPauseModal(false);
    setShowSettingsModal(false);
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

  if (isMobile) {
    return (
      <>
        <div className="w-full bg-gradient-to-r from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20 backdrop-blur-md border-b border-white/20 dark:border-white/10 px-3 py-2 z-50 shrink-0 flex items-center justify-between shadow-sm">
          {/* Left: Timer - Reduced Size */}
          <div className={cn(
            "flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-colors duration-300",
            timerColors.bg,
            timerColors.border,
            "border"
          )}>
            <Clock className={cn("h-4 w-4 mb-0.5", timerColors.icon)} />
            <span className={cn("text-xs font-bold font-mono leading-none", timerColors.text)}>
              {formatTime(timer)}
            </span>
          </div>

          {/* Center: Info Stack */}
          <div className="flex-1 flex flex-col items-center justify-center px-3">
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest bg-muted/50 px-1.5 py-0.5 rounded-full mb-0.5">
              Round {currentRound}/{settings.rounds}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-foreground tracking-widest flex items-center gap-1">
                <AnimatePresence mode="popLayout">{renderWord()}</AnimatePresence>
              </span>
              {typeof word !== "string" && word.length > 0 && (
                <span className="text-[9px] text-muted-foreground font-medium border border-border px-1 rounded bg-background">
                  {word.reduce((a, b) => a + b, 0)}
                </span>
              )}
            </div>
          </div>

          {/* Right: Settings only (Settings modal includes Music + Theme + Fullscreen) */}
          <div className="flex items-center gap-1.5">
            <button 
              onClick={() => setShowSettingsModal(true)}
              className="h-9 w-9 flex items-center justify-center rounded-xl bg-white/40 dark:bg-black/30 border border-white/30 dark:border-white/10 hover:bg-white/60 dark:hover:bg-black/40 transition-colors"
            >
              <Settings className="h-5 w-5 text-foreground" />
            </button>
          </div>
        </div>

        {/* Settings Modal - Mobile */}
        <SettingsModal
          isOpen={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          onOpenMusicPlayer={() => {
            setShowSettingsModal(false);
            setShowMusicPlayer(true);
          }}
          showGameControls={true}
          onResumeGame={handleResume}
          onExitGame={handleReturnHome}
        />

        {/* Pause Modal - Mobile (for returning home) */}
        {showPauseModal && (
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
  }

  return (
    <>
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
              <p className="text-base font-bold text-gray-900 dark:text-white leading-none">{currentRound}/{settings.rounds}</p>
            </div>
            <div className="w-px h-8 bg-gray-300 dark:bg-gray-600"></div>
            <div className="text-center">
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Score</p>
              <p className="text-base font-bold text-purple-600 dark:text-purple-400 leading-none">{totalScore}</p>
            </div>
          </div>
          <button 
            onClick={() => setShowMusicPlayer(true)}
            className="h-10 w-10 flex items-center justify-center rounded-xl bg-white/50 dark:bg-black/50 hover:bg-white dark:hover:bg-black border border-white/20 transition-colors"
            title="Music Player"
          >
            <Music className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          </button>
          {fullscreenSupported && (
            <button 
              onClick={handleToggleFullscreen}
              className="h-10 w-10 flex items-center justify-center rounded-xl bg-white/50 dark:bg-black/50 hover:bg-white dark:hover:bg-black border border-white/20 transition-colors"
              title={localIsFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
            >
              {localIsFullscreen ? (
                <Minimize className="h-5 w-5 text-gray-900 dark:text-white" />
              ) : (
                <Maximize className="h-5 w-5 text-gray-900 dark:text-white" />
              )}
            </button>
          )}
          <button 
            onClick={handlePauseClick}
            className="h-10 w-10 flex items-center justify-center rounded-xl bg-white/50 dark:bg-black/50 hover:bg-white dark:hover:bg-black border border-white/20 transition-colors"
            title="Menu"
          >
            <Pause className="h-5 w-5 text-gray-900 dark:text-white" />
          </button>
        </div>
      </div>

      {/* Pause Modal - Desktop */}
      {showPauseModal && (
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

export default GameHeader;
