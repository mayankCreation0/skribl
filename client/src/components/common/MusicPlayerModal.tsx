import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Music, Search, Play, Pause, SkipForward, Volume2, VolumeX, Loader2, Clock } from 'lucide-react';
import { ENV } from '../../config/env';
import { cn } from '../../lib/utils';
import { useMusicStore } from '../../store/musicStore';

interface JioSaavnSong {
  id?: string;
  title?: string;
  subtitle?: string;
  perma_url?: string;
  image?: string;
  type?: string;
  more_info?: {
    vlink?: string;
    encrypted_media_url?: string;
  };
}

interface MusicPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MusicPlayerModal({ isOpen, onClose }: MusicPlayerModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const setGlobalIsPlaying = useMusicStore((s) => s.setIsPlaying);
  const [songName, setSongName] = useState('');
  const [searchResults, setSearchResults] = useState<JioSaavnSong[]>([]);
  const [selectedSong, setSelectedSong] = useState<JioSaavnSong | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      // Ensure global state is correct if this modal unmounts
      setGlobalIsPlaying(false);
    };
  }, []);

  // Update current time and duration - triggered when audio changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => {
      setCurrentTime(audio.currentTime);
    };
    
    const updateDuration = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const handleLoadedMetadata = () => {
      updateDuration();
    };

    const handleCanPlay = () => {
      updateDuration();
    };

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('durationchange', updateDuration);
    audio.addEventListener('canplay', handleCanPlay);

    // Immediately check duration if already loaded
    updateDuration();

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('durationchange', updateDuration);
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, [selectedSong]);

  const searchSongs = async () => {
    if (!songName.trim()) {
      setError('Please enter a song name');
      return;
    }

    setIsLoading(true);
    setError(null);
    setSearchResults([]);

    try {
      const proxyUrl = `${ENV.SERVER_URL}/api/audio/search/full?query=${encodeURIComponent(songName)}&limit=20`;
      
      const response = await fetch(proxyUrl, {
        headers: { 'Accept': 'application/json' },
      });
      
      if (!response.ok) {
        throw new Error(`Failed to search: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      let songs: JioSaavnSong[] = [];
      
      if (Array.isArray(data)) {
        songs = data;
      } else if (data.results && Array.isArray(data.results)) {
        songs = data.results.filter((item: JioSaavnSong) => item.type === 'song' || item.id);
      } else if (data.songs?.data && Array.isArray(data.songs.data)) {
        songs = data.songs.data;
      }

      if (songs.length === 0) {
        setError('No songs found. Try a different search term.');
      } else {
        setSearchResults(songs);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to search songs';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const playSong = async (song: JioSaavnSong) => {
    if (!song) return;

    setIsLoading(true);
    setError(null);
    setIsPlaying(false);
    setSelectedSong(song);

    try {
      let streamingUrl = '';
      
      if (song.id) {
        try {
          const detailsUrl = `${ENV.SERVER_URL}/api/audio/song/${song.id}`;
          
          const detailsResponse = await fetch(detailsUrl, {
            headers: { 'Accept': 'application/json' },
          });
          
          if (detailsResponse.ok) {
            const detailsData = await detailsResponse.json();
            const songKey = Object.keys(detailsData).find(key => key === song.id || key.includes(song.id!));
            
            if (songKey && detailsData[songKey]) {
              const songDetails = detailsData[songKey];
              
              if (songDetails.encrypted_media_url) {
                const decryptUrl = `${ENV.SERVER_URL}/api/audio/decrypt`;
                const decryptResponse = await fetch(decryptUrl, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                  },
                  body: JSON.stringify({
                    encryptedMediaUrl: songDetails.encrypted_media_url
                  }),
                });
                
                if (decryptResponse.ok) {
                  const decryptData = await decryptResponse.json();
                  if (decryptData.success && decryptData.data && decryptData.data.length > 0) {
                    const qualityData: Array<{ quality: string; url: string }> = decryptData.data;
                    const fullSongUrl = qualityData.find(q => q.quality === '320kbps')?.url ||
                                       qualityData.find(q => q.quality === '160kbps')?.url ||
                                       qualityData[0]?.url;
                    
                    if (fullSongUrl) {
                      streamingUrl = fullSongUrl;
                    }
                  }
                }
              }
            }
          }
        } catch (detailsErr) {
          console.warn('Could not fetch song details:', detailsErr);
        }
      }

      if (!streamingUrl && song.more_info?.encrypted_media_url) {
        streamingUrl = song.more_info.encrypted_media_url;
      } else if (!streamingUrl && song.more_info?.vlink) {
        streamingUrl = song.more_info.vlink;
      }

      if (!streamingUrl) {
        throw new Error('Could not find streaming URL for this song');
      }

      const finalUrl = `${ENV.SERVER_URL}/api/audio/stream?url=${encodeURIComponent(streamingUrl)}`;

      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.crossOrigin = 'anonymous';
        
        // Set up event listeners for play state
        audioRef.current.addEventListener('play', () => {
          setIsPlaying(true);
          setGlobalIsPlaying(true);
        });
        
        audioRef.current.addEventListener('pause', () => {
          setIsPlaying(false);
          setGlobalIsPlaying(false);
        });
        
        audioRef.current.addEventListener('playing', () => {
          setIsPlaying(true);
          setGlobalIsPlaying(true);
        });
        
        audioRef.current.addEventListener('ended', () => {
          setIsPlaying(false);
          setGlobalIsPlaying(false);
          playNextSong();
        });
        
        audioRef.current.addEventListener('error', () => {
          setError('Failed to play audio');
          setIsPlaying(false);
          setGlobalIsPlaying(false);
        });
      }

      // Pause previous song if any
      if (audioRef.current.src) {
        audioRef.current.pause();
      }

      audioRef.current.src = finalUrl;
      audioRef.current.volume = isMuted ? 0 : volume;
      audioRef.current.load(); // Force reload
      
      // Wait for metadata (including duration) to load
      await new Promise<void>((resolve, reject) => {
        const audio = audioRef.current!;
        
        const handleLoadedMetadata = () => {
          if (audio.duration && isFinite(audio.duration)) {
            setDuration(audio.duration);
          }
          cleanup();
          resolve();
        };
        
        const handleCanPlay = () => {
          if (audio.duration && isFinite(audio.duration)) {
            setDuration(audio.duration);
          }
          cleanup();
          resolve();
        };
        
        const handleError = () => {
          cleanup();
          reject(new Error('Failed to load audio'));
        };
        
        const cleanup = () => {
          audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
          audio.removeEventListener('canplay', handleCanPlay);
          audio.removeEventListener('error', handleError);
        };
        
        // If metadata is already loaded (e.g., cached), resolve immediately
        if (audio.readyState >= 1) {
          if (audio.duration && isFinite(audio.duration)) {
            setDuration(audio.duration);
          }
          resolve();
          return;
        }
        
        audio.addEventListener('loadedmetadata', handleLoadedMetadata);
        audio.addEventListener('canplay', handleCanPlay);
        audio.addEventListener('error', handleError);
        
        // Timeout after 10 seconds
        setTimeout(() => {
          cleanup();
          reject(new Error('Audio loading timeout'));
        }, 10000);
      });
      
      // Now play the audio
      await audioRef.current.play().catch((err) => {
        console.error('Play error:', err);
        throw new Error('Failed to start playback');
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to play song';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const playNextSong = () => {
    if (!selectedSong || searchResults.length === 0) return;
    
    const currentIndex = searchResults.findIndex(s => s.id === selectedSong.id);
    const nextIndex = (currentIndex + 1) % searchResults.length;
    playSong(searchResults[nextIndex]);
  };

  const handlePlayPause = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (audioRef.current) {
      audioRef.current.volume = newVolume;
    }
    if (newVolume > 0) {
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    
    if (isMuted) {
      audioRef.current.volume = volume;
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const formatTime = (seconds: number) => {
    if (!isFinite(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-2 md:p-4">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 dark:from-gray-900 dark:via-purple-900/20 dark:to-pink-900/20 rounded-xl md:rounded-2xl w-full max-w-4xl max-h-[95vh] md:max-h-[90vh] overflow-hidden shadow-2xl border border-purple-200 dark:border-purple-800"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 p-3 md:p-4 flex items-center justify-between">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="bg-white/20 backdrop-blur-sm p-1.5 md:p-2 rounded-lg">
                <Music className="w-5 h-5 md:w-6 md:h-6 text-white" />
              </div>
              <div>
                <h2 className="text-base md:text-xl font-bold text-white">Music Player</h2>
                <p className="text-[10px] md:text-xs text-white/80 hidden sm:block">Enjoy ad-free music while you play!</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 md:p-2 hover:bg-white/20 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 md:w-6 md:h-6 text-white" />
            </button>
          </div>

          <div className="overflow-y-auto max-h-[calc(95vh-220px)] md:max-h-[calc(90vh-200px)] p-3 md:p-6 space-y-3 md:space-y-6">
            {/* Promotional Message */}
            <div className="bg-gradient-to-r from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 rounded-lg md:rounded-xl p-3 md:p-4 border border-purple-200 dark:border-purple-700">
              <p className="text-[11px] md:text-sm text-center font-medium text-gray-800 dark:text-gray-200">
                🎵 <span className="font-bold">Why play idle?</span> Enjoy the game with <span className="font-bold text-purple-600 dark:text-purple-400">ad-free songs</span>, endless entertainment! 🎮✨
              </p>
            </div>

            {/* Search Section */}
            <div className="space-y-2 md:space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <Search className="absolute left-2 md:left-3 top-1/2 -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-gray-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={songName}
                    onChange={(e) => setSongName(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && searchSongs()}
                    placeholder="Search songs, artists, albums..."
                    className="w-full pl-8 md:pl-10 pr-3 md:pr-4 py-2.5 md:py-3 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg md:rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-xs md:text-sm"
                  />
                </div>
                <button
                  onClick={searchSongs}
                  disabled={isLoading || !songName.trim()}
                  className="px-4 md:px-6 py-2.5 md:py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg md:rounded-xl hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-xs md:text-sm">Searching...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      <span className="text-xs md:text-sm">Search</span>
                    </>
                  )}
                </button>
              </div>

              {error && (
                <div className="p-2.5 md:p-3 bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-700 rounded-lg text-red-600 dark:text-red-400 text-xs md:text-sm">
                  <strong>Error:</strong> {error}
                </div>
              )}
            </div>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs md:text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide px-0.5">
                  Search Results ({searchResults.length})
                </h3>
                <div className="grid grid-cols-1 gap-1.5 md:gap-2 max-h-[280px] md:max-h-[300px] overflow-y-auto pr-1 md:pr-2 custom-scrollbar">
                  {searchResults.map((song, index) => (
                    <motion.div
                      key={song.id || index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.03 }}
                      onClick={() => playSong(song)}
                      className={cn(
                        "p-2 md:p-3 rounded-lg border cursor-pointer transition-all hover:shadow-md flex items-center gap-2 md:gap-3 group",
                        selectedSong?.id === song.id
                          ? 'bg-gradient-to-r from-purple-100 to-pink-100 dark:from-purple-900/40 dark:to-pink-900/40 border-purple-400 dark:border-purple-600 shadow-md'
                          : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-purple-300 dark:hover:border-purple-700'
                      )}
                    >
                      <div className="flex-shrink-0 w-10 h-10 md:w-12 md:h-12 rounded-lg overflow-hidden bg-gradient-to-br from-purple-400 to-pink-400">
                        {song.image ? (
                          <img 
                            src={song.image.replace('150x150', '500x500')} 
                            alt={song.title} 
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Music className="w-5 h-5 md:w-6 md:h-6 text-white" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-xs md:text-sm text-gray-900 dark:text-white truncate">
                          {song.title || 'Unknown Title'}
                        </p>
                        {song.subtitle && (
                          <p className="text-[10px] md:text-xs text-gray-600 dark:text-gray-400 truncate">
                            {song.subtitle}
                          </p>
                        )}
                      </div>
                      {selectedSong?.id === song.id && isPlaying ? (
                        <div className="flex-shrink-0 w-5 h-5 md:w-6 md:h-6">
                          <div className="flex items-center justify-center gap-0.5">
                            <span className="w-0.5 h-3 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: '0ms' }}></span>
                            <span className="w-0.5 h-4 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: '150ms' }}></span>
                            <span className="w-0.5 h-2 bg-purple-600 dark:bg-purple-400 animate-pulse" style={{ animationDelay: '300ms' }}></span>
                          </div>
                        </div>
                      ) : (
                        <Play className={cn(
                          "w-4 h-4 md:w-5 md:h-5 flex-shrink-0 transition-opacity",
                          selectedSong?.id === song.id ? "text-purple-600 dark:text-purple-400" : "text-gray-400 group-hover:text-purple-600 dark:group-hover:text-purple-400"
                        )} />
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty State */}
            {searchResults.length === 0 && !isLoading && (
              <div className="text-center py-8 md:py-12">
                <div className="bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/20 dark:to-pink-900/20 w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                  <Music className="w-8 h-8 md:w-10 md:h-10 text-purple-600 dark:text-purple-400" />
                </div>
                <p className="text-xs md:text-sm text-gray-600 dark:text-gray-400 px-4">
                  Search for your favorite songs to get started
                </p>
              </div>
            )}
          </div>

          {/* Player Controls - Fixed at Bottom */}
          {selectedSong && (
            <div className="bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 p-3 md:p-4">
              <div className="space-y-2 md:space-y-3">
                {/* Now Playing Info */}
                <div className="flex items-center gap-2 md:gap-3">
                  <div className="flex-shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-lg overflow-hidden bg-gradient-to-br from-purple-500 to-pink-500 relative">
                    {selectedSong.image ? (
                      <img 
                        src={selectedSong.image.replace('150x150', '500x500')} 
                        alt={selectedSong.title} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Music className="w-6 h-6 md:w-7 md:h-7 text-white" />
                      </div>
                    )}
                    {isPlaying && (
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <div className="flex items-center gap-0.5">
                          <span className="w-0.5 h-2 bg-white animate-pulse" style={{ animationDelay: '0ms' }}></span>
                          <span className="w-0.5 h-3 bg-white animate-pulse" style={{ animationDelay: '150ms' }}></span>
                          <span className="w-0.5 h-2 bg-white animate-pulse" style={{ animationDelay: '300ms' }}></span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-xs md:text-sm text-gray-900 dark:text-white truncate">
                      {selectedSong.title || 'Unknown'}
                    </p>
                    {selectedSong.subtitle && (
                      <p className="text-[10px] md:text-xs text-gray-600 dark:text-gray-400 truncate">
                        {selectedSong.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <input
                    type="range"
                    min="0"
                    max={duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    disabled={!duration}
                    className="w-full h-1.5 md:h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      background: `linear-gradient(to right, rgb(147, 51, 234) 0%, rgb(147, 51, 234) ${(currentTime / (duration || 1)) * 100}%, rgb(229, 231, 235) ${(currentTime / (duration || 1)) * 100}%, rgb(229, 231, 235) 100%)`
                    }}
                  />
                  <div className="flex justify-between text-[10px] md:text-xs text-gray-600 dark:text-gray-400">
                    <span className="flex items-center gap-0.5 md:gap-1">
                      <Clock className="w-2.5 h-2.5 md:w-3 md:h-3" />
                      {formatTime(currentTime)}
                    </span>
                    <span>{duration ? formatTime(duration) : '--:--'}</span>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center justify-between gap-2">
                  {/* Volume Control - Hidden on Mobile */}
                  <div className="hidden md:flex items-center gap-2 w-32">
                    <button
                      onClick={toggleMute}
                      className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors flex-shrink-0"
                    >
                      {isMuted ? (
                        <VolumeX className="w-4 h-4 md:w-5 md:h-5 text-gray-600 dark:text-gray-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 md:w-5 md:h-5 text-gray-600 dark:text-gray-400" />
                      )}
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      className="flex-1 h-1 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>

                  {/* Mobile Volume Button */}
                  <button
                    onClick={toggleMute}
                    className="md:hidden p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    {isMuted ? (
                      <VolumeX className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                    ) : (
                      <Volume2 className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                    )}
                  </button>

                  {/* Play Controls - Centered */}
                  <div className="flex items-center gap-2 md:gap-3 flex-1 justify-center">
                    <button
                      onClick={playNextSong}
                      disabled={searchResults.length === 0}
                      className="p-2 md:p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <SkipForward className="w-4 h-4 md:w-5 md:h-5 text-gray-700 dark:text-gray-300" />
                    </button>
                    
                    <button
                      onClick={handlePlayPause}
                      disabled={!audioRef.current || isLoading}
                      className="p-3 md:p-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-full hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
                    >
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 md:w-6 md:h-6 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-5 h-5 md:w-6 md:h-6" />
                      ) : (
                        <Play className="w-5 h-5 md:w-6 md:h-6 ml-0.5" />
                      )}
                    </button>
                    
                    <button
                      onClick={playNextSong}
                      disabled={searchResults.length === 0}
                      className="p-2 md:p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <SkipForward className="w-4 h-4 md:w-5 md:h-5 text-gray-700 dark:text-gray-300" />
                    </button>
                  </div>

                  {/* Spacer for symmetry on desktop */}
                  <div className="hidden md:block w-32"></div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

