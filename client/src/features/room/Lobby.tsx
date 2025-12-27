import { Room, RoomState, Player, Settings as RoomSettings } from "../../types";
import { socket } from "../../services/socket-handler";
import { GameEvent } from "../../types";
import { Button } from "../../components/ui/button";
import RoomLink from "./RoomLink";
import { GameSettingsPanel } from "../game/GameSettingsPanel";
import { useToast } from "../../hooks/use-toast";
import { useState, useEffect } from "react";
import { Settings, Crown } from "lucide-react";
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
      console.log('Player joined:', player);
      setRoom((prevRoom) => {
        // Don't add if player already exists
        if (prevRoom.players.some(p => p.playerId === player.playerId)) {
          return prevRoom;
        }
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
    socket.on(GameEvent.SETTINGS_CHANGED, handleSettingsUpdated);

    return () => {
      socket.off(GameEvent.PLAYER_JOINED, handlePlayerJoined);
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft);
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
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-4xl bg-card rounded-2xl shadow-xl p-6 space-y-6">
        {/* Room Header */}
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h2 className="text-3xl font-bold text-foreground">
              Room: <span className="text-primary">{room.roomId.toUpperCase()}</span>
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {isHost ? "You are the host" : `Host: ${room.players.find(p => p.playerId === room.creator)?.name || "Unknown"}`}
            </p>
          </div>
          <RoomLink className="w-auto" />
        </div>

        {/* Players List */}
        <div className="space-y-3">
          <h3 className="text-xl font-semibold text-foreground flex items-center gap-2">
            <span>👥 Players</span>
            <span className="text-sm text-muted-foreground">({room.players.length}/{room.settings.players})</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  className="relative p-4 rounded-lg border-2 border-border bg-card hover:border-primary transition-all"
                >
                  <div className="flex items-center gap-3">
                    {/* Avatar */}
                    <div className="relative">
                      <Avatar className={cn("h-12 w-12 border-2 border-background", avatarColor)}>
                        <AvatarFallback className={avatarColor}>
                          <span className="text-white font-bold">
                            {getInitials(player.name)}
                          </span>
                        </AvatarFallback>
                      </Avatar>

                      {/* Host Crown */}
                      {isPlayerHost && (
                        <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-yellow-500 flex items-center justify-center">
                          <Crown className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>

                    {/* Player Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold truncate text-foreground">{player.name}</p>
                        {isPlayerHost && (
                          <span className="text-xs bg-yellow-500 text-white px-2 py-0.5 rounded-full font-medium">
                            Host
                          </span>
                        )}
                        {player.playerId === socketId && (
                          <span className="text-xs bg-primary text-white px-2 py-0.5 rounded-full font-medium">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Ready to play
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Game Status / Controls */}
        {isGameStarted ? (
          <div className="bg-blue-50 dark:bg-blue-950 border-2 border-blue-500 rounded-lg p-6 text-center space-y-4">
            <div className="text-4xl">🎮</div>
            <h3 className="text-2xl font-bold text-blue-700 dark:text-blue-300">
              Game is in Progress!
            </h3>
            <p className="text-blue-600 dark:text-blue-400">
              The game has already started. You can join and watch or participate in the next round.
            </p>
            <Button 
              onClick={handleJoinOngoingGame}
              size="lg"
              className="bg-blue-600 hover:bg-blue-700"
            >
              Join Game
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {isHost ? (
              <>
                <div className="bg-green-50 dark:bg-green-950 border border-green-500 rounded-lg p-4 text-center">
                  <p className="text-green-700 dark:text-green-300 font-medium">
                    ⭐ You are the host. Configure settings and start the game when ready!
                  </p>
                </div>
                
                <Button
                  onClick={() => setShowSettings(true)}
                  variant="outline"
                  size="lg"
                  fullWidth
                  className="flex items-center justify-center gap-2"
                >
                  <Settings className="h-5 w-5" />
                  Game Settings
                </Button>
                
                <Button
                  onClick={handleStartGame}
                  size="lg"
                  fullWidth
                  variant="success"
                  className="text-lg font-bold"
                  disabled={room.players.length < 2}
                >
                  {room.players.length < 2 ? "Waiting for players..." : "🚀 Start Game"}
                </Button>
              </>
            ) : (
              <div className="bg-amber-50 dark:bg-amber-950 border border-amber-500 rounded-lg p-8 text-center space-y-3">
                <div className="text-5xl animate-bounce">⏳</div>
                <h3 className="text-xl font-semibold text-amber-700 dark:text-amber-300">
                  Waiting for host to start the game...
                </h3>
                <p className="text-amber-600 dark:text-amber-400">
                  The host will start the game once everyone is ready.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Leave Room Button */}
        <div className="border-t border-border pt-4">
          <Button
            onClick={handleLeaveRoom}
            variant="outline"
            fullWidth
            className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950"
          >
            🚪 Leave Room
          </Button>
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

