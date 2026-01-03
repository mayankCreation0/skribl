// URL management for room IDs and navigation

// Get room ID from URL query parameters
export function getRoomIdFromURL(): string | null {
  if (typeof window === 'undefined') return null;
  
  const params = new URLSearchParams(window.location.search);
  return params.get('roomId');
}

// Update URL with room ID without page reload
export function updateURLWithRoomId(roomId: string): void {
  if (typeof window === 'undefined') return;
  
  const url = new URL(window.location.href);
  url.searchParams.set('roomId', roomId);
  
  window.history.pushState({ roomId }, '', url.toString());
}

// Remove room ID from URL
export function clearRoomIdFromURL(): void {
  if (typeof window === 'undefined') return;
  
  const url = new URL(window.location.href);
  url.searchParams.delete('roomId');
  
  window.history.pushState({}, '', url.toString());
}

// Get current invite link
export function getInviteLink(): string {
  if (typeof window === 'undefined') return '';
  
  return window.location.href;
}

// Copy invite link to clipboard
export async function copyInviteLink(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  
  const link = getInviteLink();
  
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(link);
      return true;
    } else {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = link;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      
      try {
        document.execCommand('copy');
        document.body.removeChild(textarea);
        return true;
      } catch (err) {
        console.error('Failed to copy invite link:', err);
        document.body.removeChild(textarea);
        return false;
      }
    }
  } catch (err) {
    console.error('Failed to copy invite link:', err);
    return false;
  }
}

// Share link using Web Share API (mobile)
export async function shareInviteLink(): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.share) return false;
  
  const link = getInviteLink();
  
  try {
    await navigator.share({
      title: 'Join my skribl game!',
      text: 'Come play skribl with me!',
      url: link,
    });
    return true;
  } catch (err) {
    console.error('Failed to share invite link:', err);
    // User cancelled or share failed
    return false;
  }
}

// Validate room ID format (6 characters, base36)
export function isValidRoomId(roomId: string | null): boolean {
  if (!roomId) return false;
  
  const roomIdRegex = /^[0-9a-z]{6}$/i; // Added 'i' flag for case-insensitive matching
  return roomIdRegex.test(roomId);
}



