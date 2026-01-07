import React, { useState, useEffect } from 'react'
import { Wifi, WifiOff, Loader2 } from 'lucide-react'
import { cn } from '@/utils/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { socket } from '@/services/socket'

export function ConnectionStatus() {
  const [status, setStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting')

  useEffect(() => {
    const handleConnect = () => setStatus('connected')
    const handleDisconnect = () => setStatus('disconnected')
    
    // Set initial status
    if (socket.connected) {
      setStatus('connected')
    } else {
      setStatus('connecting')
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
    }
  }, [])

  const getStatusColor = () => {
    switch (status) {
      case 'connected':
        return 'bg-success'
      case 'connecting':
        return 'bg-yellow-500'
      case 'disconnected':
        return 'bg-destructive'
      default:
        return 'bg-muted'
    }
  }

  const getStatusText = () => {
    switch (status) {
      case 'connected':
        return 'Connected'
      case 'connecting':
        return 'Connecting...'
      case 'disconnected':
        return 'Disconnected'
      default:
        return 'Unknown'
    }
  }

  const getIcon = () => {
    switch (status) {
      case 'connected':
        return <Wifi className="h-5 w-5" />
      case 'connecting':
        return <Loader2 className="h-5 w-5 animate-spin" />
      case 'disconnected':
        return <WifiOff className="h-5 w-5" />
      default:
        return null
    }
  }

  return (
    <AnimatePresence>
      {status !== 'connected' && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50"
        >
          <div className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-full",
            "glass shadow-lg border",
            "text-sm font-medium text-foreground"
          )}>
            <div className={cn(
              "h-2 w-2 rounded-full",
              getStatusColor(),
              "animate-pulse"
            )} />
            {getIcon()}
            <span>{getStatusText()}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// Mini status indicator for header
export function ConnectionIndicator() {
  const [status, setStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting')

  useEffect(() => {
    const handleConnect = () => setStatus('connected')
    const handleDisconnect = () => setStatus('disconnected')
    
    if (socket.connected) {
      setStatus('connected')
    } else {
      setStatus('connecting')
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
    }
  }, [])

  const getStatusColor = () => {
    switch (status) {
      case 'connected':
        return 'bg-success'
      case 'connecting':
        return 'bg-yellow-500'
      default:
        return 'bg-destructive'
    }
  }

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <div className={cn(
        "h-2 w-2 rounded-full",
        getStatusColor(),
        status === 'connected' ? 'animate-pulse' : ''
      )} />
    </div>
  )
}

