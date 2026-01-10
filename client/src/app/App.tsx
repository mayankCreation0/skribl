import React, { useState, useRef, useEffect } from "react";
import socketService, { socket } from "../services/socket";
import JoinGameForm from "../features/room/JoinGameForm";
import Game from "../features/game/Game";
import Lobby from "../features/room/Lobby";
import { ErrorBoundary } from "../components/common/ErrorBoundary";
import { Header } from "../components/layout/Header";
import { PWAInstallPrompt } from "../components/common/PWAInstallPrompt";
import { PWAUpdatePrompt } from "../components/common/PWAUpdatePrompt";
import { Toaster } from "../components/ui/toaster";
import { useGameFlow } from "../hooks/useGameFlow";
import { useFullscreenMode } from "../hooks/useFullscreenMode";
import { Player } from "../types";
import MessagesContext from "../context/MessagesContext";

const Home: React.FC = () => {
  const { room, shouldShowLobby, shouldShowGame } = useGameFlow();
  
  // Enable fullscreen mode on mobile when room ID is in URL
  useFullscreenMode();

  // Lobby chat state management
  const [showChat, setShowChat] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [chatMessages, setChatMessages] = useState<Array<{ player: string; message: string; playerId: string }>>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const chatDropdownRef = useRef<HTMLDivElement>(null);

  const handleSendMessage = () => {
    if (!chatMessage.trim() || !room) return;

    // Emit message via socket so all players receive it
    socketService.connect();
    socketService.emit("guess", { guess: chatMessage });
    
    // Clear input after sending
    setChatMessage("");
  };

  const handleCopyUrl = () => {
    if (!room) return;
    const url = `${window.location.origin}/?roomId=${room.roomId.toLowerCase()}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Listen for incoming lobby chat messages
  useEffect(() => {
    const handleIncomingMessage = (message: string, player: Player) => {
      if (!player) return;
      
      const newMessage = {
        player: player.name,
        message: message,
        playerId: player.playerId
      };
      
      setChatMessages(prev => [...prev, newMessage]);
      
      // Increment unread count if chat is closed and message is from another player
      if (!showChat && player.playerId !== socket.id) {
        setUnreadChatCount(prev => prev + 1);
      }
    };

    socket.on("guess", handleIncomingMessage);

    return () => {
      socket.off("guess", handleIncomingMessage);
    };
  }, [showChat]);

  // Reset unread count when chat is opened
  useEffect(() => {
    if (showChat) {
      setUnreadChatCount(0);
    }
  }, [showChat]);

  // Close chat when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        chatRef.current &&
        !chatRef.current.contains(event.target as Node) &&
        chatDropdownRef.current &&
        !chatDropdownRef.current.contains(event.target as Node)
      ) {
        setShowChat(false);
      }
    };

    if (showChat) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showChat]);

  // Determine header type
  const headerType = shouldShowGame ? 'game' : shouldShowLobby ? 'lobby' : 'home';

  return (
    <ErrorBoundary>
      <MessagesContext>
        <div className={`h-full w-screen flex flex-col bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20 ${room ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden'}`}>
          {/* Main Content */}
          <main className={`w-full flex flex-col ${room ? 'h-full' : 'min-h-full'}`}>
            <Header 
              type={headerType} 
              room={room}
              showChat={showChat}
              setShowChat={setShowChat}
              chatMessages={chatMessages}
              chatMessage={chatMessage}
              setChatMessage={setChatMessage}
              handleSendMessage={handleSendMessage}
              chatRef={chatRef}
              chatDropdownRef={chatDropdownRef}
              copied={copied}
              handleCopyUrl={handleCopyUrl}
              socketId={socket.id || ""}
              unreadChatCount={unreadChatCount}
            />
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
      </MessagesContext>
    </ErrorBoundary>
  );
};

export default Home;
