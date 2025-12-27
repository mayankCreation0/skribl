import { useEffect, useState } from "react";
import { EndTurnData, GameEvent, GameState, Room } from "../../types";
import { socket } from "../../services/socket-handler";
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
      <div className="w-full bg-background border-b border-border px-3 py-2 flex items-center justify-between z-50 shrink-0">
        {/* Left: Timer */}
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-red-500" />
          <span className="text-lg font-bold text-foreground">{formatTime(timer)}</span>
        </div>

        {/* Center: Round and Score */}
        <div className="flex items-center gap-4">
          <span className="text-sm font-semibold text-foreground">
            ROUND {currentRound}/{settings.rounds}
          </span>
          <span className="text-sm font-semibold text-foreground">
            ★ {totalScore.toLocaleString()}
          </span>
        </div>

        {/* Right: Pause Button */}
        <button className="p-2 hover:bg-accent rounded-lg transition-colors">
          <Pause className="h-5 w-5 text-foreground" />
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto bg-background-paper rounded-lg text-primary font-bold py-2 px-4 flex items-center justify-between z-50 border-2 border-primary-400 text-center">
      <span className="text-lg font-semibold">{formatTime(timer)}</span>
      <span className="text-xl font-bold self-center flex gap-5 relative select-none">
        <AnimatePresence>{renderWord()}</AnimatePresence>
        <span className="text-xs -left-4 relative flex gap-2">
          {typeof word !== "string" &&
            word.map((n, i) => <span key={i}>{n}</span>)}
        </span>
      </span>
    </div>
  );
};

export default GameHeader;
