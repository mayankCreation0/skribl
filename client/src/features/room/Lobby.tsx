import { Room, RoomState, Player, Settings as RoomSettings } from "../../types";
import socketService, { socket } from "../../services/socket";
import { GameEvent } from "../../types";
import { GameSettingsPanel } from "../game/GameSettingsPanel";
import { useState, useEffect } from "react";
import { Settings, Users, Info, Play, ChevronDown, ChevronUp, Check, MoreVertical, UserX, Flag } from "lucide-react";
import { Avatar } from "../../components/ui/avatar";
import { cn } from "../../utils/utils";
import { getAvatarUrl, getAvatarForPlayer } from "../../utils/avatarUtils";
import PlayerVoiceControls from "../voice/PlayerVoiceControls";
import GlobalSpeakerControl from "../voice/GlobalSpeakerControl";
import { voiceService } from "../../services/voiceService";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import { VoteKickModal } from "../../components/common/VoteKickModal";

interface LobbyProps {
  room: Room;
  socketId: string;
}

// Track disconnected players
const disconnectedPlayers = new Map<string, boolean>();

export function Lobby({ room: initialRoom, socketId }: LobbyProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [room, setRoom] = useState<Room>(initialRoom);
  const [copied, setCopied] = useState(false);
  const [hoveredSetting, setHoveredSetting] = useState<string | null>(null);
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [voteKickModal, setVoteKickModal] = useState<{
    isOpen: boolean;
    initiatorName: string;
    targetPlayerName: string;
    targetPlayerId: string;
    voteEndsAt?: number;
  } | null>(null);
  const isHost = room.creator === socketId;
  const isGameStarted = room.gameState.roomState !== RoomState.NOT_STARTED;

  // Debug logging
  useEffect(() => {
    console.log('🏠 Lobby mounted/updated:', {
      roomId: room.roomId,
      playersCount: room.players.length,
      players: room.players.map(p => p.name),
      isHost,
      socketId,
      creator: room.creator
    });
  }, [room.players, room.roomId, room.creator, isHost, socketId]);

  // Update room when initialRoom changes
  useEffect(() => {
    console.log('📥 Lobby receiving new initialRoom:', {
      roomId: initialRoom.roomId,
      playersCount: initialRoom.players.length
    });
    setRoom(initialRoom);
  }, [initialRoom]);

  // Listen for player updates
  useEffect(() => {
    const handlePlayerJoined = (player: Player) => {
      console.log('🎉 PLAYER_JOINED event received in Lobby:', {
        playerName: player.name,
        playerId: player.playerId,
        currentSocketId: socketId,
        currentRoomId: room.roomId,
        currentPlayers: room.players.map(p => ({ name: p.name, id: p.playerId }))
      });

      // Mark as connected
      disconnectedPlayers.delete(player.playerId);

      setRoom((prevRoom) => {
        // Don't add if player already exists
        if (prevRoom.players.some(p => p.playerId === player.playerId)) {
          console.log('⚠️ Player already exists in local state, skipping add');
          return prevRoom;
        }

        console.log('✅ Adding player to local state:', player.name);
        return {
          ...prevRoom,
          players: [...prevRoom.players, player],
        };
      });
    };

    const handlePlayerLeft = (player: Player) => {
      console.log('👋 PLAYER_LEFT event received:', {
        playerName: player.name,
        playerId: player.playerId,
        currentPlayers: room.players.map(p => ({ name: p.name, id: p.playerId })),
        willRemove: player.playerId
      });
      disconnectedPlayers.delete(player.playerId);

      setRoom((prevRoom) => {
        const filteredPlayers = prevRoom.players.filter((p) => p.playerId !== player.playerId);
        console.log('✅ Player removed from local state:', {
          removedPlayer: player.name,
          remainingPlayers: filteredPlayers.length,
          players: filteredPlayers.map(p => ({ name: p.name, id: p.playerId }))
        });
        return {
          ...prevRoom,
          players: filteredPlayers,
        };
      });
    };

    const handlePlayerDisconnected = (data: { playerName: string; playerId: string }) => {
      console.log('⚠️ Player disconnected:', data);
      disconnectedPlayers.set(data.playerId, true);
      // Force re-render
      setRoom((prevRoom) => ({ ...prevRoom }));
    };

    const handlePlayerReconnected = (data: { playerName: string; playerId: string }) => {
      console.log('🔄 Player reconnected:', data);
      disconnectedPlayers.delete(data.playerId);
      // Force re-render
      setRoom((prevRoom) => ({ ...prevRoom }));
    };

    const handleRoomUpdate = (updatedRoom: Room) => {
      console.log('🔄 JOINED_ROOM event received in Lobby (full room update):', {
        roomId: updatedRoom.roomId,
        playersCount: updatedRoom.players.length,
        players: updatedRoom.players.map(p => ({ name: p.name, id: p.playerId }))
      });

      // CRITICAL FIX: Clean up disconnected players map for players no longer in room
      // This handles cases where room state updates remove players (e.g., after timeout)
      const currentPlayerIds = new Set(updatedRoom.players.map(p => p.playerId));
      for (const disconnectedPlayerId of Array.from(disconnectedPlayers.keys())) {
        if (!currentPlayerIds.has(disconnectedPlayerId)) {
          disconnectedPlayers.delete(disconnectedPlayerId);
          console.log('🧹 Cleaned up disconnected player from room update:', disconnectedPlayerId);
        }
      }

      // Replace entire room state with authoritative version from server
      // This prevents duplicates by syncing everyone to the same state
      setRoom(updatedRoom);
    };

    const handleSettingsUpdated = (setting: keyof RoomSettings, value: string | number | boolean | string[]) => {
      console.log('Settings updated:', setting, value);
      setRoom((prevRoom) => ({
        ...prevRoom,
        settings: {
          ...prevRoom.settings,
          [setting]: value,
        },
      }));
    };

    const handleHostTransferred = (data: { oldHostId: string; newHostId: string; newHostName: string }) => {
      console.log('👑 HOST_TRANSFERRED event received:', {
        oldHostId: data.oldHostId,
        newHostId: data.newHostId,
        newHostName: data.newHostName,
        isMeNewHost: data.newHostId === socketId
      });

      setRoom((prevRoom) => ({
        ...prevRoom,
        creator: data.newHostId,
      }));
    };

    const handleVoteKickInitiated = (data: {
      initiatorId: string;
      initiatorName: string;
      targetId: string;
      targetName: string;
      voteEndsAt?: number;
      voteDurationMs?: number;
    }) => {
      console.log('🗳️ Vote kick initiated:', data);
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
      // Clean up voice chat before redirecting
      try {
        voiceService.leaveVoiceChat();
      } catch (error) {
        console.error("Error cleaning up voice chat:", error);
      }
      // Redirect to home page
      setTimeout(() => {
        window.location.href = "/";
      }, 100);
    };

    socket.on(GameEvent.PLAYER_JOINED, handlePlayerJoined);
    socket.on(GameEvent.PLAYER_LEFT, handlePlayerLeft);
    socket.on(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected);
    socket.on(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected);
    socket.on(GameEvent.JOINED_ROOM, handleRoomUpdate);
    socket.on(GameEvent.SETTINGS_CHANGED, handleSettingsUpdated);
    socket.on(GameEvent.HOST_TRANSFERRED, handleHostTransferred);
    socket.on(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated);
    socket.on(GameEvent.KICKED, handleKicked);

    return () => {
      socket.off(GameEvent.PLAYER_JOINED, handlePlayerJoined);
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft);
      socket.off(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnected);
      socket.off(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnected);
      socket.off(GameEvent.JOINED_ROOM, handleRoomUpdate);
      socket.off(GameEvent.SETTINGS_CHANGED, handleSettingsUpdated);
      socket.off(GameEvent.HOST_TRANSFERRED, handleHostTransferred);
      socket.off(GameEvent.VOTE_KICK_INITIATED, handleVoteKickInitiated);
      socket.off(GameEvent.KICKED, handleKicked);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socketId]);

  const handleStartGame = () => {
    // Validate player count before attempting to start
    if (room.players.length < 2) {
      console.warn("⚠️ Cannot start game: Need at least 2 players", {
        currentPlayers: room.players.length
      });
      // The button should be disabled, but add extra safety check
      return;
    }

    // Prepare custom words if they exist in room settings
    const customWords = room.settings.customWords || [];

    console.log("🎮 Starting game", {
      roomId: room.roomId,
      playersCount: room.players.length,
      customWordsCount: customWords.length
    });

    socketService.connect();
    socketService.emit(GameEvent.START_GAME, {
      words: customWords.length > 0 ? customWords : undefined,
    });
  };

  const handleLeaveRoom = () => {
    console.log("🚪 User clicking leave room button");

    // Clean up voice chat before leaving
    try {
      console.log("🔇 Cleaning up voice chat before leaving");
      voiceService.leaveVoiceChat();
    } catch (error) {
      console.error("Error cleaning up voice chat:", error);
    }

    // Emit leave room event
    socketService.connect();
    socketService.emit(GameEvent.LEAVE_ROOM);
    console.log("📤 Emitted LEAVE_ROOM event");

    // Navigate away after a short delay to allow server to process
    setTimeout(() => {
      window.location.href = "/";
    }, 100);
  };

  const handleJoinOngoingGame = () => {
    // Join the ongoing game
    console.log("Joining ongoing game");
  };

  const handleCopyUrl = () => {
    const url = `${window.location.origin}/?roomId=${room.roomId.toLowerCase()}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const settingsInfo = {
    rounds: "Number of drawing rounds in the game",
    drawTime: "Time limit for each drawing turn",
    players: "Maximum number of players allowed",
    minLetters: "Minimum letters required in words",
    hints: "Letters revealed as hints during game",
    language: "Language for word selection",
    customWords: "Your own words added to the pool",
    onlyCustomWords: "Use only custom words (no default words)"
  };

  const getPlayerRingColor = (playerId: string): string => {
    if (disconnectedPlayers.has(playerId)) {
      return "ring-gray-300 dark:ring-gray-600";
    }
    if (playerId === socketId) {
      return "ring-blue-500";
    }
    return "ring-green-500";
  };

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

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-purple-900/20 dark:to-blue-900/20">
      {/* Header and Chat are now managed by App.tsx */}

      {/* Settings Section - Accordion */}
      <div className="px-2 py-2 md:px-4 md:py-4 ">
        <div className="bg-white/50 dark:bg-black/50 backdrop-blur-md rounded-lg p-2 md:p-4 border border-gray-200 dark:border-gray-800">
          <div
            className="flex items-center justify-between cursor-pointer"
            onClick={() => setSettingsExpanded(!settingsExpanded)}
          >
            <div className="flex items-center gap-2 md:gap-3">
              <div className="p-2 md:p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-lg md:rounded-xl">
                <Settings className="h-4 w-4 md:h-5 md:w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-sm md:text-base font-bold text-gray-900 dark:text-white">
                  Game Rules
                </h2>
                <p className="text-[10px] md:text-xs text-gray-600 dark:text-gray-400">
                  {room.settings.rounds} Rounds • {room.settings.drawTime}s Draw
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isHost && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowSettings(true);
                  }}
                  className="text-[10px] md:text-sm px-2 py-1 md:px-4 md:py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-blue-600 dark:text-blue-400 rounded-lg font-semibold transition-colors border border-blue-200 dark:border-blue-800"
                >
                  Edit
                </button>
              )}
              <div className="px-2 py-1 md:px-4 md:py-2 bg-white dark:bg-gray-800 rounded-lg border border-blue-200 dark:border-blue-800 flex items-center justify-center">
                {settingsExpanded ? (
                  <ChevronUp className="h-4 w-4 md:h-5 md:w-5 text-blue-600 dark:text-blue-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 md:h-5 md:w-5 text-blue-600 dark:text-blue-400" />
                )}
              </div>
            </div>
          </div>

          {settingsExpanded && (
            <div className="mt-3 md:mt-4 grid grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-1.5 md:gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
              {/* Rounds */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('rounds')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-blue-600 dark:text-blue-400 mb-0.5 md:mb-1">
                  <svg className="h-3 w-3 md:h-4 md:w-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Rounds</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">{room.settings.rounds}</p>

                {hoveredSetting === 'rounds' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.rounds}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Draw Time */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('drawTime')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-orange-600 dark:text-orange-400 mb-0.5 md:mb-1">
                  <svg className="h-3 w-3 md:h-4 md:w-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Draw</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">{room.settings.drawTime}s</p>

                {hoveredSetting === 'drawTime' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.drawTime}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Max Players */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('players')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-purple-600 dark:text-purple-400 mb-0.5 md:mb-1">
                  <Users className="h-3 w-3 md:h-4 md:w-4 mx-auto" />
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Max</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">{room.settings.players}</p>

                {hoveredSetting === 'players' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.players}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Min Letters */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('minLetters')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-green-600 dark:text-green-400 mb-0.5 md:mb-1">
                  <svg className="h-3 w-3 md:h-4 md:w-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                  </svg>
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Min</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">3</p>

                {hoveredSetting === 'minLetters' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.minLetters}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Hints */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('hints')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-yellow-600 dark:text-yellow-400 mb-0.5 md:mb-1">
                  <svg className="h-3 w-3 md:h-4 md:w-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Hints</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">{room.settings.hints}</p>

                {hoveredSetting === 'hints' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.hints}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Language */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('language')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-pink-600 dark:text-pink-400 mb-0.5 md:mb-1">
                  <svg className="h-3 w-3 md:h-4 md:w-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" />
                  </svg>
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Lang</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">{room.settings.language.substring(0, 2).toUpperCase()}</p>

                {hoveredSetting === 'language' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.language}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Custom Words Count */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('customWords')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-indigo-600 dark:text-indigo-400 mb-0.5 md:mb-1">
                  <svg className="h-3 w-3 md:h-4 md:w-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Custom</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">{room.settings.customWords?.length || 0}</p>

                {hoveredSetting === 'customWords' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.customWords}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Only Custom */}
              <div
                className="relative bg-white/80 dark:bg-gray-800/80 rounded-lg p-1 md:p-2 text-center"
                onMouseEnter={() => setHoveredSetting('onlyCustomWords')}
                onMouseLeave={() => setHoveredSetting(null)}
              >
                <Info className="absolute top-0.5 right-0.5 md:top-1 md:right-1 h-2.5 w-2.5 md:h-3 md:w-3 text-gray-400 dark:text-gray-500" />
                <div className="text-red-600 dark:text-red-400 mb-0.5 md:mb-1">
                  <svg className="h-3 w-3 md:h-4 md:w-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-[8px] md:text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Only</p>
                <p className="text-xs md:text-sm font-bold text-gray-900 dark:text-white">{room.settings.onlyCustomWords ? 'Yes' : 'No'}</p>

                {hoveredSetting === 'onlyCustomWords' && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 md:mb-2 px-1.5 py-0.5 md:px-2 md:py-1 bg-gray-900 text-white text-[8px] md:text-[10px] rounded whitespace-nowrap z-10">
                    {settingsInfo.onlyCustomWords}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                      <div className="border-4 border-transparent border-t-gray-900"></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Players Section - Redesigned to match reference */}
      <div className="flex-1 overflow-auto px-2 py-2 md:px-4 md:py-4 pb-48">
        <div className="max-w-6xl mx-auto">
          <div className="bg-white/50 dark:bg-black/50 backdrop-blur-md rounded-lg p-2 md:p-4 border border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <div className="flex items-center gap-1.5 md:gap-2">
                <Users className="h-3.5 w-3.5 md:h-4 md:w-4 text-orange-600 dark:text-orange-400" />
                <h2 className="text-sm md:text-base font-bold text-gray-900 dark:text-white">
                  Players
                </h2>
                <span className="text-[10px] md:text-xs text-gray-600 dark:text-gray-400">
                  {room.players.length}/{room.settings.players}
                </span>
              </div>
              <div className="flex items-center gap-1.5 md:gap-2">
                <GlobalSpeakerControl />
                <div className="px-1.5 py-0.5 md:px-2 md:py-1 bg-green-100 dark:bg-green-900/30 rounded-full">
                  <span className="text-[10px] md:text-xs font-semibold text-green-700 dark:text-green-300 flex items-center gap-0.5 md:gap-1">
                    <span className="w-1 h-1 md:w-1.5 md:h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                    Open
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 md:grid-cols-4 gap-2 md:gap-4">
              {[...room.players]
                .sort((a, b) => {
                  // 1. Current user always first
                  if (a.playerId === socketId) return -1;
                  if (b.playerId === socketId) return 1;

                  // 2. Host always second (if not current user)
                  const isAHost = a.playerId === room.creator;
                  const isBHost = b.playerId === room.creator;
                  if (isAHost && !isBHost) return -1;
                  if (!isAHost && isBHost) return 1;

                  // 3. Others sorted alphabetically
                  return a.name.localeCompare(b.name);
                })
                .map((player) => {
                  const isPlayerHost = player.playerId === room.creator;
                  const avatarId = player.appearance?.[0] || player.avatarId || getAvatarForPlayer(player.playerId);
                  const avatarUrl = getAvatarUrl(avatarId);
                  const isDisconnected = disconnectedPlayers.has(player.playerId);
                  const isCurrentUser = player.playerId === socketId;

                  return (
                    <div
                      key={player.playerId}
                      className="relative flex flex-col items-center gap-1.5 md:gap-2 p-1.5 md:p-2 rounded-xl hover:bg-white/40 dark:hover:bg-gray-800/40 transition-colors"
                    >
                      {/* Dropdown menu - Top Right (only for other players, not yourself) */}
                      {!isCurrentUser && (
                        <div className="absolute top-0 right-0 z-20">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button className="p-1 rounded-full bg-white/80 dark:bg-gray-800/80 hover:bg-white dark:hover:bg-gray-800 transition-colors shadow-md">
                                <MoreVertical className="w-3 h-3 md:w-4 md:h-4 text-gray-600 dark:text-gray-400" />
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

                      {/* Avatar with ring and HOST/YOU badge */}
                      <div className="relative group">
                        {/* HOST pill in top-right corner */}
                        {isPlayerHost && (
                          <div className="absolute -top-1 -right-1 md:-top-2 md:-right-2 z-10 px-1 py-0.5 md:px-1.5 md:py-0.5 bg-gradient-to-r from-yellow-400 to-orange-400 rounded-full shadow-lg border border-yellow-200 dark:border-yellow-700 transform group-hover:scale-110 transition-transform">
                            <span className="text-[7px] md:text-[9px] font-bold text-white uppercase tracking-wider flex items-center gap-0.5">
                              <svg className="w-1.5 h-1.5 md:w-2 md:h-2" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1.323l3.954 1.582 1.699-3.184a1 1 0 011.82 0l1.699 3.184 3.954-1.582a1 1 0 011.312 1.51l-1.632 7.753a1 1 0 01-.982.793H6.178a1 1 0 01-.982-.793l-1.632-7.753a1 1 0 011.312-1.51l3.954 1.582 1.698-3.184a1 1 0 011.82 0L6.178 2.323 10.132 3.905V3a1 1 0 011-1z" clipRule="evenodd" />
                              </svg>
                              HOST
                            </span>
                          </div>
                        )}

                        {/* YOU pill - positioned below HOST if user is host, otherwise top-right */}
                        {player.playerId === socketId && (
                          <div className={cn(
                            "absolute z-10 px-1 py-0.5 md:px-1.5 md:py-0.5 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full shadow-lg border border-blue-200 dark:border-blue-700 transform group-hover:scale-110 transition-transform",
                            isPlayerHost 
                              ? "-bottom-1 -right-1 md:-bottom-2 md:-right-2" 
                              : "-top-1 -right-1 md:-top-2 md:-right-2"
                          )}>
                            <span className="text-[7px] md:text-[9px] font-bold text-white uppercase tracking-wider">
                              YOU
                            </span>
                          </div>
                        )}

                        <div className={cn(
                          "relative rounded-full ring-2 md:ring-4 transition-all transform group-hover:scale-105 duration-200 shadow-lg md:shadow-xl",
                          getPlayerRingColor(player.playerId),
                          isDisconnected && "opacity-60 grayscale"
                        )}>
                          <Avatar className="h-16 w-16 md:h-24 md:w-24 bg-white dark:bg-gray-800">
                            <img
                              src={avatarUrl}
                              alt={player.name}
                              className="w-full h-full object-cover rounded-full"
                            />
                          </Avatar>
                        </div>

                        {isDisconnected && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-full">
                            <div className="w-4 h-4 md:w-6 md:h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          </div>
                        )}
                      </div>

                      {/* Name */}
                      <div className="flex flex-col items-center">
                        <p className="text-xs md:text-base font-bold text-gray-900 dark:text-white truncate max-w-[80px] md:max-w-[120px] text-center leading-tight">
                          {player.name}
                        </p>
                      </div>

                      {/* Voice Controls */}
                      <div className="transform">
                        <PlayerVoiceControls
                          playerId={player.playerId}
                          isMe={player.playerId === socketId}
                          size="md"
                        />
                      </div>
                    </div>
                  );
                })}

              {/* Invite Button */}
              {room.players.length < room.settings.players && (
                <div className="flex flex-col items-center justify-center p-1.5 md:p-2">
                  <button
                    onClick={handleCopyUrl}
                    className={cn(
                      "w-16 h-16 md:w-24 md:h-24 rounded-full border-3 border-dashed transition-all flex flex-col items-center justify-center group relative overflow-hidden",
                      copied
                        ? "border-green-500 bg-green-50 dark:bg-green-900/20"
                        : "border-gray-300 dark:border-gray-600 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/10"
                    )}
                  >
                    {copied ? (
                      <>
                        <Check className="h-6 w-6 md:h-10 md:w-10 text-green-500 animate-bounce" />
                        <span className="absolute bottom-2 md:bottom-4 text-[8px] md:text-[9px] font-bold text-green-600 uppercase tracking-wide">Copied!</span>
                      </>
                    ) : (
                      <>
                        <div className="absolute inset-0 bg-blue-400/0 group-hover:bg-blue-400/5 transition-colors rounded-full" />
                        <svg className="h-6 w-6 md:h-10 md:w-10 text-gray-400 group-hover:text-blue-500 transition-colors transform group-hover:scale-110 duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                      </>
                    )}
                  </button>
                  <p className={cn(
                    "mt-1.5 md:mt-3 text-[10px] md:text-xs font-bold uppercase tracking-wider transition-colors",
                    copied ? "text-green-600" : "text-gray-500 group-hover:text-blue-500"
                  )}>
                    {copied ? "Link Copied" : "Invite"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar - Fixed */}
      <div className="fixed bottom-0 left-0 right-0 px-2 py-2 md:px-4 md:py-3 bg-white/95 dark:bg-black/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 z-30">
        <div className="max-w-3xl mx-auto">
          {isGameStarted ? (
            <button
              onClick={handleJoinOngoingGame}
              className="brutalist-button brutalist-button-primary w-full max-w-md mx-auto"
            >
              <span className="brutalist-icon">
                <Play className="h-4 w-4 md:h-5 md:w-5" />
              </span>
              <span className="brutalist-button-text text-xs md:text-sm">Join Game</span>
            </button>
          ) : isHost ? (
            <div className="w-full max-w-md mx-auto">
              <button
                onClick={handleStartGame}
                disabled={room.players.length < 2}
                className={cn(
                  "brutalist-button brutalist-button-primary w-full",
                  room.players.length < 2 && "opacity-60 cursor-not-allowed"
                )}
              >
                {room.players.length < 2 ? (
                  <span className="brutalist-button-text text-[10px] md:text-sm">Invite at least one more player to start the game</span>
                ) : (
                  <>
                    <span className="brutalist-icon">
                      <Play className="h-4 w-4 md:h-5 md:w-5" />
                    </span>
                    <span className="brutalist-button-text text-xs md:text-sm">START GAME</span>
                  </>
                )}
              </button>
              {room.players.length < 2 && (
                <p className="mt-2 md:mt-3 text-[10px] md:text-xs text-center text-gray-600 dark:text-gray-400">
                  {room.players.length === 1 ? "You need at least 1 more player" : `You need ${2 - room.players.length} more player${2 - room.players.length > 1 ? 's' : ''}`}
                </p>
              )}
            </div>
          ) : (
            <div className="w-full max-w-md mx-auto h-12 md:h-14 flex items-center justify-center bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-700 rounded">
              <span className="text-xs md:text-sm font-semibold text-amber-700 dark:text-amber-400">
                Waiting for host to start...
              </span>
            </div>
          )}
          <div className="mx-auto mt-3 md:mt-2 md:text-xs md:py-2 w-full max-w-md">
            <button
              onClick={handleLeaveRoom}
              className="w-full text-center text-[10px] text-white bg-red-500 hover:bg-red-600 dark:bg-red-600 dark:hover:bg-red-700 font-medium transition-colors py-1.5 rounded-md"
            >
              Leave Room
            </button>
          </div>
        </div>
      </div>

      {/* Game Settings Modal */}
      {showSettings && (
        <GameSettingsPanel
          roomId={room.roomId}
          isHost={isHost}
          onClose={() => setShowSettings(false)}
          initialSettings={{
            rounds: room.settings.rounds,
            drawTime: room.settings.drawTime,
            maxPlayers: room.settings.players,
            language: room.settings.language,
            hints: room.settings.hints > 0,
            customWords: room.settings.customWords,
            onlyCustomWords: room.settings.onlyCustomWords,
          }}
        />
      )}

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

export default Lobby;
