import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { voiceService } from '../services/voiceService'
import { socket } from '../services/socket'
import { useRoom } from './RoomContext'
// import { toast } from '../hooks/use-toast'
import { MediaErrorType } from '../utils/mediaUtils'
import { useSearchParams, useLocation } from 'react-router-dom'
import { getRoomIdFromURL } from '../utils/urlManager'

interface VoiceContextValue {
  // Connection state
  isInVoiceChat: boolean
  isMicEnabled: boolean
  
  // Actions
  joinVoiceChat: () => Promise<void>
  leaveVoiceChat: () => void
  toggleMicrophone: () => Promise<void>
  retryMicrophone: () => Promise<void>
  
  // Other users state
  activeVoiceUsers: Set<string>      // Users in voice chat
  micEnabledUsers: Set<string>       // Users with mic ON
  
  // Local speaker controls
  mutedPlayers: Set<string>
  mutePlayer: (playerId: string) => void
  unmutePlayer: (playerId: string) => void
  isPlayerMuted: (playerId: string) => boolean
  globalSpeakerEnabled: boolean
  toggleGlobalSpeaker: () => void
  
  // Status
  micPermission: 'granted' | 'denied' | 'prompt' | 'checking'
  isInitialized: boolean
  hasMicrophone: boolean
  lastError: string | null
  lastErrorType: MediaErrorType | null
}

const VoiceContext = createContext<VoiceContextValue | undefined>(undefined)

// eslint-disable-next-line react-refresh/only-export-components
export const useVoice = () => {
  const context = useContext(VoiceContext)
  if (context === undefined) {
    throw new Error('useVoice must be used within a VoiceProvider')
  }
  return context
}

interface VoiceProviderProps {
  children: ReactNode
}

export const VoiceProvider: React.FC<VoiceProviderProps> = ({ children }) => {
  // Voice state
  const [isInVoiceChat, setIsInVoiceChat] = useState(false)
  const [isMicEnabled, setIsMicEnabled] = useState(false)
  
  // Other users
  const [activeVoiceUsers, setActiveVoiceUsers] = useState<Set<string>>(new Set())
  const [micEnabledUsers, setMicEnabledUsers] = useState<Set<string>>(new Set())
  
  // Local speaker controls
  const [mutedPlayers, setMutedPlayers] = useState<Set<string>>(new Set())
  const [globalSpeakerEnabled, setGlobalSpeakerEnabled] = useState(true)
  
  // Status
  const [micPermission, setMicPermission] = useState<'granted' | 'denied' | 'prompt' | 'checking'>('prompt')
  const [isInitialized, setIsInitialized] = useState(false)
  const [hasMicrophone, setHasMicrophone] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const [lastErrorType, setLastErrorType] = useState<MediaErrorType | null>(null)
  const [currentRoomId, setCurrentRoomId] = useState<string>('')
  
  const { roomId: contextRoomId } = useRoom()
  const [searchParams] = useSearchParams()
  const location = useLocation()

  // Get roomId from multiple sources (priority order)
  const getRoomId = (): string => {
    const urlRoomId = searchParams.get('roomId')
    if (urlRoomId) return urlRoomId
    
    const urlManagerRoomId = getRoomIdFromURL()
    if (urlManagerRoomId) return urlManagerRoomId
    
    if (contextRoomId) return contextRoomId
    
    return ''
  }

  // Initialize voice service when room changes
  useEffect(() => {
    const roomId = getRoomId()
    
    // Only initialize if we have a roomId and it's different from current
    if (roomId && socket && roomId !== currentRoomId) {
      console.log('🎤 Initializing voice service for room:', roomId, 'on page:', location.pathname)
      
      const initVoiceService = async () => {
        await voiceService.initialize(socket, roomId)
        setIsInitialized(true)
        setCurrentRoomId(roomId)
        
        // Check initial microphone availability
        const micAvailable = voiceService.microphoneAvailable
        setHasMicrophone(micAvailable)
        
        if (!micAvailable) {
          console.warn('⚠️ No microphone detected on initialization')
        }

        // Setup callbacks
        voiceService.setOnStateChange((inVoice, micEnabled) => {
          console.log('🎤 Voice state changed:', { inVoice, micEnabled })
          setIsInVoiceChat(inVoice)
          setIsMicEnabled(micEnabled)
          
          if (micEnabled) {
            setLastError(null)
            setLastErrorType(null)
          }
        })

        voiceService.setOnError((error, errorType) => {
          console.error('Voice error:', error, 'Type:', errorType)
          
          setLastError(error)
          setLastErrorType(errorType || null)
          
          setMicPermission('denied')
        })

        voiceService.setOnUserJoined((userId, micEnabled) => {
          console.log('👤 User joined voice:', userId, 'Mic enabled:', micEnabled)
          setActiveVoiceUsers((prev) => new Set([...prev, userId]))
          
          if (micEnabled) {
            setMicEnabledUsers((prev) => new Set([...prev, userId]))
          }
        })

        voiceService.setOnUserLeft((userId) => {
          console.log('👋 User left voice:', userId)
          setActiveVoiceUsers((prev) => {
            const newSet = new Set(prev)
            newSet.delete(userId)
            return newSet
          })
          setMicEnabledUsers((prev) => {
            const newSet = new Set(prev)
            newSet.delete(userId)
            return newSet
          })
        })

        voiceService.setOnUserMicChanged((userId, micEnabled) => {
          console.log('🎤 User mic changed:', userId, 'Enabled:', micEnabled)
          setMicEnabledUsers((prev) => {
            const newSet = new Set(prev)
            if (micEnabled) {
              newSet.add(userId)
            } else {
              newSet.delete(userId)
            }
            return newSet
          })
        })

        voiceService.setOnCapabilityChange((hasMic) => {
          setHasMicrophone(hasMic)
        })

        // AUTO-JOIN voice chat (listen-only mode)
        console.log('🎧 Auto-joining voice chat...')
        const joined = await voiceService.joinVoiceChat()
        
        if (joined) {
          console.log('✅ Successfully joined voice chat (listen-only mode)')
        } else {
          console.error('❌ Failed to auto-join voice chat')
        }
      }
      
      initVoiceService()
    }
    
    // Cleanup only when leaving the room entirely (no roomId in URL)
    return () => {
      const currentRoomIdCheck = getRoomId()
      if (!currentRoomIdCheck && currentRoomId) {
        console.log('🔇 Cleaning up voice service - left room')
        voiceService.cleanup()
        setIsInitialized(false)
        setCurrentRoomId('')
        setActiveVoiceUsers(new Set())
        setMicEnabledUsers(new Set())
        setIsInVoiceChat(false)
        setIsMicEnabled(false)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextRoomId, searchParams, location.pathname, currentRoomId])

  // Check microphone permission on mount
  useEffect(() => {
    const checkPermission = async () => {
      try {
        if (navigator.permissions && navigator.permissions.query) {
          const result = await navigator.permissions.query({ name: 'microphone' as PermissionName })
          setMicPermission(result.state as 'granted' | 'denied' | 'prompt')
          
          result.onchange = () => {
            const newState = result.state as 'granted' | 'denied' | 'prompt'
            setMicPermission(newState)
            
            if (newState === 'granted' && lastError) {
              setLastError(null)
              setLastErrorType(null)
              // toast({
              //   title: "Microphone Access Granted",
              //   description: "You can now use voice chat",
              // })
            }
          }
        }
      } catch (error) {
        console.warn('Permissions API not supported:', error)
      }
    }

    checkPermission()
  }, [lastError])

  /**
   * Get appropriate toast configuration based on error type
   * (Currently disabled - toasts are hidden)
   */
  // const getErrorToastConfig = (error: string, errorType?: MediaErrorType) => {
  //   const baseConfig = {
  //     variant: "destructive" as const,
  //   }

  //   switch (errorType) {
  //     case 'denied':
  //       return {
  //         ...baseConfig,
  //         title: "Microphone Access Denied",
  //         description: "Please allow microphone access in your browser settings to speak.",
  //         duration: 7000,
  //       }
  //     case 'device':
  //       return {
  //         ...baseConfig,
  //         title: "No Microphone Found",
  //         description: "Please connect a microphone to speak.",
  //         duration: 7000,
  //       }
  //     case 'system':
  //       return {
  //         ...baseConfig,
  //         title: "Microphone In Use",
  //         description: "Your microphone is being used by another application.",
  //         duration: 7000,
  //       }
  //     case 'constraint':
  //       return {
  //         ...baseConfig,
  //         title: "Microphone Configuration Error",
  //         description: "Your microphone doesn't support the required settings.",
  //         duration: 5000,
  //       }
  //     default:
  //       return {
  //         ...baseConfig,
  //         title: "Microphone Error",
  //         description: error,
  //         duration: 5000,
  //       }
  //   }
  // }

  /**
   * Join voice chat (already auto-joins, but exposed for manual control)
   */
  const joinVoiceChat = async () => {
    if (!isInitialized) {
      // toast({
      //   title: "Not Ready",
      //   description: "Voice service is not initialized yet.",
      //   variant: "destructive",
      // })
      return
    }

    const success = await voiceService.joinVoiceChat()
    
    if (success) {
      // toast({
      //   title: "Joined Voice Chat",
      //   description: "You can now hear other players. Click the mic button to speak.",
      // })
    }
  }

  /**
   * Leave voice chat completely
   */
  const leaveVoiceChat = () => {
    voiceService.leaveVoiceChat()
    // toast({
    //   title: "Left Voice Chat",
    //   description: "You are no longer in voice chat.",
    // })
  }

  /**
   * Toggle microphone (enable/disable speaking)
   */
  const toggleMicrophone = async () => {
    if (!isInitialized) {
      // toast({
      //   title: "Not Ready",
      //   description: "Voice service is not initialized yet.",
      //   variant: "destructive",
      // })
      return
    }

    if (!isInVoiceChat) {
      // toast({
      //   title: "Not in Voice Chat",
      //   description: "Join voice chat first to use your microphone.",
      //   variant: "destructive",
      // })
      return
    }

    if (isMicEnabled) {
      // Disable microphone
      const success = await voiceService.disableMicrophone()
      if (success) {
        // toast({
        //   title: "Microphone Off",
        //   description: "Others can't hear you now. You can still hear them.",
        // })
      }
    } else {
      // Enable microphone
      setMicPermission('checking')
      const success = await voiceService.enableMicrophone()
      
      if (success) {
        setMicPermission('granted')
        setLastError(null)
        setLastErrorType(null)
        setHasMicrophone(true)
        // toast({
        //   title: "Microphone On",
        //   description: "Others can now hear you!",
        // })
      } else {
        setMicPermission('denied')
      }
    }
  }

  /**
   * Retry enabling microphone after a failure
   */
  const retryMicrophone = async () => {
    if (!isInitialized) {
      // toast({
      //   title: "Not Ready",
      //   description: "Voice service is not initialized yet.",
      //   variant: "destructive",
      // })
      return
    }

    console.log('🔄 Retrying microphone access...')
    setMicPermission('checking')
    setLastError(null)
    setLastErrorType(null)
    
    const success = await voiceService.retryEnableMicrophone()
    
    if (success) {
      setMicPermission('granted')
      // toast({
      //   title: "Microphone Connected",
      //   description: "Successfully connected to microphone!",
      // })
    } else {
      setMicPermission('denied')
    }
  }

  // Mute/unmute individual players (local only)
  const mutePlayer = (playerId: string) => {
    setMutedPlayers(prev => new Set([...prev, playerId]))
    
    const audioElement = document.getElementById(`voice-${playerId}`) as HTMLAudioElement
    if (audioElement) {
      audioElement.muted = true
    }
    
    // toast({
    //   title: "Player Muted",
    //   description: "You won't hear this player anymore.",
    //   duration: 2000,
    // })
  }

  const unmutePlayer = (playerId: string) => {
    setMutedPlayers(prev => {
      const newSet = new Set(prev)
      newSet.delete(playerId)
      return newSet
    })
    
    const audioElement = document.getElementById(`voice-${playerId}`) as HTMLAudioElement
    if (audioElement && globalSpeakerEnabled) {
      audioElement.muted = false
    }
    
    // toast({
    //   title: "Player Unmuted",
    //   description: "You can now hear this player.",
    //   duration: 2000,
    // })
  }

  const isPlayerMuted = (playerId: string) => {
    return mutedPlayers.has(playerId)
  }

  // Global speaker control (mutes all incoming audio)
  const toggleGlobalSpeaker = () => {
    const newState = !globalSpeakerEnabled
    setGlobalSpeakerEnabled(newState)
    
    // Update all audio elements
    activeVoiceUsers.forEach(userId => {
      if (!mutedPlayers.has(userId)) {
        const audioElement = document.getElementById(`voice-${userId}`) as HTMLAudioElement
        if (audioElement) {
          audioElement.muted = !newState
        }
      }
    })
    
    // toast({
    //   title: newState ? "Speaker On" : "Speaker Off",
    //   description: newState ? "You can hear other players" : "All players are muted",
    // })
  }

  const contextValue: VoiceContextValue = {
    isInVoiceChat,
    isMicEnabled,
    joinVoiceChat,
    leaveVoiceChat,
    toggleMicrophone,
    retryMicrophone,
    activeVoiceUsers,
    micEnabledUsers,
    mutedPlayers,
    mutePlayer,
    unmutePlayer,
    isPlayerMuted,
    globalSpeakerEnabled,
    toggleGlobalSpeaker,
    micPermission,
    isInitialized,
    hasMicrophone,
    lastError,
    lastErrorType,
  }

  return (
    <VoiceContext.Provider value={contextValue}>
      {children}
    </VoiceContext.Provider>
  )
}
