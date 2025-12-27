import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { socket } from '@/services/socket-handler'
import { GameEvent } from '@/types'
import { cn } from '@/utils/utils'
import { Sparkles, Clock } from 'lucide-react'

interface WordSelectionOverlayProps {
  words: string[]
  roomId: string
  timeLimit?: number
}

export function WordSelectionOverlay({ words, roomId, timeLimit = 15 }: WordSelectionOverlayProps) {
  const [selectedWord, setSelectedWord] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState(timeLimit)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSelectWord = useCallback((word: string) => {
    if (isSubmitting) return

    setSelectedWord(word)
    setIsSubmitting(true)

    // Send selection to server
    socket.emit(GameEvent.WORD_SELECT, {
      roomId,
      word,
    })
  }, [roomId, isSubmitting])

  // Countdown timer
  useEffect(() => {
    if (timeLeft <= 0) {
      // Auto-select random word if time runs out
      handleSelectWord(words[Math.floor(Math.random() * words.length)])
      return
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1)
    }, 1000)

    return () => clearInterval(timer)
  }, [timeLeft, words, handleSelectWord])

  const getTimeColor = () => {
    if (timeLeft > 10) return 'text-success'
    if (timeLeft > 5) return 'text-yellow-500'
    return 'text-destructive'
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          transition={{ type: 'spring', bounce: 0.3 }}
          className="relative w-full max-w-2xl mx-4"
        >
          {/* Decorative elements */}
          <div className="absolute -top-6 left-1/2 -translate-x-1/2">
            <motion.div
              animate={{
                rotate: [0, 360],
                scale: [1, 1.1, 1],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: 'linear',
              }}
            >
              <Sparkles className="h-12 w-12 text-yellow-500" />
            </motion.div>
          </div>

          <div className="bg-card rounded-2xl shadow-2xl border-2 border-primary/50 overflow-hidden">
            {/* Header */}
            <div className="relative px-6 py-8 bg-gradient-to-r from-purple-500/20 via-pink-500/20 to-blue-500/20 border-b border-border">
              <h2 className="text-3xl font-heading font-bold text-center mb-2">
                Choose Your Word! 🎨
              </h2>
              <p className="text-center text-muted-foreground">
                Pick a word to draw. Others will try to guess it!
              </p>

              {/* Timer */}
              <motion.div
                animate={timeLeft <= 5 ? { scale: [1, 1.1, 1] } : {}}
                transition={{ duration: 0.5, repeat: timeLeft <= 5 ? Infinity : 0 }}
                className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1.5 bg-background/90 rounded-full border border-border"
              >
                <Clock className={cn('h-4 w-4', getTimeColor())} />
                <span className={cn('text-sm font-bold', getTimeColor())}>
                  {timeLeft}s
                </span>
              </motion.div>
            </div>

            {/* Word Options */}
            <div className="p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                      onClick={() => handleSelectWord(word)}
                      className={cn(
                        'w-full h-24 text-xl font-bold relative overflow-hidden',
                        'transition-all duration-200',
                        selectedWord === word && 'ring-4 ring-primary ring-offset-2 ring-offset-background'
                      )}
                    >
                      {/* Difficulty Indicator */}
                      <span
                        className={cn(
                          'absolute top-2 right-2 px-2 py-0.5 text-xs rounded-full',
                          word.length <= 5
                            ? 'bg-success/20 text-success'
                            : word.length <= 8
                            ? 'bg-yellow-500/20 text-yellow-500'
                            : 'bg-destructive/20 text-destructive'
                        )}
                      >
                        {word.length <= 5 ? 'Easy' : word.length <= 8 ? 'Medium' : 'Hard'}
                      </span>

                      {/* Word */}
                      <span className="capitalize">{word}</span>

                      {/* Selection Animation */}
                      {selectedWord === word && (
                        <motion.div
                          layoutId="selection"
                          className="absolute inset-0 bg-primary/10"
                          transition={{ type: 'spring', bounce: 0.2 }}
                        />
                      )}
                    </Button>
                  </motion.div>
                ))}
              </div>

              {/* Help Text */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="mt-6 p-4 bg-muted/50 rounded-lg border border-border"
              >
                <p className="text-sm text-center text-muted-foreground">
                  💡 <strong>Tip:</strong> Choose a word that's fun to draw but not too easy or too
                  hard!
                </p>
              </motion.div>
            </div>

            {/* Progress Bar */}
            <div className="relative h-2 bg-muted overflow-hidden">
              <motion.div
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: timeLimit, ease: 'linear' }}
                className={cn(
                  'h-full',
                  timeLeft > 10
                    ? 'bg-success'
                    : timeLeft > 5
                    ? 'bg-yellow-500'
                    : 'bg-destructive'
                )}
              />
            </div>
          </div>

          {/* Submitting State */}
          <AnimatePresence>
            {isSubmitting && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-2xl"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="flex flex-col items-center gap-3 p-6 bg-card rounded-xl border border-border shadow-xl"
                >
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  >
                    <Sparkles className="h-8 w-8 text-primary" />
                  </motion.div>
                  <p className="text-lg font-semibold">Starting round...</p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

