import { useEffect, useState, useCallback, useRef } from "react";
import { socket } from "../../services/socket";
import { GameEvent, Languages, PlayerData } from "../../types";
import { Button } from "../../components/ui/button";
import AvatarSelector from "../../components/common/AvatarSelector";
import {
  getPlayerProfile,
  savePlayerProfile,
  getPlayerToken,
} from "../../utils/playerStorage";
import { getRoomIdFromURL, isValidRoomId } from "../../utils/urlManager";
import { Gamepad2, Wand2, LogIn } from "lucide-react";
import { getRandomAvatarId } from "../../utils/avatarUtils";

export default function JoinGameForm() {
  // Load saved profile or use defaults
  const savedProfile = getPlayerProfile();
  
  // Ref to prevent duplicate auto-join calls
  const autoJoinAttempted = useRef(false);
  const autoJoinInProgress = useRef(false);

  const [playerData, setPlayerData] = useState<PlayerData>({
    name: savedProfile?.name || localStorage.getItem("name") || "",
    appearance: (savedProfile?.appearance || [0, 0, 0]) as [number, number, number],
  });
  const [avatarId, setAvatarId] = useState<number>(
    () => savedProfile?.appearance[0] || getRandomAvatarId()
  );
  // Get language from localStorage with validation
  const getValidLanguage = (): Languages => {
    const stored = localStorage.getItem("language");
    // Check if stored value is a valid language key OR value
    if (stored) {
      // Check if it's a valid key (en, es, fr, etc.)
      if (Object.keys(Languages).includes(stored)) {
        return stored as unknown as Languages;
      }
      // Check if it's a valid value (English, Spanish, French, etc.)
      const keyFromValue = Object.entries(Languages).find(([, value]) => value === stored)?.[0];
      if (keyFromValue) {
        return keyFromValue as unknown as Languages;
      }
    }
    // Default to English if invalid or missing
    return Languages.en;
  };

  const [language, setLanguage] = useState<Languages>(getValidLanguage());
  const [roomId, setRoomId] = useState<string | null>(null);
  const [manualRoomCode, setManualRoomCode] = useState<string>("");
  const [showRoomCodeInput, setShowRoomCodeInput] = useState(false);
  const [error, setError] = useState<string>("");
  const [joiningFromLink, setJoiningFromLink] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  // Handle avatar change
  const handleAvatarChange = useCallback((newAvatarId: number) => {
    setAvatarId(newAvatarId);
    setPlayerData(prev => ({ 
      ...prev, 
      appearance: [newAvatarId, 0, 0] as [number, number, number]
    }));
  }, []);

  // Memoized auto-join handler
  const handleAutoJoin = useCallback((roomIdToJoin: string) => {
    // Prevent duplicate calls
    if (autoJoinInProgress.current) {
      console.log('Auto-join already in progress, skipping...');
      return;
    }

    const profile = getPlayerProfile();
    if (!profile || !profile.name) return;

    autoJoinInProgress.current = true;
    setIsConnecting(true);
    savePlayerProfile(profile, getPlayerToken());
    
    // FIXED: Proper language conversion
    const savedLanguageKey = getValidLanguage();
    let languageValue: string;
    
    if (Object.keys(Languages).includes(savedLanguageKey as string)) {
      languageValue = Languages[savedLanguageKey as keyof typeof Languages];
    } else {
      languageValue = Languages.en; // Default to English
    }

    console.log('🚀 Executing auto-join for room:', roomIdToJoin);

    if (!socket.connected) socket.connect();

    socket.emit(
      GameEvent.JOIN_ROOM,
      { name: profile.name, appearance: profile.appearance },
      languageValue,
      roomIdToJoin,
      false
    );
  }, []);

  // Auto-join effect - only runs once when component mounts with roomId
  useEffect(() => {
    // Prevent re-execution (especially in React StrictMode)
    if (autoJoinAttempted.current) {
      console.log('Auto-join already attempted, skipping...');
      return;
    }

    // Get room ID from URL if present
    const urlRoomId = getRoomIdFromURL();

    if (urlRoomId) {
      if (isValidRoomId(urlRoomId)) {
        setRoomId(urlRoomId);
        setJoiningFromLink(true);

        // Auto-join ONCE if we have saved profile
        if (savedProfile?.name) {
          autoJoinAttempted.current = true; // Mark as attempted BEFORE calling
          console.log('🎯 Auto-joining room (first time):', urlRoomId);
          
          // Wait for socket to be ready if not connected
          if (socket.connected) {
            handleAutoJoin(urlRoomId);
          } else {
            // Wait for connection then join
            const connectionTimer = setTimeout(() => {
              if (socket.connected) {
                handleAutoJoin(urlRoomId);
              }
            }, 500);
            
            return () => clearTimeout(connectionTimer);
          }
        }
      } else {
        setError('Invalid room code in URL');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty deps - only run once on mount

  // Separate effect for socket event handlers
  useEffect(() => {
    // Handle error events
    const handleError = (error: string) => {
      setError(error);
      setIsConnecting(false);
      autoJoinInProgress.current = false; // Allow retry on error
    };

    // Handle successful join
    const handleJoinedRoom = () => {
      console.log('✅ Successfully joined room, resetting loading state');
      setIsConnecting(false);
      autoJoinInProgress.current = false; // Join complete
    };

    socket.on("error", handleError);
    socket.on(GameEvent.JOINED_ROOM, handleJoinedRoom);

    return () => {
      socket.off("error", handleError);
      socket.off(GameEvent.JOINED_ROOM, handleJoinedRoom);
    };
  }, []); // Empty deps - handlers don't need to change

  const handleJoin = (isPrivate: boolean = false, customRoomId?: string) => {
    if (!playerData.name.trim()) {
      setError("Please enter your name");
      return;
    }

    setError("");
    setIsConnecting(true);

    localStorage.setItem("name", playerData.name);
    localStorage.setItem("language", language);

    // Save profile with avatar ID
    const profileData = { 
      name: playerData.name, 
      appearance: [avatarId, 0, 0] as [number, number, number]
    };
    
    savePlayerProfile(profileData, getPlayerToken());

    if (!socket.connected) {
      console.log("Socket not connected, connecting...");
      socket.connect();
      
      // Wait for connection before emitting
      const connectionTimeout = setTimeout(() => {
        setError("Connection timeout. Please try again.");
        setIsConnecting(false);
      }, 10000);
      
      socket.once("connect", () => {
        clearTimeout(connectionTimeout);
        emitJoinRoom(isPrivate, customRoomId);
      });
    } else {
      emitJoinRoom(isPrivate, customRoomId);
    }
  };

  const emitJoinRoom = (isPrivate: boolean, customRoomId?: string) => {
    const targetRoomId = customRoomId || roomId;
    const joiningExistingRoom = targetRoomId && !isPrivate;
    
    // FIXED: Ensure language is properly converted
    // If language is already a valid enum key (en, es, fr), use it directly
    // Otherwise convert from the enum value (English, Spanish, French)
    let languageValue: string;
    
    if (Object.keys(Languages).includes(language as string)) {
      // language is a key like "en", "es", etc. - convert to value
      languageValue = Languages[language as keyof typeof Languages];
    } else if (Object.values(Languages).includes(language as string)) {
      // language is already a value like "English", "Spanish" - use as is
      languageValue = language as string;
    } else {
      // Fallback to English if something goes wrong
      console.warn('Invalid language detected, defaulting to English:', language);
      languageValue = Languages.en; // "English"
    }

    console.log("Emitting JOIN_ROOM:", {
      playerData: { ...playerData, appearance: [avatarId, 0, 0] },
      language: languageValue,
      languageKey: language,
      roomId: joiningExistingRoom ? targetRoomId : undefined,
      isPrivate,
      socketConnected: socket.connected
    });

    // Set a timeout in case server doesn't respond
    const responseTimeout = setTimeout(() => {
      console.error("JOIN_ROOM timeout - no response from server");
      setError("Server did not respond. Please try again.");
      setIsConnecting(false);
    }, 15000);

    // Clear timeout when we get a response
    socket.once(GameEvent.JOINED_ROOM, () => {
      clearTimeout(responseTimeout);
    });
    socket.once("error", () => {
      clearTimeout(responseTimeout);
    });

    socket.emit(
      GameEvent.JOIN_ROOM,
      { ...playerData, appearance: [avatarId, 0, 0] as [number, number, number] },
      languageValue,
      joiningExistingRoom ? targetRoomId : undefined,
      isPrivate
    );
  };

  const handleJoinWithCode = () => {
    const code = manualRoomCode.trim().toUpperCase();
    if (!code) {
      setError("Please enter a room code");
      return;
    }
    if (!isValidRoomId(code)) {
      setError("Invalid room code format");
      return;
    }
    
    if (!playerData.name.trim()) {
      setError("Please enter your name");
      return;
    }

    setError("");
    setIsConnecting(true);
    setShowRoomCodeInput(false);

    // Save profile
    localStorage.setItem("name", playerData.name);
    localStorage.setItem("language", language);
    
    const profileData = { 
      name: playerData.name, 
      appearance: [avatarId, 0, 0] as [number, number, number]
    };
    
    savePlayerProfile(profileData, getPlayerToken());

    // FIXED: Proper language conversion
    let languageValue: string;
    
    if (Object.keys(Languages).includes(language as string)) {
      languageValue = Languages[language as keyof typeof Languages];
    } else if (Object.values(Languages).includes(language as string)) {
      languageValue = language as string;
    } else {
      languageValue = Languages.en; // Default to English
    }

    // Emit join room event with the room code
    if (!socket.connected) {
      console.log("Socket not connected, connecting...");
      socket.connect();
      
      const connectionTimeout = setTimeout(() => {
        setError("Connection timeout. Please try again.");
        setIsConnecting(false);
      }, 10000);
      
      socket.once("connect", () => {
        clearTimeout(connectionTimeout);
        console.log("Emitting JOIN_ROOM with code:", code.toLowerCase());
        socket.emit(
          GameEvent.JOIN_ROOM,
          { ...playerData, appearance: [avatarId, 0, 0] as [number, number, number] },
          languageValue,
          code.toLowerCase(), // Pass the room code
          false // Not creating a private room, joining an existing one
        );
      });
    } else {
      console.log("Emitting JOIN_ROOM with code:", code.toLowerCase());
      socket.emit(
        GameEvent.JOIN_ROOM,
        { ...playerData, appearance: [avatarId, 0, 0] as [number, number, number] },
        languageValue,
        code.toLowerCase(), // Pass the room code
        false // Not creating a private room, joining an existing one
      );
    }
  };

  return (
    <div className="flex px-4 flex-col max-h-full min-h-fit m-auto items-center justify-center w-full fade-in animate-in duration-500 overflow-y-auto overflow-x-hidden scrollbar-hide">
      <div className="w-full max-w-md h-full lg:max-w-2xl">
        {/* Main Card */}
        <div className="relative bg-white/90 dark:bg-black/90 backdrop-blur-sm rounded-2xl md:rounded-3xl overflow-hidden border border-gray-200 dark:border-gray-800">
          
          {error && (
            <div className="mx-3 mt-3 md:mx-6 md:mt-6 bg-red-500/10 border border-red-500/20 rounded-lg p-2 md:p-3 text-xs md:text-sm text-red-500 text-center font-medium animate-in slide-in-from-top-2">
              {error}
            </div>
          )}

          {joiningFromLink && roomId && (
            <div className="mx-3 mt-3 md:mx-6 md:mt-6 bg-blue-500/10 border border-blue-500/20 rounded-lg md:rounded-xl p-2.5 md:p-4 flex items-center justify-center gap-1.5 md:gap-2 text-blue-600 dark:text-blue-400 text-xs md:text-sm">
              <span className="relative flex h-2 w-2 md:h-3 md:w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 md:h-3 md:w-3 bg-blue-500"></span>
              </span>
              Joining Room: <span className="font-bold text-sm md:text-lg font-mono">{roomId.toUpperCase()}</span>
            </div>
          )}

          <div className="p-4 md:p-5 space-y-4 md:space-y-5">
            {/* Avatar Section */}
            <div className="flex justify-center">
              <AvatarSelector
                avatarId={avatarId}
                onChange={handleAvatarChange}
              />
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 gap-3 md:gap-4">
              <div className="space-y-2">
                <label className="text-xs md:text-sm font-semibold ml-1 text-gray-700 dark:text-gray-300">Nickname</label>
                <input
                  type="text"
                  value={playerData.name}
                  onChange={(e) => setPlayerData({ ...playerData, name: e.target.value })}
                  placeholder="Enter your name..."
                  className="w-full px-3 py-2.5 md:px-4 md:py-3.5 rounded-lg md:rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all outline-none font-mono font-bold text-xs md:text-sm placeholder:text-gray-400"
                  maxLength={12}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs md:text-sm font-semibold ml-1 text-gray-700 dark:text-gray-300">Language</label>
                <select
                  className="w-full px-3 py-2.5 md:px-4 md:py-3.5 rounded-lg md:rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all outline-none cursor-pointer text-sm md:text-base font-medium"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Languages)}
                >
                  {Object.entries(Languages).map(([key, value]) => (
                    <option key={key} value={key}>{value}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 space-y-4">
              {joiningFromLink ? (
                <button
                  className="brutalist-button brutalist-button-primary"
                  onClick={() => handleJoin(false)}
                  disabled={isConnecting}
                >
                  {isConnecting ? (
                    <span className="glitch text-sm md:text-lg" data-glitch="JOINING">JOINING</span>
                  ) : (
                    <>
                      <span className="brutalist-icon">
                        <LogIn className="h-4 w-4 md:h-5 md:w-5" />
                      </span>
                      <span className="brutalist-button-text text-sm md:text-lg">Join Room</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  <button
                    className="brutalist-button brutalist-button-primary"
                    onClick={() => handleJoin(false)}
                    disabled={isConnecting}
                  >
                    {isConnecting ? (
                      <span className="glitch text-sm md:text-lg" data-glitch="PLAYING">PLAYING</span>
                    ) : (
                      <>
                        <span className="brutalist-icon">
                          <Gamepad2 className="h-4 w-4 md:h-5 md:w-5" />
                        </span>
                        <span className="brutalist-button-text text-sm md:text-lg">Play Now</span>
                      </>
                    )}
                  </button>

                  <button
                    className="brutalist-button brutalist-button-secondary"
                    onClick={() => handleJoin(true)}
                    disabled={isConnecting}
                  >
                    {isConnecting ? (
                      <span className="glitch text-sm md:text-lg" data-glitch="CREATING">CREATING</span>
                    ) : (
                      <>
                        <span className="brutalist-icon">
                          <Wand2 className="h-4 w-4 md:h-5 md:w-5" />
                        </span>
                        <span className="brutalist-button-text text-sm md:text-lg">Create Private Room</span>
                      </>
                    )}
                  </button>

                  {/* Join with Room Code Toggle */}
                  <div className="relative">
                    {!showRoomCodeInput ? (
                      <button
                        onClick={() => setShowRoomCodeInput(true)}
                        className="w-full pt-1 md:pt-2 text-xs md:text-sm font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors"
                      >
                        Have a room code? Join here
                      </button>
                    ) : (
                      <div className="space-y-2 animate-in slide-in-from-top-2">
                        <div className="flex gap-1.5 md:gap-2">
                          <input
                            type="text"
                            value={manualRoomCode}
                            onChange={(e) => setManualRoomCode(e.target.value.toUpperCase())}
                            placeholder="ENTER CODE"
                            className="flex-1 px-3 py-2 md:px-4 md:py-3 rounded-lg md:rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all outline-none font-mono font-bold text-xs md:text-sm text-center uppercase"
                            maxLength={6}
                          />
                          <Button
                            size="lg"
                            onClick={handleJoinWithCode}
                            disabled={isConnecting}
                            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:brightness-110 h-9 md:h-11 px-3 md:px-4"
                          >
                            <LogIn className="h-4 w-4 md:h-5 md:w-5" />
                          </Button>
                        </div>
                        <button
                          onClick={() => {
                            setShowRoomCodeInput(false);
                            setManualRoomCode("");
                          }}
                          className="w-full text-[10px] md:text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-2 md:mt-4 text-center text-xs md:text-sm text-gray-600 dark:text-gray-400">
          <p>Draw, Guess, Win! 🎨</p>
        </div>
      </div>
    </div>
  );
}
