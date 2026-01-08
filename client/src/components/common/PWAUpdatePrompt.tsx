import { useEffect, useState } from 'react'
import { Button } from '../ui/button'
import { toast } from '../../hooks/use-toast'
import { RefreshCw, X, Sparkles } from 'lucide-react'
import useIsMobile from '../../hooks/useIsMobile'

/**
 * PWA Update Prompt Component
 * Shows a notification when a new version is available
 */
export function PWAUpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const isMobile = useIsMobile()

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => {
        setRegistration(reg)

        // Check for updates periodically
        const checkForUpdates = () => {
          reg.update().catch((error) => {
            console.warn('SW update check failed:', error)
          })
        }

        // Check every 60 seconds
        const updateInterval = setInterval(checkForUpdates, 60000)

        // Listen for new service worker
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing

          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (
                newWorker.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                // New service worker available
                console.log('🎉 New version available!')
                setShowUpdate(true)

                toast({
                  title: "Update Available! 🎉",
                  description: "A new version of skribl is ready. Refresh to get the latest features and improvements.",
                  duration: 10000,
                  action: (
                    <Button
                      size="sm"
                      onClick={handleUpdate}
                      className="gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Update Now
                    </Button>
                  ),
                })
              }
            })
          }
        })

        return () => {
          clearInterval(updateInterval)
        }
      })
    }
  }, [])

  const handleUpdate = () => {
    if (registration?.waiting) {
      // Tell the service worker to skip waiting
      registration.waiting.postMessage({ type: 'SKIP_WAITING' })
      
      // Reload the page when the new service worker takes control
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload()
      })
    } else {
      // Just reload if no waiting worker
      window.location.reload()
    }
  }

  const handleDismiss = () => {
    setShowUpdate(false)
  }

  if (!showUpdate) return null

  // Mobile-optimized layout
  if (isMobile) {
    return (
      <div 
        className="fixed bottom-0 left-0 right-0 z-[9999] animate-in slide-in-from-bottom-5"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-600 text-white shadow-2xl">
          {/* Decorative top border */}
          <div className="h-1 bg-gradient-to-r from-transparent via-white/30 to-transparent"></div>
          
          <div className="px-4 py-4 space-y-3">
            {/* Header with icon */}
            <div className="flex items-start gap-3">
              <div className="bg-white/20 p-2 rounded-lg shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-base mb-1">New Version Available! 🎉</h3>
                <p className="text-sm opacity-90 leading-relaxed">
                  Update now to get the latest features and bug fixes.
                </p>
              </div>
              <button
                onClick={handleDismiss}
                className="text-white/80 hover:text-white transition-colors p-1 shrink-0 touch-manipulation"
                aria-label="Dismiss"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Action buttons - stacked on mobile */}
            <div className="flex flex-col gap-2">
              <Button
                size="lg"
                variant="secondary"
                onClick={handleUpdate}
                className="w-full gap-2 font-semibold text-base py-3 touch-manipulation"
              >
                <RefreshCw className="w-5 h-5" />
                Update Now
              </Button>
              <Button
                size="lg"
                variant="ghost"
                onClick={handleDismiss}
                className="w-full text-white hover:bg-white/20 font-medium py-2 touch-manipulation"
              >
                Update Later
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Desktop layout
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] animate-in slide-in-from-bottom-5">
      <div className="bg-gradient-to-r from-violet-500 to-purple-600 text-white rounded-lg shadow-2xl p-4 flex items-center gap-4 max-w-md">
        <div className="flex-1">
          <h3 className="font-bold text-sm mb-1">New Version Available! 🎉</h3>
          <p className="text-xs opacity-90">
            Update now to get the latest features and bug fixes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={handleUpdate}
            className="gap-2 font-semibold"
          >
            <RefreshCw className="w-4 h-4" />
            Update
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleDismiss}
            className="text-white hover:bg-white/20"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

