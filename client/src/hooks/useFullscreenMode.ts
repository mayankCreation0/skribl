import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Hook to enable fullscreen mode on mobile when a room ID is present in URL
 * This maximizes screen real estate during active gameplay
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
      // Fullscreen mode for active game
      if (viewportMeta) {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
        );
      }

      // Add fullscreen class to body for additional styling
      document.body.classList.add('fullscreen-mode');
      
      // Hide address bar on mobile
      window.scrollTo(0, 1);
      
      // Request fullscreen on supported devices
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {
          // Fullscreen request failed, ignore
        });
      }
    } else {
      // Normal mode when no room ID
      if (viewportMeta) {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0'
        );
      }

      // Remove fullscreen class
      document.body.classList.remove('fullscreen-mode');

      // Exit fullscreen if active
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {
          // Exit fullscreen failed, ignore
        });
      }
    }

    // Cleanup on unmount
    return () => {
      if (isMobileDevice && viewportMeta) {
        viewportMeta.setAttribute(
          'content',
          'width=device-width, initial-scale=1.0'
        );
      }
      document.body.classList.remove('fullscreen-mode');
    };
  }, [hasRoomId]);

  return hasRoomId;
}

