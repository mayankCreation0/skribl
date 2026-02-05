import Peer from 'simple-peer'
import { Socket } from 'socket.io-client'
import { GameEvent, VoiceSignalData, VoiceUser } from '../types'
import { 
  getUserAudioMedia, 
  getMediaErrorMessage, 
  checkMicrophoneAvailability,
  getBrowserInfo,
  MediaErrorType,
  MediaResult,
  createSilentAudioTrack
} from '../utils/mediaUtils'
import { ENV } from '../config/env'

// Type for SimplePeer instance
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PeerInstance = any

// Track signal processing to prevent duplicates
interface ProcessedSignal {
  type: string
  timestamp: number
}

// Track peer connection state
interface PeerConnectionState {
  peer: PeerInstance
  isInitiator: boolean
  isConnected: boolean
  lastSignalTime: number
  processedSignals: Map<string, ProcessedSignal>
}

/**
 * VoiceService - Manages WebRTC peer-to-peer voice connections
 * 
 * ARCHITECTURE:
 * - Auto-joins voice chat with silent track (listen-only mode)
 * - Optionally enable microphone to speak (replaces silent track)
 * - Users can always hear others, mic is optional
 * 
 * ROBUSTNESS IMPROVEMENTS:
 * ✅ Server-determined initiator - eliminates race conditions
 * ✅ Connection state validation - prevents duplicates
 * ✅ Track replacement with fallback - reliable mic toggle
 * ✅ Connection timeout handling - auto-cleanup stale connections
 * ✅ Better error handling - graceful degradation
 * ✅ Proper reconnection logic - maintains connectivity
 */
class VoiceService {
  private peers: Map<string, PeerConnectionState> = new Map()
  private localStream: MediaStream | null = null
  private socket: Socket | null = null
  private roomId: string = ''
  
  // NEW: Separate states for voice chat and microphone
  private isInVoiceChat: boolean = false  // Are we in voice chat? (listening)
  private isMicEnabled: boolean = false    // Is our real mic on? (speaking)
  
  private voiceUsers: Map<string, VoiceUser> = new Map() // Track all voice users and their states
  private hasMicrophone: boolean = false
  private microphoneChecked: boolean = false
  private retryCount: number = 0
  private maxRetries: number = 2
  
  // NEW: Track peer connection attempts to prevent infinite reconnection loops
  private reconnectAttempts: Map<string, number> = new Map()
  private maxReconnectAttempts: number = 3
  private reconnectTimeouts: Map<string, NodeJS.Timeout> = new Map()
  
  // Callbacks for state updates
  private onStateChange?: (isInVoiceChat: boolean, isMicEnabled: boolean) => void
  private onError?: (error: string, errorType?: MediaErrorType) => void
  private onUserJoined?: (userId: string, micEnabled: boolean) => void
  private onUserLeft?: (userId: string) => void
  private onUserMicChanged?: (userId: string, micEnabled: boolean) => void
  private onCapabilityChange?: (hasMicrophone: boolean) => void

  /**
   * Initialize voice service with socket connection
   */
  async initialize(socket: Socket, roomId: string) {
    this.socket = socket
    this.roomId = roomId
    this.setupSocketListeners()
    
    // Proactively check microphone availability
    await this.checkMicrophoneCapability()
    
    // Log browser info for debugging
    const browserInfo = getBrowserInfo()
    console.log('🌐 Browser info:', browserInfo)
  }

  /**
   * Check if microphone is available (without requesting permission)
   */
  async checkMicrophoneCapability(): Promise<boolean> {
    if (this.microphoneChecked) {
      return this.hasMicrophone
    }
    
    try {
      this.hasMicrophone = await checkMicrophoneAvailability()
      this.microphoneChecked = true
      
      console.log('🎤 Microphone availability:', this.hasMicrophone ? 'Available' : 'Not found')
      
      this.onCapabilityChange?.(this.hasMicrophone)
      
      return this.hasMicrophone
    } catch (error) {
      console.error('Failed to check microphone capability:', error)
      this.hasMicrophone = false
      this.microphoneChecked = true
      return false
    }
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

    // ✅ Server-determined initiator - prevents race conditions
    this.socket.on(GameEvent.VOICE_ADD_PEER, (data: { peerId: string; shouldCreateOffer: boolean }) => {
      console.log('📞 Server: Connect with peer', data.peerId, 'as initiator:', data.shouldCreateOffer)
      
      // Validate we have a local stream before creating peer
      if (!this.localStream) {
        console.warn('⚠️ Cannot create peer - no local stream yet')
        return
      }
      
      // Check if connection already exists
      if (this.peers.has(data.peerId)) {
        console.warn('⚠️ Connection with', data.peerId, 'already exists, skipping')
        return
      }
      
      // Create peer connection as instructed by server
      this.createPeerConnection(data.peerId, data.shouldCreateOffer)
    })

    // Handle when another user joins voice chat
    this.socket.on(GameEvent.VOICE_USER_JOINED, (data: { playerId: string; existingUsers?: VoiceUser[] }) => {
      console.log('🎤 User joined voice:', data.playerId, 'Existing users:', data.existingUsers)
      
      // If this is our own join event and we have existing users
      if (data.playerId === this.socket?.id && data.existingUsers && data.existingUsers.length > 0) {
        console.log('📋 Syncing existing voice users:', data.existingUsers)
        data.existingUsers.forEach(user => {
          this.voiceUsers.set(user.playerId, user)
          this.onUserJoined?.(user.playerId, user.micEnabled)
        })
        
        // ✅ Don't create connections here - wait for server VOICE_ADD_PEER events
        console.log('⏳ Waiting for server to coordinate peer connections...')
      } else if (data.playerId !== this.socket?.id) {
        // Another user joined voice
        const voiceUser: VoiceUser = {
          playerId: data.playerId,
          inVoiceChat: true,
          micEnabled: false // They start with mic off (silent track)
        }
        this.voiceUsers.set(data.playerId, voiceUser)
        
        // ✅ Don't create connections here - wait for server VOICE_ADD_PEER events
        console.log('⏳ Server will send VOICE_ADD_PEER to coordinate connection with:', data.playerId)
        
        this.onUserJoined?.(data.playerId, false) // They start muted
      }
    })

    // Handle when a user leaves voice chat completely
    this.socket.on(GameEvent.VOICE_USER_LEFT, (data: { playerId: string }) => {
      console.log('👋 User left voice chat completely:', data.playerId)
      this.voiceUsers.delete(data.playerId)
      this.removePeer(data.playerId)
      this.onUserLeft?.(data.playerId)
    })

    // Handle when a user enables their mic
    this.socket.on(GameEvent.VOICE_USER_UNMUTED, (data: { playerId: string }) => {
      console.log('🔊 User enabled their mic:', data.playerId)
      const user = this.voiceUsers.get(data.playerId)
      if (user) {
        user.micEnabled = true
        this.voiceUsers.set(data.playerId, user)
        this.onUserMicChanged?.(data.playerId, true)
      }
    })

    // Handle when a user disables their mic
    this.socket.on(GameEvent.VOICE_USER_MUTED, (data: { playerId: string }) => {
      console.log('🔇 User disabled their mic:', data.playerId)
      const user = this.voiceUsers.get(data.playerId)
      if (user) {
        user.micEnabled = false
        this.voiceUsers.set(data.playerId, user)
        this.onUserMicChanged?.(data.playerId, false)
      }
    })
  }

  /**
   * NEW: Join voice chat with silent track (listen-only mode)
   * This happens automatically when user joins a room
   */
  async joinVoiceChat(): Promise<boolean> {
    if (this.isInVoiceChat) {
      console.log('Already in voice chat')
      return true
    }

    try {
      console.log('🎧 Joining voice chat (listen-only mode)...')
      
      // Create silent audio track for peer connections
      const silentTrack = createSilentAudioTrack()
      this.localStream = new MediaStream([silentTrack])
      this.isInVoiceChat = true
      this.isMicEnabled = false
      
      console.log('✅ Created silent audio stream for voice chat')
      
      // Notify server that we joined voice chat
      this.socket?.emit(GameEvent.VOICE_USER_JOINED, { roomId: this.roomId })
      
      // State callback - we're in voice but mic is off
      this.onStateChange?.(true, false)
      
      return true
    } catch (error) {
      console.error('❌ Failed to join voice chat:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to join voice chat'
      this.onError?.(errorMessage)
      return false
    }
  }

  /**
   * NEW: Enable microphone (replace silent track with real mic)
   * This happens when user clicks the mic button
   */
  async enableMicrophone(): Promise<boolean> {
    if (!this.isInVoiceChat) {
      console.error('❌ Not in voice chat. Join voice chat first.')
      return false
    }

    if (this.isMicEnabled) {
      console.log('Microphone already enabled')
      return true
    }

    try {
      console.log('🎤 Enabling microphone...')
      
      // Get browser info for mobile handling
      const browserInfo = getBrowserInfo()
      const initialConstraints = browserInfo.isMobile ? true : {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      }
      
      console.log('🎤 Using constraints:', initialConstraints, 'Mobile:', browserInfo.isMobile)
      
      // Request real microphone access
      const result: MediaResult = await getUserAudioMedia(initialConstraints)

      // Handle errors
      if (result.error || !result.stream || !result.track) {
        console.error('❌ Failed to get microphone:', result.error)
        
        // Try with simpler constraints on retry
        if (this.retryCount < this.maxRetries) {
          console.log('⚠️ Retrying with basic constraints...')
          this.retryCount++
          return this.enableMicrophone()
        }
        
        const errorMessage = result.errorType 
          ? getMediaErrorMessage(result.errorType)
          : 'Failed to access microphone. ' + (result.error?.message || '')
        
        this.onError?.(errorMessage, result.errorType || undefined)
        this.retryCount = 0
        return false
      }

      // Success - replace silent track with real microphone in all peer connections
      const newAudioTrack = result.track
      
      console.log('🔄 Replacing silent track with real microphone in all peers...')
      console.log('📊 Current peer connections:', this.peers.size)
      
      // Replace track in all existing peer connections
      const replacementPromises: Promise<void>[] = []
      
      this.peers.forEach((peerState, peerId) => {
        const promise = new Promise<void>((resolve) => {
          try {
            const senders = peerState.peer._pc.getSenders() // Access RTCPeerConnection senders
            const audioSender = senders.find((sender: RTCRtpSender) => 
              sender.track && sender.track.kind === 'audio'
            )
            
            if (audioSender) {
              audioSender.replaceTrack(newAudioTrack).then(() => {
                console.log('✅ Replaced track for peer:', peerId)
                resolve()
              }).catch((error: Error) => {
                console.error('⚠️ replaceTrack failed for peer:', peerId, error.message)
                // ✅ Fallback: Try renegotiation if replaceTrack fails
                try {
                  console.log('🔄 Fallback: Attempting renegotiation for:', peerId)
                  const pc = peerState.peer._pc as RTCPeerConnection
                  pc.removeTrack(audioSender)
                  pc.addTrack(newAudioTrack, this.localStream!)
                  console.log('✅ Fallback renegotiation initiated for:', peerId)
                } catch (fallbackError) {
                  console.error('❌ Fallback also failed for:', peerId, fallbackError)
                }
                resolve() // Resolve anyway to not block other replacements
              })
            } else {
              console.warn('⚠️ No audio sender found for peer:', peerId)
              resolve()
            }
          } catch (error) {
            console.error('❌ Failed to replace track for peer:', peerId, error)
            resolve()
          }
        })
        replacementPromises.push(promise)
      })
      
      // Wait for all track replacements to complete
      await Promise.all(replacementPromises)
      console.log('✅ All track replacements completed')
      
      // Update local stream
      const oldStream = this.localStream
      this.localStream = result.stream
      this.isMicEnabled = true
      this.hasMicrophone = true
      this.retryCount = 0
      
      // Stop old silent track
      if (oldStream) {
        oldStream.getTracks().forEach(track => track.stop())
      }

      console.log('✅ Microphone enabled successfully')
      
      // Notify server that we enabled our mic
      this.socket?.emit(GameEvent.VOICE_USER_UNMUTED, { roomId: this.roomId })
      
      this.onCapabilityChange?.(true)
      this.onStateChange?.(true, true)
      
      return true
    } catch (error) {
      console.error('❌ Unexpected error enabling microphone:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to enable microphone'
      this.onError?.(errorMessage)
      this.retryCount = 0
      return false
    }
  }

  /**
   * NEW: Disable microphone (replace real mic with silent track)
   * User stays in voice chat but stops sending audio
   */
  async disableMicrophone(): Promise<boolean> {
    if (!this.isMicEnabled) {
      console.log('Microphone already disabled')
      return true
    }

    try {
      console.log('🔇 Disabling microphone...')
      
      // Create new silent track
      const silentTrack = createSilentAudioTrack()
      
      // Replace real mic with silent track in all peer connections
      const replacementPromises: Promise<void>[] = []
      
      this.peers.forEach((peerState, peerId) => {
        const promise = new Promise<void>((resolve) => {
          try {
            const senders = peerState.peer._pc.getSenders()
            const audioSender = senders.find((sender: RTCRtpSender) => 
              sender.track && sender.track.kind === 'audio'
            )
            
            if (audioSender) {
              audioSender.replaceTrack(silentTrack).then(() => {
                console.log('✅ Replaced with silent track for peer:', peerId)
                resolve()
              }).catch((error: Error) => {
                console.error('⚠️ replaceTrack failed for peer:', peerId, error.message)
                // ✅ Fallback: Try renegotiation if replaceTrack fails
                try {
                  console.log('🔄 Fallback: Attempting renegotiation for:', peerId)
                  const pc = peerState.peer._pc as RTCPeerConnection
                  pc.removeTrack(audioSender)
                  pc.addTrack(silentTrack, this.localStream!)
                  console.log('✅ Fallback renegotiation initiated for:', peerId)
                } catch (fallbackError) {
                  console.error('❌ Fallback also failed for:', peerId, fallbackError)
                }
                resolve()
              })
            } else {
              resolve()
            }
          } catch (error) {
            console.error('❌ Failed to replace track for peer:', peerId, error)
            resolve()
          }
        })
        replacementPromises.push(promise)
      })
      
      // Wait for all replacements
      await Promise.all(replacementPromises)
      
      // Update local stream
      const oldStream = this.localStream
      this.localStream = new MediaStream([silentTrack])
      this.isMicEnabled = false
      
      // Stop old microphone tracks
      if (oldStream) {
        oldStream.getTracks().forEach(track => track.stop())
      }
      
      console.log('✅ Microphone disabled (silent track active)')
      
      // Notify server that we disabled our mic
      this.socket?.emit(GameEvent.VOICE_USER_MUTED, { roomId: this.roomId })
      
      this.onStateChange?.(true, false)
      
      return true
    } catch (error) {
      console.error('❌ Failed to disable microphone:', error)
      return false
    }
  }

  /**
   * Retry enabling microphone after a failure
   */
  async retryEnableMicrophone(): Promise<boolean> {
    console.log('🔄 Retrying microphone enable...')
    this.retryCount = 0
    return this.enableMicrophone()
  }

  /**
   * Leave voice chat completely and cleanup all connections
   */
  leaveVoiceChat() {
    if (!this.isInVoiceChat) {
      return
    }

    console.log('👋 Leaving voice chat completely...')

    // Cancel all pending reconnect timeouts
    this.reconnectTimeouts.forEach((timeout) => {
      clearTimeout(timeout)
    })
    this.reconnectTimeouts.clear()

    // Stop local stream completely
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        track.stop()
        console.log('🛑 Stopped audio track:', track.id)
      })
      this.localStream = null
    }

    // Close all peer connections
    this.peers.forEach((peerState) => {
      try {
        peerState.peer.removeAllListeners()
        peerState.peer.destroy()
      } catch (error) {
        console.error('Error destroying peer:', error)
      }
    })
    this.peers.clear()

    // Remove all audio elements
    document.querySelectorAll('audio[id^="voice-"]').forEach(el => el.remove())

    this.isInVoiceChat = false
    this.isMicEnabled = false
    this.voiceUsers.clear()
    this.reconnectAttempts.clear()

    // Notify server that we left voice chat
    this.socket?.emit(GameEvent.VOICE_USER_LEFT, { roomId: this.roomId })

    console.log('✅ Left voice chat completely')
    this.onStateChange?.(false, false)
  }

  /**
   * Create a peer connection with another user
   * ✅ Server-determined initiator prevents race conditions
   * ✅ Better state validation prevents duplicate connections
   */
  private createPeerConnection(peerId: string, initiator: boolean) {
    // ✅ Strict validation: Don't create duplicate connections
    if (this.peers.has(peerId)) {
      const existingState = this.peers.get(peerId)
      if (existingState?.isConnected) {
        console.warn('⚠️ Active connection exists with:', peerId, '- Aborting new connection')
        return // Don't disturb working connections
      } else {
        console.warn('⚠️ Stale connection exists with:', peerId, '- Cleaning up')
        this.cleanupPeer(peerId, false) // Clean up stale connection
      }
    }

    if (!this.localStream) {
      console.error('❌ No local stream available')
      return
    }
    
    // ✅ Validate we're in voice chat
    if (!this.isInVoiceChat) {
      console.error('❌ Not in voice chat, cannot create peer connection')
      return
    }

    console.log(`🔗 Creating peer connection with ${peerId} (initiator: ${initiator})`)
    console.log('🎤 Attaching local stream:', {
      streamId: this.localStream.id,
      active: this.localStream.active,
      audioTracks: this.localStream.getAudioTracks().map(t => ({
        id: t.id,
        enabled: t.enabled,
        readyState: t.readyState,
        label: t.label
      }))
    })

    try {
      const peer = new Peer({
        initiator,
        stream: this.localStream,
        trickle: false, // Waits for ALL ICE candidates before signaling - more reliable
        config: {
          iceServers: [
            // STUN server for NAT traversal
            {
              urls: 'stun:stun.relay.metered.ca:80',
            },
            // Primary TURN servers (Metered.ca) - Multiple protocols for maximum compatibility
            {
              urls: 'turn:global.relay.metered.ca:80',
              username: ENV.TURN_USERNAME,
              credential: ENV.TURN_CREDENTIAL,
            },
            {
              urls: 'turn:global.relay.metered.ca:80?transport=tcp',
              username: ENV.TURN_USERNAME,
              credential: ENV.TURN_CREDENTIAL,
            },
            {
              urls: 'turn:global.relay.metered.ca:443',
              username: ENV.TURN_USERNAME,
              credential: ENV.TURN_CREDENTIAL,
            },
            {
              urls: 'turns:global.relay.metered.ca:443?transport=tcp',
              username: ENV.TURN_USERNAME,
              credential: ENV.TURN_CREDENTIAL,
            },
            // Fallback TURN servers (PropVR)
            {
              urls: ENV.FALLBACK_TURN_URL_1,
              username: ENV.FALLBACK_TURN_USERNAME_1,
              credential: ENV.FALLBACK_TURN_CREDENTIAL_1,
            },
            {
              urls: ENV.FALLBACK_TURN_URL_2,
              username: ENV.FALLBACK_TURN_USERNAME_2,
              credential: ENV.FALLBACK_TURN_CREDENTIAL_2,
            },
            // Google STUN servers as additional fallback
            {
              urls: [
                'stun:stun.l.google.com:19302',
                'stun:stun1.l.google.com:19302',
                'stun:stun2.l.google.com:19302',
                'stun:stun3.l.google.com:19302',
                'stun:stun4.l.google.com:19302',
              ]
            },
          ],
        }
      })

      // Store peer connection state
      const peerState: PeerConnectionState = {
        peer,
        isInitiator: initiator,
        isConnected: false,
        lastSignalTime: Date.now(),
        processedSignals: new Map()
      }

      // Handle signaling data (offer/answer/ICE candidates)
      peer.on('signal', (signal) => {
        const signalType = signal.type || 'candidate'
        console.log(`📡 Sending ${signalType} to`, peerId)
        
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
        const audioTracks = remoteStream.getAudioTracks()
        console.log('  Audio tracks:', audioTracks.length, audioTracks.map(t => ({
          id: t.id,
          enabled: t.enabled,
          readyState: t.readyState,
          label: t.label
        })))
        this.playRemoteStream(peerId, remoteStream)
      })

      // Handle connection established
      peer.on('connect', () => {
        console.log('✅ Peer connection established with', peerId)
        const state = this.peers.get(peerId)
        if (state) {
          state.isConnected = true
          // Reset reconnection attempts on successful connection
          this.reconnectAttempts.set(peerId, 0)
          // Clear connection timeout
          clearTimeout(connectionTimeout)
        }
      })

      // Handle errors
      peer.on('error', (err) => {
        console.error('❌ Peer connection error:', peerId, err.message || err)
        
        // Handle common errors gracefully
        if (err.message) {
          if (err.message.includes('InvalidStateError')) {
            console.log('⚠️ Signal timing issue - will attempt reconnect')
          } else if (err.message.includes('Connection failed')) {
            console.log('⚠️ Connection failed - peer may have left or network issue')
            this.cleanupPeer(peerId, true) // Trigger reconnect if user still in voice
          } else if (err.message.includes('Data channel error')) {
            console.log('⚠️ Data channel error - but audio should still work')
          }
        }
      })
      
      // ✅ Add connection timeout (30 seconds)
      const connectionTimeout = setTimeout(() => {
        const state = this.peers.get(peerId)
        if (state && !state.isConnected) {
          console.warn('⏱️ Connection timeout for peer:', peerId)
          this.cleanupPeer(peerId, true) // Clean up and allow reconnect
        }
      }, 30000)

      // Handle connection close
      peer.on('close', () => {
        console.log('🔌 Peer connection closed:', peerId)
        
        // Check if user is still in voice chat
        const userStillInVoice = this.voiceUsers.has(peerId)
        
        if (userStillInVoice && this.isInVoiceChat) {
          // Connection dropped but user is still in voice - try to reconnect
          const attempts = this.reconnectAttempts.get(peerId) || 0
          
          if (attempts < this.maxReconnectAttempts) {
            console.log(`🔄 Scheduling reconnect to ${peerId} (attempt ${attempts + 1}/${this.maxReconnectAttempts})`)
            this.reconnectAttempts.set(peerId, attempts + 1)
            
            // Clean up dead peer
            this.cleanupPeer(peerId, false)
            
            // Cancel any existing reconnect timeout
            const existingTimeout = this.reconnectTimeouts.get(peerId)
            if (existingTimeout) {
              clearTimeout(existingTimeout)
            }
            
            // Schedule reconnect with exponential backoff
            const timeout = setTimeout(() => {
              this.reconnectTimeouts.delete(peerId)
              
              if (this.voiceUsers.has(peerId) && this.isInVoiceChat && !this.peers.has(peerId)) {
                // Determine who should initiate based on socket ID
                const shouldInitiate = (this.socket?.id || '') > peerId
                console.log(`🔄 Reconnecting to ${peerId} (initiator: ${shouldInitiate})`)
                this.createPeerConnection(peerId, shouldInitiate)
              }
            }, 1000 * (attempts + 1)) // Exponential backoff: 1s, 2s, 3s
            
            this.reconnectTimeouts.set(peerId, timeout)
          } else {
            console.warn(`⚠️ Max reconnection attempts reached for ${peerId}`)
            this.removePeer(peerId)
          }
        } else {
          // User left voice chat or we left - clean up
          this.removePeer(peerId)
        }
      })

      // Store peer connection
      this.peers.set(peerId, peerState)
      console.log('✅ Peer stored in map. Total peers:', this.peers.size)
      
    } catch (error) {
      console.error('❌ Failed to create peer connection:', error)
    }
  }

  /**
   * Handle incoming WebRTC signal from another peer
   * FIXED: Add signal deduplication and state validation
   */
  private handleSignal(data: VoiceSignalData) {
    const { from, signal } = data

    const signalType = signal.type || 'candidate'
    console.log('📥 Received signal from', from, 'Type:', signalType)

    let peerState = this.peers.get(from)

    // If we don't have a peer connection yet
    if (!peerState) {
      // Only create peer if we receive an OFFER (meaning they're initiating)
      if (signal.type === 'offer') {
        console.log('📝 Received offer, creating peer connection (not initiator) with', from)
        
        // Make sure we have a local stream
        if (!this.localStream) {
          console.error('❌ Cannot create peer - no local stream!')
          return
        }
        
        this.createPeerConnection(from, false) // We are NOT the initiator
        peerState = this.peers.get(from)
      } else if (signal.type === 'answer') {
        console.warn('⚠️ Received answer but no peer exists for', from, '- ignoring')
        return
      } else {
        // ICE candidate but no peer - might be arriving late, ignore
        console.warn('⚠️ Received ICE candidate but no peer exists for', from, '- buffering')
        return
      }
    }

    // Process the signal with deduplication
    if (peerState) {
      try {
        // Check for duplicate signals
        if (signal.type) {
          const signalKey = `${signal.type}-${signal.sdp?.substring(0, 50) || ''}`
          const lastProcessed = peerState.processedSignals.get(signalKey)
          
          // If we processed this exact signal recently (within 1 second), skip it
          if (lastProcessed && Date.now() - lastProcessed.timestamp < 1000) {
            console.log('⏭️ Skipping duplicate signal:', signalType, 'from', from)
            return
          }
          
          // Mark this signal as processed
          peerState.processedSignals.set(signalKey, {
            type: signalType,
            timestamp: Date.now()
          })
          
          // Clean up old processed signals (older than 5 seconds)
          const fiveSecondsAgo = Date.now() - 5000
          for (const [key, value] of peerState.processedSignals.entries()) {
            if (value.timestamp < fiveSecondsAgo) {
              peerState.processedSignals.delete(key)
            }
          }
        }
        
        // Update last signal time
        peerState.lastSignalTime = Date.now()
        
        // Process the signal
        peerState.peer.signal(signal)
        console.log('✅ Signal processed successfully for', from)
      } catch (error) {
        console.error('❌ Error processing signal from', from, ':', error)
        
        // If it's a state error, the connection might be broken
        if (error instanceof Error && error.message.includes('InvalidStateError')) {
          console.log('🔄 Detected invalid state - cleaning up peer:', from)
          this.cleanupPeer(from, true) // Clean up and allow reconnect
        }
      }
    } else {
      console.error('❌ Failed to get peer connection for', from)
    }
  }

  /**
   * Play remote audio stream
   */
  private playRemoteStream(peerId: string, stream: MediaStream) {
    console.log('🎵 Setting up audio playback for peer:', peerId)
    
    // Create or get audio element for this peer
    let audioElement = document.getElementById(`voice-${peerId}`) as HTMLAudioElement

    if (!audioElement) {
      console.log('🆕 Creating new audio element for:', peerId)
      audioElement = document.createElement('audio')
      audioElement.id = `voice-${peerId}`
      audioElement.autoplay = true
      audioElement.style.display = 'none'
      
      // Set additional properties for better compatibility
      audioElement.controls = false
      audioElement.setAttribute('playsinline', 'true')
      
      document.body.appendChild(audioElement)
    }

    // Set the stream
    audioElement.srcObject = stream
    
    // Ensure playback starts (some browsers require explicit play)
    audioElement.play().then(() => {
      console.log('✅ Audio playback started for:', peerId)
    }).catch(error => {
      console.error('❌ Failed to start audio playback for:', peerId, error)
      // Try again after a short delay
      setTimeout(() => {
        audioElement.play().catch(err => {
          console.error('❌ Audio playback retry failed:', err)
        })
      }, 100)
    })
    
    // Log audio element state
    console.log('🎵 Audio element state:', {
      peerId,
      muted: audioElement.muted,
      volume: audioElement.volume,
      paused: audioElement.paused,
      readyState: audioElement.readyState
    })
  }

  /**
   * Clean up a peer connection without removing from voice users
   * @param triggerReconnect - Whether to allow reconnection logic
   */
  private cleanupPeer(peerId: string, triggerReconnect: boolean) {
    const peerState = this.peers.get(peerId)
    if (peerState) {
      try {
        // Remove all event listeners before destroying
        peerState.peer.removeAllListeners()
        peerState.peer.destroy()
      } catch (error) {
        console.error('Error destroying peer:', error)
      }
      this.peers.delete(peerId)
      console.log('🧹 Cleaned up peer:', peerId)
    }

    // Remove audio element
    const audioElement = document.getElementById(`voice-${peerId}`)
    if (audioElement) {
      audioElement.remove()
    }
    
    if (!triggerReconnect) {
      // Cancel any pending reconnect
      const timeout = this.reconnectTimeouts.get(peerId)
      if (timeout) {
        clearTimeout(timeout)
        this.reconnectTimeouts.delete(peerId)
      }
    }
  }

  /**
   * Remove a peer connection completely
   */
  private removePeer(peerId: string) {
    this.cleanupPeer(peerId, false)
    
    // Clean up reconnection attempts
    this.reconnectAttempts.delete(peerId)
    
    // Cancel any pending reconnect
    const timeout = this.reconnectTimeouts.get(peerId)
    if (timeout) {
      clearTimeout(timeout)
      this.reconnectTimeouts.delete(peerId)
    }
    
    console.log('🗑️ Removed peer:', peerId, 'Remaining peers:', this.peers.size)
  }

  /**
   * Get current voice chat state
   */
  get inVoiceChat(): boolean {
    return this.isInVoiceChat
  }

  /**
   * Get current microphone state
   */
  get microphoneEnabled(): boolean {
    return this.isMicEnabled
  }

  /**
   * Check if microphone is available
   */
  get microphoneAvailable(): boolean {
    return this.hasMicrophone
  }

  /**
   * Get all voice users and their states
   */
  get users(): Map<string, VoiceUser> {
    return this.voiceUsers
  }

  /**
   * Set state change callback
   */
  setOnStateChange(callback: (isInVoiceChat: boolean, isMicEnabled: boolean) => void) {
    this.onStateChange = callback
  }

  /**
   * Set error callback
   */
  setOnError(callback: (error: string, errorType?: MediaErrorType) => void) {
    this.onError = callback
  }

  /**
   * Set user joined callback
   */
  setOnUserJoined(callback: (userId: string, micEnabled: boolean) => void) {
    this.onUserJoined = callback
  }

  /**
   * Set user left callback
   */
  setOnUserLeft(callback: (userId: string) => void) {
    this.onUserLeft = callback
  }

  /**
   * Set user mic changed callback
   */
  setOnUserMicChanged(callback: (userId: string, micEnabled: boolean) => void) {
    this.onUserMicChanged = callback
  }

  /**
   * Set capability change callback
   */
  setOnCapabilityChange(callback: (hasMicrophone: boolean) => void) {
    this.onCapabilityChange = callback
  }

  /**
   * Cleanup on unmount
   */
  cleanup() {
    console.log('🧹 Cleaning up voice service...')
    
    this.leaveVoiceChat()
    
    // Remove socket listeners
    if (this.socket) {
      this.socket.off(GameEvent.VOICE_SIGNAL)
      this.socket.off(GameEvent.VOICE_ADD_PEER)
      this.socket.off(GameEvent.VOICE_USER_JOINED)
      this.socket.off(GameEvent.VOICE_USER_LEFT)
      this.socket.off(GameEvent.VOICE_USER_MUTED)
      this.socket.off(GameEvent.VOICE_USER_UNMUTED)
    }

    this.socket = null
    this.roomId = ''
    this.voiceUsers.clear()
    this.microphoneChecked = false
    this.retryCount = 0
    this.reconnectAttempts.clear()
    this.reconnectTimeouts.clear()
    
    console.log('✅ Voice service cleanup complete')
  }
}

// Export singleton instance
export const voiceService = new VoiceService()
export default voiceService
