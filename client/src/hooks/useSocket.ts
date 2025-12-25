import { useEffect } from 'react'
import { useSocketStore } from '@/store/socketStore'
import socketService from '@/services/socket'

export function useSocket() {
  const { status, error, latency, reconnectAttempts } = useSocketStore()

  useEffect(() => {
    // Connect on mount
    socketService.connect()

    // Cleanup on unmount
    return () => {
      socketService.disconnect()
    }
  }, [])

  return {
    socket: socketService,
    status,
    error,
    latency,
    reconnectAttempts,
    isConnected: status === 'connected',
    isConnecting: status === 'connecting',
    isReconnecting: status === 'reconnecting',
    hasError: status === 'error',
  }
}

