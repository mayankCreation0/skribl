import { Room, RoomState, Player, Settings as RoomSettings } from "../../types";
import { socket } from "../../services/socket";
import { GameEvent } from "../../types";
import { Button } from "../../components/ui/button";
import RoomLink from "./RoomLink";
import { GameSettingsPanel } from "../game/GameSettingsPanel";
import { useToast } from "../../hooks/use-toast";
import { useState, useEffect } from "react";
import { Settings, Crown, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
import { cn, getInitials } from "../../utils/utils";

interface LobbyProps {
  room: Room;
  socketId: string;
}

export function Lobby({ room: initialRoom, socketId }: LobbyProps) {
  const { toast } = useToast();
  const [showSettings, setShowSettings] = useState(false);
  const [room, setRoom] = useState<Room>(initialRoom);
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

      // Only show toast if it's not the current user
      if (player.playerId !== socketId) {
        toast({
          title: "Player joined",
          description: `${player.name} joined the room`,
        });
      }
    };

    const handlePlayerLeft = (player: Player) => {
      console.log('Player left:', player);
      setRoom((prevRoom) => ({
        ...prevRoom,
        players: prevRoom.players.filter((p) => p.playerId !== player.playerId),
      }));

      toast({
        title: "Player left",
        description: `${player.name} left the room`,
        variant: "destructive",
      });
    };

    const handleRoomUpdate = (updatedRoom: Room) => {
      console.log('🔄 Room state update received in Lobby (for reconnection):', {
        roomId: updatedRoom.roomId,
        playersCount: updatedRoom.players.length,
        players: updatedRoom.players.map(p => ({ name: p.name, id: p.playerId }))
      });
      
      // Replace the entire room state with the authoritative version from server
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

    socket.on(GameEvent.PLAYER_JOINED, handlePlayerJoined);
    socket.on(GameEvent.PLAYER_LEFT, handlePlayerLeft);
    socket.on(GameEvent.JOINED_ROOM, handleRoomUpdate); // Handle room state updates for reconnections
    socket.on(GameEvent.SETTINGS_CHANGED, handleSettingsUpdated);

    return () => {
      socket.off(GameEvent.PLAYER_JOINED, handlePlayerJoined);
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft);
      socket.off(GameEvent.JOINED_ROOM, handleRoomUpdate);
      socket.off(GameEvent.SETTINGS_CHANGED, handleSettingsUpdated);
    };
  }, [toast, socketId]);

  const handleStartGame = () => {
    // Prepare custom words if they exist in room settings
    const customWords = room.settings.customWords || [];

    socket.emit(GameEvent.START_GAME, {
      words: customWords.length > 0 ? customWords : undefined,
    });
  };

  const handleLeaveRoom = () => {
    socket.emit(GameEvent.LEAVE_ROOM);
    window.location.href = "/";
  };

  const handleJoinOngoingGame = () => {
    toast({
      title: "Joining game",
      description: "Loading game state...",
    });
  };

  return (
    <div className="h-full flex items-center justify-center p-4 overflow-y-auto w-full">
      <div className="w-full max-w-5xl bg-white/40 dark:bg-black/40 backdrop-blur-xl border border-white/20 rounded-3xl shadow-2xl p-6 md:p-8 space-y-8 animate-in zoom-in-95 duration-300">

        {/* Room Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-4xl font-heading font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                Lobby
              </h2>
              <span className="px-3 py-1 bg-white/50 dark:bg-black/50 rounded-full text-sm font-mono font-bold tracking-wider border border-white/20">
                {room.roomId.toUpperCase()}
              </span>
            </div>

            <p className="text-muted-foreground mt-2 flex items-center gap-2">
              {isHost ? (
                <span className="text-yellow-600 dark:text-yellow-400 font-medium flex items-center gap-1">
                  <Crown className="h-4 w-4" /> You are the host
                </span>
              ) : (
                `Host: ${room.players.find(p => p.playerId === room.creator)?.name || "Unknown"}`
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <RoomLink className="w-full md:w-auto" />
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowSettings(true)}
              className="bg-white/50 hover:bg-white/80"
              disabled={!isHost}
              title="Settings"
            >
              <Settings className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Players Grid */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Players
              </h3>
              <span className="text-sm font-medium px-3 py-1 bg-primary/10 text-primary rounded-full">
                {room.players.length} / {room.settings.players}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[400px] overflow-y-auto p-1">
              {room.players.map((player) => {
                const colors = [
                  'bg-purple-500',
                  'bg-pink-500',
                  'bg-blue-500',
                  'bg-green-500',
                  'bg-orange-500',
                ];
                const avatarColor = colors[player.appearance[0] % colors.length];
                const isPlayerHost = player.playerId === room.creator;

                return (
                  <div
                    key={player.playerId}
                    className="relative group p-3 rounded-2xl border border-white/20 bg-white/50 dark:bg-black/20 hover:bg-white/70 dark:hover:bg-black/40 hover:border-primary/50 transition-all duration-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <Avatar className={cn("h-12 w-12 border-2 border-white shadow-sm", avatarColor)}>
                          <AvatarFallback className={avatarColor}>
                            <span className="text-white font-bold">{getInitials(player.name)}</span>
                          </AvatarFallback>
                        </Avatar>
                        {isPlayerHost && (
                          <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-yellow-400 border border-white shadow-sm flex items-center justify-center animate-bounce-subtle">
                            <Crown className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-bold truncate text-foreground">{player.name}</p>
                          {player.playerId === socketId && (
                            <span className="text-[10px] uppercase tracking-wider bg-primary/20 text-primary px-1.5 py-0.5 rounded font-bold">
                              You
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                          Ready
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sidebar: Status & Actions */}
          <div className="lg:col-span-1 space-y-6">
            {/* Game Status Card */}
            <div className="bg-white/50 dark:bg-black/20 rounded-2xl p-6 border border-white/20 flex flex-col items-center text-center space-y-4 h-full justify-center">

              {isGameStarted ? (
                <>
                  <div className="h-16 w-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-2 animate-pulse">
                    <span className="text-3xl">🎮</span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-bold text-blue-600 dark:text-blue-400">Game in Progress</h3>
                    <p className="text-sm text-muted-foreground">Jump in and spectate!</p>
                  </div>
                  <Button
                    onClick={handleJoinOngoingGame}
                    size="lg"
                    className="w-full bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20"
                  >
                    Join Game
                  </Button>
                </>
              ) : isHost ? (
                <>
                  <div className="relative">
                    <div className="absolute inset-0 bg-green-500 blur-xl opacity-20 rounded-full"></div>
                    <div className="h-16 w-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-2 relative">
                      <Settings className="h-8 w-8 text-green-600 dark:text-green-400 animate-spin-slow" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-xl font-bold text-green-600 dark:text-green-400">Ready to Start?</h3>
                    <p className="text-sm text-muted-foreground">Customize settings before starting.</p>
                  </div>

                  <div className="w-full space-y-3 pt-2">
                    <Button
                      onClick={handleStartGame}
                      size="lg"
                      className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 shadow-lg shadow-green-500/20 h-12 text-lg font-bold"
                      disabled={room.players.length < 2}
                    >
                      {room.players.length < 2 ? "Waiting for players..." : "Start Game 🚀"}
                    </Button>
                    {room.players.length < 2 && (
                      <p className="text-xs text-muted-foreground animate-pulse">
                        Need at least 2 players
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="h-16 w-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mb-2">
                    <span className="text-3xl animate-bounce">⏳</span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-bold text-amber-600 dark:text-amber-400">Waiting for Host</h3>
                    <p className="text-sm text-muted-foreground">The game will start soon...</p>
                  </div>
                </>
              )}
            </div>

            <Button
              onClick={handleLeaveRoom}
              variant="ghost"
              className="w-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              Leave Room
            </Button>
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
    </div>
  );
}

export default Lobby;

