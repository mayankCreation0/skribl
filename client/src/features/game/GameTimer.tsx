import React, { useEffect, useState } from 'react'
import { useGameStore } from '@/store/gameStore'
import { Progress } from '@/components/ui/progress'
import { Card } from '@/components/layout/Layout'
import { Clock, Zap } from 'lucide-react'
import { cn, formatTime } from '@/utils/utils'
import { motion } from 'framer-motion'

interface GameTimerProps {
  totalTime: number
  onTimeUp?: () => void
}

export function GameTimer({ totalTime, onTimeUp }: GameTimerProps) {
  const { room } = useGameStore()
  const [timeLeft, setTimeLeft] = useState(totalTime)
  const [isUrgent, setIsUrgent] = useState(false)

  useEffect(() => {
    setTimeLeft(totalTime)
  }, [totalTime])

  useEffect(() => {
    if (timeLeft <= 0) {
      onTimeUp?.()
      return
    }

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        const newTime = Math.max(0, prev - 1)
        
        // Mark as urgent when 10 seconds or less
        setIsUrgent(newTime <= 10)
        
        if (newTime === 0) {
          onTimeUp?.()
        }
        
        return newTime
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [timeLeft, onTimeUp])

  const percentage = (timeLeft / totalTime) * 100

  return (
    <Card className={cn(
      "transition-all",
      isUrgent && "border-destructive animate-pulse-glow"
    )}>
      <div className="flex items-center gap-4">
        {/* Icon */}
        <motion.div
          animate={isUrgent ? { scale: [1, 1.2, 1] } : {}}
          transition={{ repeat: Infinity, duration: 1 }}
          className={cn(
            "h-12 w-12 rounded-full flex items-center justify-center",
            isUrgent ? "bg-destructive/20" : "bg-primary/20"
          )}
        >
          {isUrgent ? (
            <Zap className={cn("h-6 w-6", "text-destructive")} />
          ) : (
            <Clock className={cn("h-6 w-6", "text-primary")} />
          )}
        </motion.div>

        {/* Time Display */}
        <div className="flex-1">
          <div className="flex items-baseline gap-2 mb-1">
            <span className={cn(
              "text-3xl font-heading font-bold tabular-nums",
              isUrgent && "text-destructive"
            )}>
              {formatTime(timeLeft)}
            </span>
            <span className="text-sm text-muted-foreground">
              / {formatTime(totalTime)}
            </span>
          </div>

          {/* Progress Bar */}
          <Progress
            value={percentage}
            className={cn(
              "h-2",
              isUrgent && "[&>*]:bg-destructive"
            )}
          />
        </div>

        {/* Round Info */}
        {room && (
          <div className="text-right">
            <div className="text-sm font-medium">Round</div>
            <div className="text-2xl font-heading font-bold">
              {room.gameState.currentRound}
              <span className="text-muted-foreground">
                /{room.settings.rounds}
              </span>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}

// Compact timer for mobile/overlay
export function CompactTimer({ totalTime }: { totalTime: number }) {
  const [timeLeft, setTimeLeft] = useState(totalTime)
  const isUrgent = timeLeft <= 10

  useEffect(() => {
    setTimeLeft(totalTime)
  }, [totalTime])

  useEffect(() => {
    if (timeLeft <= 0) return

    const interval = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1))
    }, 1000)

    return () => clearInterval(interval)
  }, [timeLeft])

  const percentage = (timeLeft / totalTime) * 100

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass">
      <Clock className={cn(
        "h-4 w-4",
        isUrgent && "text-destructive"
      )} />
      <span className={cn(
        "font-heading font-bold tabular-nums",
        isUrgent && "text-destructive"
      )}>
        {formatTime(timeLeft)}
      </span>
      <div className="w-12 h-1 bg-muted rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full transition-all",
            isUrgent ? "bg-destructive" : "bg-primary"
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

