import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Hook to enable fullscreen mode on mobile when a room ID is present in URL
 * This maximizes screen real estate during active gameplay by:
 * - Using modern viewport units (dvh, svh)
 * - Triggering minimal-ui mode on mobile browsers
 * - Preventing overscroll and pull-to-refresh
 * - Auto-hiding browser chrome (URL bar) through scroll tricks
 */
export function useFullscreenMode() {
  const [searchParams] = useSearchParams();
  const roomId = searchParams.get('roomId');
  const hasRoomId = !!roomId;

  useEffect(() => {
    // Only apply on mobile devices
    const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );

    if (!isMobileDevice) return;

    const viewportMeta = document.querySelector('meta[name="viewport"]');
    
    if (hasRoomId) {
      // Enhanced fullscreen mode for active game
      if (viewportMeta) {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content, minimal-ui'
        );
      }

      // Add fullscreen class to body for additional styling
      document.body.classList.add('fullscreen-mode');
      
      // Modern approach to hide address bar on mobile browsers
      // Multiple techniques to maximize compatibility
      const hideAddressBar = () => {
        // Method 1: Scroll trick (works on iOS Safari)
        window.scrollTo(0, 1);
        
        // Method 2: Use setTimeout to ensure it runs after layout
        setTimeout(() => {
          window.scrollTo(0, 1);
        }, 100);
        
        // Method 3: Visual viewport API (modern browsers)
        if ('visualViewport' in window && window.visualViewport) {
          window.visualViewport.addEventListener('resize', () => {
            window.scrollTo(0, 1);
          });
        }
      };
      
      // Execute immediately
      hideAddressBar();
      
      // Execute after page fully loaded
      if (document.readyState === 'complete') {
        hideAddressBar();
      } else {
        window.addEventListener('load', hideAddressBar);
      }
      
      // Re-hide on orientation change
      window.addEventListener('orientationchange', hideAddressBar);
      
      // Request fullscreen API on supported devices (Android Chrome)
      // This provides true fullscreen without browser chrome
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {
          // Fullscreen API not available or denied, fallback to minimal-ui mode
        });
      } 
      // iOS Safari alternative (standalone mode simulation)
      else if ((document.documentElement as any).webkitRequestFullscreen) {
        (document.documentElement as any).webkitRequestFullscreen().catch(() => {
          // iOS fullscreen failed, use minimal-ui fallback
        });
      }
      
      // Prevent pull-to-refresh and overscroll
      document.body.style.overscrollBehavior = 'none';
      document.documentElement.style.overscrollBehavior = 'none';
      
    } else {
      // Normal mode when no room ID
      if (viewportMeta) {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content'
        );
      }

      // Remove fullscreen class
      document.body.classList.remove('fullscreen-mode');

      // Exit fullscreen if active
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {
          // Exit fullscreen failed, ignore
        });
      } else if ((document as any).webkitFullscreenElement) {
        (document as any).webkitExitFullscreen().catch(() => {
          // iOS exit fullscreen failed, ignore
        });
      }
      
      // Restore overscroll behavior
      document.body.style.overscrollBehavior = '';
      document.documentElement.style.overscrollBehavior = '';
    }

    // Cleanup on unmount
    return () => {
      if (isMobileDevice && viewportMeta) {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content'
        );
      }
      document.body.classList.remove('fullscreen-mode');
      document.body.style.overscrollBehavior = '';
      document.documentElement.style.overscrollBehavior = '';
    };
  }, [hasRoomId]);

  return hasRoomId;
}

