import { useEffect, useState } from 'react';

/**
 * Hook to detect keyboard visibility and get its height
 * Uses the VirtualKeyboard API (modern approach)
 * Reference: https://developer.mozilla.org/en-US/docs/Web/API/VirtualKeyboard_API
 */
export const useKeyboardHeight = () => {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if VirtualKeyboard API is supported
    const virtualKeyboard = navigator.virtualKeyboard;
    
    if (!virtualKeyboard) {
      console.log('VirtualKeyboard API not supported, falling back to Visual Viewport API');
      
      // Fallback to Visual Viewport API for browsers that don't support VirtualKeyboard API
      if (!window.visualViewport) return;

      const handleViewportChange = () => {
        const viewport = window.visualViewport;
        if (!viewport) return;

        const windowHeight = window.innerHeight;
        const viewportHeight = viewport.height;
        
        // Calculate keyboard height
        const kbHeight = windowHeight - viewportHeight - viewport.offsetTop;
        
        // Keyboard is visible if there's a significant height difference
        const isVisible = kbHeight > 100;
        
        setKeyboardHeight(isVisible ? kbHeight : 0);
        setIsKeyboardVisible(isVisible);
      };

      handleViewportChange();
      window.visualViewport.addEventListener('resize', handleViewportChange);
      window.visualViewport.addEventListener('scroll', handleViewportChange);

      return () => {
        window.visualViewport?.removeEventListener('resize', handleViewportChange);
        window.visualViewport?.removeEventListener('scroll', handleViewportChange);
      };
    }

    // Enable the VirtualKeyboard API - content will overlay instead of resize
    virtualKeyboard.overlaysContent = true;

    const handleGeometryChange = () => {
      const { height } = virtualKeyboard.boundingRect;
      const isVisible = height > 0;
      
      setKeyboardHeight(height);
      setIsKeyboardVisible(isVisible);
      
      console.log('Keyboard geometry changed:', { height, isVisible });
    };

    // Initial check
    handleGeometryChange();

    // Listen for geometry changes (when keyboard shows/hides)
    virtualKeyboard.addEventListener('geometrychange', handleGeometryChange);

    return () => {
      virtualKeyboard.removeEventListener('geometrychange', handleGeometryChange);
    };
  }, []);

  return { keyboardHeight, isKeyboardVisible };
};

