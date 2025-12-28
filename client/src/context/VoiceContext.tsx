import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { voiceService } from '../services/voiceService'
import { socket } from '../services/socket'
import { useRoom } from './RoomContext'
import { toast } from '../hooks/use-toast'

interface VoiceContextValue {
  isMicEnabled: boolean
  toggleMicrophone: () => Promise<void>
  activeVoiceUsers: Set<string>
  micPermission: 'granted' | 'denied' | 'prompt' | 'checking'
  isInitialized: boolean
  mutedPlayers: Set<string>
  mutePlayer: (playerId: string) => void
  unmutePlayer: (playerId: string) => void
  isPlayerMuted: (playerId: string) => boolean
  globalSpeakerEnabled: boolean
  toggleGlobalSpeaker: () => void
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
  const [isMicEnabled, setIsMicEnabled] = useState(false)
  const [activeVoiceUsers, setActiveVoiceUsers] = useState<Set<string>>(new Set())
  const [micPermission, setMicPermission] = useState<'granted' | 'denied' | 'prompt' | 'checking'>('prompt')
  const [isInitialized, setIsInitialized] = useState(false)
  const [mutedPlayers, setMutedPlayers] = useState<Set<string>>(new Set())
  const [globalSpeakerEnabled, setGlobalSpeakerEnabled] = useState(true)
  const { roomId } = useRoom()

  // Initialize voice service when room changes
  useEffect(() => {
    if (roomId && socket) {
      console.log('🎤 Initializing voice service for room:', roomId)
      voiceService.initialize(socket, roomId)
      setIsInitialized(true)

      // Setup callbacks
      voiceService.setOnStateChange((enabled) => {
        setIsMicEnabled(enabled)
      })

      voiceService.setOnError((error) => {
        console.error('Voice error:', error)
        toast({
          title: "Microphone Error",
          description: error,
          variant: "destructive",
        })
        setMicPermission('denied')
      })

      voiceService.setOnUserJoined((userId) => {
        setActiveVoiceUsers((prev) => new Set([...prev, userId]))
      })

      voiceService.setOnUserLeft((userId) => {
        setActiveVoiceUsers((prev) => {
          const newSet = new Set(prev)
          newSet.delete(userId)
          return newSet
        })
      })

      return () => {
        voiceService.cleanup()
        setIsInitialized(false)
      }
    }
  }, [roomId])

  // Check microphone permission on mount
  useEffect(() => {
    const checkPermission = async () => {
      try {
        if (navigator.permissions && navigator.permissions.query) {
          const result = await navigator.permissions.query({ name: 'microphone' as PermissionName })
          setMicPermission(result.state as 'granted' | 'denied' | 'prompt')
          
          // Listen for permission changes
          result.onchange = () => {
            setMicPermission(result.state as 'granted' | 'denied' | 'prompt')
          }
        }
      } catch (error) {
        // Permissions API not supported
        console.warn('Permissions API not supported')
      }
    }

    checkPermission()
  }, [])

  // Mute/unmute individual players
  const mutePlayer = (playerId: string) => {
    setMutedPlayers(prev => new Set([...prev, playerId]))
    
    // Mute the audio element
    const audioElement = document.getElementById(`voice-${playerId}`) as HTMLAudioElement
    if (audioElement) {
      audioElement.muted = true
    }
  }

  const unmutePlayer = (playerId: string) => {
    setMutedPlayers(prev => {
      const newSet = new Set(prev)
      newSet.delete(playerId)
      return newSet
    })
    
    // Unmute the audio element if global speaker is on
    const audioElement = document.getElementById(`voice-${playerId}`) as HTMLAudioElement
    if (audioElement && globalSpeakerEnabled) {
      audioElement.muted = false
    }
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
    
    toast({
      title: newState ? "Speaker On" : "Speaker Off",
      description: newState ? "You can hear other players" : "All players are muted",
    })
  }

  const toggleMicrophone = async () => {
    if (!isInitialized) {
      toast({
        title: "Not Ready",
        description: "Voice service is not initialized yet",
        variant: "destructive",
      })
      return
    }

    if (isMicEnabled) {
      // Disable microphone
      voiceService.disableVoice()
      toast({
        title: "Microphone Off",
        description: "You've left the voice chat",
      })
    } else {
      // Enable microphone
      setMicPermission('checking')
      const success = await voiceService.enableVoice()
      
      if (success) {
        setMicPermission('granted')
        toast({
          title: "Microphone On",
          description: "You've joined the voice chat",
        })
      } else {
        setMicPermission('denied')
      }
    }
  }

  const contextValue: VoiceContextValue = {
    isMicEnabled,
    toggleMicrophone,
    activeVoiceUsers,
    micPermission,
    isInitialized,
    mutedPlayers,
    mutePlayer,
    unmutePlayer,
    isPlayerMuted,
    globalSpeakerEnabled,
    toggleGlobalSpeaker,
  }

  return (
    <VoiceContext.Provider value={contextValue}>
      {children}
    </VoiceContext.Provider>
  )
}

