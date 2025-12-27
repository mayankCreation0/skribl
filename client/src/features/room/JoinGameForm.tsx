import { useEffect, useState } from "react";
import { socket } from "../../services/socket-handler";
import { GameEvent, Languages, PlayerData } from "../../types";
import { Button } from "../../components/ui/button";
import PlayerSelector from "../player/PlayerSelector";
import { 
  getPlayerProfile, 
  savePlayerProfile, 
  getPlayerToken,
  updatePlayerSession 
} from "../../utils/playerStorage";
import { getRoomIdFromURL, isValidRoomId } from "../../utils/urlManager";

export default function JoinGameForm() {
  // Load saved profile or use defaults
  const savedProfile = getPlayerProfile();
  
  const [playerData, setPlayerData] = useState<PlayerData>({
    name: savedProfile?.name || localStorage.getItem("name") || "",
    appearance: (savedProfile?.appearance || [0, 0, 0]) as [number, number, number],
  });
  const [language, setLanguage] = useState<Languages>(
    (localStorage.getItem("language") as Languages) || Languages.en
  );
  const [roomId, setRoomId] = useState<string | null>(null);
  const [error, setError] = useState<string>("");
  const [joiningFromLink, setJoiningFromLink] = useState(false);

  useEffect(() => {
    // Get room ID from URL if present
    const urlRoomId = getRoomIdFromURL();
    
    if (urlRoomId) {
      if (isValidRoomId(urlRoomId)) {
        setRoomId(urlRoomId);
        setJoiningFromLink(true);
        
        // Auto-join if we have saved profile and socket is connected
        if (savedProfile?.name && socket.connected) {
          console.log('Auto-joining room:', urlRoomId);
          handleAutoJoin(urlRoomId);
        } else if (savedProfile?.name) {
          console.log('Waiting for socket connection to auto-join:', urlRoomId);
        }
      } else {
        setError('Invalid room code in URL');
      }
    }
    
    socket.on("error", setError);

    return () => {
      socket.off("error", setError);
    };
  }, [savedProfile, socket.connected]);

  const handleAutoJoin = (roomIdToJoin: string) => {
    const profile = getPlayerProfile();
    if (!profile || !profile.name) {
      console.log('No profile found for auto-join');
      return;
    }
    
    // Save profile
    savePlayerProfile(profile, getPlayerToken());
    
    // Get language from localStorage
    const savedLanguage = (localStorage.getItem("language") as Languages) || Languages.en;
    
    // Connect socket if not connected
    if (!socket.connected) {
      socket.connect();
    }
    
    // Emit join event
    socket.emit(
      GameEvent.JOIN_ROOM,
      { name: profile.name, appearance: profile.appearance },
      savedLanguage,
      roomIdToJoin,
      false // not creating private room, joining existing
    );
    
    console.log('Sent join request for room:', roomIdToJoin);
  };

  const handleJoin = (isPrivate: boolean = false) => {
    if (!playerData.name.trim()) {
      setError("Please enter your name");
      return;
    }

    setError("");
    
    // Save to both old localStorage and new storage system
    localStorage.setItem("name", playerData.name);
    localStorage.setItem("language", language);
    
    // Save to new player storage system
    savePlayerProfile(
      { name: playerData.name, appearance: playerData.appearance },
      getPlayerToken()
    );

    if (!socket.connected) socket.connect();
    
    // If joining from link (roomId exists), don't create new room
    const joiningExistingRoom = roomId && !isPrivate;
    
    // Emit join with player token
    socket.emit(
      GameEvent.JOIN_ROOM,
      playerData,
      language,
      joiningExistingRoom ? roomId : undefined,
      isPrivate
    );
    
    console.log('Joining room:', { roomId, isPrivate, joiningExistingRoom });
    
    // Update session will happen after successful join
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background">
      {error && <span className="p-5 text-red-500 font-semibold">{error}</span>}
      
      {joiningFromLink && roomId && (
        <div className="mb-4 p-4 bg-blue-100 dark:bg-blue-900 rounded-lg">
          <p className="text-blue-800 dark:text-blue-200">
            Joining room: <span className="font-bold">{roomId.toUpperCase()}</span>
          </p>
        </div>
      )}
      
      <div className="bg-primary-500 p-6 rounded-2xl shadow-lg text-center">
        {/* Name Input & Language Selector */}
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            name="name"
            value={playerData.name}
            onChange={(e) =>
              setPlayerData({ ...playerData, name: e.target.value })
            }
            placeholder="Enter your name"
            className="flex-1 p-2 text-lg border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-400"
          />
          <select
            className="p-2 text-lg border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-400"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Languages)}
          >
            {Object.entries(Languages).map(([key, value]) => {
              return (
                <option key={key} value={key}>
                  {value}
                </option>
              );
            })}
          </select>
        </div>

        <PlayerSelector />

        {/* Show only Join button if joining from invite link */}
        {joiningFromLink && roomId ? (
          <Button
            variant="success"
            size="lg"
            fullWidth
            onClick={() => handleJoin(false)}
          >
            Join Room {roomId.toUpperCase()}
          </Button>
        ) : (
          <>
            {/* Play Button */}
            <Button
              variant="success"
              size="lg"
              fullWidth
              onClick={() => handleJoin(false)}
            >
              Play!
            </Button>

            {/* Create Private Room Button */}
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              className="mt-3"
              onClick={() => handleJoin(true)}
            >
              Create Private Room
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
