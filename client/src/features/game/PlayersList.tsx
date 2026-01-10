import React, { useEffect, useRef, useState } from 'react'
import { useGameStore, Player } from '@/store/gameStore'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card } from '@/components/layout/Layout'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Crown, Pencil, Check, MoreVertical, UserX, Flag } from 'lucide-react'
import { cn, getInitials } from '@/utils/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { getAvatarUrl, getAvatarForPlayer } from '@/utils/avatarUtils'
import { socket } from '@/services/socket'
import { GameEvent } from '@/types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { VoteKickModal } from '@/components/common/VoteKickModal'
import socketService from '@/services/socket'

interface PlayerCardProps {
  player: Player
  isHost: boolean
  isDrawing: boolean
  rank?: number
  isReconnecting?: boolean
  currentSocketId: string
  onInitiateKick: (player: Player) => void
}

function PlayerCard({ player, isHost, isDrawing, rank, isReconnecting, currentSocketId, onInitiateKick }: PlayerCardProps) {
  const colors = [
    'bg-game-purple',
    'bg-game-pink',
    'bg-game-blue',
    'bg-game-green',
    'bg-game-orange',
  ]
  
  const avatarColor = colors[player.appearance[0] % colors.length]
  
  // Get avatar URL - use player's appearance[0] (avatarId) or fallback to generated avatar
  const avatarId = player.appearance?.[0] || player.avatarId || getAvatarForPlayer(player.playerId)
  const avatarUrl = getAvatarUrl(avatarId)
  const isCurrentUser = player.playerId === currentSocketId

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className={cn(
        "relative p-3 rounded-lg border-2 transition-all overflow-visible",
        isReconnecting && "opacity-60 border-orange-500/50",
        isDrawing && !isReconnecting && "border-primary glow",
        player.guessed && !isReconnecting && "border-success",
        !isDrawing && !player.guessed && !isReconnecting && "border-border"
      )}
    >
      {/* Dropdown menu - Top Right (only for other players) */}
      {!isCurrentUser && (
        <div className="absolute top-1 right-1 z-20">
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
        </div>
      )}
      {/* Rank Badge */}
      {rank !== undefined && rank <= 3 && (
        <div className={cn(
          "absolute -top-2 -left-2 h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-md z-10",
          rank === 1 && "bg-yellow-500 ring-2 ring-yellow-200 dark:ring-yellow-900",
          rank === 2 && "bg-gray-400 ring-2 ring-gray-200 dark:ring-gray-700",
          rank === 3 && "bg-orange-600 ring-2 ring-orange-200 dark:ring-orange-900"
        )}>
          {rank}
        </div>
      )}

      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="relative">
          <Avatar className={cn("h-12 w-12 border-2 border-background")}>
            <img 
              src={avatarUrl} 
              alt={player.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                // Fallback to colored initials if avatar fails to load
                const target = e.currentTarget as HTMLImageElement;
                target.style.display = 'none';
                const fallback = target.parentElement?.querySelector('.avatar-fallback');
                if (fallback) {
                  (fallback as HTMLElement).style.display = 'flex';
                }
              }}
            />
            <AvatarFallback className={cn(avatarColor, "avatar-fallback")}>
              <span className="text-white font-bold">
                {getInitials(player.name)}
              </span>
            </AvatarFallback>
          </Avatar>

          {/* Status Indicators */}
          {isHost && (
            <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-yellow-500 flex items-center justify-center">
              <Crown className="h-3 w-3 text-white" />
            </div>
          )}
          {isDrawing && (
            <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
              <Pencil className="h-3 w-3 text-white" />
            </div>
          )}
          {player.guessed && (
            <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-success flex items-center justify-center animate-bounce-in">
              <Check className="h-3 w-3 text-white" />
            </div>
          )}
        </div>

        {/* Player Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold truncate">{player.name}</p>
            {isReconnecting && (
              <span className="text-xs text-orange-600 dark:text-orange-400 font-medium animate-pulse">
                Reconnecting...
              </span>
            )}
            {isDrawing && !isReconnecting && (
              <span className="text-xs text-primary font-medium">Drawing...</span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{player.score}</span> points
          </p>
        </div>
      </div>

      {/* Guessed Indicator */}
      {player.guessed && (
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
          className="absolute bottom-0 left-0 h-1 bg-success rounded-full"
        />
      )}
    </motion.div>
  )
}

export function PlayersList() {
  const { room, currentPlayer, getCurrentDrawer } = useGameStore()
  
  // Track disconnected players for showing reconnecting status
  const disconnectedPlayers = useRef<Map<string, boolean>>(new Map()).current
  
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

  // Listen for disconnection/reconnection events
  useEffect(() => {
    const handlePlayerDisconnected = (data: { playerName: string; playerId: string }) => {
      console.log('⚠️ Player disconnected in game:', data)
      disconnectedPlayers.set(data.playerId, true)
      // Force re-render by triggering gameStore update
      useGameStore.setState({})
    }

    const handlePlayerReconnected = (data: { playerName: string; playerId: string }) => {
      console.log('🔄 Player reconnected in game:', data)
      disconnectedPlayers.delete(data.playerId)
      // Force re-render
      useGameStore.setState({})
    }

    const handlePlayerLeft = (player: { playerId: string }) => {
      console.log('👋 Player left game:', player)
      // Clean up disconnected players map when player actually leaves
      if (disconnectedPlayers.has(player.playerId)) {
        disconnectedPlayers.delete(player.playerId)
        console.log('🧹 Cleaned up disconnected player from game:', player.playerId)
      }
    }

    const handleRoomUpdate = (updatedRoom: any) => {
      console.log('🔄 JOINED_ROOM event in game - full room update')
      
      // Clean up disconnected players map for players no longer in room
      const currentPlayerIds = new Set(updatedRoom.players.map((p: any) => p.playerId))
      for (const disconnectedPlayerId of Array.from(disconnectedPlayers.keys())) {
        if (!currentPlayerIds.has(disconnectedPlayerId)) {
          disconnectedPlayers.delete(disconnectedPlayerId)
          console.log('🧹 Cleaned up disconnected player from game room update:', disconnectedPlayerId)
        }
      }
    }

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

    socket.on(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected)
    socket.on(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected)
    socket.on(GameEvent.PLAYER_LEFT, handlePlayerLeft)
    socket.on(GameEvent.JOINED_ROOM, handleRoomUpdate)
    socket.on(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated)
    socket.on(GameEvent.KICKED, handleKicked)

    return () => {
      socket.off(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected)
      socket.off(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected)
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft)
      socket.off(GameEvent.JOINED_ROOM, handleRoomUpdate)
      socket.off(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated)
      socket.off(GameEvent.KICKED, handleKicked)
    }
  }, [disconnectedPlayers])
  
  if (!room) return null

  const drawer = getCurrentDrawer()
  const rankedPlayers = [...room.players].sort((a, b) => b.score - a.score)

  return (
    <Card className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-bold text-lg">
          Players ({room.players.length}/{room.settings.players})
        </h3>
        <div className="text-sm text-muted-foreground">
          Round {room.gameState.currentRound}/{room.settings.rounds}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-2 ">
          <AnimatePresence mode="popLayout">
            {rankedPlayers.map((player, index) => (
              <PlayerCard
                key={player.playerId}
                player={player}
                isHost={player.playerId === room.creator}
                isDrawing={drawer?.playerId === player.playerId}
                rank={index + 1}
                isReconnecting={disconnectedPlayers.has(player.playerId)}
                currentSocketId={socket.id}
                onInitiateKick={handleInitiateKick}
              />
            ))}
          </AnimatePresence>
        </div>
      </ScrollArea>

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
    </Card>
  )
}

