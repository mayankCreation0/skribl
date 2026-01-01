export const APP_NAME = 'SyncDrawGuess'
export const APP_VERSION = '1.0.0'

export const SOCKET_CONFIG = {
  RECONNECT_DELAY: 2000,
  MAX_RECONNECT_ATTEMPTS: 5,
  PING_INTERVAL: 5000,
  MESSAGE_QUEUE_LIMIT: 50,
  RECONNECTION_TTL: 3, // in seconds
}

export const GAME_CONFIG = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 20,
  DEFAULT_ROUND_TIME: 60,
  DEFAULT_ROUNDS: 3,
  WORD_CHOOSE_TIME: 30,
}

export const UI_CONFIG = {
  TOAST_DURATION: 5000,
  ANIMATION_DURATION: 300,
  DEBOUNCE_DELAY: 300,
  THROTTLE_DELAY: 100,
}

export const STORAGE_KEYS = {
  THEME: 'theme-storage',
  SESSION: 'game-session',
  PREFERENCES: 'user-preferences',
  LAST_ROOM: 'last-room-id',
}

export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const

export const ROUTES = {
  HOME: '/',
  GAME: '/game',
  ROOM: '/room/:id',
} as const

