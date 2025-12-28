import PlayerScores from "../player/PlayerScores";
import GameCanvas from "./GameCanvas";
import Chat from "../chat/Chat";
import { Room } from "../../types";
import GameHeader from "./GameHeader";
import useIsMobile from "../../hooks/useIsMobile";
import OverlayContent from "./OverlayContent";
import AudioManager from "./Audio/AudioManager";
import GuessInput from "./GuessInput";
import MessagesContext from "../../context/MessagesContext";
import ToastStack from "./Overlay/ToastMessage";
import Logo from "../../components/layout/Logo";
import useResizablePanel from "../../hooks/useResizablePanel";
import ResizeHandle from "../../components/common/ResizeHandle";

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
                <Chat />
              </div>
            </div>
          </div>
        </div>
      ) : (
        // Desktop Layout
        <div className="flex flex-row justify-center w-full h-full p-6 gap-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
          {/* Left Sidebar: Logo & Players */}
          <div className="flex flex-col w-64 gap-4 shrink-0">
            <div className="flex justify-center mb-2">
              <Logo />
            </div>
            <div className="flex-1 overflow-hidden bg-white/40 dark:bg-black/40 backdrop-blur-xl rounded-2xl border border-white/20 shadow-lg p-1">
              <PlayerScores />
            </div>
          </div>

          {/* Center: Header & Canvas */}
          <div className="flex flex-col flex-1 min-w-0 max-w-4xl gap-4">
            <GameHeader />
            <div className="relative overflow-hidden flex-1 rounded-2xl shadow-2xl border border-white/20 bg-white/5 dark:bg-black/5">
              <GameCanvas room={room} />
              <OverlayContent />
              <ToastStack />
            </div>
          </div>

          {/* Right Sidebar: Chat & Guess */}
          <div className="flex flex-col w-80 gap-4 shrink-0">
            <div className="bg-white/40 dark:bg-black/40 backdrop-blur-xl rounded-2xl border border-white/20 shadow-lg p-4">
              <GuessInput />
            </div>
            <div className="flex-1 overflow-hidden bg-white/40 dark:bg-black/40 backdrop-blur-xl rounded-2xl border border-white/20 shadow-lg overflow-hidden flex flex-col">
              <Chat />
            </div>
          </div>
        </div>
      )}
    </MessagesContext>
  );
};

export default Game;
