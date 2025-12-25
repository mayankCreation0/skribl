import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

export type ConnectionStatus = 
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'

interface SocketState {
  status: ConnectionStatus
  error: string | null
  reconnectAttempts: number
  lastConnectedAt: number | null
  latency: number
  
  setStatus: (status: ConnectionStatus) => void
  setError: (error: string | null) => void
  incrementReconnectAttempts: () => void
  resetReconnectAttempts: () => void
  setLastConnectedAt: (timestamp: number) => void
  setLatency: (latency: number) => void
}

export const useSocketStore = create<SocketState>()(
  devtools(
    (set) => ({
      status: 'disconnected',
      error: null,
      reconnectAttempts: 0,
      lastConnectedAt: null,
      latency: 0,

      setStatus: (status) => set({ status }),
      setError: (error) => set({ error }),
      incrementReconnectAttempts: () => 
        set((state) => ({ reconnectAttempts: state.reconnectAttempts + 1 })),
      resetReconnectAttempts: () => set({ reconnectAttempts: 0 }),
      setLastConnectedAt: (timestamp) => set({ lastConnectedAt: timestamp }),
      setLatency: (latency) => set({ latency }),
    }),
    { name: 'socket-store' }
  )
)

