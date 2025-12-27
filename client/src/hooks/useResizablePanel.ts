import { useState, useEffect, useCallback, useRef } from 'react';

interface UseResizablePanelOptions {
  defaultHeight?: number;
  minHeight?: number;
  maxHeight?: number;
  storageKey?: string;
}

interface UseResizablePanelReturn {
  topHeight: number;
  isResizing: boolean;
  handleResizeStart: (clientY: number) => void;
  handleResizeMove: (clientY: number) => void;
  handleResizeEnd: () => void;
}

const useResizablePanel = ({
  defaultHeight = 50,
  minHeight = 30,
  maxHeight = 70,
  storageKey = 'canvas-panel-height',
}: UseResizablePanelOptions = {}): UseResizablePanelReturn => {
  // Load initial height from localStorage or use default
  const [topHeight, setTopHeight] = useState<number>(() => {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const parsed = parseFloat(stored);
      if (!isNaN(parsed) && parsed >= minHeight && parsed <= maxHeight) {
        return parsed;
      }
    }
    return defaultHeight;
  });

  const [isResizing, setIsResizing] = useState(false);
  const startYRef = useRef<number>(0);
  const startHeightRef = useRef<number>(0);
  const containerHeightRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  // Save to localStorage whenever height changes
  useEffect(() => {
    localStorage.setItem(storageKey, topHeight.toString());
  }, [topHeight, storageKey]);

  const handleResizeStart = useCallback((clientY: number) => {
    setIsResizing(true);
    startYRef.current = clientY;
    startHeightRef.current = topHeight;
    
    // Get the container height (viewport height minus header, etc.)
    const viewportHeight = window.innerHeight;
    containerHeightRef.current = viewportHeight;
    
    // Prevent text selection during drag
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ns-resize';
  }, [topHeight]);

  const handleResizeMove = useCallback((clientY: number) => {
    if (!isResizing) return;

    // Cancel any pending animation frame
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }

    // Use requestAnimationFrame for smooth updates
    rafRef.current = requestAnimationFrame(() => {
      const deltaY = clientY - startYRef.current;
      const containerHeight = containerHeightRef.current;
      
      // Calculate new height percentage
      const deltaPercent = (deltaY / containerHeight) * 100;
      const newHeight = startHeightRef.current + deltaPercent;
      
      // Clamp between min and max
      const clampedHeight = Math.max(minHeight, Math.min(maxHeight, newHeight));
      
      setTopHeight(clampedHeight);
    });
  }, [isResizing, minHeight, maxHeight]);

  const handleResizeEnd = useCallback(() => {
    setIsResizing(false);
    
    // Restore body styles
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    
    // Cancel any pending animation frame
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, []);

  // Add global mouse/touch move and end listeners when resizing
  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault();
      handleResizeMove(e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length > 0) {
        handleResizeMove(e.touches[0].clientY);
      }
    };

    const handleMouseUp = () => {
      handleResizeEnd();
    };

    const handleTouchEnd = () => {
      handleResizeEnd();
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    document.addEventListener('touchend', handleTouchEnd);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isResizing, handleResizeMove, handleResizeEnd]);

  return {
    topHeight,
    isResizing,
    handleResizeStart,
    handleResizeMove,
    handleResizeEnd,
  };
};

export default useResizablePanel;

