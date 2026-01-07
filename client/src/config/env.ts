export const ENV = {
  SERVER_URL: import.meta.env.VITE_SERVER_URL || 'http://localhost:8000',
  NODE_ENV: import.meta.env.MODE,
  IS_DEV: import.meta.env.DEV,
  IS_PROD: import.meta.env.PROD,
  
  // TURN Server Configuration (Metered.ca - Primary)
  TURN_USERNAME: import.meta.env.VITE_TURN_USERNAME || '',
  TURN_CREDENTIAL: import.meta.env.VITE_TURN_CREDENTIAL || '',
  
  // Fallback TURN Servers (PropVR)
  FALLBACK_TURN_URL_1: import.meta.env.VITE_FALLBACK_TURN_URL_1 || '',
  FALLBACK_TURN_USERNAME_1: import.meta.env.VITE_FALLBACK_TURN_USERNAME_1 || '',
  FALLBACK_TURN_CREDENTIAL_1: import.meta.env.VITE_FALLBACK_TURN_CREDENTIAL_1 || '',
  
  FALLBACK_TURN_URL_2: import.meta.env.VITE_FALLBACK_TURN_URL_2 || '',
  FALLBACK_TURN_USERNAME_2: import.meta.env.VITE_FALLBACK_TURN_USERNAME_2 || '',
  FALLBACK_TURN_CREDENTIAL_2: import.meta.env.VITE_FALLBACK_TURN_CREDENTIAL_2 || '',
  
  // Music Search URL for testing
  MUSIC_SEARCH_URL: import.meta.env.VITE_MUSIC_SEARCH_URL || '',
} as const

export function getEnv<T = string>(key: string, defaultValue?: T): T {
  const value = import.meta.env[key]
  return value !== undefined ? (value as T) : (defaultValue as T)
}

export function requireEnv(key: string): string {
  const value = import.meta.env[key]
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}

