import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import socketService from '@/services/socket'
import { GameEvent } from '@/types'
import { cn } from '@/utils/utils'
import { useIsMobile } from '@/hooks/useResponsive'
import {
  Settings,
  X,
  Clock,
  Users,
  Zap,
  BookOpen,
  Eye,
  EyeOff,
  Info,
} from 'lucide-react'

interface GameSettingsPanelProps {
  roomId: string
  isHost: boolean
  onClose: () => void
  className?: string
  initialSettings?: {
    rounds?: number
    drawTime?: number
    maxPlayers?: number
    language?: string
    hints?: boolean
    customWords?: string[]
    onlyCustomWords?: boolean
  }
}

interface GameSettings {
  rounds: number
  drawTime: number
  maxPlayers: number
  language: string
  wordCount: number
  hints: boolean
  showWordLength: boolean
  customWords: string
  onlyCustomWords: boolean
}

const ROUND_OPTIONS = [3, 5, 8, 10, 15]
const TIME_OPTIONS = [30, 45, 60, 90, 120]
const PLAYER_OPTIONS = [4, 6, 8, 10, 12, 16, 20]
const WORD_COUNT_OPTIONS = [1, 2, 3, 4, 5]
const LANGUAGE_OPTIONS = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ru', name: 'Russian' },
  { code: 'tr', name: 'Turkish' },
  { code: 'zh', name: 'Chinese' },
]

export function GameSettingsPanel({ roomId, isHost, onClose, className, initialSettings }: GameSettingsPanelProps) {
  const isMobile = useIsMobile()
  const [settings, setSettings] = useState<GameSettings>({
    rounds: initialSettings?.rounds || 5,
    drawTime: initialSettings?.drawTime || 60,
    maxPlayers: initialSettings?.maxPlayers || 8,
    language: initialSettings?.language || 'en',
    wordCount: 3,
    hints: initialSettings?.hints !== undefined ? initialSettings.hints : true,
    showWordLength: true,
    customWords: initialSettings?.customWords?.join(', ') || '',
    onlyCustomWords: initialSettings?.onlyCustomWords || false,
  })
  const [hasChanges, setHasChanges] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const updateSetting = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
    setHasChanges(true)
  }

  const handleSave = async () => {
    if (!isHost) return

    setIsSaving(true)

    // Parse custom words from comma-separated string
    const customWordsArray = settings.customWords
      .split(',')
      .map((w) => w.trim())
      .filter((w) => w.length > 0)

    // Send individual setting changes to the server using the existing CHANGE_SETTIING event
    socketService.connect()
    socketService.emit(GameEvent.CHANGE_SETTIING, 'rounds', settings.rounds)
    socketService.emit(GameEvent.CHANGE_SETTIING, 'drawTime', settings.drawTime)
    socketService.emit(GameEvent.CHANGE_SETTIING, 'players', settings.maxPlayers)
    socketService.emit(GameEvent.CHANGE_SETTIING, 'language', settings.language)
    socketService.emit(GameEvent.CHANGE_SETTIING, 'wordCount', settings.wordCount)
    socketService.emit(GameEvent.CHANGE_SETTIING, 'hints', settings.hints ? 1 : 0)
    socketService.emit(GameEvent.CHANGE_SETTIING, 'customWords', customWordsArray)
    socketService.emit(GameEvent.CHANGE_SETTIING, 'onlyCustomWords', settings.onlyCustomWords)

    // Simulate save delay
    await new Promise((resolve) => setTimeout(resolve, 500))

    setIsSaving(false)
    setHasChanges(false)
    onClose()
  }

  const handleReset = () => {
    setSettings({
      rounds: 5,
      drawTime: 60,
      maxPlayers: 8,
      language: 'en',
      wordCount: 3,
      hints: true,
      showWordLength: true,
      customWords: '',
      onlyCustomWords: false,
    })
    setHasChanges(true)
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 md:p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', bounce: 0.3 }}
          className={cn('relative w-full max-w-2xl bg-card rounded-2xl shadow-2xl border border-border overflow-hidden', className)}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-2 py-1.5 md:px-6 md:py-4 bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-b border-border">
            <div className="flex items-center gap-1.5 md:gap-3">
              <Settings className="h-3.5 w-3.5 md:h-6 md:w-6 text-primary" />
              <div>
                <h2 className="text-sm md:text-lg lg:text-xl font-heading font-bold">Game Settings</h2>
                <p className="text-[10px] md:text-xs lg:text-sm text-muted-foreground">
                  {isHost ? 'Configure your game' : 'View game settings'}
                </p>
              </div>
            </div>
            <Button size="icon" variant="ghost" onClick={onClose} className="h-6 w-6 md:h-10 md:w-10">
              <X className="h-3.5 w-3.5 md:h-5 md:w-5" />
            </Button>
          </div>

          {/* Content */}
          <div className="max-h-[60vh] overflow-y-auto">
            <div className="p-2 space-y-2 md:p-6 md:space-y-6">
              {/* Game Duration */}
              <div className="space-y-1.5 md:space-y-3">
                <div className="flex items-center gap-1 md:gap-2">
                  <Zap className="h-3.5 w-3.5 md:h-5 md:w-5 text-yellow-500" />
                  <h3 className="text-xs md:text-sm lg:text-base font-semibold">Number of Rounds</h3>
                </div>
                <div className="grid grid-cols-5 gap-1 md:gap-2">
                  {ROUND_OPTIONS.map((rounds) => (
                    <Button
                      key={rounds}
                      size={isMobile ? "sm" : "lg"}
                      variant={settings.rounds === rounds ? 'default' : 'outline'}
                      disabled={!isHost}
                      onClick={() => updateSetting('rounds', rounds)}
                      className="text-[10px] md:text-sm lg:text-base font-bold py-1 md:py-2"
                    >
                      {rounds}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Draw Time */}
              <div className="space-y-1.5 md:space-y-3">
                <div className="flex items-center gap-1 md:gap-2">
                  <Clock className="h-3.5 w-3.5 md:h-5 md:w-5 text-blue-500" />
                  <h3 className="text-xs md:text-sm lg:text-base font-semibold">Draw Time (seconds)</h3>
                </div>
                <div className="grid grid-cols-5 gap-1 md:gap-2">
                  {TIME_OPTIONS.map((time) => (
                    <Button
                      key={time}
                      size={isMobile ? "sm" : "lg"}
                      variant={settings.drawTime === time ? 'default' : 'outline'}
                      disabled={!isHost}
                      onClick={() => updateSetting('drawTime', time)}
                      className="text-[10px] md:text-sm lg:text-base font-bold py-1 md:py-2"
                    >
                      {time}s
                    </Button>
                  ))}
                </div>
              </div>

              {/* Max Players */}
              <div className="space-y-1.5 md:space-y-3">
                <div className="flex items-center gap-1 md:gap-2">
                  <Users className="h-3.5 w-3.5 md:h-5 md:w-5 text-green-500" />
                  <h3 className="text-xs md:text-sm lg:text-base font-semibold">Maximum Players</h3>
                </div>
                <div className="grid grid-cols-7 gap-1 md:gap-2">
                  {PLAYER_OPTIONS.map((max) => (
                    <Button
                      key={max}
                      size={isMobile ? "sm" : "lg"}
                      variant={settings.maxPlayers === max ? 'default' : 'outline'}
                      disabled={!isHost}
                      onClick={() => updateSetting('maxPlayers', max)}
                      className="text-[10px] md:text-sm lg:text-base font-bold py-1 md:py-2"
                    >
                      {max}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Language */}
              <div className="space-y-1.5 md:space-y-3">
                <div className="flex items-center gap-1 md:gap-2">
                  <BookOpen className="h-3.5 w-3.5 md:h-5 md:w-5 text-purple-500" />
                  <h3 className="text-xs md:text-sm lg:text-base font-semibold">Word Language</h3>
                </div>
                <div className="grid grid-cols-3 gap-1 md:gap-2">
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <Button
                      key={lang.code}
                      size={isMobile ? "sm" : "default"}
                      variant={settings.language === lang.code ? 'default' : 'outline'}
                      disabled={!isHost}
                      onClick={() => updateSetting('language', lang.code)}
                      className="text-[10px] md:text-xs lg:text-sm py-1 md:py-2"
                    >
                      {lang.name}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Word Count */}
              <div className="space-y-1.5 md:space-y-3">
                <div className="flex items-center gap-1 md:gap-2">
                  <Zap className="h-3.5 w-3.5 md:h-5 md:w-5 text-orange-500" />
                  <h3 className="text-xs md:text-sm lg:text-base font-semibold">Word Choices</h3>
                </div>
                <div className="grid grid-cols-5 gap-1 md:gap-2">
                  {WORD_COUNT_OPTIONS.map((count) => (
                    <Button
                      key={count}
                      size={isMobile ? "sm" : "lg"}
                      variant={settings.wordCount === count ? 'default' : 'outline'}
                      disabled={!isHost}
                      onClick={() => updateSetting('wordCount', count)}
                      className="text-[10px] md:text-sm lg:text-base font-bold py-1 md:py-2"
                    >
                      {count}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Custom Words Section */}
              <div className="space-y-1.5 md:space-y-3">
                <div className="flex items-center gap-1 md:gap-2">
                  <BookOpen className="h-3.5 w-3.5 md:h-5 md:w-5 text-indigo-500" />
                  <h3 className="text-xs md:text-sm lg:text-base font-semibold">Custom Words</h3>
                </div>
                <textarea
                  value={settings.customWords}
                  onChange={(e) => updateSetting('customWords', e.target.value)}
                  disabled={!isHost}
                  placeholder="Enter custom words separated by commas (e.g., apple, banana, orange)"
                  maxLength={2000}
                  rows={3}
                  className={cn(
                    "w-full p-2 md:p-3 rounded-lg border resize-none transition-all text-xs md:text-xs lg:text-sm",
                    "bg-background text-foreground placeholder:text-muted-foreground",
                    "focus:outline-none focus:ring-2 focus:ring-primary",
                    isHost ? "border-border hover:border-primary/50" : "border-border opacity-60 cursor-not-allowed"
                  )}
                />
                <p className="text-[10px] md:text-[10px] lg:text-xs text-muted-foreground">
                  Maximum 2000 characters. Words will be added to the game pool.
                </p>
              </div>

              {/* Toggle Options */}
              <div className="space-y-1.5 md:space-y-3">
                <h3 className="text-xs md:text-sm lg:text-base font-semibold">Game Options</h3>
                <div className="space-y-1.5 md:space-y-2">
                  {/* Hints */}
                  <button
                    disabled={!isHost}
                    onClick={() => updateSetting('hints', !settings.hints)}
                    className={cn(
                      'w-full flex items-center justify-between p-2 md:p-4 rounded-lg border transition-all',
                      settings.hints
                        ? 'bg-primary/10 border-primary'
                        : 'bg-muted border-border',
                      isHost && 'hover:bg-accent cursor-pointer',
                      !isHost && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    <div className="flex items-center gap-2 md:gap-3">
                      {settings.hints ? (
                        <Eye className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                      ) : (
                        <EyeOff className="h-4 w-4 md:h-5 md:w-5 text-muted-foreground" />
                      )}
                      <div className="text-left">
                        <p className="text-xs md:text-sm lg:text-sm font-semibold">Show Hints</p>
                        <p className="text-[10px] md:text-xs lg:text-sm text-muted-foreground">
                          Reveal letters over time
                        </p>
                      </div>
                    </div>
                    <div
                      className={cn(
                        'w-10 h-5 md:w-12 md:h-6 rounded-full transition-all',
                        settings.hints ? 'bg-primary' : 'bg-muted'
                      )}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 md:w-5 md:h-5 bg-white rounded-full shadow-md m-0.5"
                        animate={{ x: settings.hints ? (isMobile ? 20 : 24) : 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  </button>

                  {/* Word Length */}
                  <button
                    disabled={!isHost}
                    onClick={() => updateSetting('showWordLength', !settings.showWordLength)}
                    className={cn(
                      'w-full flex items-center justify-between p-2 md:p-4 rounded-lg border transition-all',
                      settings.showWordLength
                        ? 'bg-primary/10 border-primary'
                        : 'bg-muted border-border',
                      isHost && 'hover:bg-accent cursor-pointer',
                      !isHost && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    <div className="flex items-center gap-2 md:gap-3">
                      <BookOpen className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                      <div className="text-left">
                        <p className="text-xs md:text-sm lg:text-sm font-semibold">Show Word Length</p>
                        <p className="text-[10px] md:text-xs lg:text-sm text-muted-foreground">
                          Display underscores for letters
                        </p>
                      </div>
                    </div>
                    <div
                      className={cn(
                        'w-10 h-5 md:w-12 md:h-6 rounded-full transition-all',
                        settings.showWordLength ? 'bg-primary' : 'bg-muted'
                      )}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 md:w-5 md:h-5 bg-white rounded-full shadow-md m-0.5"
                        animate={{ x: settings.showWordLength ? (isMobile ? 20 : 24) : 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  </button>

                  {/* Only Custom Words */}
                  <button
                    disabled={!isHost}
                    onClick={() => updateSetting('onlyCustomWords', !settings.onlyCustomWords)}
                    className={cn(
                      'w-full flex items-center justify-between p-2 md:p-4 rounded-lg border transition-all',
                      settings.onlyCustomWords
                        ? 'bg-primary/10 border-primary'
                        : 'bg-muted border-border',
                      isHost && 'hover:bg-accent cursor-pointer',
                      !isHost && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    <div className="flex items-center gap-2 md:gap-3">
                      <BookOpen className={cn(
                        "h-4 w-4 md:h-5 md:w-5",
                        settings.onlyCustomWords ? "text-primary" : "text-muted-foreground"
                      )} />
                      <div className="text-left">
                        <p className="text-xs md:text-sm lg:text-sm font-semibold">Only Custom Words</p>
                        <p className="text-[10px] md:text-xs lg:text-sm text-muted-foreground">
                          Use only your custom words
                        </p>
                      </div>
                    </div>
                    <div
                      className={cn(
                        'w-10 h-5 md:w-12 md:h-6 rounded-full transition-all',
                        settings.onlyCustomWords ? 'bg-primary' : 'bg-muted'
                      )}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 md:w-5 md:h-5 bg-white rounded-full shadow-md m-0.5"
                        animate={{ x: settings.onlyCustomWords ? (isMobile ? 20 : 24) : 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  </button>
                </div>
              </div>

              {!isHost && (
                <div className="p-2 md:p-4 bg-yellow-500/10 border border-yellow-500/50 rounded-lg">
                  <p className="text-[10px] md:text-xs lg:text-sm text-center text-yellow-700 dark:text-yellow-300">
                    ℹ️ Only the host can change settings
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          {isHost && (
            <div className="flex items-center justify-between gap-1.5 md:gap-3 px-2 py-2 md:px-6 md:py-4 bg-muted/50 border-t border-border">
              <Button variant="outline" onClick={handleReset} disabled={isSaving} size={isMobile ? "sm" : "default"} className="text-xs md:text-xs lg:text-sm px-2 md:px-4">
                Reset to Default
              </Button>
              <div className="flex items-center gap-1 md:gap-2">
                <Button variant="outline" onClick={onClose} disabled={isSaving} size={isMobile ? "sm" : "default"} className="text-xs md:text-xs lg:text-sm px-2 md:px-4">
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={!hasChanges || isSaving}
                  size={isMobile ? "sm" : "default"}
                  className="text-xs md:text-xs lg:text-sm px-2 md:px-4 min-w-[70px] md:min-w-[100px]"
                >
                  {isSaving ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    >
                      <Settings className="h-3 w-3 md:h-4 md:w-4" />
                    </motion.div>
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

