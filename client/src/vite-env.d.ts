/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SERVER_URL: string
  readonly VITE_TURN_USERNAME: string
  readonly VITE_TURN_CREDENTIAL: string
  readonly VITE_FALLBACK_TURN_URL_1: string
  readonly VITE_FALLBACK_TURN_USERNAME_1: string
  readonly VITE_FALLBACK_TURN_CREDENTIAL_1: string
  readonly VITE_FALLBACK_TURN_URL_2: string
  readonly VITE_FALLBACK_TURN_USERNAME_2: string
  readonly VITE_FALLBACK_TURN_CREDENTIAL_2: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}