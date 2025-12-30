/**
 * Media Utils - Robust media device access utilities
 * Inspired by salestool's reliable media handling approach
 */

export type MediaErrorType = 'denied' | 'device' | 'constraint' | 'system' | 'unknown'

export interface MediaResult {
  track: MediaStreamTrack | null
  stream: MediaStream | null
  error: Error | null
  errorType: MediaErrorType | null
  hasDevice: boolean
}

export interface AudioConstraints {
  echoCancellation?: boolean
  noiseSuppression?: boolean
  autoGainControl?: boolean
  sampleRate?: number
}

/**
 * Determine the type of media error for better user feedback
 */
function getMediaErrorType(error: Error): MediaErrorType {
  const errorStr = error.toString().toLowerCase()
  const errorName = (error as DOMException).name?.toLowerCase() || ''
  
  // Permission denied
  if (
    errorStr.includes('denied') ||
    errorStr.includes('permission') ||
    errorName === 'notallowederror'
  ) {
    return 'denied'
  }
  
  // No device found
  if (
    errorStr.includes('device') ||
    errorStr.includes('notfound') ||
    errorName === 'notfounderror' ||
    errorName === 'devicenotfounderror'
  ) {
    return 'device'
  }
  
  // Constraint not satisfied
  if (
    errorStr.includes('constraint') ||
    errorStr.includes('overconstrained') ||
    errorName === 'overconstrainederror' ||
    errorName === 'constraintnotsatisfied'
  ) {
    return 'constraint'
  }
  
  // System error
  if (
    errorStr.includes('abort') ||
    errorStr.includes('system') ||
    errorName === 'aborterror' ||
    errorName === 'notreadableerror'
  ) {
    return 'system'
  }
  
  return 'unknown'
}

/**
 * Get user-friendly error message based on error type
 */
export function getMediaErrorMessage(errorType: MediaErrorType): string {
  const browserInfo = getBrowserInfo()
  const isSecure = window.location.protocol === 'https:' || window.location.hostname === 'localhost'
  
  switch (errorType) {
    case 'denied':
      if (browserInfo.isMobile) {
        return 'Microphone access was denied. Please:\n1. Tap the lock icon in your browser address bar\n2. Enable microphone access\n3. Refresh the page and try again'
      }
      return 'Microphone access was denied. Please allow microphone access in your browser settings and try again.'
    
    case 'device':
      if (browserInfo.isMobile && !isSecure) {
        return 'Microphone access requires HTTPS. This site must be accessed via https:// for microphone to work on mobile devices.'
      }
      if (browserInfo.isMobile) {
        return 'No microphone detected. Please check:\n1. Your device has a working microphone\n2. No other apps are using it\n3. Try closing and reopening your browser'
      }
      return 'No microphone found. Please connect a microphone and try again.'
    
    case 'constraint':
      return 'Your microphone does not support the required settings. Trying with basic settings...'
    
    case 'system':
      return 'Your microphone is being used by another application. Please close other apps using the microphone and try again.'
    
    default:
      if (!isSecure && browserInfo.isMobile) {
        return 'Microphone access requires HTTPS on mobile devices. Please access this site via https://'
      }
      return 'Failed to access microphone. Please check your browser settings and try again.'
  }
}

/**
 * Request microphone access with comprehensive error handling
 * Similar to salestool's GetUserAudioMedia function
 */
export async function getUserAudioMedia(
  constraints: AudioConstraints | boolean = true
): Promise<MediaResult> {
  // Default result
  const result: MediaResult = {
    track: null,
    stream: null,
    error: null,
    errorType: null,
    hasDevice: false,
  }
  
  // If constraints is false, return early
  if (constraints === false) {
    return result
  }
  
  // Build audio constraints - use simpler constraints for mobile
  const browserInfo = getBrowserInfo()
  
  let audioConstraints
  if (browserInfo.isMobile) {
    // Mobile browsers often have issues with advanced constraints
    // Start with basic constraints
    console.log('📱 Using basic audio constraints for mobile')
    audioConstraints = constraints === true ? true : {
      echoCancellation: true,
      // Don't set noiseSuppression and autoGainControl on mobile - can cause issues
    }
  } else {
    // Desktop can handle advanced constraints
    audioConstraints = constraints === true ? {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    } : constraints
  }
  
  try {
    // First, check if navigator.mediaDevices is available
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Media devices API not supported in this browser')
    }
    
    console.log('🎤 Requesting microphone access with constraints:', audioConstraints)
    
    // Try to get the audio stream
    const stream = await navigator.mediaDevices.getUserMedia({ 
      audio: audioConstraints,
      video: false 
    })
    
    const audioTrack = stream.getAudioTracks()[0]
    
    if (audioTrack) {
      result.track = audioTrack
      result.stream = stream
      result.hasDevice = true
      
      console.log('✅ Microphone access granted:', {
        label: audioTrack.label,
        enabled: audioTrack.enabled,
        settings: audioTrack.getSettings(),
      })
    } else {
      throw new Error('No audio track available in stream')
    }
  } catch (error) {
    console.error('❌ Failed to access microphone:', error)
    
    const err = error as Error
    result.error = err
    result.errorType = getMediaErrorType(err)
    
    // For mobile devices with constraint errors, try with just 'true'
    if (result.errorType === 'constraint' && browserInfo.isMobile && constraints !== true) {
      console.log('⚠️ Mobile constraint error, retrying with audio: true...')
      return getUserAudioMedia(true)
    }
    
    // If constraint error on desktop, try again with simpler constraints
    if (result.errorType === 'constraint' && !browserInfo.isMobile && constraints !== true) {
      console.log('⚠️ Retrying with basic audio constraints...')
      return getUserAudioMedia(true)
    }
  }
  
  return result
}

/**
 * Check if microphone is available without requesting permission
 * Uses enumerateDevices which doesn't trigger permission prompt
 * 
 * Note: On mobile browsers (Android/iOS), device labels and details 
 * are only available AFTER permission is granted. We return true
 * to allow the permission request to proceed.
 */
export async function checkMicrophoneAvailability(): Promise<boolean> {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      console.warn('enumerateDevices not supported')
      // Assume device might be available, let getUserMedia handle it
      return true
    }
    
    const devices = await navigator.mediaDevices.enumerateDevices()
    const audioInputs = devices.filter(device => device.kind === 'audioinput')
    
    console.log('🎤 Audio input devices found:', audioInputs.length)
    
    // On mobile browsers, devices may show up without labels before permission
    // If we find ANY audioinput device, consider it available
    // If we find none, still return true to allow permission request
    // (mobile browsers often don't expose devices until after permission)
    const browserInfo = getBrowserInfo()
    
    if (browserInfo.isMobile) {
      console.log('📱 Mobile browser detected - assuming microphone available until permission check')
      return true // Always return true on mobile, let getUserMedia determine availability
    }
    
    return audioInputs.length > 0
  } catch (error) {
    console.error('Failed to check microphone availability:', error)
    // On error, assume device might be available
    return true
  }
}

/**
 * Check current microphone permission status
 */
export async function checkMicrophonePermission(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  try {
    // Check if Permissions API is available
    if (!navigator.permissions || !navigator.permissions.query) {
      return 'unsupported'
    }
    
    const result = await navigator.permissions.query({ name: 'microphone' as PermissionName })
    return result.state as 'granted' | 'denied' | 'prompt'
  } catch (error) {
    console.warn('Permissions API not supported or query failed:', error)
    return 'unsupported'
  }
}

/**
 * Get browser information for debugging
 */
export function getBrowserInfo(): {
  name: string
  isMobile: boolean
  isIOS: boolean
  isSafari: boolean
} {
  const ua = navigator.userAgent.toLowerCase()
  
  return {
    name: ua.includes('firefox') ? 'Firefox' :
          ua.includes('chrome') ? 'Chrome' :
          ua.includes('safari') ? 'Safari' :
          ua.includes('edge') ? 'Edge' : 'Unknown',
    isMobile: /mobile|android|iphone|ipad|ipod/.test(ua),
    isIOS: /iphone|ipad|ipod/.test(ua),
    isSafari: /safari/.test(ua) && !/chrome/.test(ua),
  }
}

/**
 * Create a silent audio track for fallback
 * Similar to salestool's canvas track approach
 */
export function createSilentAudioTrack(): MediaStreamTrack {
  // Create an audio context to generate a silent track
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
  const oscillator = audioContext.createOscillator()
  const gainNode = audioContext.createGain()
  
  // Set gain to 0 to make it silent
  gainNode.gain.value = 0
  
  oscillator.connect(gainNode)
  const destination = audioContext.createMediaStreamDestination()
  gainNode.connect(destination)
  
  oscillator.start()
  
  const track = destination.stream.getAudioTracks()[0]
  track.enabled = false // Disable by default
  
  return track
}

