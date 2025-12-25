import { create } from 'zustand'

export interface Player {
  id: string
  name: string
  score: number
  isDrawing: boolean
  guessedCorrectly?: boolean
  prevRank?: number
}

export interface Message {
  id: string
  playerName: string
  content: string
  timestamp: number
  isSystem?: boolean
  isCorrect?: boolean
  isClose?: boolean
}

interface GameState {
  // Players
  players: Player[]
  currentDrawer: string | null
  
  // Round & Timer
  currentRound: number
  totalRounds: number
  timeLeft: number
  isPlaying: boolean
  
  // Word & Game State
  currentWord: string | null
  wordHint: string | null
  isDrawing: boolean
  
  // Game Settings
  settings: {
    rounds: number
    drawTime: number
    maxPlayers: number
    language: string
    hints: boolean
    soundEnabled: boolean
    showWordLength: boolean
  }

  // Actions
  setPlayers: (players: Player[]) => void
  updatePlayer: (id: string, updates: Partial<Player>) => void
  setCurrentDrawer: (id: string | null) => void
  setCurrentRound: (round: number) => void
  setTotalRounds: (rounds: number) => void
  setTimeLeft: (time: number) => void
  setIsPlaying: (playing: boolean) => void
  setCurrentWord: (word: string | null) => void
  setWordHint: (hint: string | null) => void
  setIsDrawing: (drawing: boolean) => void
  updateSettings: (settings: Partial<GameState['settings']>) => void
  resetGame: () => void
}

const initialSettings = {
  rounds: 5,
  drawTime: 60,
  maxPlayers: 8,
  language: 'en',
  hints: true,
  soundEnabled: true,
  showWordLength: true,
}

export const useGameStore = create<GameState>((set) => ({
  // Initial State
  players: [],
  currentDrawer: null,
  currentRound: 0,
  totalRounds: 5,
  timeLeft: 60,
  isPlaying: false,
  currentWord: null,
  wordHint: null,
  isDrawing: false,
  settings: initialSettings,

  // Actions
  setPlayers: (players) => set({ players }),
  
  updatePlayer: (id, updates) =>
    set((state) => ({
      players: state.players.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    })),
  
  setCurrentDrawer: (id) => set({ currentDrawer: id }),
  
  setCurrentRound: (round) => set({ currentRound: round }),
  
  setTotalRounds: (rounds) => set({ totalRounds: rounds }),
  
  setTimeLeft: (time) => set({ timeLeft: time }),
  
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  
  setCurrentWord: (word) => set({ currentWord: word }),
  
  setWordHint: (hint) => set({ wordHint: hint }),
  
  setIsDrawing: (drawing) => set({ isDrawing: drawing }),
  
  updateSettings: (newSettings) =>
    set((state) => ({
      settings: { ...state.settings, ...newSettings },
    })),
  
  resetGame: () =>
    set({
      players: [],
      currentDrawer: null,
      currentRound: 0,
      timeLeft: 60,
      isPlaying: false,
      currentWord: null,
      wordHint: null,
      isDrawing: false,
    }),
}))
