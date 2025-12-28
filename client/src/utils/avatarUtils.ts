/**
 * Avatar utility functions
 * Manages player avatar selection and display
 */

const AVATAR_COUNT = 51; // Only 51 avatars available (1-51)

/**
 * Get avatar ID for a given player ID or name
 * Uses a deterministic approach so the same player always gets the same avatar
 */
export function getAvatarForPlayer(playerId: string): number {
  // Create a simple hash from the player ID
  const hash = playerId.split('').reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc);
  }, 0);
  
  // Map to avatar number (1-51)
  const avatarNumber = (Math.abs(hash) % AVATAR_COUNT) + 1;
  
  return avatarNumber;
}

/**
 * Get avatar URL from avatar ID
 * Uses Vite's handling for assets - /src/assets/ paths work in dev but need proper import in production
 */
export function getAvatarUrl(avatarId: number): string {
  const avatarNumber = Math.max(1, Math.min(avatarId, AVATAR_COUNT));
  // Use new URL with import.meta.url for proper Vite asset handling
  try {
    return new URL(`../assets/avatars/avatar-${avatarNumber}.svg`, import.meta.url).href;
  } catch {
    // Fallback for edge cases
    return `/avatars/avatar-${avatarNumber}.svg`;
  }
}

/**
 * Get a random avatar ID (for new players without ID)
 */
export function getRandomAvatarId(): number {
  return Math.floor(Math.random() * AVATAR_COUNT) + 1;
}

/**
 * Get avatar by specific number (1-51)
 */
export function getAvatarByNumber(num: number): string {
  const avatarNumber = Math.max(1, Math.min(num, AVATAR_COUNT));
  return `/src/assets/avatars/avatar-${avatarNumber}.svg`;
}

/**
 * Get all available avatar numbers
 */
export function getAllAvatarNumbers(): number[] {
  return Array.from({ length: AVATAR_COUNT }, (_, i) => i + 1);
}

/**
 * Preload all avatars for better performance
 */
export function preloadAvatars(): void {
  for (let i = 1; i <= AVATAR_COUNT; i++) {
    const img = new Image();
    try {
      img.src = new URL(`../assets/avatars/avatar-${i}.svg`, import.meta.url).href;
    } catch {
      img.src = `/avatars/avatar-${i}.svg`;
    }
  }
}

