import React from 'react'
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react'
import { useVoice } from '../../context/VoiceContext'
import { cn } from '../../lib/utils'
import { socket } from '../../services/socket'

interface PlayerVoiceControlsProps {
  playerId: string
  isMe?: boolean
  className?: string
  size?: 'sm' | 'md'
}

/**
 * PlayerVoiceControls - Inline mic and speaker controls for each player
 * Shows mic status and allows per-player speaker control
 */
const PlayerVoiceControls: React.FC<PlayerVoiceControlsProps> = ({ 
  playerId, 
  isMe = false,
  className,
  size = 'md'
}) => {
  const { 
    isMicEnabled, 
    toggleMicrophone, 
    activeVoiceUsers, 
    isPlayerMuted,
    mutePlayer,
    unmutePlayer,
    globalSpeakerEnabled
  } = useVoice()

  const isInVoice = activeVoiceUsers.has(playerId) || (isMe && isMicEnabled)
  const isMuted = isPlayerMuted(playerId)

  const iconSize = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'
  const buttonSize = size === 'sm' ? 'w-6 h-6' : 'w-8 h-8'

  const handleMicToggle = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isMe) {
      await toggleMicrophone()
    }
  }

  const handleSpeakerToggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!isMe) {
      if (isMuted) {
        unmutePlayer(playerId)
      } else {
        mutePlayer(playerId)
      }
    }
  }

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {/* Microphone Control - Only for the current user */}
      {isMe && (
        <button
          onClick={handleMicToggle}
          className={cn(
            "flex items-center justify-center rounded-full transition-all",
            buttonSize,
            isMicEnabled
              ? "bg-green-500 hover:bg-green-600 text-white"
              : "bg-gray-400 hover:bg-gray-500 text-white",
            "focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-green-500"
          )}
          aria-label={isMicEnabled ? "Turn off microphone" : "Turn on microphone"}
          title={isMicEnabled ? "Turn off microphone" : "Turn on microphone"}
        >
          {isMicEnabled ? (
            <Mic className={iconSize} />
          ) : (
            <MicOff className={iconSize} />
          )}
        </button>
      )}

      {/* Mic Status Indicator - For other players */}
      {!isMe && isInVoice && (
        <div
          className={cn(
            "flex items-center justify-center rounded-full",
            buttonSize,
            "bg-green-500/20 text-green-600 dark:text-green-400"
          )}
          title="User is in voice chat"
        >
          <Mic className={iconSize} />
        </div>
      )}

      {/* Speaker Control - For other players only */}
      {!isMe && isInVoice && (
        <button
          onClick={handleSpeakerToggle}
          className={cn(
            "flex items-center justify-center rounded-full transition-all",
            buttonSize,
            !isMuted && globalSpeakerEnabled
              ? "bg-blue-500 hover:bg-blue-600 text-white"
              : "bg-gray-400 hover:bg-gray-500 text-white",
            "focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500"
          )}
          aria-label={isMuted ? "Unmute this player" : "Mute this player"}
          title={isMuted ? "Unmute this player" : "Mute this player"}
        >
          {!isMuted && globalSpeakerEnabled ? (
            <Volume2 className={iconSize} />
          ) : (
            <VolumeX className={iconSize} />
          )}
        </button>
      )}
    </div>
  )
}

export default PlayerVoiceControls

