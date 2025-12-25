export const ENV = {
  SERVER_URL: import.meta.env.VITE_SERVER_URL || 'http://localhost:8000',
  NODE_ENV: import.meta.env.MODE,
  IS_DEV: import.meta.env.DEV,
  IS_PROD: import.meta.env.PROD,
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

