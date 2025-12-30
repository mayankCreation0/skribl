import React from 'react'
import { AlertCircle, RefreshCw, Settings, Volume2 } from 'lucide-react'
import { useVoice } from '../../context/VoiceContext'
import { Button } from '../../components/ui/button'
import { getBrowserInfo } from '../../utils/mediaUtils'

/**
 * MicrophoneErrorAlert - Shows helpful error messages and retry options
 * when microphone access fails
 */
const MicrophoneErrorAlert: React.FC = () => {
  const { 
    lastError, 
    lastErrorType, 
    retryMicrophone, 
    micPermission,
    hasMicrophone 
  } = useVoice()

  const [isRetrying, setIsRetrying] = React.useState(false)

  // Don't show if no error or permission is granted
  if (!lastError || micPermission === 'granted') {
    return null
  }

  const handleRetry = async () => {
    setIsRetrying(true)
    try {
      await retryMicrophone()
    } finally {
      // Keep showing retry button for a moment
      setTimeout(() => setIsRetrying(false), 1000)
    }
  }

  const browserInfo = getBrowserInfo()

  /**
   * Get browser-specific instructions
   */
  const getBrowserInstructions = () => {
    if (browserInfo.isSafari) {
      return "In Safari, click the microphone icon in the address bar and select 'Allow'."
    } else if (browserInfo.name === 'Chrome') {
      return "In Chrome, click the lock icon in the address bar and change microphone settings."
    } else if (browserInfo.name === 'Firefox') {
      return "In Firefox, click the permissions icon in the address bar and enable microphone access."
    }
    return "Check your browser settings to allow microphone access for this site."
  }

  /**
   * Get specific help based on error type
   */
  const getHelpContent = () => {
    const isSecure = window.location.protocol === 'https:' || window.location.hostname === 'localhost'
    
    switch (lastErrorType) {
      case 'denied':
        return (
          <div className="space-y-2">
            <p className="text-sm">To enable voice chat:</p>
            <ol className="text-sm list-decimal list-inside space-y-1 ml-2">
              <li>{getBrowserInstructions()}</li>
              {browserInfo.isMobile && <li>Refresh the page after changing permissions</li>}
              <li>Click "Retry" below to try again</li>
            </ol>
          </div>
        )
      
      case 'device':
        if (browserInfo.isMobile && !isSecure) {
          return (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-red-600">⚠️ HTTPS Required</p>
              <p className="text-sm">Microphone access requires a secure connection (HTTPS) on mobile devices.</p>
              <ol className="text-sm list-decimal list-inside space-y-1 ml-2">
                <li>Access this site using https://</li>
                <li>Or use on desktop for testing</li>
              </ol>
            </div>
          )
        }
        return (
          <div className="space-y-2">
            <p className="text-sm">To fix this issue:</p>
            <ol className="text-sm list-decimal list-inside space-y-1 ml-2">
              <li>Check your device has a working microphone</li>
              {browserInfo.isMobile && <li>Make sure no other apps are using the microphone</li>}
              {browserInfo.isMobile && <li>Try closing and reopening your browser</li>}
              <li>Check your {browserInfo.isMobile ? 'device' : 'system'} sound settings</li>
              <li>Click "Retry" after checking</li>
            </ol>
          </div>
        )
      
      case 'system':
        return (
          <div className="space-y-2">
            <p className="text-sm">To fix this issue:</p>
            <ol className="text-sm list-decimal list-inside space-y-1 ml-2">
              <li>Close other apps using your microphone {browserInfo.isMobile ? '(WhatsApp, Telegram, etc.)' : '(Zoom, Teams, etc.)'}</li>
              <li>Check your system audio settings</li>
              <li>Restart your browser if needed</li>
              <li>Click "Retry" after closing other apps</li>
            </ol>
          </div>
        )
      
      default:
        return (
          <div className="space-y-2">
            <p className="text-sm">Try these steps:</p>
            <ol className="text-sm list-decimal list-inside space-y-1 ml-2">
              <li>Check your microphone is connected</li>
              <li>Allow microphone access in browser settings</li>
              {browserInfo.isMobile && !isSecure && <li className="text-red-600 font-semibold">⚠️ Use HTTPS connection on mobile</li>}
              <li>Refresh the page and try again</li>
            </ol>
          </div>
        )
    }
  }

  const getIcon = () => {
    switch (lastErrorType) {
      case 'denied':
        return <Settings className="h-5 w-5" />
      case 'device':
        return <Volume2 className="h-5 w-5" />
      default:
        return <AlertCircle className="h-5 w-5" />
    }
  }

  const getTitle = () => {
    if (!hasMicrophone && lastErrorType === 'device') {
      return 'No Microphone Found'
    }
    switch (lastErrorType) {
      case 'denied':
        return 'Microphone Access Denied'
      case 'device':
        return 'No Microphone Found'
      case 'system':
        return 'Microphone In Use'
      case 'constraint':
        return 'Microphone Configuration Error'
      default:
        return 'Microphone Error'
    }
  }

  return (
    <div className="mb-4 rounded-lg border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30 p-4">
      <div className="flex items-start gap-3">
        {getIcon()}
        <div className="flex-1 space-y-2">
          <h3 className="font-semibold text-red-800 dark:text-red-200">{getTitle()}</h3>
          <div className="text-red-700 dark:text-red-300">
            {getHelpContent()}
          </div>
          
          <div className="flex gap-2 mt-3">
            <Button
              onClick={handleRetry}
              disabled={isRetrying}
              size="sm"
              variant="outline"
              className="bg-white hover:bg-gray-50 text-gray-900 border-red-300"
            >
              {isRetrying ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Retrying...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Retry
                </>
              )}
            </Button>
            
            {browserInfo.isMobile && (
              <p className="text-xs text-red-600 dark:text-red-400 self-center">
                💡 Voice chat works best on desktop browsers
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default MicrophoneErrorAlert

