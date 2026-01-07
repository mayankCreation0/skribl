import React from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { useVoice } from '../../context/VoiceContext'
import { cn } from '../../lib/utils'

interface GlobalSpeakerControlProps {
  className?: string
}

/**
 * GlobalSpeakerControl - Master speaker control to mute/unmute all players
 * Typically used by the host to control all incoming audio at once
 */
const GlobalSpeakerControl: React.FC<GlobalSpeakerControlProps> = ({ className }) => {
  const { globalSpeakerEnabled, toggleGlobalSpeaker, activeVoiceUsers } = useVoice()

  // Always show speaker control so user can toggle it anytime
  // if (activeVoiceUsers.size === 0) {
  //   return null
  // }

  return (
    <button
      onClick={toggleGlobalSpeaker}
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg transition-all",
        globalSpeakerEnabled
          ? "bg-blue-500 hover:bg-blue-600 text-white"
          : "bg-gray-400 hover:bg-gray-500 text-white",
        "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500",
        className
      )}
      aria-label={globalSpeakerEnabled ? "Mute all players" : "Unmute all players"}
      title={globalSpeakerEnabled ? "Mute all players" : "Unmute all players"}
    >
      {globalSpeakerEnabled ? (
        <>
          <Volume2 className="w-5 h-5" />
          <span className="text-xs font-medium hidden sm:inline">Speaker On</span>
        </>
      ) : (
        <>
          <VolumeX className="w-5 h-5" />
          <span className="text-xs font-medium hidden sm:inline">Speaker Off</span>
        </>
      )}
    </button>
  )
}

export default GlobalSpeakerControl

