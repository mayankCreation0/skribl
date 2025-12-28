import { GameEvent, Player } from "../../types";
import { motion } from "framer-motion";
import clsx from "clsx";
import { useRoom } from "../../context/RoomContext";
import { CrownIcon, VolumeXIcon } from "lucide-react";
import { socket } from "../../services/socket";
import Dialog from "../../components/ui/Dialog";
import { useState } from "react";
import { Button } from "../../components/ui/button";
import RoomLink from "../room/RoomLink";
import { getAvatarUrl, getAvatarForPlayer } from "../../utils/avatarUtils";
import useIsMobile from "../../hooks/useIsMobile";

export default function PlayerCard({
  player,
  index,
}: {
  player: Player;
  index: number;
}) {
  const { currentPlayer, creator, mutePlayer, mutedPlayers, removeMute, players } =
    useRoom();
  const [isOpen, setIsOpen] = useState(false);
  const isPlayerSelf = player.playerId === socket.id;
  const isMuted = mutedPlayers.includes(player.playerId);
  const isMobile = useIsMobile();
  
  // Get avatar URL - use player's appearance[0] (avatarId) or fallback to generated avatar
  const avatarId = player.appearance?.[0] || player.avatarId || getAvatarForPlayer(player.playerId);
  const avatarUrl = getAvatarUrl(avatarId);

  // Find highest scorer (index 0 after sorting by score)
  const isHighestScorer = index === 0 && players.length > 0;
  const isCurrentDrawer = player.playerId === currentPlayer?.playerId;

  const handleVoteKick = () => {
    socket.emit(GameEvent.VOTE_KICK, player.playerId);
    setIsOpen(false);
  };

  const onClose = () => {
    setIsOpen(false);
  };

  // Mobile view (keep existing)
  if (isMobile) {
    return (
      <>
        <motion.div
          className={clsx(
            "relative flex w-full h-10 sm:h-16 p-1 rounded-lg overflow-hidden",
            {
              "bg-purple-100 dark:bg-purple-900/30": isCurrentDrawer,
              "bg-white dark:bg-gray-800": !isCurrentDrawer,
            }
          )}
          initial={{ opacity: 0, y: 100 }}
          animate={{ opacity: 1, y: 0 }}
          key={player.playerId}
          onClick={() => setIsOpen(true)}
        >
          <div className="font-bold text-xs sm:text-base ablsolute left-2 top-2 flex flex-col justify-center text-gray-900 dark:text-white">
            <span>#{index + 1} </span>
            <div className="flex items-center">
              {isHighestScorer && (
                <CrownIcon className="text-yellow-500 dark:text-yellow-400 mr-2" size={20} />
              )}
              {isMuted && (
                <VolumeXIcon className="text-gray-500 dark:text-gray-400 mr-2" size={20} />
              )}
            </div>
          </div>
          <div className="text-center absolute inset-0 flex items-center justify-center flex-col sm:-ml-4">
            <span className="text-purple-600 dark:text-purple-400 truncate font-bold text-xs sm:text-base">
              {player.name} {player.playerId === socket.id && "(You)"}
            </span>
            <p className="text-xs text-gray-600 dark:text-gray-400">{player.score} points</p>
          </div>
          <div className="absolute right-0 h-full z-10 flex items-center">
            <img
              src={avatarUrl}
              alt="avatar"
              className="w-10 h-10 sm:h-20 sm:w-20 object-cover"
              onError={(e) => {
                e.currentTarget.src = "/logo.png";
              }}
            />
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
          "relative flex items-center gap-3 p-3 rounded-xl transition-all cursor-pointer hover:scale-[1.02]",
          {
            "bg-gradient-to-r from-blue-100 to-blue-50 dark:from-blue-900/30 dark:to-blue-800/20 border-2 border-blue-300 dark:border-blue-700": isCurrentDrawer,
            "bg-white/80 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800": !isCurrentDrawer,
          }
        )}
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
        key={player.playerId}
        onClick={() => setIsOpen(true)}
      >
        {/* Rank Badge */}
        <div className={clsx(
          "flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm shrink-0",
          index === 0 && "bg-gradient-to-br from-yellow-400 to-yellow-600 text-yellow-950 ring-2 ring-yellow-400/50",
          index === 1 && "bg-gradient-to-br from-gray-300 to-gray-500 text-gray-900 ring-2 ring-gray-400/50",
          index === 2 && "bg-gradient-to-br from-orange-400 to-orange-600 text-orange-950 ring-2 ring-orange-400/50",
          index > 2 && "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
        )}>
          {index === 0 && isHighestScorer ? (
            <CrownIcon className="h-4 w-4" fill="currentColor" />
          ) : (
            `#${index + 1}`
          )}
        </div>

        {/* Avatar */}
        <div className="relative shrink-0">
          <img
            src={avatarUrl}
            alt={player.name}
            className="w-10 h-10 rounded-full object-cover ring-2 ring-white dark:ring-gray-700"
            onError={(e) => {
              e.currentTarget.src = "/logo.png";
            }}
          />
          {isCurrentDrawer && (
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full border-2 border-white dark:border-gray-800 animate-pulse" />
          )}
        </div>

        {/* Player Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-bold text-sm text-gray-900 dark:text-white truncate">
              {player.name}
            </p>
            {isPlayerSelf && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded">
                YOU
              </span>
            )}
            {isMuted && (
              <VolumeXIcon className="h-3 w-3 text-gray-500 dark:text-gray-400" />
            )}
          </div>
          {isCurrentDrawer && (
            <p className="text-[10px] font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">
              Drawing...
            </p>
          )}
        </div>

        {/* Score */}
        <div className="text-right shrink-0">
          <p className="text-lg font-bold text-gray-900 dark:text-white">
            {player.score}
          </p>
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
