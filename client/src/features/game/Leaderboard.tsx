import { useNavigate, useSearchParams } from "react-router-dom";
import { useRoom } from "../../context/RoomContext";
import { getAvatarUrl } from "../../utils/avatarUtils";
import { motion } from "framer-motion";
import { Crown, ArrowRight, Home, MoreVertical, UserX, Flag } from "lucide-react";
import { ThemeToggle } from "../../components/common/ThemeToggle";
import { ConnectionStatus } from "../../components/common/ConnectionStatus";
import GlobalSpeakerControl from "../voice/GlobalSpeakerControl";
import PlayerVoiceControls from "../voice/PlayerVoiceControls";
import Lottie from 'lottie-react';
import trophyAnimation from '../../../public/trophy.json';
import confettiAnimation from '../../../public/confetti.json';
import socketService, { socket } from "../../services/socket";
import { useEffect, useRef, useState } from "react";
import { GameEvent, Room, Player } from "../../types";
import { voiceService } from "../../services/voiceService";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import { VoteKickModal } from "../../components/common/VoteKickModal";

export default function Leaderboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { players, settings } = useRoom();
  
  // Get roomId from URL params
  const roomId = searchParams.get('roomId');
  
  // Track disconnected players for showing reconnecting status
  const disconnectedPlayers = useRef<Map<string, boolean>>(new Map()).current;
  
  // Vote kick modal state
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
      console.log('⚠️ Player disconnected on leaderboard:', data);
      disconnectedPlayers.set(data.playerId, true);
      // Trigger re-render
      window.dispatchEvent(new Event('reconnection-update'));
    };

    const handlePlayerReconnected = (data: { playerName: string; playerId: string }) => {
      console.log('🔄 Player reconnected on leaderboard:', data);
      disconnectedPlayers.delete(data.playerId);
      // Trigger re-render
      window.dispatchEvent(new Event('reconnection-update'));
    };

    const handlePlayerLeft = (player: { playerId: string }) => {
      console.log('👋 Player left leaderboard:', player);
      // Clean up disconnected players map when player actually leaves
      if (disconnectedPlayers.has(player.playerId)) {
        disconnectedPlayers.delete(player.playerId);
        console.log('🧹 Cleaned up disconnected player from leaderboard:', player.playerId);
      }
    };

    const handleRoomUpdate = (updatedRoom: Room) => {
      console.log('🔄 JOINED_ROOM event on leaderboard - full room update');
      
      // Clean up disconnected players map for players no longer in room
      const currentPlayerIds = new Set(updatedRoom.players.map((p) => p.playerId));
      for (const disconnectedPlayerId of Array.from(disconnectedPlayers.keys())) {
        if (!currentPlayerIds.has(disconnectedPlayerId)) {
          disconnectedPlayers.delete(disconnectedPlayerId);
          console.log('🧹 Cleaned up disconnected player from leaderboard room update:', disconnectedPlayerId);
        }
      }
    };

    // Force re-render on custom event
    const handleReconnectionUpdate = () => {
      // This will cause a re-render
      const event = new Event('dummy');
      window.dispatchEvent(event);
    };

    const handleVoteKickInitiated = (data: {
      initiatorId: string;
      initiatorName: string;
      targetId: string;
      targetName: string;
      voteEndsAt?: number;
      voteDurationMs?: number;
    }) => {
      console.log('🗳️ Vote kick initiated on leaderboard:', data);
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

    socket.on(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected);
    socket.on(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected);
    socket.on(GameEvent.PLAYER_LEFT, handlePlayerLeft);
    socket.on(GameEvent.JOINED_ROOM, handleRoomUpdate);
    socket.on(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated);
    socket.on(GameEvent.KICKED, handleKicked);
    window.addEventListener('reconnection-update', handleReconnectionUpdate);

    return () => {
      socket.off(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected);
      socket.off(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected);
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft);
      socket.off(GameEvent.JOINED_ROOM, handleRoomUpdate);
      socket.off(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated);
      socket.off(GameEvent.KICKED, handleKicked);
      window.removeEventListener('reconnection-update', handleReconnectionUpdate);
    };
  }, [disconnectedPlayers]);

  // Sort players by score
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
  
  // Top 3 players
  const topThree = sortedPlayers.slice(0, 3);
  const runnersUp = sortedPlayers.slice(3);

  const handleReturnToLobby = () => {
    if (roomId) {
      // Navigate back to lobby with the roomId
      navigate(`/?roomId=${roomId}`);
    } else {
      // Fallback to home if no roomId
      navigate("/");
    }
  };

  const handleExitToHome = () => {
    console.log("🚪 User clicking Exit to Home button from leaderboard");
    try {
      console.log("🔇 Cleaning up voice chat before leaving");
      voiceService.leaveVoiceChat();
    } catch (error) {
      console.error("Error leaving voice chat:", error);
    }
    socket.emit(GameEvent.LEAVE_ROOM);
    console.log("📤 Emitted LEAVE_ROOM event");
    setTimeout(() => {
      window.location.href = "/";
    }, 100);
  };

  const getPodiumColor = (position: number) => {
    switch (position) {
      case 0: return "bg-gradient-to-b from-yellow-400 to-yellow-600"; // Gold
      case 1: return "bg-gradient-to-b from-gray-300 to-gray-500"; // Silver
      case 2: return "bg-gradient-to-b from-orange-400 to-orange-600"; // Bronze
      default: return "bg-gradient-to-b from-gray-300 to-gray-500";
    }
  };

  const getRankBadgeColor = (position: number) => {
    switch (position) {
      case 0: return "bg-yellow-400 text-yellow-950";
      case 1: return "bg-gray-300 text-gray-800";
      case 2: return "bg-orange-400 text-orange-950";
      default: return "bg-gray-200 text-gray-700";
    }
  };

  const getPodiumHeight = (position: number) => {
    switch (position) {
      case 0: return "h-40"; // 1st place - tallest
      case 1: return "h-32"; // 2nd place
      case 2: return "h-24"; // 3rd place
      default: return "h-24";
    }
  };

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20 overflow-hidden relative">
      {/* Confetti Animation Overlay */}
      <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
        <Lottie
          animationData={confettiAnimation}
          loop={true}
          autoplay={true}
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/* Navbar - Fixed */}
      <header className="flex-shrink-0 bg-background/80 backdrop-blur-lg border-b border-border relative z-10">
        <div className="container mx-auto px-2 md:px-4 py-1.5 md:py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-4">
            <h1 className="text-lg md:text-3xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent font-heading">
              🎨 Skribl
            </h1>
            <ConnectionStatus />
          </div>
          <div className="flex items-center gap-1.5 md:gap-3">
            <GlobalSpeakerControl />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content - Scrollable */}
      <main className="flex-1 relative z-10 h-full flex flex-col overflow-y-auto">
        <div className="container mx-auto max-w-4xl px-2 md:px-4 py-1 md:py-2 h-full flex flex-col">
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="space-y-2 md:space-y-4 h-full flex flex-col"
          >
            {/* Title Section with Lottie Trophy Animation */}
            <div className="text-center mb-1 md:mb-2">
              <div className="flex items-center justify-center md:mb-1">
                <div className="w-10 h-10 md:w-18 md:h-18">
                  <Lottie
                    animationData={trophyAnimation}
                    loop={true}
                    autoplay={true}
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
                <h2 className="text-lg md:text-4xl font-bold text-gray-900 dark:text-white">
                  Leaderboard
                </h2>
              </div>
              <p className="text-xs md:text-base text-gray-600 dark:text-gray-400">
                Round {settings.rounds} of {settings.rounds} Complete!
              </p>
            </div>

            {/* Podium - Top 3 */}
            <div className="bg-white/50 dark:bg-black/50 backdrop-blur-xl rounded-2xl border border-gray-200 dark:border-gray-700 p-2 md:p-4 shadow-lg">
              {/* Podium View - Mobile and Desktop */}
              <div className="flex items-end justify-center gap-1.5 md:gap-6 pt-3">
              {/* 2nd Place */}
              {topThree[1] && (
                <motion.div
                  initial={{ y: 50, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="relative flex flex-col items-center"
                >
                  {/* Dropdown menu - Top Right (only for other players) */}
                  {topThree[1].playerId !== socket.id && (
                    <div className="absolute -top-1 -right-1 z-20">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 rounded-full bg-white/90 dark:bg-gray-800/90 hover:bg-white dark:hover:bg-gray-800 transition-colors shadow-md">
                            <MoreVertical className="w-3 h-3 md:w-4 md:h-4 text-gray-600 dark:text-gray-400" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => handleInitiateKick(topThree[1])}
                            className="text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-400 cursor-pointer"
                          >
                            <UserX className="w-4 h-4 mr-2" />
                            Kick Player
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              console.log('Report player:', topThree[1].name);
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
                  <div className="relative mb-1 md:mb-2">
                    <div className="w-9 h-9 md:w-18 md:h-18 rounded-full ring-2 md:ring-4 ring-gray-400 overflow-hidden">
                      <img
                        src={getAvatarUrl(topThree[1].appearance?.[0] || topThree[1].avatarId || 0)}
                        alt={topThree[1].name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className={`absolute -bottom-0.5 -right-0.5 md:-bottom-1 md:-right-1 ${getRankBadgeColor(1)} rounded-full w-4 h-4 md:w-6 md:h-6 flex items-center justify-center font-bold text-[8px] md:text-xs shadow-md`}>
                      #2
                    </div>
                  </div>
                  <p className="text-[9px] md:text-sm font-bold text-gray-900 dark:text-white truncate max-w-[45px] md:max-w-[90px] mb-0.5 md:mb-1">
                    {topThree[1].name}
                  </p>
                  {disconnectedPlayers.has(topThree[1].playerId) && (
                    <span className="text-[8px] md:text-xs text-orange-600 dark:text-orange-400 font-medium animate-pulse mb-0.5 md:mb-1">
                      Reconnecting...
                    </span>
                  )}
                  {/* Voice Controls */}
                  <div className="mb-0.5 md:mb-1">
                    <PlayerVoiceControls 
                      playerId={topThree[1].playerId} 
                      isMe={topThree[1].playerId === socket.id}
                      size="xs"
                    />
                  </div>
                  <p className="text-[10px] md:text-base font-bold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                    {topThree[1].score}
                  </p>
                  <div className={`w-11 md:w-24 h-16 md:h-24 ${getPodiumColor(1)} rounded-t-lg md:rounded-t-xl shadow-lg flex items-center justify-center`}>
                    <span className="text-lg md:text-3xl font-bold text-white drop-shadow">2</span>
                  </div>
                </motion.div>
              )}

              {/* 1st Place */}
              {topThree[0] && (
                <motion.div
                  initial={{ y: 50, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="flex flex-col items-center relative"
                >
                  {/* Dropdown menu - Top Right (only for other players) */}
                  {topThree[0].playerId !== socket.id && (
                    <div className="absolute top-3 -right-1 z-20">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 rounded-full bg-white/90 dark:bg-gray-800/90 hover:bg-white dark:hover:bg-gray-800 transition-colors shadow-md">
                            <MoreVertical className="w-3 h-3 md:w-4 md:h-4 text-gray-600 dark:text-gray-400" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => handleInitiateKick(topThree[0])}
                            className="text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-400 cursor-pointer"
                          >
                            <UserX className="w-4 h-4 mr-2" />
                            Kick Player
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              console.log('Report player:', topThree[0].name);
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
                  <div className="absolute -top-3 md:-top-6 z-10">
                    <Crown className="h-4 w-4 md:h-8 md:w-8 text-yellow-400 drop-shadow-lg" fill="currentColor" />
                  </div>
                  <div className="relative mb-1 md:mb-2">
                    <div className="w-11 h-11 md:w-24 md:h-24 rounded-full ring-2 md:ring-4 ring-yellow-400 overflow-hidden">
                      <img
                        src={getAvatarUrl(topThree[0].appearance?.[0] || topThree[0].avatarId || 0)}
                        alt={topThree[0].name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className={`absolute -bottom-0.5 -right-0.5 md:-bottom-1 md:-right-1 ${getRankBadgeColor(0)} rounded-full w-5 h-5 md:w-7 md:h-7 flex items-center justify-center font-bold text-[9px] md:text-sm shadow-md`}>
                      #1
                    </div>
                  </div>
                  <p className="text-[10px] md:text-base font-bold text-gray-900 dark:text-white truncate max-w-[50px] md:max-w-[110px] mb-0.5 md:mb-1">
                    {topThree[0].name}
                  </p>
                  {disconnectedPlayers.has(topThree[0].playerId) && (
                    <span className="text-[8px] md:text-xs text-orange-600 dark:text-orange-400 font-medium animate-pulse mb-0.5 md:mb-1">
                      Reconnecting...
                    </span>
                  )}
                  {/* Voice Controls */}
                  <div className="mb-0.5 md:mb-1">
                    <PlayerVoiceControls 
                      playerId={topThree[0].playerId} 
                      isMe={topThree[0].playerId === socket.id}
                      size="xs"
                    />
                  </div>
                  <p className="text-xs md:text-xl font-bold text-yellow-600 dark:text-yellow-400 mb-1 md:mb-2">
                    {topThree[0].score}
                  </p>
                  <div className={`w-12 md:w-28 h-20 md:h-28 ${getPodiumColor(0)} rounded-t-lg md:rounded-t-xl shadow-xl flex items-center justify-center`}>
                    <span className="text-xl md:text-4xl font-bold text-white drop-shadow">1</span>
                  </div>
                </motion.div>
              )}

              {/* 3rd Place */}
              {topThree[2] && (
                <motion.div
                  initial={{ y: 50, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="relative flex flex-col items-center"
                >
                  {/* Dropdown menu - Top Right (only for other players) */}
                  {topThree[2].playerId !== socket.id && (
                    <div className="absolute -top-1 -right-1 z-20">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 rounded-full bg-white/90 dark:bg-gray-800/90 hover:bg-white dark:hover:bg-gray-800 transition-colors shadow-md">
                            <MoreVertical className="w-3 h-3 md:w-4 md:h-4 text-gray-600 dark:text-gray-400" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => handleInitiateKick(topThree[2])}
                            className="text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-400 cursor-pointer"
                          >
                            <UserX className="w-4 h-4 mr-2" />
                            Kick Player
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              console.log('Report player:', topThree[2].name);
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
                  <div className="relative mb-1 md:mb-2">
                    <div className="w-9 h-9 md:w-18 md:h-18 rounded-full ring-2 md:ring-4 ring-orange-500 overflow-hidden">
                      <img
                        src={getAvatarUrl(topThree[2].appearance?.[0] || topThree[2].avatarId || 0)}
                        alt={topThree[2].name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className={`absolute -bottom-0.5 -right-0.5 md:-bottom-1 md:-right-1 ${getRankBadgeColor(2)} rounded-full w-4 h-4 md:w-6 md:h-6 flex items-center justify-center font-bold text-[8px] md:text-xs shadow-md`}>
                      #3
                    </div>
                  </div>
                  <p className="text-[9px] md:text-sm font-bold text-gray-900 dark:text-white truncate max-w-[45px] md:max-w-[90px] mb-0.5 md:mb-1">
                    {topThree[2].name}
                  </p>
                  {disconnectedPlayers.has(topThree[2].playerId) && (
                    <span className="text-[8px] md:text-xs text-orange-600 dark:text-orange-400 font-medium animate-pulse mb-0.5 md:mb-1">
                      Reconnecting...
                    </span>
                  )}
                  {/* Voice Controls */}
                  <div className="mb-0.5 md:mb-1">
                    <PlayerVoiceControls 
                      playerId={topThree[2].playerId} 
                      isMe={topThree[2].playerId === socket.id}
                      size="xs"
                    />
                  </div>
                  <p className="text-[10px] md:text-base font-bold text-gray-700 dark:text-gray-300 mb-1 md:mb-2">
                    {topThree[2].score}
                  </p>
                  <div className={`w-11 md:w-24 h-10 md:h-20 ${getPodiumColor(2)} rounded-t-lg md:rounded-t-xl shadow-lg flex items-center justify-center`}>
                    <span className="text-base md:text-3xl font-bold text-white drop-shadow">3</span>
                  </div>
                </motion.div>
              )}
            </div>

              {/* Mobile Top 3 - Vertical List - Hidden, using podium instead */}
              <div className="hidden space-y-3">
                {topThree.map((player, index) => (
                  <motion.div
                    key={player.playerId}
                    initial={{ x: -50, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: 0.4 + index * 0.1 }}
                    className={`flex items-center gap-3 p-3 rounded-xl shadow-md border-2 ${
                      index === 0
                        ? "bg-gradient-to-r from-yellow-100 to-yellow-200 dark:from-yellow-900/30 dark:to-yellow-800/30 border-yellow-400"
                        : index === 1
                        ? "bg-gradient-to-r from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 border-gray-400"
                        : "bg-gradient-to-r from-orange-100 to-orange-200 dark:from-orange-900/30 dark:to-orange-800/30 border-orange-400"
                    }`}
                  >
                    <div className="relative">
                      <div className={`w-16 h-16 rounded-full ring-2 ${
                        index === 0 ? "ring-yellow-400" : index === 1 ? "ring-gray-400" : "ring-orange-500"
                      } overflow-hidden`}>
                        <img
                          src={getAvatarUrl(player.appearance?.[0] || player.avatarId || 0)}
                          alt={player.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className={`absolute -bottom-1 -right-1 ${getRankBadgeColor(index)} rounded-full w-7 h-7 flex items-center justify-center font-bold text-xs border-2 border-white dark:border-gray-700 shadow-sm`}>
                        #{index + 1}
                      </div>
                    </div>
                    <div className="flex-1">
                      <p className="text-base font-bold text-gray-900 dark:text-white">{player.name}</p>
                      {disconnectedPlayers.has(player.playerId) && (
                        <span className="text-xs text-orange-600 dark:text-orange-400 font-medium animate-pulse">
                          Reconnecting...
                        </span>
                      )}
                      <p className="text-xs text-gray-600 dark:text-gray-300 font-medium">{player.score} points</p>
                      {/* Voice Controls */}
                      <div className="mt-1">
                        <PlayerVoiceControls 
                          playerId={player.playerId} 
                          isMe={player.playerId === socket.id}
                          size="xs"
                        />
                      </div>
                    </div>
                    {index === 0 && <Crown className="h-6 w-6 text-yellow-500" fill="currentColor" />}
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Runners Up */}
            {runnersUp.length > 0 && (
              <div className="bg-white/50 dark:bg-black/50 backdrop-blur-xl rounded-xl md:rounded-2xl border border-gray-200 dark:border-gray-700 shadow-lg overflow-hidden h-full flex flex-col">
                <div className="p-2 md:p-4 border-b border-gray-200 dark:border-gray-700">
                  <h3 className="text-xs md:text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Runners Up
                  </h3>
                </div>
                <div className="h-full overflow-y-auto p-2 md:p-4 space-y-1.5 md:space-y-2">
                  {runnersUp.map((player, index) => (
                <motion.div
                  key={player.playerId}
                  initial={{ x: -30, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.5 + index * 0.05 }}
                  className="relative flex items-center gap-1.5 md:gap-3 p-2 md:p-4 bg-white/70 dark:bg-gray-800/70 rounded-lg md:rounded-xl border border-gray-200 dark:border-gray-700"
                >
                  {/* Dropdown menu - Top Right (only for other players) */}
                  {player.playerId !== socket.id && (
                    <div className="absolute top-1 right-1 z-20">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 rounded-full bg-white/90 dark:bg-gray-800/90 hover:bg-white dark:hover:bg-gray-800 transition-colors shadow-md">
                            <MoreVertical className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => handleInitiateKick(player)}
                            className="text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-400 cursor-pointer"
                          >
                            <UserX className="w-4 h-4 mr-2" />
                            Kick Player
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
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
                  <div className="flex items-center justify-center w-5 h-5 md:w-8 md:h-8 bg-gray-200 dark:bg-gray-700 rounded-full font-bold text-[9px] md:text-xs text-gray-600 dark:text-gray-300">
                    {index + 4}
                  </div>
                  <div className="w-7 h-7 md:w-10 md:h-10 rounded-full overflow-hidden ring-1 md:ring-2 ring-gray-300 dark:ring-gray-600">
                    <img
                      src={getAvatarUrl(player.appearance?.[0] || player.avatarId || 0)}
                      alt={player.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs md:text-sm font-semibold text-gray-900 dark:text-white">
                      {player.name}
                    </p>
                    {disconnectedPlayers.has(player.playerId) && (
                      <span className="text-[9px] md:text-xs text-orange-600 dark:text-orange-400 font-medium animate-pulse">
                        Reconnecting...
                      </span>
                    )}
                    {player.score > 0 && (
                      <p className="text-[9px] md:text-xs text-green-600 dark:text-green-400 font-medium">
                        +{player.score} pts
                      </p>
                    )}
                    {/* Voice Controls */}
                    <div className="mt-0.5 md:mt-1">
                      <PlayerVoiceControls 
                        playerId={player.playerId} 
                        isMe={player.playerId === socket.id}
                        size="xs"
                      />
                    </div>
                  </div>
                  <p className="text-xs md:text-base font-bold text-gray-700 dark:text-gray-300">
                    {player.score}
                  </p>
                  </motion.div>
                ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row justify-center gap-2 md:gap-4">
              <button
                onClick={handleReturnToLobby}
                className="px-4 py-2 md:px-8 md:py-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold rounded-lg md:rounded-xl shadow-lg transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-1.5 md:gap-2 text-xs md:text-base"
              >
                Return to Lobby
                <ArrowRight className="h-3.5 w-3.5 md:h-5 md:w-5" />
              </button>
              <button
                onClick={handleExitToHome}
                className="px-4 py-2 md:px-8 md:py-4 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white font-bold rounded-lg md:rounded-xl shadow-lg transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-1.5 md:gap-2 text-xs md:text-base"
              >
                <Home className="h-3.5 w-3.5 md:h-5 md:w-5" />
                Exit to Home
              </button>
            </div>
          </motion.div>
        </div>
      </main>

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
}

