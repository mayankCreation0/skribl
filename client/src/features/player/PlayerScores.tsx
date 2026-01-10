import React, { useEffect, useMemo, useRef, useState } from "react";
import { GameEvent, Player, Room } from "../../types";
import socketService, { socket } from "../../services/socket";
import { useRoom } from "../../context/RoomContext";
import { AnimatePresence } from "framer-motion";
import { motion } from "framer-motion";
import PlayerCard from "./PlayerCard";
import { Trophy } from "lucide-react";
import useIsMobile from "../../hooks/useIsMobile";
import { VoteKickModal } from "../../components/common/VoteKickModal";

const PlayerScores: React.FC = () => {
  const { currentRound, settings, players } = useRoom();
  const [displayers, setDisplayers] = useState<Player[]>(players);
  const isMobile = useIsMobile();
  const disconnectedPlayers = useRef<Map<string, boolean>>(new Map()).current;
  const [reconnectVersion, setReconnectVersion] = useState(0);
  
  const [voteKickModal, setVoteKickModal] = useState<{
    isOpen: boolean;
    initiatorName: string;
    targetPlayerName: string;
    targetPlayerId: string;
    voteEndsAt?: number;
  } | null>(null);

  const handleInitiateKick = (targetPlayer: Player) => {
    console.log('🚫 Initiating kick vote for:', targetPlayer.name);
    socketService.emit(GameEvent.VOTE_KICK, targetPlayer.playerId);
  };

  const handleVote = (vote: 'upvote' | 'downvote') => {
    if (!voteKickModal) return;
    
    console.log('🗳️ Casting vote:', vote, 'for player:', voteKickModal.targetPlayerId);
    socketService.emit(GameEvent.VOTE_KICK_CAST, {
      targetPlayerId: voteKickModal.targetPlayerId,
      vote,
    });
    
    // Close modal immediately after voting
    setVoteKickModal(null);
  };

  const handleCloseVoteModal = () => {
    // Allow closing without voting (abstain)
    setVoteKickModal(null);
  };

  const addPlayer = (player: Player) => {
    setDisplayers((p) => {
      if (player.playerId === socket.id) return p;
      if (p.some((e) => e.playerId === player.playerId)) return p;
      return [...p, player];
    });
    // Ensure we don't keep a stale disconnected flag for a newly joined/updated player id
    disconnectedPlayers.delete(player.playerId);
    setReconnectVersion((v) => v + 1);
  };

  const removePlayer = (player: Player) => {
    setDisplayers((p) => p.filter((e) => e.playerId != player.playerId));
    disconnectedPlayers.delete(player.playerId);
    setReconnectVersion((v) => v + 1);
  };

  const roundEnd = (room: Room) => {
    setDisplayers(room.players);
  };

  const playerGuessed = (guessedPlayer: Player) => {
    setDisplayers((prevDisplayers) =>
      prevDisplayers.map((p) =>
        p.playerId === guessedPlayer.playerId
          ? { ...p, guessed: true, guessedAt: guessedPlayer.guessedAt }
          : p
      )
    );
  };

  // Sync displayers with players from RoomContext when it changes
  useEffect(() => {
    setDisplayers(players);

    // Clean up disconnected players map for ids no longer in the room
    const currentIds = new Set(players.map((p) => p.playerId));
    for (const id of Array.from(disconnectedPlayers.keys())) {
      if (!currentIds.has(id)) disconnectedPlayers.delete(id);
    }
    setReconnectVersion((v) => v + 1);
  }, [players]);

  useEffect(() => {
    const handlePlayerDisconnected = (data: { playerName: string; playerId: string }) => {
      disconnectedPlayers.set(data.playerId, true);
      setReconnectVersion((v) => v + 1);
    };

    const handlePlayerReconnected = (data: { playerName: string; playerId: string }) => {
      disconnectedPlayers.delete(data.playerId);
      setReconnectVersion((v) => v + 1);
    };

    const handleVoteKickInitiated = (data: {
      initiatorId: string;
      initiatorName: string;
      targetId: string;
      targetName: string;
      voteEndsAt?: number;
      voteDurationMs?: number;
    }) => {
      console.log('🗳️ Vote kick initiated in game:', data);
      // Show modal for all users (including initiator, so they can see the timer)
      setVoteKickModal({
        isOpen: true,
        initiatorName: data.initiatorName,
        targetPlayerName: data.targetName,
        targetPlayerId: data.targetId,
        voteEndsAt: data.voteEndsAt,
      });
    };

    const handleKicked = () => {
      console.log('❌ You have been kicked from the room');
      // Redirect to home page
      setTimeout(() => {
        window.location.href = "/";
      }, 100);
    };

    socket.on(GameEvent.PLAYER_JOINED, addPlayer);
    socket.on(GameEvent.PLAYER_LEFT, removePlayer);
    socket.on(GameEvent.TURN_END, roundEnd);
    socket.on(GameEvent.GUESSED, playerGuessed);
    socket.on(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected);
    socket.on(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected);
    socket.on(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated);
    socket.on(GameEvent.KICKED, handleKicked);

    return () => {
      socket.off(GameEvent.PLAYER_JOINED, addPlayer);
      socket.off(GameEvent.PLAYER_LEFT, removePlayer);
      socket.off(GameEvent.TURN_END, roundEnd);
      socket.off(GameEvent.GUESSED, playerGuessed);
      socket.off(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected);
      socket.off(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected);
      socket.off(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated);
      socket.off(GameEvent.KICKED, handleKicked);
    };
  }, [disconnectedPlayers]);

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
              <PlayerCard
                key={player.playerId}
                player={player}
                index={index}
                isReconnecting={disconnectedPlayers.has(player.playerId)}
                onInitiateKick={handleInitiateKick}
              />
            ))}
        </AnimatePresence>
      </motion.div>

      {/* Vote Kick Modal */}
      {voteKickModal && (
        <VoteKickModal
          isOpen={voteKickModal.isOpen}
          initiatorName={voteKickModal.initiatorName}
          targetPlayerName={voteKickModal.targetPlayerName}
          voteEndsAt={voteKickModal.voteEndsAt}
          onVote={handleVote}
          onClose={handleCloseVoteModal}
        />
      )}
    </div>
  );
};
export default PlayerScores;
