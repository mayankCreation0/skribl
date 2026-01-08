import React from 'react'
import { Mic, MicOff, Volume2, VolumeX, Loader2, AlertCircle } from 'lucide-react'
import { useVoice } from '../../context/VoiceContext'
import { cn } from '../../lib/utils'

interface PlayerVoiceControlsProps {
  playerId: string
  isMe?: boolean
  className?: string
  size?: 'xs' | 'sm' | 'md'
  showStatus?: boolean
  vertical?: boolean
}

/**
 * PlayerVoiceControls - Voice controls for each player
 * NEW BEHAVIOR:
 * - Shows mic status for ALL players (on/off)
 * - Shows speaker control ONLY for players with mic ON
 * - Always visible (players are auto-joined to voice chat)
 */
const PlayerVoiceControls: React.FC<PlayerVoiceControlsProps> = ({
  playerId,
  isMe = false,
  className,
  size = 'md',
  showStatus = false,
  vertical = false
}) => {
  const {
    isMicEnabled,
    isInVoiceChat,
    toggleMicrophone,
    activeVoiceUsers,
    micEnabledUsers,
    isPlayerMuted,
    mutePlayer,
    unmutePlayer,
    globalSpeakerEnabled,
    micPermission,
    lastError
  } = useVoice()

  // Check if this player is in voice chat
  // NOTE: On mobile / slow networks, the voice presence list can lag behind UI.
  // We still want to show a mic status icon for every player (at minimum "off").
  const isInVoice = activeVoiceUsers.has(playerId) || (isMe && isInVoiceChat)

  // Check if this player has their mic enabled (speaking)
  const hasMicOn = isMe ? isMicEnabled : micEnabledUsers.has(playerId)

  // Check if I've muted this player locally
  const isMuted = isPlayerMuted(playerId)

  // Loading and error states (only for me)
  const isLoading = isMe && micPermission === 'checking'
  const hasError = isMe && lastError !== null && micPermission === 'denied'

  const iconSize = size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'
  const buttonSize = size === 'xs' ? 'w-4 h-4' : size === 'sm' ? 'w-5 h-5' : 'w-6 h-6'

  const handleMicToggle = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isMe) {
      await toggleMicrophone()
    }
  }

  const handleSpeakerToggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!isMe && hasMicOn) {
      if (isMuted) {
        unmutePlayer(playerId)
      } else {
        mutePlayer(playerId)
      }
    }
  }

  const getMicButtonStyle = () => {
    if (hasError) {
      return "bg-red-500 hover:bg-red-600 text-white"
    }
    if (hasMicOn) {
      return "bg-green-500 hover:bg-green-600 text-white"
    }
    return "bg-gray-400 hover:bg-gray-500 text-white"
  }

  const getMicTooltip = () => {
    if (isMe) {
      if (hasError) {
        return "Microphone error - Click to retry"
      }
      if (isLoading) {
        return "Connecting to microphone..."
      }
      return hasMicOn ? "Turn off microphone" : "Turn on microphone"
    } else {
      return hasMicOn ? "Microphone is on" : "Microphone is off"
    }
  }

  // Always show at least a mic status indicator for every player,
  // even if voice presence hasn't synced yet.

  return (
    <div className={cn(vertical ? "flex flex-col items-center gap-1" : "flex items-center gap-2", className)}>
      {/* Microphone Status/Control */}
      {isMe ? (
        // For me: Interactive button to toggle mic
        <button
          onClick={handleMicToggle}
          disabled={isLoading}
          className={cn(
            "flex items-center justify-center rounded-full transition-all",
            buttonSize,
            getMicButtonStyle(),
            "focus:outline-none focus:ring-2 focus:ring-offset-1",
            hasError ? "focus:ring-red-500 animate-pulse" : "focus:ring-green-500",
            isLoading && "opacity-70 cursor-wait"
          )}
          aria-label={getMicTooltip()}
          title={getMicTooltip()}
        >
          {isLoading ? (
            <Loader2 className={cn(iconSize, "animate-spin")} />
          ) : hasError ? (
            <AlertCircle className={iconSize} />
          ) : hasMicOn ? (
            <Mic className={iconSize} />
          ) : (
            <MicOff className={iconSize} />
          )}
        </button>
      ) : (
        // For others: Status indicator (non-interactive)
        <div
          className={cn(
            "flex items-center justify-center rounded-full",
            buttonSize,
            hasMicOn
              ? "bg-green-500/20 text-green-600 dark:text-green-400"
              : "bg-gray-400/20 text-gray-600 dark:text-gray-400"
          )}
          title={getMicTooltip()}
        >
          {hasMicOn ? (
            <Mic className={iconSize} />
          ) : (
            <MicOff className={iconSize} />
          )}
        </div>
      )}

      {/* Status text - Optional */}
      {isMe && showStatus && (
        <span className={cn(
          "text-xs",
          hasError ? "text-red-600 dark:text-red-400" :
            hasMicOn ? "text-green-600 dark:text-green-400" :
              "text-gray-600 dark:text-gray-400"
        )}>
          {hasError ? "Error" : hasMicOn ? "On" : "Off"}
        </span>
      )}

      {/* Speaker Control - ONLY for other players with mic ON */}
      {!isMe && hasMicOn && (
        <button
          onClick={handleSpeakerToggle}
          className={cn(
            "flex items-center justify-center rounded-full transition-all",
            buttonSize,
            !isMuted && globalSpeakerEnabled
              ? "bg-blue-500 hover:bg-blue-600 text-white"
              : "bg-red-500 hover:bg-red-600 text-white",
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
