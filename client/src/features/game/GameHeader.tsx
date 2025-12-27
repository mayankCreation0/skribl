import { useEffect, useState } from "react";
import { EndTurnData, GameEvent, GameState, Room } from "../../types";
import { socket } from "../../services/socket";
import { useRoom } from "../../context/RoomContext";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Pause } from "lucide-react";
import useIsMobile from "../../hooks/useIsMobile";

const GameHeader = () => {
  const [word, setWord] = useState<string | number[]>("");
  const [interval, startInterval] = useState<NodeJS.Timeout | null>(null);
  const { settings, currentRound, players, me } = useRoom();
  const [timer, setTimer] = useState<number>(settings.drawTime);
  const [hintLetters, setHintLetters] = useState<
    { letter: string; index: number }[]
  >([]);
  const isMobile = useIsMobile();

  // Calculate total score
  const totalScore = me?.score || 0;

  useEffect(() => {
    console.log("Timer", timer);
  }, [timer]);

  function initTimer({
    word,
    time,
  }: {
    word: string | number[];
    time: number;
  }) {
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

  function gameStateUpdate({
    gameState,
  }: {
    gameState: GameState & { time: number };
  }) {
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
  });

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

  if (isMobile) {
    return (
      <div className="w-full bg-background/80 backdrop-blur-md border-b border-border px-4 py-3 z-50 shrink-0 flex items-center justify-between shadow-sm">
        {/* Left: Timer */}
        <div className="flex flex-col items-center justify-center w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50">
          <Clock className="h-5 w-5 text-red-600 dark:text-red-400 mb-0.5" />
          <span className="text-sm font-bold text-red-700 dark:text-red-300 font-mono leading-none">
            {formatTime(timer)}
          </span>
        </div>

        {/* Center: Info Stack */}
        <div className="flex-1 flex flex-col items-center justify-center px-4">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest bg-muted/50 px-2 py-0.5 rounded-full mb-1">
            Round {currentRound}/{settings.rounds}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-foreground tracking-widest flex items-center gap-1">
              <AnimatePresence mode="popLayout">{renderWord()}</AnimatePresence>
            </span>
            {typeof word !== "string" && word.length > 0 && (
              <span className="text-[10px] text-muted-foreground font-medium border border-border px-1 rounded bg-background">
                {word.reduce((a, b) => a + b, 0)}
              </span>
            )}
          </div>
        </div>

        {/* Right: Pause/Menu */}
        <div className="w-14 flex items-center justify-end">
          <button className="h-10 w-10 flex items-center justify-center rounded-full hover:bg-accent transition-colors">
            <Pause className="h-6 w-6 text-foreground" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl bg-white/40 dark:bg-black/40 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 py-3 px-6 flex items-center justify-between z-50 mb-4 animate-in slide-in-from-top-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
          <Clock className="h-5 w-5 text-red-600 dark:text-red-400" />
        </div>
        <span className="text-2xl font-bold font-mono tracking-wider text-red-600 dark:text-red-400">
          {formatTime(timer)}
        </span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tracking-widest flex items-center gap-2 relative min-h-[40px]">
          <AnimatePresence mode="popLayout">{renderWord()}</AnimatePresence>
        </span>
        {typeof word !== "string" && (
          <div className="flex gap-2 mt-1 text-xs text-muted-foreground uppercase tracking-widest font-semibold opacity-50">
            {word.map((n, i) => (
              <span key={i} className="flex items-center">
                {n} <span className="ml-1 text-[8px]">letters</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 bg-white/50 dark:bg-black/50 px-4 py-2 rounded-xl border border-white/10">
        <div className="text-right">
          <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Round</p>
          <p className="font-bold text-foreground leading-none">{currentRound}/{settings.rounds}</p>
        </div>
        <div className="w-px h-8 bg-border"></div>
        <div>
          <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Score</p>
          <p className="font-bold text-primary leading-none">{totalScore}</p>
        </div>
      </div>
    </div>
  );
};

export default GameHeader;
