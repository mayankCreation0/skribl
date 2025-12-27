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
        // Mobile Layout - Resizable canvas and bottom panels
        <div className="flex flex-col h-full w-full overflow-hidden">
          {/* Top Bar with Timer, Round, Score, Pause */}
          <GameHeader />
          
          {/* Canvas Area - Dynamic height based on user preference */}
          <div 
            className="relative overflow-hidden min-h-0"
            style={{ height: `${topHeight}%` }}
          >
            <GameCanvas room={room} />
            <OverlayContent />
            <ToastStack />
          </div>

          {/* Resize Handle */}
          <ResizeHandle 
            onResizeStart={handleResizeStart}
            isResizing={isResizing}
          />

          {/* Bottom Section: Chat and Rank side by side - Dynamic height */}
          <div 
            className="flex flex-row border-t border-border bg-background shrink-0 min-h-0"
            style={{ height: `${100 - topHeight}%` }}
          >
            {/* Chat Panel - Left */}
            <div className="flex-1 border-r border-border overflow-hidden">
              <Chat />
            </div>
            
            {/* Rank Panel - Right */}
            <div className="flex-1 overflow-hidden">
              <PlayerScores />
            </div>
          </div>
        </div>
      ) : (
        // Desktop Layout
        <div className="flex flex-row justify-center w-full h-full p-4">
          <Logo />
          <div className="flex-col">{!isMobile && <PlayerScores />}</div>
          <div className="flex flex-col">
            <GameHeader />
            <div className="relative overflow-hidden flex-1">
              <GameCanvas room={room} />
              <OverlayContent />
              <ToastStack />
            </div>
          </div>
          <div className="flex-col">
            <GuessInput />
            <Chat />
          </div>
        </div>
      )}
    </MessagesContext>
  );
};

export default Game;
