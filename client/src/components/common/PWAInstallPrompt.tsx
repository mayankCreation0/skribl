import { useEffect, useState } from 'react'
import { Button } from '../ui/button'
import { Download, X, Info } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * PWA Install Prompt Component
 * Shows an install prompt for mobile/desktop PWA installation
 */
export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [showManualInstructions, setShowManualInstructions] = useState(false)
  const [isAndroid, setIsAndroid] = useState(false)
  const [hasUserInteracted, setHasUserInteracted] = useState(false)

  // Detect Android
  useEffect(() => {
    const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera
    const android = /android/i.test(userAgent)
    setIsAndroid(android)
    
    // Track user interaction
    const handleInteraction = () => {
      setHasUserInteracted(true)
    }
    
    window.addEventListener('click', handleInteraction, { once: true })
    window.addEventListener('touchstart', handleInteraction, { once: true })
    
    return () => {
      window.removeEventListener('click', handleInteraction)
      window.removeEventListener('touchstart', handleInteraction)
    }
  }, [])

  useEffect(() => {
    // Check if already installed
    const isInstalled = window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as any).standalone === true

    if (isInstalled) {
      if (import.meta.env.DEV) {
        console.log('✅ PWA already installed')
      }
      return
    }

    // Check if user dismissed the prompt before
    const dismissedTime = localStorage.getItem('pwa-install-dismissed')
    if (dismissedTime) {
      const daysSinceDismissed = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60 * 24)
      if (daysSinceDismissed < 7) {
        if (import.meta.env.DEV) {
          console.log('⏭️ Install prompt dismissed recently, will show again in', Math.ceil(7 - daysSinceDismissed), 'days')
        }
        return
      }
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the default mini-infobar from appearing
      // We'll show our custom prompt instead
      e.preventDefault()
      
      const promptEvent = e as BeforeInstallPromptEvent
      setDeferredPrompt(promptEvent)
      
      console.log('📱 beforeinstallprompt event fired - PWA is installable!')
      console.log('✅ Native install prompt is available')
      
      // Show prompt immediately if user has interacted, otherwise wait for interaction
      if (hasUserInteracted) {
        // Show immediately after a tiny delay to ensure UI is ready
        setTimeout(() => {
          setShowPrompt(true)
        }, 1000)
      } else {
        // Wait for user interaction or show after 2 seconds
        const timeout = setTimeout(() => {
          setShowPrompt(true)
        }, 2000)
        
        const interactionHandler = () => {
          clearTimeout(timeout)
          setShowPrompt(true)
          window.removeEventListener('click', interactionHandler)
          window.removeEventListener('touchstart', interactionHandler)
        }
        
        window.addEventListener('click', interactionHandler, { once: true })
        window.addEventListener('touchstart', interactionHandler, { once: true })
      }
    }
    
    // Debug: Log if beforeinstallprompt never fires
    const debugTimer = setTimeout(() => {
      if (!deferredPrompt) {
        console.warn('⚠️ beforeinstallprompt event did not fire after 10 seconds')
        console.warn('This might mean:')
        console.warn('1. PWA installability criteria not met')
        console.warn('2. Service worker not registered/active')
        console.warn('3. Manifest issues')
        console.warn('4. User engagement heuristics not met')
        
        // Check service worker status
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistration().then(reg => {
            if (reg) {
              console.log('✅ Service worker is registered:', reg.scope)
              console.log('Service worker state:', reg.active?.state || 'not active')
            } else {
              console.warn('❌ Service worker is NOT registered')
            }
          })
        }
      }
    }, 10000)

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    // Listen for successful installation
    window.addEventListener('appinstalled', () => {
      if (import.meta.env.DEV) {
        console.log('✅ PWA installed successfully')
      }
      setShowPrompt(false)
      setDeferredPrompt(null)
      setShowManualInstructions(false)
      localStorage.removeItem('pwa-install-dismissed')
    })

    // For Android: Show manual install option if beforeinstallprompt doesn't fire after 5 seconds
    // This helps when the event doesn't fire due to engagement heuristics
    if (isAndroid) {
      const manualInstallTimer = setTimeout(() => {
        if (!deferredPrompt && !showPrompt) {
          console.log('📱 Android detected - showing manual install option')
          // Only show if user has interacted
          if (hasUserInteracted) {
            setShowManualInstructions(true)
          }
        }
      }, 5000)

      return () => {
        clearTimeout(manualInstallTimer)
        clearTimeout(debugTimer)
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      }
    }

    return () => {
      clearTimeout(debugTimer)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [hasUserInteracted, isAndroid, deferredPrompt, showPrompt])

  const handleInstall = async () => {
    if (!deferredPrompt) return

    try {
      // Show the install prompt
      await deferredPrompt.prompt()
      
      // Wait for the user's response
      const { outcome } = await deferredPrompt.userChoice
      
      console.log(`User ${outcome} the install prompt`)
      
      if (outcome === 'accepted') {
        setShowPrompt(false)
      }
      
      // Clear the deferred prompt
      setDeferredPrompt(null)
    } catch (error) {
      console.error('Error showing install prompt:', error)
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    setShowManualInstructions(false)
    // Remember dismissal for 7 days
    localStorage.setItem('pwa-install-dismissed', Date.now().toString())
  }

  // Show automatic install prompt (when beforeinstallprompt fires)
  if (showPrompt && deferredPrompt) {
    return (
      <div className="fixed bottom-4 right-4 z-[9999] animate-in slide-in-from-bottom-5 max-w-sm">
        <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg shadow-2xl p-4">
          <div className="flex items-start gap-3 mb-3">
            <div className="bg-white/20 p-2 rounded-lg">
              <Download className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-sm mb-1">Install skribl</h3>
              <p className="text-xs opacity-90">
                Add to your home screen for a better gaming experience! Play offline, get notifications, and enjoy fullscreen mode.
              </p>
            </div>
            <button
              onClick={handleDismiss}
              className="text-white/80 hover:text-white transition-colors"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleInstall}
              className="flex-1 font-semibold"
            >
              <Download className="w-4 h-4 mr-2" />
              Install Now
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDismiss}
              className="text-white hover:bg-white/20"
            >
              Later
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Show manual install instructions for Android (fallback)
  if (showManualInstructions && isAndroid && !deferredPrompt) {
    return (
      <div className="fixed bottom-4 right-4 z-[9999] animate-in slide-in-from-bottom-5 max-w-sm">
        <div className="bg-gradient-to-br from-purple-500 to-pink-600 text-white rounded-lg shadow-2xl p-4">
          <div className="flex items-start gap-3 mb-3">
            <div className="bg-white/20 p-2 rounded-lg">
              <Info className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-sm mb-1">Install skribl on Android</h3>
              <div className="text-xs opacity-90 space-y-2 mt-2">
                <p className="font-semibold">Tap the menu (⋮) in Chrome:</p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                  <li>Tap "Add to Home screen"</li>
                  <li>Or look for "Install app"</li>
                </ol>
                <p className="text-[10px] opacity-75 mt-2">
                  You can also use the browser menu → "Add to Home screen"
                </p>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="text-white/80 hover:text-white transition-colors"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={handleDismiss}
            className="w-full font-semibold"
          >
            Got it!
          </Button>
        </div>
      </div>
    )
  }

  return null
}
