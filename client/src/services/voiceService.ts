// @ts-ignore - Using minified build
import Peer from 'simple-peer'
import { Socket } from 'socket.io-client'
import { GameEvent, VoiceSignalData } from '../types'

// Type for SimplePeer instance
type PeerInstance = any

/**
 * VoiceService - Manages WebRTC peer-to-peer voice connections
 * Handles microphone access, peer connections, and audio streaming
 */
class VoiceService {
  private peers: Map<string, PeerInstance> = new Map()
  private localStream: MediaStream | null = null
  private socket: Socket | null = null
  private roomId: string = ''
  private isEnabled: boolean = false
  private activeVoiceUsers: Set<string> = new Set() // Track who's in voice
  
  // Callbacks for state updates
  private onStateChange?: (enabled: boolean) => void
  private onError?: (error: string) => void
  private onUserJoined?: (userId: string) => void
  private onUserLeft?: (userId: string) => void

  /**
   * Initialize voice service with socket connection
   */
  initialize(socket: Socket, roomId: string) {
    this.socket = socket
    this.roomId = roomId
    this.setupSocketListeners()
  }

  /**
   * Setup socket event listeners for WebRTC signaling
   */
  private setupSocketListeners() {
    if (!this.socket) return

    // Handle incoming WebRTC signals from other peers
    this.socket.on(GameEvent.VOICE_SIGNAL, (data: VoiceSignalData) => {
      this.handleSignal(data)
    })

    // Handle when another user joins voice chat
    this.socket.on(GameEvent.VOICE_USER_JOINED, (data: { playerId: string; existingUsers?: string[] }) => {
      console.log('🎤 User joined voice:', data.playerId, 'Existing users:', data.existingUsers)
      
      // If this is our own join event and we have existing users, add them to our tracking
      if (data.playerId === this.socket?.id && data.existingUsers) {
        console.log('📋 Syncing existing voice users:', data.existingUsers)
        data.existingUsers.forEach(userId => {
          this.activeVoiceUsers.add(userId)
        })
      } else if (data.playerId !== this.socket?.id) {
        // Another user joined voice
        this.activeVoiceUsers.add(data.playerId)
        
        // Only create peer connection if WE have enabled our mic
        if (this.isEnabled && this.localStream) {
          console.log('🔗 Creating connection as initiator with:', data.playerId)
          this.createPeerConnection(data.playerId, true) // We initiate
        } else {
          console.log('⏳ Waiting for our mic to be enabled before connecting to:', data.playerId)
        }
        
        this.onUserJoined?.(data.playerId)
      }
    })

    // Handle when a user leaves voice chat
    this.socket.on(GameEvent.VOICE_USER_LEFT, (data: { playerId: string }) => {
      console.log('🎤 User left voice:', data.playerId)
      this.activeVoiceUsers.delete(data.playerId)
      this.removePeer(data.playerId)
      this.onUserLeft?.(data.playerId)
    })
  }

  /**
   * Request microphone access and start voice chat
   */
  async enableVoice(): Promise<boolean> {
    try {
      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false 
      })

      this.localStream = stream
      this.isEnabled = true

      console.log('🎤 Microphone enabled')

      // Notify server that we joined voice chat
      this.socket?.emit(GameEvent.VOICE_USER_JOINED, { roomId: this.roomId })

      // Now connect to all users who are already in voice chat
      console.log('🔗 Connecting to existing voice users:', Array.from(this.activeVoiceUsers))
      this.activeVoiceUsers.forEach(userId => {
        // We don't initiate (they will), we just prepare to receive
        // They will receive our VOICE_USER_JOINED and initiate the connection
        console.log('✋ Waiting for connection from:', userId)
      })

      this.onStateChange?.(true)
      return true
    } catch (error) {
      console.error('Failed to access microphone:', error)
      const errorMessage = error instanceof Error ? error.message : 'Microphone access denied'
      this.onError?.(errorMessage)
      return false
    }
  }

  /**
   * Stop voice chat and cleanup
   */
  disableVoice() {
    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop())
      this.localStream = null
    }

    // Close all peer connections
    this.peers.forEach((peer, peerId) => {
      peer.destroy()
    })
    this.peers.clear()

    this.isEnabled = false
    this.activeVoiceUsers.clear() // Clear tracked users

    // Notify server that we left voice chat
    this.socket?.emit(GameEvent.VOICE_USER_LEFT, { roomId: this.roomId })

    console.log('🎤 Voice disabled')
    this.onStateChange?.(false)
  }

  /**
   * Create a peer connection with another user
   */
  private createPeerConnection(peerId: string, initiator: boolean) {
    if (this.peers.has(peerId)) {
      console.warn('Peer connection already exists:', peerId)
      return
    }

    if (!this.localStream) {
      console.error('No local stream available')
      return
    }

    console.log(`🔗 Creating peer connection with ${peerId} (initiator: ${initiator})`)

    const peer = new Peer({
      initiator,
      stream: this.localStream,
      trickle: true, // Send ICE candidates as they arrive
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ]
      }
    })

    // Handle signaling data (offer/answer/ICE candidates)
    peer.on('signal', (signal) => {
      console.log('📡 Sending signal to', peerId)
      const signalData: VoiceSignalData = {
        from: this.socket?.id || '',
        to: peerId,
        signal,
        roomId: this.roomId
      }
      this.socket?.emit(GameEvent.VOICE_SIGNAL, signalData)
    })

    // Handle incoming audio stream
    peer.on('stream', (remoteStream: MediaStream) => {
      console.log('🔊 Received audio stream from', peerId)
      this.playRemoteStream(peerId, remoteStream)
    })

    // Handle connection established
    peer.on('connect', () => {
      console.log('✅ Peer connection established with', peerId)
    })

    // Handle errors
    peer.on('error', (err) => {
      console.error('❌ Peer connection error:', peerId, err)
      this.removePeer(peerId)
    })

    // Handle connection close
    peer.on('close', () => {
      console.log('🔌 Peer connection closed:', peerId)
      this.removePeer(peerId)
    })

    this.peers.set(peerId, peer)
  }

  /**
   * Handle incoming WebRTC signal from another peer
   */
  private handleSignal(data: VoiceSignalData) {
    const { from, signal } = data

    let peer = this.peers.get(from)

    // If we don't have a peer connection yet, create one (we are not the initiator)
    if (!peer) {
      this.createPeerConnection(from, false)
      peer = this.peers.get(from)
    }

    // Process the signal
    if (peer) {
      try {
        peer.signal(signal)
      } catch (error) {
        console.error('Error processing signal:', error)
      }
    }
  }

  /**
   * Play remote audio stream
   */
  private playRemoteStream(peerId: string, stream: MediaStream) {
    // Create or get audio element for this peer
    let audioElement = document.getElementById(`voice-${peerId}`) as HTMLAudioElement

    if (!audioElement) {
      audioElement = document.createElement('audio')
      audioElement.id = `voice-${peerId}`
      audioElement.autoplay = true
      audioElement.style.display = 'none'
      document.body.appendChild(audioElement)
    }

    audioElement.srcObject = stream
  }

  /**
   * Remove a peer connection
   */
  private removePeer(peerId: string) {
    const peer = this.peers.get(peerId)
    if (peer) {
      peer.destroy()
      this.peers.delete(peerId)
    }

    // Remove audio element
    const audioElement = document.getElementById(`voice-${peerId}`)
    if (audioElement) {
      audioElement.remove()
    }
  }

  /**
   * Check if voice is currently enabled
   */
  get enabled(): boolean {
    return this.isEnabled
  }

  /**
   * Set state change callback
   */
  setOnStateChange(callback: (enabled: boolean) => void) {
    this.onStateChange = callback
  }

  /**
   * Set error callback
   */
  setOnError(callback: (error: string) => void) {
    this.onError = callback
  }

  /**
   * Set user joined callback
   */
  setOnUserJoined(callback: (userId: string) => void) {
    this.onUserJoined = callback
  }

  /**
   * Set user left callback
   */
  setOnUserLeft(callback: (userId: string) => void) {
    this.onUserLeft = callback
  }

  /**
   * Cleanup on unmount
   */
  cleanup() {
    this.disableVoice()
    
    // Remove socket listeners
    if (this.socket) {
      this.socket.off(GameEvent.VOICE_SIGNAL)
      this.socket.off(GameEvent.VOICE_USER_JOINED)
      this.socket.off(GameEvent.VOICE_USER_LEFT)
    }

    this.socket = null
    this.roomId = ''
    this.activeVoiceUsers.clear()
  }
}

// Export singleton instance
export const voiceService = new VoiceService()
export default voiceService

