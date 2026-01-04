import React from "react";
import { socket } from "../services/socket";
import JoinGameForm from "../features/room/JoinGameForm";
import Game from "../features/game/Game";
import Lobby from "../features/room/Lobby";
import { ErrorBoundary } from "../components/common/ErrorBoundary";
import { ConnectionStatus } from "../components/common/ConnectionStatus";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { PWAInstallPrompt } from "../components/common/PWAInstallPrompt";
import { PWAUpdatePrompt } from "../components/common/PWAUpdatePrompt";
import { Toaster } from "../components/ui/toaster";
import { useGameFlow } from "../hooks/useGameFlow";
import { useFullscreenMode } from "../hooks/useFullscreenMode";

const Home: React.FC = () => {
  const { room, shouldShowLobby, shouldShowGame } = useGameFlow();
  
  // Enable fullscreen mode on mobile when room ID is in URL
  useFullscreenMode();

  return (
    <ErrorBoundary>
      <div className="h-full w-screen flex flex-col bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20 overflow-hidden">
        {/* Show header when NOT in game (includes lobby and join form) */}
        {!shouldShowGame && (
          <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border">
            <div className="container mx-auto px-4 py-2 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent font-heading">
                  🎨 Skribl
                </h1>
                <ConnectionStatus />
              </div>
              <ThemeToggle />
            </div>
          </header>
        )}

        {/* Main Content */}
        <main className={"pt-[76px] p-4 h-full w-full flex flex-col"}>
          {shouldShowGame && <Game room={room!} />}
          {shouldShowLobby && <Lobby room={room!} socketId={socket.id || ""} />}
          {!room && <JoinGameForm />}
        </main>

        {/* Toast Notifications */}
        <Toaster />
        
        {/* PWA Prompts */}
        <PWAInstallPrompt />
        <PWAUpdatePrompt />
      </div>
    </ErrorBoundary>
  );
};

export default Home;
