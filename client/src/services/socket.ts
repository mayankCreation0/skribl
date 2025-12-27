import { io, Socket } from 'socket.io-client'
import { useSocketStore } from '@/store/socketStore'
import { toast } from '@/hooks/use-toast'

class SocketService {
  private socket: Socket | null = null
  private reconnectTimer: NodeJS.Timeout | null = null
  private pingInterval: NodeJS.Timeout | null = null
  private messageQueue: Array<{ event: string; data: unknown }> = []
  private readonly MAX_RECONNECT_ATTEMPTS = 5
  private readonly RECONNECT_DELAY = 2000
  private readonly PING_INTERVAL = 5000

  constructor() {
    this.initialize()
  }

  private initialize() {
    const serverUrl = import.meta.env.VITE_SERVER_URL || 'http://localhost:8000'
    
    this.socket = io(serverUrl, {
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: this.RECONNECT_DELAY,
      reconnectionAttempts: this.MAX_RECONNECT_ATTEMPTS,
      timeout: 10000,
      transports: ['websocket', 'polling'],
    })

    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    if (!this.socket) return

    // Connection events
    this.socket.on('connect', () => {
      console.log('✅ Socket connected:', this.socket?.id)
      useSocketStore.getState().setStatus('connected')
      useSocketStore.getState().setError(null)
      useSocketStore.getState().resetReconnectAttempts()
      useSocketStore.getState().setLastConnectedAt(Date.now())
      
      this.startPing()
      this.flushMessageQueue()
      
      toast({
        title: '🎮 Connected',
        description: 'Ready to play!',
        variant: 'default',
      })
    })

    this.socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason)
      useSocketStore.getState().setStatus('disconnected')
      this.stopPing()
      
      if (reason === 'io server disconnect') {
        // Server disconnected the socket, need to reconnect manually
        this.reconnect()
      }
    })

    this.socket.on('connect_error', (error) => {
      console.error('Connection error:', error)
      useSocketStore.getState().setStatus('error')
      useSocketStore.getState().setError(error.message)
      useSocketStore.getState().incrementReconnectAttempts()
      
      const attempts = useSocketStore.getState().reconnectAttempts
      if (attempts >= this.MAX_RECONNECT_ATTEMPTS) {
        toast({
          title: '❌ Connection Failed',
          description: 'Unable to connect to server. Please check your internet.',
          variant: 'destructive',
        })
      }
    })

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log(`🔄 Reconnection attempt ${attemptNumber}`)
      useSocketStore.getState().setStatus('reconnecting')
    })

    this.socket.on('reconnect', (attemptNumber) => {
      console.log(`✅ Reconnected after ${attemptNumber} attempts`)
      toast({
        title: '🔄 Reconnected',
        description: 'Back online!',
        variant: 'default',
      })
    })

    this.socket.on('reconnect_failed', () => {
      console.error('❌ Reconnection failed')
      useSocketStore.getState().setStatus('error')
      toast({
        title: '❌ Reconnection Failed',
        description: 'Could not reconnect. Please refresh the page.',
        variant: 'destructive',
      })
    })

    // Error handling
    this.socket.on('error', (error: unknown) => {
      console.error('Socket error:', error)
      toast({
        title: 'Error',
        description: (error as Error).message || 'An error occurred',
        variant: 'destructive',
      })
    })

    // Pong response for latency
    this.socket.on('pong', (latency: number) => {
      useSocketStore.getState().setLatency(latency)
    })
  }

  private startPing() {
    this.pingInterval = setInterval(() => {
      if (this.socket?.connected) {
        const start = Date.now()
        this.socket.emit('ping', () => {
          const latency = Date.now() - start
          useSocketStore.getState().setLatency(latency)
        })
      }
    }, this.PING_INTERVAL)
  }

  private stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval)
      this.pingInterval = null
    }
  }

  private flushMessageQueue() {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift()
      if (message) {
        this.emit(message.event, message.data)
      }
    }
  }

  connect() {
    if (this.socket && !this.socket.connected) {
      useSocketStore.getState().setStatus('connecting')
      this.socket.connect()
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.stopPing()
    }
  }

  reconnect() {
    this.disconnect()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
    }
    
    this.reconnectTimer = setTimeout(() => {
      this.connect()
    }, this.RECONNECT_DELAY)
  }

  emit(event: string, data?: unknown) {
    if (this.socket?.connected) {
      this.socket.emit(event, data)
    } else {
      // Queue message for later
      this.messageQueue.push({ event, data })
      console.warn(`Socket not connected. Message queued:`, event)
    }
  }

  on(event: string, callback: (...args: unknown[]) => void) {
    this.socket?.on(event, callback)
  }

  off(event: string, callback?: (...args: unknown[]) => void) {
    this.socket?.off(event, callback)
  }

  once(event: string, callback: (...args: unknown[]) => void) {
    this.socket?.once(event, callback)
  }

  get id(): string | undefined {
    return this.socket?.id
  }

  get connected(): boolean {
    return this.socket?.connected || false
  }

  getSocket(): Socket | null {
    return this.socket
  }
}

// Export singleton instance
export const socketService = new SocketService()
export default socketService

