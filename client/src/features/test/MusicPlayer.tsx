import { useState, useRef, useEffect } from 'react';
import { ENV } from '../../config/env';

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

export default function MusicPlayer() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [searchUrl, setSearchUrl] = useState(ENV.MUSIC_SEARCH_URL || 'https://www.jiosaavn.com/api.php?__call=autocomplete.get&_format=json&_marker=0&cc=in&includeMetaTags=1&query=');
  const [songName, setSongName] = useState('');
  const [searchResults, setSearchResults] = useState<JioSaavnSong[]>([]);
  const [selectedSong, setSelectedSong] = useState<JioSaavnSong | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const searchSongs = async () => {
    if (!songName.trim()) {
      setError('Please enter a song name');
      return;
    }

    setIsLoading(true);
    setError(null);
    setSearchResults([]);
    setSelectedSong(null);

    try {
      // Use server proxy endpoint to avoid CORS
      // Use full search endpoint which returns encrypted_media_url for full songs
      const serverUrl = ENV.IS_DEV ? 'http://localhost:8000' : (ENV.SERVER_URL || 'http://localhost:8000');
      const proxyUrl = `${serverUrl}/api/music/search/full?query=${encodeURIComponent(songName)}&limit=10`;
      
      console.log('Searching for full songs:', songName, 'via proxy:', proxyUrl);
      const response = await fetch(proxyUrl, {
        headers: {
          'Accept': 'application/json',
        },
      });
      
      if (!response.ok) {
        throw new Error(`Failed to search: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      console.log('Search results:', data);

      // JioSaavn API returns results in different formats
      // search.getResults returns: { total, start, results: [song1, song2, ...] } - results is array of songs directly
      // autocomplete.get returns: { songs: { data: [...] }, albums: { data: [...] } }
      let songs: JioSaavnSong[] = [];
      
      if (Array.isArray(data)) {
        songs = data;
      } else if (data.results && Array.isArray(data.results) && data.results.length > 0) {
        // Full search format: results is array of song objects directly
        // Filter to only include songs (type === 'song')
        songs = data.results.filter((item: any) => item.type === 'song' || item.id);
      } else if (data.songs?.data && Array.isArray(data.songs.data)) {
        // Autocomplete format: songs.data array
        songs = data.songs.data;
      } else if (data.topquery?.data && Array.isArray(data.topquery.data)) {
        // Fallback: top query results
        songs = data.topquery.data;
      } else if (data.songs && Array.isArray(data.songs)) {
        songs = data.songs;
      } else if (data.results && Array.isArray(data.results)) {
        songs = data.results;
      } else if (data.albums?.data && Array.isArray(data.albums.data)) {
        songs = data.albums.data;
      } else if (data.albums && Array.isArray(data.albums)) {
        songs = data.albums;
      } else if (typeof data === 'object') {
        // Try to find any array in the response, including nested data arrays
        const keys = Object.keys(data);
        for (const key of keys) {
          if (Array.isArray(data[key]) && data[key].length > 0) {
            songs = data[key];
            break;
          } else if (data[key] && typeof data[key] === 'object' && Array.isArray(data[key].data) && data[key].data.length > 0) {
            songs = data[key].data;
            break;
          }
        }
      }

      if (songs.length === 0) {
        setError('No songs found. Response format: ' + JSON.stringify(data).substring(0, 200));
        console.log('Full response:', data);
      } else {
        setSearchResults(songs);
        // Log first song's more_info to see what's available
        if (songs[0] && songs[0].more_info) {
          console.log('First song more_info:', songs[0].more_info);
        }
        // Auto-select first song if available
        if (songs[0]) {
          await playSong(songs[0]);
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      console.error('Error searching songs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const playSong = async (song: JioSaavnSong) => {
    if (!song) {
      setError('No song selected');
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsPlaying(false);
    setSelectedSong(song);

    try {
      // Always try to fetch full song details first to get the complete song URL
      // vlink in search results is only a 15-second preview
      let streamingUrl = '';
      let useProxy = false;
      
      // First, try to get full song URL from song details API
      if (song.id) {
        try {
          const songId = song.id;
          
          // For music proxy, always use localhost in development
          const serverUrl = ENV.IS_DEV ? 'http://localhost:8000' : (ENV.SERVER_URL || 'http://localhost:8000');
          const detailsUrl = `${serverUrl}/api/music/song/${songId}`;
          console.log('Fetching full song details for:', songId, detailsUrl);
          
          const detailsResponse = await fetch(detailsUrl, {
            headers: {
              'Accept': 'application/json',
            },
          });
          
          if (detailsResponse.ok) {
            const detailsData = await detailsResponse.json();
            console.log('Full song details:', detailsData);
            
            // Extract streaming URL from details - JioSaavn API structure
            // Response format: { "songId": { encrypted_media_url: "...", ... } }
            const songKey = Object.keys(detailsData).find(key => key === songId || key.includes(songId));
            if (songKey && detailsData[songKey]) {
              const songDetails = detailsData[songKey];
              console.log('Song details:', songDetails);
              
              // Priority: encrypted_media_url (decrypt to get full song) > media_url > vlink (preview)
              if (songDetails.encrypted_media_url) {
                console.log('✅ Found encrypted_media_url, decrypting to get full song...');
                // Decrypt encrypted_media_url to get full song URLs
                try {
                  const serverUrl = ENV.IS_DEV ? 'http://localhost:8000' : (ENV.SERVER_URL || 'http://localhost:8000');
                  const decryptUrl = `${serverUrl}/api/music/decrypt`;
                  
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
                    console.log('Decryption result:', decryptData);
                    if (decryptData.success && decryptData.data && decryptData.data.length > 0) {
                      // Use highest quality (320kbps) or fallback to 160kbps, then 96kbps
                      const fullSongUrl = decryptData.data.find((q: any) => q.quality === '320kbps')?.url ||
                                         decryptData.data.find((q: any) => q.quality === '160kbps')?.url ||
                                         decryptData.data.find((q: any) => q.quality === '96kbps')?.url ||
                                         decryptData.data[decryptData.data.length - 1]?.url;
                      
                      if (fullSongUrl) {
                        streamingUrl = fullSongUrl;
                        useProxy = true;
                        console.log('✅ Decrypted full song URL:', fullSongUrl, 'Quality:', decryptData.data.find((q: any) => q.url === fullSongUrl)?.quality);
                      }
                    }
                  } else {
                    const errorText = await decryptResponse.text();
                    console.error('Decryption failed:', decryptResponse.status, errorText);
                  }
                } catch (decryptErr) {
                  console.error('Error decrypting:', decryptErr);
                }
              } else if (songDetails.media_url) {
                streamingUrl = songDetails.media_url;
                useProxy = true;
                console.log('Found full song URL (media_url)');
              } else if (songDetails.more_info?.encrypted_media_url) {
                // Fallback: check more_info if it exists
                console.log('Found encrypted_media_url in more_info, decrypting...');
                try {
                  const serverUrl = ENV.IS_DEV ? 'http://localhost:8000' : (ENV.SERVER_URL || 'http://localhost:8000');
                  const decryptUrl = `${serverUrl}/api/music/decrypt`;
                  
                  const decryptResponse = await fetch(decryptUrl, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Accept': 'application/json',
                    },
                    body: JSON.stringify({
                      encryptedMediaUrl: songDetails.more_info.encrypted_media_url
                    }),
                  });
                  
                  if (decryptResponse.ok) {
                    const decryptData = await decryptResponse.json();
                    if (decryptData.success && decryptData.data && decryptData.data.length > 0) {
                      const fullSongUrl = decryptData.data.find((q: any) => q.quality === '320kbps')?.url ||
                                         decryptData.data.find((q: any) => q.quality === '160kbps')?.url ||
                                         decryptData.data[decryptData.data.length - 1]?.url;
                      
                      if (fullSongUrl) {
                        streamingUrl = fullSongUrl;
                        useProxy = true;
                        console.log('✅ Decrypted full song URL from more_info');
                      }
                    }
                  }
                } catch (decryptErr) {
                  console.error('Error decrypting from more_info:', decryptErr);
                }
              } else if (songDetails.vlink) {
                streamingUrl = songDetails.vlink;
                useProxy = true;
                console.log('⚠️ Using preview URL (vlink) - only 15-30 seconds available');
              } else if (songDetails.media_preview_url) {
                streamingUrl = songDetails.media_preview_url;
                useProxy = true;
                console.log('⚠️ Using preview URL (media_preview_url) - only 15-30 seconds available');
              }
            }
          }
        } catch (detailsErr) {
          console.warn('Could not fetch song details, falling back to preview:', detailsErr);
        }
      }
      
      // Fallback to preview URL from search results if full song URL not found
      if (!streamingUrl) {
        if (song.more_info?.encrypted_media_url) {
          // Try to decrypt encrypted_media_url from search results
          try {
            const serverUrl = ENV.IS_DEV ? 'http://localhost:8000' : (ENV.SERVER_URL || 'http://localhost:8000');
            const decryptUrl = `${serverUrl}/api/music/decrypt`;
            console.log('Decrypting encrypted_media_url from search results...');
            
            const decryptResponse = await fetch(decryptUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
              },
              body: JSON.stringify({
                encryptedMediaUrl: song.more_info.encrypted_media_url
              }),
            });
            
            if (decryptResponse.ok) {
              const decryptData = await decryptResponse.json();
              if (decryptData.success && decryptData.data && decryptData.data.length > 0) {
                // Use highest quality (320kbps) or fallback to 160kbps
                const fullSongUrl = decryptData.data.find((q: any) => q.quality === '320kbps')?.url ||
                                   decryptData.data.find((q: any) => q.quality === '160kbps')?.url ||
                                   decryptData.data[decryptData.data.length - 1]?.url;
                
                if (fullSongUrl) {
                  streamingUrl = fullSongUrl;
                  useProxy = true;
                  console.log('✅ Decrypted full song URL from search results (320kbps)');
                }
              }
            }
          } catch (decryptErr) {
            console.warn('Could not decrypt from search results:', decryptErr);
          }
          
          // If decryption failed, still try to use encrypted URL
          if (!streamingUrl) {
            streamingUrl = song.more_info.encrypted_media_url;
            useProxy = true;
            console.log('Using encrypted_media_url from search results (not decrypted)');
          }
        } else if (song.more_info?.vlink) {
          // vlink is only a 15-30 second preview, but use it as last resort
          streamingUrl = song.more_info.vlink;
          useProxy = true;
          console.log('⚠️ Using preview URL (vlink) - only 15-30 seconds available');
        }
      }

      if (!streamingUrl) {
        // Try using the perma_url directly as a fallback
        if (song.perma_url) {
          streamingUrl = song.perma_url;
        } else {
          throw new Error('Could not find streaming URL for this song');
        }
      }

      console.log('Streaming URL:', streamingUrl, 'Use proxy:', useProxy);

      // If we need to use proxy (for CORS), route through server
      let finalUrl = streamingUrl;
      if (useProxy && streamingUrl) {
        const serverUrl = ENV.IS_DEV ? 'http://localhost:8000' : (ENV.SERVER_URL || 'http://localhost:8000');
        // Encode the original URL to pass it as a query parameter
        finalUrl = `${serverUrl}/api/music/stream?url=${encodeURIComponent(streamingUrl)}`;
        console.log('Using proxy URL:', finalUrl);
      }

      // Create audio element if it doesn't exist
      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.crossOrigin = 'anonymous';
        audioRef.current.addEventListener('play', () => setIsPlaying(true));
        audioRef.current.addEventListener('pause', () => setIsPlaying(false));
        audioRef.current.addEventListener('ended', () => setIsPlaying(false));
        audioRef.current.addEventListener('error', (e) => {
          setError('Failed to play audio. The URL might not be accessible or CORS blocked.');
          setIsPlaying(false);
          console.error('Audio error:', e);
        });
      }

      // Set the streaming URL (use proxy if needed)
      audioRef.current.src = finalUrl;
      setAudioUrl(finalUrl);
      
      // Try to play
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (playErr) {
        console.error('Play error:', playErr);
        setError('Could not play audio. This might be due to CORS restrictions or the URL format.');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      console.error('Error playing song:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAndPlay = async () => {
    if (songName.trim()) {
      await searchSongs();
    } else {
      setError('Please enter a song name to search');
    }
  };

  const handlePlayPause = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20 p-8">
      <div className="max-w-2xl mx-auto bg-background rounded-lg shadow-lg p-6 space-y-6">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent">
          🎵 Music Player Test
        </h1>

        <div className="space-y-4">
          <div>
            <label htmlFor="songName" className="block text-sm font-medium mb-2">
              Song Name
            </label>
            <input
              id="songName"
              type="text"
              value={songName}
              onChange={(e) => setSongName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && fetchAndPlay()}
              placeholder="Enter song name (e.g., Shape of You, Despacito)..."
              className="w-full px-4 py-2 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label htmlFor="searchUrl" className="block text-sm font-medium mb-2">
              Search API URL (from .env.local)
            </label>
            <input
              id="searchUrl"
              type="text"
              value={searchUrl}
              onChange={(e) => setSearchUrl(e.target.value)}
              placeholder="JioSaavn API URL..."
              className="w-full px-4 py-2 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
            />
            {ENV.MUSIC_SEARCH_URL && (
              <p className="mt-1 text-xs text-muted-foreground">
                Current env value: {ENV.MUSIC_SEARCH_URL.substring(0, 50)}...
              </p>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={fetchAndPlay}
              disabled={isLoading || !searchUrl.trim()}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? 'Loading...' : 'Fetch & Play'}
            </button>

            {audioUrl && (
              <>
                <button
                  onClick={handlePlayPause}
                  disabled={!audioRef.current}
                  className="px-6 py-2 bg-pink-600 text-white rounded-lg hover:bg-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isPlaying ? '⏸ Pause' : '▶ Play'}
                </button>

                <button
                  onClick={handleStop}
                  disabled={!audioRef.current}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  ⏹ Stop
                </button>
              </>
            )}
          </div>

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500 rounded-lg text-red-600 dark:text-red-400">
              <strong>Error:</strong> {error}
            </div>
          )}

          {selectedSong && (
            <div className="p-4 bg-blue-500/10 border border-blue-500 rounded-lg">
              <p className="text-blue-600 dark:text-blue-400 font-semibold mb-1">
                🎵 Now Playing:
              </p>
              <p className="text-sm font-medium">{selectedSong.title || 'Unknown'}</p>
              {selectedSong.subtitle && (
                <p className="text-xs text-muted-foreground">{selectedSong.subtitle}</p>
              )}
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="p-4 bg-muted rounded-lg">
              <h3 className="font-semibold mb-2">Search Results ({searchResults.length}):</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {searchResults.slice(0, 10).map((song, index) => (
                  <div
                    key={song.id || index}
                    onClick={() => playSong(song)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedSong?.id === song.id
                        ? 'bg-purple-500/20 border-purple-500'
                        : 'bg-background border-border hover:bg-muted'
                    }`}
                  >
                    <p className="font-medium text-sm">{song.title || 'Unknown Title'}</p>
                    {song.subtitle && (
                      <p className="text-xs text-muted-foreground">{song.subtitle}</p>
                    )}
                    {song.type && (
                      <p className="text-xs text-muted-foreground mt-1">Type: {song.type}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {audioUrl && (
            <div className="p-4 bg-green-500/10 border border-green-500 rounded-lg">
              <p className="text-green-600 dark:text-green-400 mb-2">
                ✅ Audio loaded successfully!
              </p>
              {audioUrl.includes('preview') || audioUrl.includes('jiotunepreview') ? (
                <div className="mb-2 p-2 bg-yellow-500/10 border border-yellow-500 rounded text-yellow-600 dark:text-yellow-400 text-xs">
                  ⚠️ <strong>Preview Only:</strong> This is a 15-30 second preview. 
                  {song.more_info?.encrypted_media_url || selectedSong?.more_info?.encrypted_media_url ? (
                    <span> Trying to decrypt for full song...</span>
                  ) : (
                    <span> Full song URL not available in search results.</span>
                  )}
                </div>
              ) : (
                <div className="mb-2 p-2 bg-green-500/20 border border-green-500 rounded text-green-600 dark:text-green-400 text-xs">
                  🎵 <strong>Full Song:</strong> Playing complete track (decrypted from encrypted_media_url)
                </div>
              )}
              <p className="text-xs text-muted-foreground break-all">
                URL: {audioUrl}
              </p>
              {audioRef.current && (
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground">
                    Duration: {audioRef.current.duration ? `${Math.floor(audioRef.current.duration)}s` : 'Loading...'}
                    {audioRef.current.duration && audioRef.current.duration < 60 ? (
                      <span className="text-yellow-600 dark:text-yellow-400 ml-2">(Preview)</span>
                    ) : audioRef.current.duration && audioRef.current.duration > 60 ? (
                      <span className="text-green-600 dark:text-green-400 ml-2">(Full Song)</span>
                    ) : null}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Current Time: {Math.floor(audioRef.current.currentTime)}s
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 p-4 bg-muted rounded-lg">
            <h3 className="font-semibold mb-2">Instructions:</h3>
            <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
              <li>Enter a song name in the "Song Name" field (e.g., "Shape of You", "Despacito")</li>
              <li>The search URL is pre-filled with JioSaavn API (you can modify it if needed)</li>
              <li>Click "Fetch & Play" to search for songs</li>
              <li>Select a song from the results to play it</li>
              <li>Use the Play/Pause and Stop buttons to control playback</li>
              <li className="mt-2 text-xs text-orange-600 dark:text-orange-400">
                Note: Some songs may not play due to CORS restrictions or API limitations
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
