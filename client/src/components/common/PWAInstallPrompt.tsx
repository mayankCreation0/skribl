import { useState, useEffect } from 'react';
import { X, Download, Smartphone, Zap, Wifi, AlertCircle } from 'lucide-react';
import { Button } from '../ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstallPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [showDebugInfo, setShowDebugInfo] = useState(false);

  useEffect(() => {
    // Check if mobile
    const checkMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
    setIsMobile(checkMobile);

    // Check if already installed as PWA
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches 
      || (window.navigator as any).standalone 
      || document.referrer.includes('android-app://');

    // Check if user has dismissed before
    const dismissed = localStorage.getItem('pwa-prompt-dismissed');
    const dismissedTime = dismissed ? parseInt(dismissed) : 0;
    const threeDays = 3 * 24 * 60 * 60 * 1000;
    const shouldShowAgain = Date.now() - dismissedTime > threeDays;

    // Debug logging
    console.log('PWA Install Prompt Debug:', {
      isMobile: checkMobile,
      isStandalone,
      dismissed,
      shouldShowAgain: !dismissed || shouldShowAgain,
      userAgent: navigator.userAgent
    });

    // Only show on mobile, not installed, and not recently dismissed
    if (checkMobile && !isStandalone && (!dismissed || shouldShowAgain)) {
      // Show prompt after 3 seconds delay
      const timer = setTimeout(() => {
        setShowPrompt(true);
      }, 3000);

      return () => clearTimeout(timer);
    }

    // Capture the install prompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      console.log('beforeinstallprompt event fired!');
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    // Check if iOS (doesn't support beforeinstallprompt)
    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    
    if (isIOS) {
      // For iOS, just show instructions and dismiss
      console.log('iOS detected - showing manual instructions');
      // Don't dismiss, let user read instructions
      return;
    }

    if (!deferredPrompt) {
      // No install prompt available
      console.warn('No install prompt available. Possible reasons:', {
        'Service Worker': 'Not registered',
        'HTTPS': location.protocol === 'https:',
        'Manifest': document.querySelector('link[rel="manifest"]') ? 'Found' : 'Not found',
        'Already Installed': 'Possibly',
      });
      
      setShowDebugInfo(true);
      return;
    }

    try {
      // Show the install prompt (Android/Desktop)
      console.log('Triggering install prompt...');
      await deferredPrompt.prompt();

      // Wait for user choice
      const { outcome } = await deferredPrompt.userChoice;
      
      console.log('User choice:', outcome);
      
      if (outcome === 'accepted') {
        console.log('User accepted the install prompt');
      }

      // Clear the deferred prompt
      setDeferredPrompt(null);
      setShowPrompt(false);
    } catch (error) {
      console.error('Error during install:', error);
      setShowDebugInfo(true);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem('pwa-prompt-dismissed', Date.now().toString());
  };

  if (!showPrompt || !isMobile) return null;

  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isAndroid = /Android/i.test(navigator.userAgent);

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] animate-in fade-in duration-300"
        onClick={handleDismiss}
      />

      {/* Modal */}
      <div className="fixed bottom-4 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-full md:max-w-md z-[101] animate-in slide-in-from-bottom-8 duration-300">
        <div className="relative bg-gradient-to-br from-purple-500 to-pink-500 p-[2px] rounded-2xl shadow-2xl">
          {/* Close button */}
          <button
            onClick={handleDismiss}
            className="absolute -top-3 -right-3 z-10 bg-background rounded-full p-2 shadow-lg hover:scale-110 transition-transform"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Content */}
          <div className="bg-background rounded-2xl p-6 space-y-4">
            {/* Header */}
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
                <Smartphone className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold font-heading text-foreground">
                  Install Skrible App
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Get the best gaming experience!
                </p>
              </div>
            </div>

            {/* Features */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-8 h-8 bg-green-500/10 rounded-lg flex items-center justify-center">
                  <Zap className="w-4 h-4 text-green-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Lightning Fast</p>
                  <p className="text-xs text-muted-foreground">Less than 1 MB download</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center">
                  <Wifi className="w-4 h-4 text-blue-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Works Offline</p>
                  <p className="text-xs text-muted-foreground">Play anytime, anywhere</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-8 h-8 bg-purple-500/10 rounded-lg flex items-center justify-center">
                  <Smartphone className="w-4 h-4 text-purple-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Fullscreen Mode</p>
                  <p className="text-xs text-muted-foreground">No browser bars, more space</p>
                </div>
              </div>
            </div>

            {/* App Size Badge */}
            <div className="flex justify-center">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-full">
                <Download className="w-3.5 h-3.5 text-green-500" />
                <span className="text-xs font-semibold text-green-600 dark:text-green-400">
                  &lt; 1 MB
                </span>
              </div>
            </div>

            {/* Debug Info - when install not available */}
            {showDebugInfo && !isIOS && (
              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
                <div className="flex gap-2">
                  <AlertCircle className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-yellow-700 dark:text-yellow-400">
                      Automatic install not available
                    </p>
                    <p className="text-xs text-yellow-600 dark:text-yellow-500 mt-1">
                      {isAndroid 
                        ? "Try: Chrome Menu (⋮) → 'Install app' or 'Add to Home screen'"
                        : "Try: Browser menu → 'Add to Home screen'"
                      }
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDismiss}
                className="flex-1"
              >
                Maybe Later
              </Button>
              <Button
                size="sm"
                onClick={handleInstall}
                className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white border-0"
                disabled={showDebugInfo && !isIOS}
              >
                <Download className="w-4 h-4 mr-2" />
                {isIOS ? 'Got It!' : (deferredPrompt ? 'Install Now' : 'Show Guide')}
              </Button>
            </div>

            {/* Manual Instructions */}
            {(isIOS || showDebugInfo) && (
              <div className="pt-3 border-t border-border">
                {isIOS ? (
                  <p className="text-xs text-muted-foreground text-center leading-relaxed">
                    Tap the Share button{' '}
                    <span className="inline-flex mx-1 align-middle p-0.5 bg-blue-500/10 rounded">
                      <svg className="w-3 h-3 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z" />
                      </svg>
                    </span>
                    {' '}then{' '}
                    <span className="font-semibold text-foreground">"Add to Home Screen"</span>
                  </p>
                ) : isAndroid ? (
                  <p className="text-xs text-muted-foreground text-center leading-relaxed">
                    Tap Chrome menu{' '}
                    <span className="inline-flex mx-1 align-middle p-0.5 bg-blue-500/10 rounded font-bold text-blue-500">
                      ⋮
                    </span>
                    {' '}then{' '}
                    <span className="font-semibold text-foreground">"Install app"</span>
                    {' '}or{' '}
                    <span className="font-semibold text-foreground">"Add to Home screen"</span>
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

