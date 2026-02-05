/**
 * Cross-browser fullscreen utilities
 * Based on mirotalk's implementation with support for:
 * - Standard API (Chrome, Firefox, Opera, Edge)
 * - WebKit (Safari)
 * - MS (IE11)
 */

interface FullscreenDocument extends Document {
  mozFullScreenElement?: Element;
  msFullscreenElement?: Element;
  webkitFullscreenElement?: Element;
  mozCancelFullScreen?: () => Promise<void>;
  msExitFullscreen?: () => Promise<void>;
  webkitExitFullscreen?: () => Promise<void>;
  webkitCancelFullScreen?: () => Promise<void>;
}

interface FullscreenDocumentElement extends HTMLElement {
  mozRequestFullScreen?: () => Promise<void>;
  webkitRequestFullscreen?: () => Promise<void>;
  msRequestFullscreen?: () => Promise<void>;
}

/**
 * Check if fullscreen is supported by the browser
 */
export function isFullscreenSupported(): boolean {
  const doc = document as FullscreenDocument;
  const docEl = document.documentElement as FullscreenDocumentElement;

  return !!(
    docEl.requestFullscreen ||
    docEl.webkitRequestFullscreen ||
    docEl.mozRequestFullScreen ||
    docEl.msRequestFullscreen
  );
}

/**
 * Check if currently in fullscreen mode
 */
export function isCurrentlyFullscreen(): boolean {
  const doc = document as FullscreenDocument;

  return !!(
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement
  );
}

/**
 * Request fullscreen mode (cross-browser)
 */
export async function requestFullscreen(): Promise<boolean> {
  const docEl = document.documentElement as FullscreenDocumentElement;

  try {
    if (docEl.requestFullscreen) {
      // Standard API: Chrome, Firefox, Opera, Edge
      await docEl.requestFullscreen();
      return true;
    } else if (docEl.webkitRequestFullscreen) {
      // Safari
      await docEl.webkitRequestFullscreen();
      return true;
    } else if (docEl.mozRequestFullScreen) {
      // Older Firefox
      await docEl.mozRequestFullScreen();
      return true;
    } else if (docEl.msRequestFullscreen) {
      // IE11
      await docEl.msRequestFullscreen();
      return true;
    }
    return false;
  } catch (error) {
    console.error("Failed to enter fullscreen:", error);
    return false;
  }
}

/**
 * Exit fullscreen mode (cross-browser)
 */
export async function exitFullscreen(): Promise<boolean> {
  const doc = document as FullscreenDocument;

  try {
    if (doc.exitFullscreen) {
      // Standard API: Chrome, Firefox, Opera, Edge
      await doc.exitFullscreen();
      return true;
    } else if (doc.webkitExitFullscreen) {
      // Safari (newer)
      await doc.webkitExitFullscreen();
      return true;
    } else if (doc.webkitCancelFullScreen) {
      // Safari (older)
      await doc.webkitCancelFullScreen();
      return true;
    } else if (doc.mozCancelFullScreen) {
      // Older Firefox
      await doc.mozCancelFullScreen();
      return true;
    } else if (doc.msExitFullscreen) {
      // IE11
      await doc.msExitFullscreen();
      return true;
    }
    return false;
  } catch (error) {
    console.error("Failed to exit fullscreen:", error);
    return false;
  }
}

/**
 * Toggle fullscreen mode
 */
export async function toggleFullscreen(): Promise<boolean> {
  if (isCurrentlyFullscreen()) {
    return await exitFullscreen();
  } else {
    return await requestFullscreen();
  }
}

/**
 * Add fullscreen change event listener (cross-browser)
 */
export function addFullscreenChangeListener(
  callback: (isFullscreen: boolean) => void
): () => void {
  const handler = () => {
    callback(isCurrentlyFullscreen());
  };

  // Add all possible event listeners for cross-browser support
  document.addEventListener("fullscreenchange", handler);
  document.addEventListener("webkitfullscreenchange", handler);
  document.addEventListener("mozfullscreenchange", handler);
  document.addEventListener("MSFullscreenChange", handler);

  // Return cleanup function
  return () => {
    document.removeEventListener("fullscreenchange", handler);
    document.removeEventListener("webkitfullscreenchange", handler);
    document.removeEventListener("mozfullscreenchange", handler);
    document.removeEventListener("MSFullscreenChange", handler);
  };
}

/**
 * Enable/disable overscroll behavior (for mobile fullscreen)
 */
export function setOverscrollBehavior(enabled: boolean) {
  const value = enabled ? "" : "none";
  document.body.style.overscrollBehavior = value;
  document.documentElement.style.overscrollBehavior = value;
}
