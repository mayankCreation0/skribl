import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Music, Palette, Maximize, Minimize, Volume2, VolumeX, Settings } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ThemeToggle } from './ThemeToggle';
import { useMusicStore } from '../../store/musicStore';
import { useFullscreenStore } from '../../store/fullscreenStore';
import {
  toggleFullscreen,
  isFullscreenSupported,
  addFullscreenChangeListener,
  isCurrentlyFullscreen,
} from '../../utils/fullscreenUtils';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenMusicPlayer?: () => void;
}

export default function SettingsModal({ isOpen, onClose, onOpenMusicPlayer }: SettingsModalProps) {
  const isMusicPlaying = useMusicStore((s) => s.isPlaying);
  const { isFullscreen, isFullscreenEnabled, setIsFullscreen, setIsFullscreenEnabled } = useFullscreenStore();
  
  const [fullscreenSupported] = useState(isFullscreenSupported());
  const [localIsFullscreen, setLocalIsFullscreen] = useState(isCurrentlyFullscreen());

  useEffect(() => {
    if (!isOpen) return;

    // Listen for fullscreen changes
    const cleanup = addFullscreenChangeListener((fsState) => {
      setLocalIsFullscreen(fsState);
      setIsFullscreen(fsState);
    });

    // Update initial state
    setLocalIsFullscreen(isCurrentlyFullscreen());

    return cleanup;
  }, [isOpen, setIsFullscreen]);

  const handleToggleFullscreen = async () => {
    if (!fullscreenSupported) {
      alert('Fullscreen is not supported on your browser');
      return;
    }

    const success = await toggleFullscreen();
    if (success) {
      const newState = isCurrentlyFullscreen();
      setLocalIsFullscreen(newState);
      setIsFullscreen(newState);
    }
  };

  const handleToggleFullscreenEnabled = () => {
    setIsFullscreenEnabled(!isFullscreenEnabled);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="bg-gradient-to-br from-white via-purple-50/30 to-pink-50/30 dark:from-gray-900 dark:via-purple-900/20 dark:to-pink-900/20 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-purple-200 dark:border-purple-800"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 backdrop-blur-sm p-2 rounded-lg">
                <Settings className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Settings</h2>
                <p className="text-xs text-white/80">Customize your experience</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              aria-label="Close settings"
            >
              <X className="w-6 h-6 text-white" />
            </button>
          </div>

          <div className="p-6 space-y-4">
            {/* Music Settings */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide flex items-center gap-2">
                <Music className="w-4 h-4" />
                Music
              </h3>
              
              <div className="bg-white/60 dark:bg-gray-800/60 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {isMusicPlaying ? (
                      <div className="flex items-end gap-0.5 h-6">
                        <span className="w-1 h-3 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: '0ms' }} />
                        <span className="w-1 h-5 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: '120ms' }} />
                        <span className="w-1 h-4 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: '240ms' }} />
                        <span className="w-1 h-6 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: '360ms' }} />
                      </div>
                    ) : (
                      <VolumeX className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                    )}
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white text-sm">
                        {isMusicPlaying ? 'Music Playing' : 'No Music'}
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-400">
                        {isMusicPlaying ? 'Enjoying ad-free music' : 'Click to play music'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onOpenMusicPlayer?.();
                      onClose();
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all font-medium text-sm shadow-md"
                  >
                    Open Player
                  </button>
                </div>
              </div>
            </div>

            {/* Theme Settings */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide flex items-center gap-2">
                <Palette className="w-4 h-4" />
                Theme
              </h3>
              
              <div className="bg-white/60 dark:bg-gray-800/60 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white text-sm">
                      Theme Mode
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      Switch between light and dark
                    </p>
                  </div>
                  <div className="flex-shrink-0">
                    <ThemeToggle />
                  </div>
                </div>
              </div>
            </div>

            {/* Fullscreen Settings */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide flex items-center gap-2">
                {localIsFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                Fullscreen
              </h3>
              
              <div className="bg-white/60 dark:bg-gray-800/60 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
                {fullscreenSupported ? (
                  <>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center transition-colors",
                          localIsFullscreen 
                            ? "bg-green-100 dark:bg-green-900/30 border-2 border-green-500" 
                            : "bg-gray-100 dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600"
                        )}>
                          {localIsFullscreen ? <Minimize className="w-5 h-5 text-green-600 dark:text-green-400" /> : <Maximize className="w-5 h-5 text-gray-600 dark:text-gray-400" />}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white text-sm">
                            {localIsFullscreen ? 'Fullscreen Active' : 'Fullscreen Off'}
                          </p>
                          <p className="text-xs text-gray-600 dark:text-gray-400">
                            {localIsFullscreen ? 'Press ESC to exit' : 'Maximize your view'}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={handleToggleFullscreen}
                        className={cn(
                          "px-4 py-2 rounded-lg font-medium text-sm shadow-md transition-all",
                          localIsFullscreen
                            ? "bg-red-500 hover:bg-red-600 text-white"
                            : "bg-green-500 hover:bg-green-600 text-white"
                        )}
                      >
                        {localIsFullscreen ? 'Exit' : 'Enter'}
                      </button>
                    </div>

                    {/* Auto-fullscreen toggle */}
                    <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white text-sm">
                            Auto Fullscreen
                          </p>
                          <p className="text-xs text-gray-600 dark:text-gray-400">
                            Enable automatic fullscreen
                          </p>
                        </div>
                        <button
                          onClick={handleToggleFullscreenEnabled}
                          className={cn(
                            "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                            isFullscreenEnabled ? "bg-purple-600" : "bg-gray-300 dark:bg-gray-600"
                          )}
                        >
                          <span
                            className={cn(
                              "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                              isFullscreenEnabled ? "translate-x-6" : "translate-x-1"
                            )}
                          />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Fullscreen is not supported on your browser
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Info Section */}
            <div className="bg-gradient-to-r from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 rounded-xl p-4 border border-purple-200 dark:border-purple-700">
              <p className="text-xs text-center text-gray-700 dark:text-gray-300">
                💡 <span className="font-semibold">Tip:</span> Use fullscreen mode for the best gaming experience!
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
