import { create } from "zustand";
import { persist } from "zustand/middleware";

interface FullscreenState {
  isFullscreen: boolean;
  isFullscreenEnabled: boolean;
  setIsFullscreen: (isFullscreen: boolean) => void;
  setIsFullscreenEnabled: (enabled: boolean) => void;
}

export const useFullscreenStore = create<FullscreenState>()(
  persist(
    (set) => ({
      isFullscreen: false,
      isFullscreenEnabled: true, // User preference
      setIsFullscreen: (isFullscreen) => set({ isFullscreen }),
      setIsFullscreenEnabled: (enabled) => set({ isFullscreenEnabled: enabled }),
    }),
    {
      name: "fullscreen-storage",
    }
  )
);
