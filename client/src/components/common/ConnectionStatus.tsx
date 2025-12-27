import React from 'react'
import { useSocketStore } from '@/store/socketStore'
import { Wifi, WifiOff, Loader2 } from 'lucide-react'
import { cn } from '@/utils/utils'
import { motion, AnimatePresence } from 'framer-motion'

export function ConnectionStatus() {
  const { status, latency, error } = useSocketStore()

  const getStatusColor = () => {
    switch (status) {
      case 'connected':
        return 'bg-success'
      case 'connecting':
      case 'reconnecting':
        return 'bg-yellow-500'
      case 'disconnected':
      case 'error':
        return 'bg-destructive'
      default:
        return 'bg-muted'
    }
  }

  const getStatusText = () => {
    switch (status) {
      case 'connected':
        return `Connected${latency > 0 ? ` • ${latency}ms` : ''}`
      case 'connecting':
        return 'Connecting...'
      case 'reconnecting':
        return 'Reconnecting...'
      case 'disconnected':
        return 'Disconnected'
      case 'error':
        return error || 'Connection Error'
      default:
        return 'Unknown'
    }
  }

  const getIcon = () => {
    switch (status) {
      case 'connected':
        return <Wifi className="h-4 w-4" />
      case 'connecting':
      case 'reconnecting':
        return <Loader2 className="h-4 w-4 animate-spin" />
      case 'disconnected':
      case 'error':
        return <WifiOff className="h-4 w-4" />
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
  const { status, latency } = useSocketStore()

  const getStatusColor = () => {
    switch (status) {
      case 'connected':
        return 'bg-success'
      case 'connecting':
      case 'reconnecting':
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
      {status === 'connected' && latency > 0 && (
        <span>{latency}ms</span>
      )}
    </div>
  )
}

