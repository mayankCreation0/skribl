import socketService from "../../../services/socket";
import { GameEvent } from "../../../types";
import { Button } from "../../../components/ui/button";
import { useRoom } from "../../../context/RoomContext";
import { motion } from "framer-motion";
import { Sparkles, Clock } from "lucide-react";
import { useState, useEffect } from "react";

export default function WordSelector({ words, time }: { words: string[]; time: number }) {
  const { roomId, wordChoiceEndsAtMs } = useRoom();
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tick, setTick] = useState(0);

  // Render tick for server-time-based countdown
  useEffect(() => {
    const t = setInterval(() => {
      setTick((v) => v + 1);
    }, 250);
    return () => clearInterval(t);
  }, []);

  // Compute on every tick so the UI countdown updates smoothly.
  // (Avoid useMemo here; otherwise it won't recompute on re-render unless deps change.)
  const timeLeft = (() => {
    const endAt = typeof wordChoiceEndsAtMs === "number"
      ? wordChoiceEndsAtMs
      : socketService.getServerNowMs() + time * 1000;
    const msLeft = endAt - socketService.getServerNowMs();
    return Math.max(0, Math.ceil(msLeft / 1000));
  })();

  function handleWordSelect(word: string) {
    if (isSubmitting) return;
    
    setSelectedWord(word);
    setIsSubmitting(true);
    
    // Emit with correct event name that server expects
    socketService.emit(GameEvent.WORD_SELECT, word);
  }

  const getTimeColor = () => {
    if (timeLeft > 10) return 'text-green-500';
    if (timeLeft > 5) return 'text-yellow-500';
    return 'text-red-500';
  };

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", bounce: 0.3 }}
      className="bg-white/90 dark:bg-black/90 backdrop-blur-sm rounded-xl shadow-2xl border-2 border-gray-300 dark:border-gray-700 p-3 md:p-4 max-w-4xl w-full mx-4"
    >
      {/* Header */}
      <div className="relative mb-2 md:mb-3">
        <div className="flex items-center justify-center gap-1 mb-1">
          <Sparkles className="h-4 w-4 text-yellow-500" />
          <h2 className="text-base md:text-xl font-bold text-center text-gray-900 dark:text-white">
            Choose Your Word! 🎨
          </h2>
        </div>

        {/* Timer */}
        <motion.div
          animate={timeLeft <= 5 ? { scale: [1, 1.1, 1] } : {}}
          transition={{ duration: 0.5, repeat: timeLeft <= 5 ? Infinity : 0 }}
          className="absolute top-0 right-0 flex items-center gap-1 px-2 py-1 bg-white/90 dark:bg-gray-800/90 rounded-full border border-gray-300 dark:border-gray-600"
        >
          <Clock className={`h-3 w-3 ${getTimeColor()}`} />
          <span className={`text-xs font-bold ${getTimeColor()}`}>
            {timeLeft}s
          </span>
        </motion.div>
      </div>

      {/* Word Options - Single Row */}
      <div className="flex flex-wrap justify-center gap-2 md:gap-3">
        {words.map((word, index) => (
          <motion.div
            key={word}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Button
              size="sm"
              variant={selectedWord === word ? 'default' : 'outline'}
              disabled={isSubmitting}
              onClick={() => handleWordSelect(word)}
              className={`h-10 md:h-12 px-4 md:px-6 text-xs md:text-base font-bold border-2 ${
                selectedWord === word 
                  ? 'bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white border-purple-400 dark:border-purple-600 ring-2 ring-purple-400 dark:ring-purple-600' 
                  : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 hover:border-purple-400 dark:hover:border-purple-500 hover:text-purple-700 dark:hover:text-purple-300'
              }`}
            >
              <span className="capitalize">{word}</span>
            </Button>
          </motion.div>
        ))}
      </div>

      {/* Help Text - Compact */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-2 md:mt-3 p-1.5 md:p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800"
      >
        <p className="text-xs text-center text-gray-700 dark:text-gray-300">
          💡 Choose a word that's fun to draw!
        </p>
      </motion.div>

      {/* Submitting State */}
      {isSubmitting && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-xl"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="flex flex-col items-center gap-2 p-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-300 dark:border-gray-700 shadow-xl"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <Sparkles className="h-6 w-6 text-purple-500" />
            </motion.div>
            <p className="text-sm font-semibold text-gray-900 dark:text-white">Starting round...</p>
          </motion.div>
        </motion.div>
      )}
    </motion.div>
  );
}
