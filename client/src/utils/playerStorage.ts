// Player identity and persistence management using localStorage

export interface PlayerProfile {
  name: string;
  appearance: number[];
}

export interface PlayerSession {
  lastRoomId: string;
  lastRoomType: 'public' | 'private';
  lastConnected: number;
}

export interface StoredPlayerData {
  playerToken: string;
  profile: PlayerProfile;
  session?: PlayerSession;
}

const STORAGE_KEY = 'skrible_player_data';
const TOKEN_EXPIRY_DAYS = 7;

// Generate a UUID v4 for player token
function generatePlayerToken(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Check if localStorage is available
function isLocalStorageAvailable(): boolean {
  try {
    const test = '__storage_test__';
    localStorage.setItem(test, test);
    localStorage.removeItem(test);
    return true;
  } catch (e) {
    console.error('Error checking localStorage availability:', e);
    return false;
  }
}

// Get or create player token
export function getPlayerToken(): string {
  if (!isLocalStorageAvailable()) {
    // Fallback: session-only token
    return generatePlayerToken();
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    
    if (stored) {
      const data: StoredPlayerData = JSON.parse(stored);
      
      // Check if token is expired (7 days)
      if (data.session?.lastConnected) {
        const daysSinceLastConnect = (Date.now() - data.session.lastConnected) / (1000 * 60 * 60 * 24);
        
        if (daysSinceLastConnect > TOKEN_EXPIRY_DAYS) {
          // Token expired, create new one
          const newToken = generatePlayerToken();
          clearPlayerData();
          return newToken;
        }
      }
      
      return data.playerToken;
    }
    
    // No existing token, create new one
    return generatePlayerToken();
  } catch (e) {
    console.error('Error reading player token:', e);
    return generatePlayerToken();
  }
}

// Save player profile to localStorage
export function savePlayerProfile(profile: PlayerProfile, token?: string): void {
  if (!isLocalStorageAvailable()) return;

  try {
    const playerToken = token || getPlayerToken();
    const stored = localStorage.getItem(STORAGE_KEY);
    let data: StoredPlayerData;

    if (stored) {
      data = JSON.parse(stored);
      data.profile = profile;
      data.playerToken = playerToken;
    } else {
      data = {
        playerToken,
        profile,
      };
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Error saving player profile:', e);
  }
}

// Get saved player profile
export function getPlayerProfile(): PlayerProfile | null {
  if (!isLocalStorageAvailable()) return null;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data: StoredPlayerData = JSON.parse(stored);
      return data.profile;
    }
  } catch (e) {
    console.error('Error reading player profile:', e);
  }
  
  return null;
}

// Update session information
export function updatePlayerSession(roomId: string, roomType: 'public' | 'private'): void {
  if (!isLocalStorageAvailable()) return;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return;

    const data: StoredPlayerData = JSON.parse(stored);
    data.session = {
      lastRoomId: roomId,
      lastRoomType: roomType,
      lastConnected: Date.now(),
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Error updating session:', e);
  }
}

// Get last session info
export function getLastSession(): PlayerSession | null {
  if (!isLocalStorageAvailable()) return null;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data: StoredPlayerData = JSON.parse(stored);
      return data.session || null;
    }
  } catch (e) {
    console.error('Error reading session:', e);
  }
  
  return null;
}

// Clear all player data
export function clearPlayerData(): void {
  if (!isLocalStorageAvailable()) return;
  
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.error('Error clearing player data:', e);
  }
}

// Check if we have stored player data
export function hasStoredPlayerData(): boolean {
  if (!isLocalStorageAvailable()) return false;
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return !!stored;
  } catch (e) {
    console.error('Error checking hasStoredPlayerData:', e);
    return false;
  }
}

// Clear only session data (not profile) - useful when joining a different room
export function clearSessionData(): void {
  if (!isLocalStorageAvailable()) return;
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data: StoredPlayerData = JSON.parse(stored);
      delete data.session;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      console.log('🧹 Cleared session data (kept profile)');
    }
  } catch (e) {
    console.error('Error clearing session data:', e);
  }
}

