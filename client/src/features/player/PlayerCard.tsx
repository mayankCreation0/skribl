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
  
  // Get avatar URL - use player's appearance[0] (avatarId) or fallback to generated avatar
  const avatarId = player.appearance?.[0] || player.avatarId || getAvatarForPlayer(player.playerId);
  const avatarUrl = getAvatarUrl(avatarId);

  // Find highest scorer (index 0 after sorting by score)
  const isHighestScorer = index === 0 && players.length > 0;

  const handleVoteKick = () => {
    socket.emit(GameEvent.VOTE_KICK, player.playerId);
    setIsOpen(false);
  };

  const onClose = () => {
    setIsOpen(false);
  };

  return (
    <>
      <motion.div
        className={clsx(
          "relative flex w-full h-10 sm:h-16 p-1 rounded-lg overflow-hidden",
          {
            "bg-purple-100 dark:bg-purple-900/30": player.playerId === currentPlayer?.playerId,
            "bg-white dark:bg-gray-800": player.playerId !== currentPlayer?.playerId,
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
              // Fallback to logo if avatar fails to load
              e.currentTarget.src = "/logo.png";
            }}
          />
        </div>
      </motion.div>
      <Dialog title={player.name} isOpen={isOpen} onClose={onClose}>
        {/* Avatar & Buttons */}
        <div className="flex items-center justify-between gap-4">
          {/* Avatar */}
          <img
            src={avatarUrl}
            alt="Player Avatar"
            className="w-32 h-32 rounded-full border border-neutral-300 dark:border-neutral-600 object-cover bg-gray-100 dark:bg-gray-800"
            onError={(e) => {
              // Fallback to logo if avatar fails to load
              e.currentTarget.src = "/logo.png";
            }}
          />

          {/* Buttons */}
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
