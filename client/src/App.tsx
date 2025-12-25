import React, { useEffect, useState } from "react";
import { GameEvent, Room } from "./types";
import { socket } from "./socketHandler";
import JoinGameForm from "./components/JoinGameForm";
import Game from "./components/Game";
import { RoomProvider } from "./context/RoomContext";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { ConnectionStatus } from "./components/common/ConnectionStatus";
import { ThemeToggle } from "./components/common/ThemeToggle";
import { Toaster } from "./components/ui/toaster";
import { useSocket } from "./hooks/useSocket";

const Home: React.FC = () => {
  const [room, setRoom] = useState<Room | null>(null);
  const { socket: socketStatus } = useSocket(); // This auto-connects via useEffect

  function handleRoomJoin(room: Room) {
    console.log("✅ Joined Room:", room);
    setRoom(room);
  }

  useEffect(() => {
    function handleKicked() {
      console.log("⚠️ Kicked from room");
      setRoom(null);
      socket.disconnect();
    }

    socket.on(GameEvent.JOINED_ROOM, handleRoomJoin);
    socket.on(GameEvent.KICKED, handleKicked);

    return () => {
      socket.off(GameEvent.JOINED_ROOM, handleRoomJoin);
      socket.off(GameEvent.KICKED, handleKicked);
    };
  }, []);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20">
        {/* Header with Connection Status and Theme Toggle */}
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

        {/* Main Content */}
        <main className="pt-20 pb-8 px-4">
          <RoomProvider>
            {room ? <Game room={room} /> : <JoinGameForm />}
          </RoomProvider>
        </main>

        {/* Toast Notifications */}
        <Toaster />
      </div>
    </ErrorBoundary>
  );
};

export default Home;
