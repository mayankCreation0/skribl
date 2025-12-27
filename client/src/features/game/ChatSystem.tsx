import React, { useState, useEffect, useRef } from 'react'
import { socket } from '../../services/socket-handler'
import { GameEvent, Message } from '../../types'
import { Button } from '../../components/ui/button'
import { ScrollArea } from '../../components/ui/scroll-area'
import { cn } from '../../utils/utils'
import { Send, MessageCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../../store/gameStore'

interface ChatSystemProps {
  roomId: string
  playerName: string
  className?: string
}

export function ChatSystem({ roomId, playerName, className }: ChatSystemProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isExpanded, setIsExpanded] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { isDrawing } = useGameStore()

  // Auto-scroll to bottom when new message arrives
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  // Listen for messages
  useEffect(() => {
    const handleMessage = (message: Message) => {
      setMessages((prev) => [...prev, message])
    }

    const handleCorrectGuess = (data: { playerName: string; word: string }) => {
      const systemMessage: Message = {
        id: Date.now().toString(),
        playerName: 'System',
        content: `🎉 ${data.playerName} guessed the word!`,
        timestamp: Date.now(),
        isSystem: true,
        isCorrect: true,
      }
      setMessages((prev) => [...prev, systemMessage])
    }

    const handlePlayerJoined = (data: { playerName: string }) => {
      const systemMessage: Message = {
        id: Date.now().toString(),
        playerName: 'System',
        content: `👋 ${data.playerName} joined the game`,
        timestamp: Date.now(),
        isSystem: true,
      }
      setMessages((prev) => [...prev, systemMessage])
    }

    const handlePlayerLeft = (data: { playerName: string }) => {
      const systemMessage: Message = {
        id: Date.now().toString(),
        playerName: 'System',
        content: `👋 ${data.playerName} left the game`,
        timestamp: Date.now(),
        isSystem: true,
      }
      setMessages((prev) => [...prev, systemMessage])
    }

    const handleRoundStart = (data: { drawer: string }) => {
      const systemMessage: Message = {
        id: Date.now().toString(),
        playerName: 'System',
        content: `🎨 ${data.drawer} is now drawing!`,
        timestamp: Date.now(),
        isSystem: true,
      }
      setMessages((prev) => [...prev, systemMessage])
    }

    const handleRoundEnd = (data: { word: string }) => {
      const systemMessage: Message = {
        id: Date.now().toString(),
        playerName: 'System',
        content: `⏰ Time's up! The word was: ${data.word}`,
        timestamp: Date.now(),
        isSystem: true,
      }
      setMessages((prev) => [...prev, systemMessage])
    }

    socket.on(GameEvent.MESSAGE, handleMessage)
    socket.on(GameEvent.CORRECT_GUESS, handleCorrectGuess)
    socket.on(GameEvent.PLAYER_JOINED, handlePlayerJoined)
    socket.on(GameEvent.PLAYER_LEFT, handlePlayerLeft)
    socket.on(GameEvent.ROUND_STARTED, handleRoundStart)
    socket.on(GameEvent.ROUND_ENDED, handleRoundEnd)

    return () => {
      socket.off(GameEvent.MESSAGE, handleMessage)
      socket.off(GameEvent.CORRECT_GUESS, handleCorrectGuess)
      socket.off(GameEvent.PLAYER_JOINED, handlePlayerJoined)
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft)
      socket.off(GameEvent.ROUND_STARTED, handleRoundStart)
      socket.off(GameEvent.ROUND_ENDED, handleRoundEnd)
    }
  }, [])

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedMessage = inputValue.trim()
    if (!trimmedMessage) return

    // Don't allow sending if you're the drawer (to prevent cheating)
    if (isDrawing) {
      const systemMessage: Message = {
        id: Date.now().toString(),
        playerName: 'System',
        content: '🚫 You cannot send messages while drawing!',
        timestamp: Date.now(),
        isSystem: true,
      }
      setMessages((prev) => [...prev, systemMessage])
      setInputValue('')
      return
    }

    // Send message to server
    socket.emit(GameEvent.MESSAGE, {
      roomId,
      content: trimmedMessage,
    })

    setInputValue('')
    inputRef.current?.focus()
  }

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className={cn('flex flex-col bg-card rounded-xl border border-border shadow-lg overflow-hidden', className)}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-purple-500/10 to-pink-500/10 border-b border-border cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
          <h3 className="font-heading font-semibold text-lg">Chat</h3>
          {messages.length > 0 && (
            <span className="px-2 py-0.5 text-xs font-semibold bg-primary text-primary-foreground rounded-full">
              {messages.length}
            </span>
          )}
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation()
            setIsExpanded(!isExpanded)
          }}
        >
          {isExpanded ? '▼' : '▲'}
        </Button>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col"
          >
            {/* Messages */}
            <ScrollArea className="flex-1 h-[400px] p-4">
              <div ref={scrollRef} className="space-y-2">
                <AnimatePresence mode="popLayout">
                  {messages.map((message) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.2 }}
                      className={cn(
                        'p-3 rounded-lg',
                        message.isSystem
                          ? 'bg-accent/50 border border-border text-center'
                          : message.isCorrect
                          ? 'bg-success/20 border border-success'
                          : message.isClose
                          ? 'bg-yellow-500/20 border border-yellow-500'
                          : 'bg-muted'
                      )}
                    >
                      {message.isSystem ? (
                        <p className="text-sm text-muted-foreground font-medium">
                          {message.content}
                        </p>
                      ) : (
                        <>
                          <div className="flex items-baseline justify-between gap-2 mb-1">
                            <span
                              className={cn(
                                'font-semibold text-sm',
                                message.playerName === playerName
                                  ? 'text-primary'
                                  : 'text-foreground'
                              )}
                            >
                              {message.playerName}
                              {message.playerName === playerName && ' (You)'}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatTime(message.timestamp)}
                            </span>
                          </div>
                          <p className="text-sm break-words">{message.content}</p>
                        </>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>

                {messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center py-12">
                    <MessageCircle className="h-12 w-12 text-muted-foreground/50 mb-3" />
                    <p className="text-muted-foreground font-medium">No messages yet</p>
                    <p className="text-sm text-muted-foreground/75 mt-1">
                      Be the first to say something!
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Input */}
            <form
              onSubmit={handleSendMessage}
              className="flex items-center gap-2 p-3 border-t border-border bg-background/50"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={
                  isDrawing
                    ? "You can't chat while drawing"
                    : 'Type your guess or message...'
                }
                disabled={isDrawing}
                className={cn(
                  'flex-1 px-4 py-2 bg-background border border-input rounded-lg',
                  'text-sm placeholder:text-muted-foreground',
                  'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                  'transition-all'
                )}
                maxLength={100}
              />
              <Button
                type="submit"
                size="icon"
                disabled={!inputValue.trim() || isDrawing}
                className="shrink-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

