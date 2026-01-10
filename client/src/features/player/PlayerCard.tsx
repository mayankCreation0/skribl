import { GameEvent, Player } from "../../types";
import { motion } from "framer-motion";
import clsx from "clsx";
import { useRoom } from "../../context/RoomContext";
import { VolumeXIcon, MoreVertical, UserX, Flag } from "lucide-react";
import { socket } from "../../services/socket";
import Dialog from "../../components/ui/Dialog";
import { useState, useRef, useEffect } from "react";
import { Button } from "../../components/ui/button";
import RoomLink from "../room/RoomLink";
import { getAvatarUrl, getAvatarForPlayer } from "../../utils/avatarUtils";
import useIsMobile from "../../hooks/useIsMobile";
import PlayerVoiceControls from "../voice/PlayerVoiceControls";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";

export default function PlayerCard({
  player,
  index,
  isReconnecting = false,
  onInitiateKick,
}: {
  player: Player;
  index: number;
  isReconnecting?: boolean;
  onInitiateKick?: (player: Player) => void;
}) {
  const { currentPlayer, mutePlayer, mutedPlayers, removeMute } =
    useRoom();
  const [isOpen, setIsOpen] = useState(false);
  const isPlayerSelf = player.playerId === socket.id;
  const isMuted = mutedPlayers.includes(player.playerId);
  const isMobile = useIsMobile();
  const mobileRef = useRef<HTMLDivElement>(null);

  // Aggressively enforce transform with !important
  useEffect(() => {
    if (!mobileRef.current) return;

    let rafId: number;
    let isActive = true;

    const enforceTransform = () => {
      if (!isActive || !mobileRef.current) return;

      const currentTransform = mobileRef.current.style.transform || '';
      
      // Check if there's an unwanted translateX (not 0px or 0)
      const hasUnwantedTranslateX = currentTransform.includes('translateX') && 
        !currentTransform.includes('translateX(0px)') && 
        !currentTransform.includes('translateX(0)');

      if (hasUnwantedTranslateX || !currentTransform.includes('translateX(0px)')) {
        // Extract translateY if it exists
        const translateYMatch = currentTransform.match(/translateY\([^)]+\)/);
        const translateY = translateYMatch ? translateYMatch[0] : '';
        
        // Build new transform: preserve translateY, force translateX(0px)
        const newTransform = translateY 
          ? `${translateY} translateX(0px)`.trim()
          : 'translateX(0px)';
        
        // Force set with !important
        mobileRef.current.style.setProperty('transform', newTransform, 'important');
      }

      // Continue checking
      rafId = requestAnimationFrame(enforceTransform);
    };

    // Start continuous enforcement
    enforceTransform();

    // Also watch for style changes
    const observer = new MutationObserver(() => {
      if (mobileRef.current) {
        const currentTransform = mobileRef.current.style.transform || '';
        if (currentTransform.includes('translateX') && 
            !currentTransform.includes('translateX(0px)') && 
            !currentTransform.includes('translateX(0)')) {
          enforceTransform();
        }
      }
    });

    observer.observe(mobileRef.current, { 
      attributes: true, 
      attributeFilter: ['style'],
      attributeOldValue: true
    });

    return () => {
      isActive = false;
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  // Get avatar URL - use player's appearance[0] (avatarId) or fallback to generated avatar
  const avatarId = player.appearance?.[0] || player.avatarId || getAvatarForPlayer(player.playerId);
  const avatarUrl = getAvatarUrl(avatarId);

  // Find highest scorer (index 0 after sorting by score)
  // const isHighestScorer = index === 0 && players.length > 0;
  // console.log(isHighestScorer)
  const isCurrentDrawer = player.playerId === currentPlayer?.playerId;
  const hasGuessedCorrectly = player.guessed === true;

  const handleVoteKick = () => {
    socket.emit(GameEvent.VOTE_KICK, player.playerId);
    setIsOpen(false);
  };

  const onClose = () => {
    setIsOpen(false);
  };

  const getRankClass = (index: number) => {
    if (index === 0) return "bg-yellow-400 text-yellow-900";
    if (index === 1) return "bg-gray-300 text-gray-900";
    if (index === 2) return "bg-orange-400 text-orange-900";
    return "bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300";
  };


  // Mobile view (keep existing)
  if (isMobile) {
    return (
      <>
        <motion.div
          ref={mobileRef}
          className={clsx(
            "relative flex items-center gap-2 px-2 py-2 rounded-md border no-translate-x transition-all",
            isReconnecting && "opacity-70 border-orange-500/60",
            hasGuessedCorrectly
              ? "bg-green-500/40 dark:bg-green-500/50 border-green-600 dark:border-green-500 border-2"
              : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700"
          )}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Rank - Top Left Corner */}
          <div
            className={clsx(
              "absolute top-1 left-1 w-4 h-4 rounded-full text-[8px] font-bold flex items-center justify-center z-10",
              getRankClass(index)
            )}
          >
            #{index + 1}
          </div>

          {/* Avatar */}
          <img
            src={avatarUrl}
            className="w-8 h-8 rounded-full shrink-0"
            onError={(e) => (e.currentTarget.src = "/logo.png")}
          />

          {/* Info */}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold truncate">
              {player.name} {isPlayerSelf && "(You)"}
            </p>
            {isReconnecting && (
              <p className="text-[10px] font-semibold text-orange-600 dark:text-orange-400 animate-pulse">
                Reconnecting...
              </p>
            )}
            <p className="text-[10px] font-medium text-green-600 dark:text-green-400">
              {player.score} pts
            </p>
            <p
            className={clsx(
              "text-[10px] font-light",
              isCurrentDrawer
                ? "text-blue-600 dark:text-blue-400"
                : "text-gray-500"
            )}
          >
            {isCurrentDrawer ? "Drawing…" : "Guessing"}
          </p>
          </div>

          {/* Voice Controls + Dropdown Menu Container */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Voice - Vertical */}
            <PlayerVoiceControls
              playerId={player.playerId}
              isMe={isPlayerSelf}
              size="sm"
              vertical={true}
            />

            {isMuted && (
              <VolumeXIcon className="w-2 h-2 text-gray-500" />
            )}

            {/* Dropdown menu (only for other players) */}
            {!isPlayerSelf && onInitiateKick && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="p-1 rounded-full bg-white/80 dark:bg-gray-800/80 hover:bg-white dark:hover:bg-gray-800 transition-colors shadow-md">
                    <MoreVertical className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => onInitiateKick(player)}
                    className="text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-400 cursor-pointer"
                  >
                    <UserX className="w-4 h-4 mr-2" />
                    Kick Player
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      // TODO: Implement report functionality
                      console.log('Report player:', player.name);
                    }}
                    className="text-orange-600 dark:text-orange-400 focus:text-orange-600 dark:focus:text-orange-400 cursor-pointer"
                  >
                    <Flag className="w-4 h-4 mr-2" />
                    Report Player
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </motion.div>

        <Dialog title={player.name} isOpen={isOpen} onClose={onClose}>
          <div className="flex items-center justify-between gap-4">
            <img
              src={avatarUrl}
              alt="Player Avatar"
              className="w-32 h-32 rounded-full border border-neutral-300 dark:border-neutral-600 object-cover bg-gray-100 dark:bg-gray-800"
              onError={(e) => {
                e.currentTarget.src = "/logo.png";
              }}
            />
            <div className="flex flex-col gap-3 w-1/2">
              <>
                <RoomLink className="w-full" />
              </>
              {!isPlayerSelf && (
                <>
                  <Button
                    size="sm"
                    className="font-bold"
                    onClick={handleVoteKick}
                  >
                    Vote Kick
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      if (isMuted) removeMute(player.playerId);
                      else mutePlayer(player.playerId);
                      onClose();
                    }}
                  >
                    Mute
                  </Button>
                </>
              )}
            </div>
          </div>
        </Dialog>
      </>
    );
  }

  // Desktop view - clean and compact
  return (
    <>
      <motion.div
        className={clsx(
          "relative flex items-center gap-3 px-3 py-2 rounded-lg border transition-all",
          isReconnecting && "opacity-70 border-orange-500/60",
          hasGuessedCorrectly
            ? "bg-green-500/40 dark:bg-green-500/50 border-green-600 dark:border-green-500 border-2"
            : isCurrentDrawer
            ? "bg-blue-50 dark:bg-blue-900/30 border-blue-400"
            : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700"
        )}
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
      >
        {/* Rank - Top Left Corner */}
        <div
          className={clsx(
            "absolute top-1 left-1 w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold z-10",
            getRankClass(index)
          )}
        >
          #{index + 1}
        </div>

        {/* Avatar */}
        <img
          src={avatarUrl}
          alt={player.name}
          className="w-9 h-9 rounded-full ring-2 ring-white dark:ring-gray-700 shrink-0"
          onError={(e) => (e.currentTarget.src = "/logo.png")}
        />

        {/* Name + Status */}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate text-gray-900 dark:text-white">
            {player.name} {isPlayerSelf && "(You)"}
          </p>
          {isReconnecting && (
            <p className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 animate-pulse">
              Reconnecting...
            </p>
          )}
          <p
            className={clsx(
              "text-[11px] font-medium",
              isCurrentDrawer
                ? "text-blue-600 dark:text-blue-400"
                : "text-gray-500"
            )}
          >
            {isCurrentDrawer ? "Drawing…" : "Guessing"}
          </p>
        </div>

        {/* Score */}
        <div className="text-right shrink-0">
          <p className="text-sm font-bold text-gray-900 dark:text-white">
            {player.score}
          </p>
          <p className="text-[10px] text-gray-500">pts</p>
        </div>

        {/* Voice + Mute + Dropdown Menu - Vertical Container */}
        <div className="flex flex-col items-center gap-1 shrink-0 w-6">
          <PlayerVoiceControls
            playerId={player.playerId}
            isMe={isPlayerSelf}
            size="sm"
            vertical={true}
          />
          {isMuted && (
            <VolumeXIcon className="w-3 h-3 text-gray-500" />
          )}
          
          {/* Dropdown menu (only for other players) */}
          {!isPlayerSelf && onInitiateKick && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="p-0.5 rounded-full bg-white/80 dark:bg-gray-800/80 hover:bg-white dark:hover:bg-gray-800 transition-colors shadow-sm mt-0.5">
                  <MoreVertical className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={() => onInitiateKick(player)}
                  className="text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-400 cursor-pointer"
                >
                  <UserX className="w-4 h-4 mr-2" />
                  Kick Player
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    // TODO: Implement report functionality
                    console.log('Report player:', player.name);
                  }}
                  className="text-orange-600 dark:text-orange-400 focus:text-orange-600 dark:focus:text-orange-400 cursor-pointer"
                >
                  <Flag className="w-4 h-4 mr-2" />
                  Report Player
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </motion.div>


      {/* Dialog remains the same */}
      <Dialog title={player.name} isOpen={isOpen} onClose={onClose}>
        <div className="flex items-center justify-between gap-4">
          <img
            src={avatarUrl}
            alt="Player Avatar"
            className="w-32 h-32 rounded-full border border-neutral-300 dark:border-neutral-600 object-cover bg-gray-100 dark:bg-gray-800"
            onError={(e) => {
              e.currentTarget.src = "/logo.png";
            }}
          />
          <div className="flex flex-col gap-3 w-1/2">
            <>
              <RoomLink className="w-full" />
            </>
            {!isPlayerSelf && (
              <>
                <Button
                  size="sm"
                  className="font-bold"
                  onClick={handleVoteKick}
                >
                  Vote Kick
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    if (isMuted) removeMute(player.playerId);
                    else mutePlayer(player.playerId);
                    onClose();
                  }}
                >
                  Mute
                </Button>
              </>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
