import { io, Socket } from 'socket.io-client'
import { getPlayerToken } from '../utils/playerStorage'
import { toast } from '../hooks/use-toast'

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:8000'

/**
 * Centralized Socket.IO client with connection management
 * Handles authentication, reconnection, and error recovery
 */
class SocketService {
  private socket: Socket | null = null
  private reconnectTimer: NodeJS.Timeout | null = null
  private messageQueue: Array<{ event: string; args: unknown[] }> = []
  private readonly MAX_RECONNECT_ATTEMPTS = 5
  private readonly RECONNECT_DELAY = 2000
  private isInitialized = false
  private isOnline = navigator.onLine
  private networkListenersSetup = false
  private timeSyncTimer: NodeJS.Timeout | null = null
  private serverTimeOffsetMs = 0
  private bestRttMs: number | null = null
  private disconnectToastTimer: NodeJS.Timeout | null = null
  private readonly DISCONNECT_TOAST_DELAY = 3000 // Only show disconnect toast after 3 seconds

  /**
   * Initialize socket connection with proper configuration
   */
  initialize() {
    if (this.isInitialized) {
      console.warn('Socket already initialized')
      return this.socket
    }

    console.log('🔌 Initializing socket connection to:', SERVER_URL)

    this.socket = io(SERVER_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: this.RECONNECT_DELAY,
      reconnectionAttempts: this.MAX_RECONNECT_ATTEMPTS,
      timeout: 20000, // FIXED: Match server's ping settings (was 10000ms)
      transports: ['websocket', 'polling'], // WebSocket first for production (faster), fallback to polling
      upgrade: true, // Allow upgrade between transports
      forceNew: false, // Reuse existing connection if possible
      closeOnBeforeunload: false, // Don't close on page navigation (for reconnection)
      auth: (cb) => {
        // Send player token with connection for reconnection support
        cb({
          playerToken: getPlayerToken(),
        })
      },
    })

    this.setupEventHandlers()
    this.setupNetworkListeners()
    this.isInitialized = true

    return this.socket
  }

  /**
   * Set up network online/offline listeners
   */
  private setupNetworkListeners() {
    if (this.networkListenersSetup) return
    
    window.addEventListener('online', this.handleOnline)
    window.addEventListener('offline', this.handleOffline)
    this.networkListenersSetup = true
    
    console.log('🌐 Network listeners registered')
  }

  /**
   * Handle network coming back online
   */
  private handleOnline = () => {
    console.log('🌐 Network restored')
    this.isOnline = true
    
    toast({
      title: "Back Online",
      description: "Connection restored. Reconnecting...",
    })
    
    // Attempt to reconnect socket
    if (!this.socket?.connected) {
      this.connect()
    }
  }

  /**
   * Handle network going offline
   */
  private handleOffline = () => {
    console.log('📴 Network lost')
    this.isOnline = false
    
    toast({
      title: "You're Offline",
      description: "Connection lost. Will reconnect when network is restored.",
      variant: "destructive",
    })
  }

  /**
   * Set up connection event handlers
   */
  private setupEventHandlers() {
    if (!this.socket) return

    this.socket.on('connect', () => {
      console.log('✅ Socket connected:', this.socket?.id)
      this.startTimeSync()
      
      // Clear disconnect toast timer if reconnected quickly
      if (this.disconnectToastTimer) {
        clearTimeout(this.disconnectToastTimer)
        this.disconnectToastTimer = null
      }
      
      // Show reconnection success if we were offline
      if (this.messageQueue.length > 0) {
        toast({
          title: "Connected",
          description: "Successfully reconnected to game server.",
        })
      }
      
      this.flushMessageQueue()
    })

    this.socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason)
      this.stopTimeSync()
      
      // Clear any existing disconnect toast timer
      if (this.disconnectToastTimer) {
        clearTimeout(this.disconnectToastTimer)
      }
      
      // Only show disconnect toast after delay (avoid showing for temporary hiccups)
      this.disconnectToastTimer = setTimeout(() => {
        // Only show if still disconnected after delay
        if (!this.socket?.connected) {
          toast({
            title: "Disconnected",
            description: "Lost connection to server. Attempting to reconnect...",
            variant: "destructive",
          })
        }
      }, this.DISCONNECT_TOAST_DELAY)
      
      // If server disconnected us, attempt manual reconnection
      if (reason === 'io server disconnect') {
        this.scheduleReconnect()
      }
    })

    this.socket.on('connect_error', (error) => {
      console.error('❌ Connection error:', error.message)
      
      // Don't show toast during reconnection attempts - only if network is truly down
      if (!this.isOnline) {
        // Network is offline - handled by offline event
        return
      }
      
      // Only show toast if this is not a reconnection attempt (initial connection failure)
      // Socket.IO will automatically retry, so we don't need to spam toasts
      if (!this.socket?.recovered && !this.socket?.active) {
        toast({
          title: "Connection Error",
          description: "Unable to connect to the server. Please check your internet connection.",
          variant: "destructive",
        })
      }
    })

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log(`🔄 Reconnection attempt ${attemptNumber}/${this.MAX_RECONNECT_ATTEMPTS}`)
    })

    this.socket.on('reconnect', (attemptNumber) => {
      console.log(`✅ Reconnected after ${attemptNumber} attempts`)
    })

    this.socket.on('reconnect_failed', () => {
      console.error('❌ Reconnection failed after maximum attempts')
      toast({
        title: "Connection Failed",
        description: "Unable to reconnect to the server. Please refresh the page.",
        variant: "destructive",
      })
    })

    this.socket.on('error', (error: unknown) => {
      console.error('❌ Socket error:', error)
      const errorMessage = typeof error === 'string' ? error : 'An unexpected server error occurred'
      toast({
        title: "Server Error",
        description: errorMessage,
        variant: "destructive",
      })
    })
  }

  /**
   * Flush queued messages after reconnection
   */
  private flushMessageQueue() {
    if (!this.socket?.connected) return

    console.log(`📤 Flushing ${this.messageQueue.length} queued messages`)
    
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift()
      if (message) {
        // @ts-expect-error - socket.io supports variadic args
        this.socket.emit(message.event, ...message.args)
      }
    }
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
    }

    this.reconnectTimer = setTimeout(() => {
      console.log('🔄 Attempting manual reconnection...')
      this.socket?.connect()
    }, this.RECONNECT_DELAY)
  }

  /**
   * Manually connect socket
   */
  connect() {
    if (!this.socket) {
      this.initialize()
    } else if (!this.socket.connected) {
      console.log('🔌 Connecting socket...')
      this.socket.connect()
    }
  }

  /**
   * Manually disconnect socket
   */
  disconnect() {
    if (this.socket) {
      console.log('🔌 Disconnecting socket...')
      this.socket.disconnect()
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  /**
   * Emit event with automatic queueing if disconnected
   */
  emit(event: string, ...args: unknown[]) {
    if (!this.socket) {
      console.warn('Socket not initialized. Call initialize() first.')
      return
    }

    if (this.socket.connected) {
      // @ts-expect-error - socket.io supports variadic args
      this.socket.emit(event, ...args)
    } else {
      // Queue message for later when reconnected
      this.messageQueue.push({ event, args })
      console.warn(`Socket not connected. Message queued: ${event}`)
    }
  }

  /**
   * Register event listener
   */
  on(event: string, callback: (...args: unknown[]) => void) {
    if (!this.socket) {
      console.warn('Socket not initialized. Call initialize() first.')
      return
    }
    this.socket.on(event, callback)
  }

  /**
   * Remove event listener
   */
  off(event: string, callback?: (...args: unknown[]) => void) {
    if (!this.socket) return
    this.socket.off(event, callback)
  }

  /**
   * Register one-time event listener
   */
  once(event: string, callback: (...args: unknown[]) => void) {
    if (!this.socket) {
      console.warn('Socket not initialized. Call initialize() first.')
      return
    }
    this.socket.once(event, callback)
  }

  /**
   * Get socket ID
   */
  get id(): string | undefined {
    return this.socket?.id
  }

  /**
   * Check if socket is connected
   */
  get connected(): boolean {
    return this.socket?.connected || false
  }

  /**
   * Get underlying Socket.IO instance (use sparingly)
   */
  getSocket(): Socket | null {
    return this.socket
  }

  /**
   * Check if currently online
   */
  get online(): boolean {
    return this.isOnline
  }

  /**
   * Clean up and reset socket service
   */
  destroy() {
    this.disconnect()
    this.stopTimeSync()
    
    if (this.socket) {
      this.socket.removeAllListeners()
      this.socket = null
    }

    // Remove network listeners
    if (this.networkListenersSetup) {
      window.removeEventListener('online', this.handleOnline)
      window.removeEventListener('offline', this.handleOffline)
      this.networkListenersSetup = false
    }

    this.messageQueue = []
    this.isInitialized = false
    
    console.log('🧹 Socket service destroyed')
  }

  /**
   * Estimate server time offset using a simple RTT/2 approach.
   * This lets UI timers render from server-authoritative timestamps.
   */
  private syncTimeOnce() {
    if (!this.socket?.connected) return
    const clientSentAt = Date.now()

    // socket.io ack: server replies with its current Date.now()
    this.socket.emit('time_sync', clientSentAt, (serverNowMs: number) => {
      const clientReceivedAt = Date.now()
      const rtt = clientReceivedAt - clientSentAt
      const estimatedClientAtServerNow = clientSentAt + rtt / 2
      const offset = serverNowMs - estimatedClientAtServerNow

      // Use the best (lowest RTT) sample to minimize error.
      // This significantly reduces per-client skew on poor networks.
      if (this.bestRttMs === null || rtt < this.bestRttMs) {
        this.bestRttMs = rtt
        this.serverTimeOffsetMs = offset
        return
      }

      // Otherwise, apply a tiny smoothing to avoid sudden jumps.
      const alpha = 0.1
      this.serverTimeOffsetMs = this.serverTimeOffsetMs * (1 - alpha) + offset * alpha
    })
  }

  private startTimeSync() {
    if (this.timeSyncTimer) return
    // Burst sync on connect to converge quickly
    this.bestRttMs = null
    for (let i = 0; i < 5; i++) {
      setTimeout(() => this.syncTimeOnce(), i * 200)
    }

    // Refresh periodically to handle network changes
    this.timeSyncTimer = setInterval(() => {
      // reset best RTT window occasionally
      this.bestRttMs = null
      this.syncTimeOnce()
    }, 10000)
  }

  private stopTimeSync() {
    if (this.timeSyncTimer) {
      clearInterval(this.timeSyncTimer)
      this.timeSyncTimer = null
    }
    this.bestRttMs = null
  }

  getServerNowMs(): number {
    return Date.now() + this.serverTimeOffsetMs
  }
}

// Export singleton instance
const socketService = new SocketService()

// Initialize immediately on import
socketService.initialize()

// Export as default for direct usage
export const socket = socketService.getSocket()!

// Export service for advanced use cases
export { socketService }

// Export default for backward compatibility
export default socketService


