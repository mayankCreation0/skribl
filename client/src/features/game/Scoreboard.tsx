import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trophy, Crown, Medal, TrendingUp, TrendingDown, Pencil } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/utils/utils'
import { useGameStore } from '@/store/gameStore'

interface ScoreboardProps {
  className?: string
  compact?: boolean
}

export function Scoreboard({ className, compact = false }: ScoreboardProps) {
  const { players, currentDrawer } = useGameStore()

  // Sort players by score (descending)
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score)

  // Get rank medal/icon
  const getRankIcon = (index: number, isDrawing: boolean) => {
    if (isDrawing) {
      return <Pencil className="h-5 w-5 text-primary" />
    }
    switch (index) {
      case 0:
        return <Crown className="h-5 w-5 text-yellow-500" />
      case 1:
        return <Medal className="h-5 w-5 text-gray-400" />
      case 2:
        return <Medal className="h-5 w-5 text-amber-700" />
      default:
        return <span className="text-sm font-bold text-muted-foreground">#{index + 1}</span>
    }
  }

  // Get rank color
  const getRankColor = (index: number) => {
    switch (index) {
      case 0:
        return 'from-yellow-500/20 to-amber-500/20 border-yellow-500/50'
      case 1:
        return 'from-gray-400/20 to-gray-500/20 border-gray-400/50'
      case 2:
        return 'from-amber-700/20 to-amber-800/20 border-amber-700/50'
      default:
        return 'from-muted/50 to-muted/20 border-border'
    }
  }

  if (compact) {
    return (
      <div className={cn('flex items-center gap-2 px-3 py-2 bg-card rounded-lg border border-border', className)}>
        <Trophy className="h-4 w-4 text-yellow-500" />
        <div className="flex items-center gap-3">
          {sortedPlayers.slice(0, 3).map((player, index) => {
            const isDrawing = currentDrawer === player.id
            return (
              <div key={player.id} className="flex items-center gap-1">
                {getRankIcon(index, isDrawing)}
                <span className="text-sm font-semibold">{player.name}</span>
                <span className="text-xs text-muted-foreground">({player.score})</span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col bg-card rounded-xl border border-border shadow-lg overflow-hidden', className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-yellow-500/10 to-amber-500/10 border-b border-border">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-yellow-500" />
          <h3 className="font-heading font-semibold text-lg">Leaderboard</h3>
        </div>
        <span className="text-sm text-muted-foreground">{players.length} players</span>
      </div>

      {/* Players List */}
      <ScrollArea className="flex-1 max-h-[500px]">
        <div className="p-3 space-y-2">
          <AnimatePresence mode="popLayout">
            {sortedPlayers.map((player, index) => {
              const isDrawing = currentDrawer === player.id
              const prevRank = player.prevRank ?? index
              const rankChange = prevRank - index

              return (
                <motion.div
                  key={player.id}
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{
                    layout: { duration: 0.3, type: 'spring', bounce: 0.3 },
                    opacity: { duration: 0.2 },
                  }}
                  className={cn(
                    'relative flex items-center gap-3 p-3 rounded-lg border bg-gradient-to-r transition-all',
                    getRankColor(index),
                    isDrawing && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
                    'hover:shadow-md'
                  )}
                >
                  {/* Rank */}
                  <div className="flex items-center justify-center w-8 shrink-0">
                    {getRankIcon(index, isDrawing)}
                  </div>

                  {/* Avatar */}
                  <Avatar className={cn('h-10 w-10 ring-2', isDrawing ? 'ring-primary' : 'ring-border')}>
                    <AvatarFallback className="font-bold text-sm bg-gradient-to-br from-purple-500 to-pink-500 text-white">
                      {player.name.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  {/* Player Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm truncate">
                        {player.name}
                        {isDrawing && (
                          <span className="ml-2 text-xs px-2 py-0.5 bg-primary text-primary-foreground rounded-full">
                            Drawing
                          </span>
                        )}
                      </p>
                      {rankChange !== 0 && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className={cn(
                            'flex items-center gap-0.5 text-xs font-semibold',
                            rankChange > 0 ? 'text-success' : 'text-destructive'
                          )}
                        >
                          {rankChange > 0 ? (
                            <>
                              <TrendingUp className="h-3 w-3" />
                              <span>+{rankChange}</span>
                            </>
                          ) : (
                            <>
                              <TrendingDown className="h-3 w-3" />
                              <span>{rankChange}</span>
                            </>
                          )}
                        </motion.div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {player.guessedCorrectly && '✅ Guessed correctly!'}
                    </p>
                  </div>

                  {/* Score */}
                  <div className="flex flex-col items-end shrink-0">
                    <motion.div
                      key={player.score}
                      initial={{ scale: 1.2, color: '#22c55e' }}
                      animate={{ scale: 1, color: 'inherit' }}
                      transition={{ duration: 0.3 }}
                      className="text-lg font-bold"
                    >
                      {player.score}
                    </motion.div>
                    <span className="text-xs text-muted-foreground">points</span>
                  </div>

                  {/* Drawing Indicator */}
                  {isDrawing && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="absolute inset-0 bg-primary/5 rounded-lg pointer-events-none"
                    />
                  )}
                </motion.div>
              )
            })}
          </AnimatePresence>

          {players.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Trophy className="h-12 w-12 text-muted-foreground/50 mb-3" />
              <p className="text-muted-foreground font-medium">No players yet</p>
              <p className="text-sm text-muted-foreground/75 mt-1">
                Waiting for players to join...
              </p>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Footer Stats */}
      {players.length > 0 && (
        <div className="px-4 py-2 bg-muted/50 border-t border-border">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Total Score: {players.reduce((sum, p) => sum + p.score, 0)}
            </span>
            <span>
              Avg: {Math.round(players.reduce((sum, p) => sum + p.score, 0) / players.length)}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

