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

  function playerGuessed(guessedPlayer: Player) {
    // Update the player's guessed status in the local state
    setDisplayers((prevDisplayers) =>
      prevDisplayers.map((p) =>
        p.playerId === guessedPlayer.playerId
          ? { ...p, guessed: true, guessedAt: guessedPlayer.guessedAt }
          : p
      )
    );
  }

  // Sync displayers with players from RoomContext when it changes
  useEffect(() => {
    setDisplayers(players);
  }, [players]);

  useEffect(() => {
    socket.on(GameEvent.PLAYER_JOINED, addPlayer);
    socket.on(GameEvent.PLAYER_LEFT, removePlayer);
    socket.on(GameEvent.TURN_END, roundEnd);
    socket.on(GameEvent.GUESSED, playerGuessed);

    return () => {
      socket.off(GameEvent.PLAYER_JOINED, addPlayer);
      socket.off(GameEvent.PLAYER_LEFT, removePlayer);
      socket.off(GameEvent.TURN_END, roundEnd);
      socket.off(GameEvent.GUESSED, playerGuessed);
    };
  });

  return (
    <div className={isMobile ? "h-full flex flex-col bg-white/50 dark:bg-black/50 overflow-hidden" : "h-full flex flex-col"}>
      {/* Header for Mobile */}
      {isMobile && (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-black/80 shrink-0">
          <Trophy className="h-3 w-3 text-yellow-500" />
          <h2 className="text-xs font-semibold text-gray-900 dark:text-white">RANK</h2>
        </div>
      )}

      {/* Desktop Header */}
      {!isMobile && (
        <div className="px-4 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Leaderboard</h2>
          {currentRound > 0 && (
            <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">
              Round {currentRound}/{settings.rounds}
            </p>
          )}
        </div>
      )}
      
      <motion.div className={isMobile ? "flex-1 overflow-y-auto space-y-1 min-h-0 scrollbar-hide p-1" : "flex-1 overflow-y-auto p-1 space-y-2 scrollbar-hide"}>
        <AnimatePresence>
          {displayers
            .sort((a, b) => b.score - a.score)
            .map((player, index) => (
              <PlayerCard key={player.playerId} player={player} index={index} />
            ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
export default PlayerScores;
