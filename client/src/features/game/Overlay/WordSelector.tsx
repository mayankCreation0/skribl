import { socket } from "../../../services/socket";
import { GameEvent } from "../../../types";
import { Button } from "../../../components/ui/button";
import { useRoom } from "../../../context/RoomContext";
import { motion } from "framer-motion";
import { Sparkles, Clock } from "lucide-react";
import { useState, useEffect } from "react";

export default function WordSelector({ words, time }: { words: string[]; time: number }) {
  const { roomId } = useRoom();
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(time);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Countdown timer
  useEffect(() => {
    if (timeLeft <= 0) {
      // Don't auto-select on client - let server handle it
      // This prevents race condition with server timeout
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft]);

  function handleWordSelect(word: string) {
    if (isSubmitting) return;
    
    setSelectedWord(word);
    setIsSubmitting(true);
    
    // Emit with correct event name that server expects
    socket.emit(GameEvent.WORD_SELECT, word);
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
      className="bg-white/90 dark:bg-black/90 backdrop-blur-sm rounded-xl md:rounded-2xl shadow-2xl border-2 border-gray-300 dark:border-gray-700 p-4 md:p-8 max-w-2xl w-full mx-4"
    >
      {/* Header */}
      <div className="relative mb-4 md:mb-6">
        <div className="flex items-center justify-center gap-1 md:gap-2 mb-1 md:mb-2">
          <Sparkles className="h-4 w-4 md:h-6 md:w-6 text-yellow-500" />
          <h2 className="text-lg md:text-3xl font-bold text-center text-gray-900 dark:text-white">
            Choose Your Word! 🎨
          </h2>
        </div>
        <p className="text-xs md:text-base text-center text-gray-600 dark:text-gray-400">
          Pick a word to draw. Others will try to guess it!
        </p>

        {/* Timer */}
        <motion.div
          animate={timeLeft <= 5 ? { scale: [1, 1.1, 1] } : {}}
          transition={{ duration: 0.5, repeat: timeLeft <= 5 ? Infinity : 0 }}
          className="absolute top-0 right-0 flex items-center gap-1 md:gap-2 px-2 md:px-3 py-1 md:py-1.5 bg-white/90 dark:bg-gray-800/90 rounded-full border border-gray-300 dark:border-gray-600"
        >
          <Clock className={`h-3 w-3 md:h-4 md:w-4 ${getTimeColor()}`} />
          <span className={`text-xs md:text-sm font-bold ${getTimeColor()}`}>
            {timeLeft}s
          </span>
        </motion.div>
      </div>

      {/* Word Options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-4">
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
              size="lg"
              variant={selectedWord === word ? 'default' : 'outline'}
              disabled={isSubmitting}
              onClick={() => handleWordSelect(word)}
              className={`w-full h-14 md:h-20 text-sm md:text-lg font-bold bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white border-2 border-gray-300 dark:border-gray-600 ${
                selectedWord === word ? 'ring-2 md:ring-4 ring-purple-400 dark:ring-purple-600' : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              <span className="capitalize">{word}</span>
            </Button>
          </motion.div>
        ))}
      </div>

      {/* Help Text */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-3 md:mt-6 p-2 md:p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800"
      >
        <p className="text-xs md:text-sm text-center text-gray-700 dark:text-gray-300">
          💡 <strong>Tip:</strong> Choose a word that's fun to draw!
        </p>
      </motion.div>

      {/* Submitting State */}
      {isSubmitting && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-xl md:rounded-2xl"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="flex flex-col items-center gap-2 md:gap-3 p-4 md:p-6 bg-white dark:bg-gray-800 rounded-xl border border-gray-300 dark:border-gray-700 shadow-xl"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <Sparkles className="h-6 w-6 md:h-8 md:w-8 text-purple-500" />
            </motion.div>
            <p className="text-sm md:text-lg font-semibold text-gray-900 dark:text-white">Starting round...</p>
          </motion.div>
        </motion.div>
      )}
    </motion.div>
  );
}
