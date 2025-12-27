import React, { useEffect, useState, useCallback } from "react";
import { GameEvent, Room, RoomState } from "../types";
import { socket } from "../services/socket-handler";
import JoinGameForm from "../features/room/JoinGameForm";
import Game from "../features/game/Game";
import Lobby from "../features/room/Lobby";
import { RoomProvider } from "../context/RoomContext";
import { ErrorBoundary } from "../components/common/ErrorBoundary";
import { ConnectionStatus } from "../components/common/ConnectionStatus";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { Toaster } from "../components/ui/toaster";
import { useSocket } from "../hooks/useSocket";
import { useToast } from "../hooks/use-toast";

const Home: React.FC = () => {
  const [room, setRoom] = useState<Room | null>(null);
  const [showLobby, setShowLobby] = useState(false);
  const [showGame, setShowGame] = useState(false);
  const { toast } = useToast();
  
  useSocket(); // This auto-connects via useEffect

  // Determine what to show based on state
  const shouldShowLobby = room && showLobby && !showGame;
  const shouldShowGame = room && showGame;

  const handleRoomJoin = useCallback((room: Room) => {
    console.log("✅ Joined Room:", room);
    setRoom(room);
    
    // Determine if game is already in progress
    const isGameInProgress = room.gameState.roomState !== RoomState.NOT_STARTED;
    
    if (isGameInProgress) {
      // Game already started, show game directly or rejoin prompt
      setShowGame(true);
      setShowLobby(false);
    } else {
      // Game not started, show lobby
      setShowLobby(true);
      setShowGame(false);
    }
    
    // Update session in localStorage
    import("../utils/playerStorage").then(({ updatePlayerSession }) => {
      updatePlayerSession(room.roomId, room.isPrivate ? 'private' : 'public');
    });
  }, []);

  const handleGameStarted = useCallback((updatedRoom: Room) => {
    console.log("🎮 Game Started:", updatedRoom);
    setRoom(updatedRoom);
    setShowGame(true);
    setShowLobby(false);
  }, []);

  const handleReconnected = useCallback((data: { room: Room; message: string }) => {
    console.log("🔄 Reconnected to room:", data.room.roomId);
    setRoom(data.room);
    
    // Show lobby or game based on game state
    const isGameStarted = data.room.gameState.roomState !== RoomState.NOT_STARTED;
    setShowGame(isGameStarted);
    setShowLobby(!isGameStarted);
    
    toast({
      title: "✅ Reconnected",
      description: data.message || "Successfully reconnected to the room!",
    });
  }, [toast]);

  useEffect(() => {
    function handleKicked() {
      console.log("⚠️ Kicked from room");
      setRoom(null);
      setShowLobby(false);
      setShowGame(false);
      socket.disconnect();
    }

    function handlePlayerLeft() {
      // If we're the one who left, reset state
      if (room) {
        console.log("👋 Left room");
        setRoom(null);
        setShowLobby(false);
        setShowGame(false);
      }
    }

    function handlePlayerDisconnectedEvent(data: { playerName: string; playerId: string }) {
      console.log("⚠️ Player disconnected:", data.playerName);
      toast({
        title: "Player Disconnected",
        description: `${data.playerName} lost connection. They have 60 seconds to reconnect.`,
        variant: "default",
      });
    }

    function handlePlayerReconnectedEvent(data: { playerName: string; playerId: string }) {
      console.log("🔄 Player reconnected:", data.playerName);
      toast({
        title: "Player Reconnected",
        description: `${data.playerName} is back!`,
      });
    }

    socket.on(GameEvent.JOINED_ROOM, handleRoomJoin);
    socket.on(GameEvent.GAME_STARTED, handleGameStarted);
    socket.on("reconnected", handleReconnected);
    socket.on(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnectedEvent);
    socket.on(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnectedEvent);
    socket.on(GameEvent.KICKED, handleKicked);
    socket.on(GameEvent.PLAYER_LEFT, handlePlayerLeft);

    return () => {
      socket.off(GameEvent.JOINED_ROOM, handleRoomJoin);
      socket.off(GameEvent.GAME_STARTED, handleGameStarted);
      socket.off("reconnected", handleReconnected);
      socket.off(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnectedEvent);
      socket.off(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnectedEvent);
      socket.off(GameEvent.KICKED, handleKicked);
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft);
    };
  }, [room, toast, handleRoomJoin, handleGameStarted, handleReconnected]);

  return (
    <ErrorBoundary>
      <div className="h-screen w-screen bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20 overflow-hidden">
        {/* Only show header when NOT in game and NOT in lobby */}
        {!room && (
          <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border">
            <div className="container mx-auto px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent font-heading">
                  🎨 SyncDrawGuess
                </h1>
                <ConnectionStatus />
              </div>
              <ThemeToggle />
            </div>
          </header>
        )}

        {/* Main Content */}
        <main className={room ? "h-full w-full" : "pt-20 pb-8 px-4"}>
          <RoomProvider>
            {shouldShowGame && <Game room={room!} />}
            {shouldShowLobby && <Lobby room={room!} socketId={socket.id || ""} />}
            {!room && <JoinGameForm />}
          </RoomProvider>
        </main>

        {/* Toast Notifications */}
        <Toaster />
      </div>
    </ErrorBoundary>
  );
};

export default Home;
