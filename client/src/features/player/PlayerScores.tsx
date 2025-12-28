import React, { useEffect, useState } from "react";
import { GameEvent, Player, Room } from "../../types";
import { socket } from "../../services/socket";
import { useRoom } from "../../context/RoomContext";
import { AnimatePresence } from "framer-motion";
import { motion } from "framer-motion";
import PlayerCard from "./PlayerCard";
import { Trophy } from "lucide-react";
import useIsMobile from "../../hooks/useIsMobile";

const PlayerScores: React.FC = () => {
  const { currentRound, settings, players } = useRoom();
  const [displayers, setDisplayers] = useState<Player[]>(players);
  const isMobile = useIsMobile();

  function addPlayer(player: Player) {
    setDisplayers((p) => {
      if (player.playerId === socket.id) {
        return p;
      }
      return [...p, player];
    });
  }
  function removePlayer(player: Player) {
    setDisplayers((p) => {
      return p.filter((e) => e.playerId != player.playerId);
    });
  }

  function roundEnd(room: Room) {
    setDisplayers(room.players);
  }

  useEffect(() => {
    socket.on(GameEvent.PLAYER_JOINED, addPlayer);
    socket.on(GameEvent.PLAYER_LEFT, removePlayer);
    socket.on(GameEvent.TURN_END, roundEnd);

    return () => {
      socket.off(GameEvent.PLAYER_JOINED, addPlayer);
      socket.off(GameEvent.PLAYER_LEFT, removePlayer);
      socket.off(GameEvent.TURN_END, roundEnd);
    };
  });

  return (
    <div className={isMobile ? "h-full flex flex-col bg-white/50 dark:bg-black/50 overflow-hidden" : "w-2/4 sm:w-[300px] overflow-x-hidden h-[400px] sm:h-[650px]"}>
      {/* Rank Header for Mobile */}
      {isMobile && (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-black/80 shrink-0">
          <Trophy className="h-3 w-3 text-yellow-500" />
          <h2 className="text-xs font-semibold text-gray-900 dark:text-white">RANK</h2>
        </div>
      )}

      {!isMobile && currentRound > 0 && (
        <p className="text-center text-purple-600 dark:text-purple-400 font-semibold mt-2 bg-white/80 dark:bg-gray-800/80 rounded-lg py-1">
          Round {currentRound} of {settings.rounds}
        </p>
      )}
      
      <motion.ul className={isMobile ? "flex-1 overflow-y-auto p-1.5 space-y-1 min-h-0 scrollbar-hide" : "mt-1 space-y-1"}>
        <AnimatePresence>
          {displayers
            .sort((a, b) => b.score - a.score)
            .map((player, index) => (
              <PlayerCard key={player.playerId} player={player} index={index} />
            ))}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
};
export default PlayerScores;
