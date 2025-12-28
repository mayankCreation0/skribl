import PlayerScores from "../player/PlayerScores";
import GameCanvas from "./GameCanvas";
import Chat, { ChatMessages, ChatInput } from "../chat/Chat";
import { Room } from "../../types";
import GameHeader from "./GameHeader";
import useIsMobile from "../../hooks/useIsMobile";
import OverlayContent from "./OverlayContent";
import AudioManager from "./Audio/AudioManager";
import MessagesContext from "../../context/MessagesContext";
import ToastStack from "./Overlay/ToastMessage";
import Logo from "../../components/layout/Logo";
import useResizablePanel from "../../hooks/useResizablePanel";
import ResizeHandle from "../../components/common/ResizeHandle";
import { ThemeToggle } from "../../components/common/ThemeToggle";
import { ConnectionStatus } from "../../components/common/ConnectionStatus";
import GlobalSpeakerControl from "../voice/GlobalSpeakerControl";

const Game = ({ room }: { room: Room }) => {
  const isMobile = useIsMobile();
  const { topHeight, isResizing, handleResizeStart } = useResizablePanel({
    defaultHeight: 50,
    minHeight: 30,
    maxHeight: 70,
    storageKey: 'skrible-canvas-height',
  });

  return (
    <MessagesContext>
      <AudioManager />

      {isMobile ? (
        // Mobile Layout - Fixed positioning to prevent scrolling on keyboard open
        <div className="fixed inset-0 flex flex-col bg-gradient-to-br from-background via-background to-primary/5">
          <GameHeader />

          <div
            className="relative overflow-hidden min-h-0 shadow-lg z-10"
            style={{ height: `${topHeight}%` }}
          >
            <GameCanvas room={room} />
            <OverlayContent />
            <ToastStack />
          </div>

          <ResizeHandle
            onResizeStart={handleResizeStart}
            isResizing={isResizing}
          />

          <div
            className="flex flex-col border-t border-white/10 bg-white/30 dark:bg-black/30 backdrop-blur-md shrink-0 min-h-0"
            style={{ height: `${100 - topHeight}%` }}
          >
            {/* Player Scores and Chat in row */}
            <div className="flex flex-row flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-hidden border-r border-white/10">
                <PlayerScores />
              </div>

              <div className="flex-1 overflow-hidden">
                <ChatMessages />
              </div>
            </div>

            {/* Full width chat input at bottom */}
            <ChatInput />
          </div>
        </div>
      ) : (
        // Desktop Layout - 3 Column Design
        <div className="flex flex-col h-full bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20">
          {/* Header with Logo, Timer, and Controls */}
          <div className="flex items-center justify-between px-6 py-3 bg-background/80 backdrop-blur-lg border-b border-border shrink-0">
            {/* Logo on Left */}
            <Logo />
            
            {/* Everything else on Right */}
            <div className="flex items-center gap-4">
              <GlobalSpeakerControl />
              <ConnectionStatus />
              <GameHeader />
              <ThemeToggle />
            </div>
          </div>

          {/* Main Content: 3 Column Layout */}
          <div className="flex flex-1 gap-4 p-6 overflow-hidden">
            {/* Left Sidebar: Leaderboard */}
            <div className="flex flex-col w-72 shrink-0">
              <div className="flex-1 bg-white/60 dark:bg-black/60 backdrop-blur-xl rounded-2xl border border-white/30 shadow-xl overflow-hidden">
                <PlayerScores />
              </div>
            </div>

            {/* Center: Canvas */}
            <div className="flex flex-col flex-1 min-w-0">
              <div className="relative flex-1 rounded-2xl overflow-hidden shadow-2xl border-4 border-white/50 bg-white dark:bg-gray-900">
                <GameCanvas room={room} />
                <OverlayContent />
                <ToastStack />
              </div>
            </div>

            {/* Right Sidebar: Chat */}
            <div className="flex flex-col w-80 shrink-0">
              <div className="flex-1 bg-white/60 dark:bg-black/60 backdrop-blur-xl rounded-2xl border border-white/30 shadow-xl overflow-hidden">
                <Chat />
              </div>
            </div>
          </div>
        </div>
      )}
    </MessagesContext>
  );
};

export default Game;
