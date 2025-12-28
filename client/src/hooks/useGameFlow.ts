import { useState, useCallback, useEffect } from 'react';
import { Room, RoomState, GameEvent } from '../types';
import { socket } from '../services/socket';
import { useToast } from './use-toast';
import { getRoomIdFromURL, updateURLWithRoomId } from '../utils/urlManager';

export const useGameFlow = () => {
  const [room, setRoom] = useState<Room | null>(null);
  const [showLobby, setShowLobby] = useState(false);
  const [showGame, setShowGame] = useState(false);
  const { toast } = useToast();

  // Derived state
  const shouldShowLobby = room && showLobby && !showGame;
  const shouldShowGame = room && showGame;

  const handleRoomJoin = useCallback((room: Room) => {
    console.log("✅ Joined Room:", room);
    setRoom(room);
    
    // Update URL with room ID
    updateURLWithRoomId(room.roomId);
    
    // Determine if game is already in progress
    const isGameInProgress = room.gameState.roomState !== RoomState.NOT_STARTED;
    
    if (isGameInProgress) {
      setShowGame(true);
      setShowLobby(false);
    } else {
      setShowLobby(true);
      setShowGame(false);
    }
    
    // Update session
    import("../utils/playerStorage").then(({ updatePlayerSession }) => {
      updatePlayerSession(room.roomId, room.isPrivate ? 'private' : 'public');
    });
  }, []);

  const handleGameStarted = useCallback((updatedRoom: Room) => {
    console.log("🎮 Game Started:", updatedRoom);
    
    // Verify this is for the current room or the room we're about to join
    const urlRoomId = getRoomIdFromURL();
    if (urlRoomId && updatedRoom.roomId !== urlRoomId) {
      console.warn("⚠️ Received GAME_STARTED for different room, ignoring", {
        currentRoom: urlRoomId,
        receivedRoom: updatedRoom.roomId
      });
      return;
    }
    
    // Also check if we already have a room and it's different
    if (room && room.roomId !== updatedRoom.roomId) {
      console.warn("⚠️ Received GAME_STARTED for different room than current, ignoring", {
        currentRoom: room.roomId,
        receivedRoom: updatedRoom.roomId
      });
      return;
    }
    
    setRoom(updatedRoom);
    setShowGame(true);
    setShowLobby(false);
  }, [room]);

  const handleReconnected = useCallback((data: { room: Room; message: string }) => {
    console.log("🔄 Reconnected to room:", data.room.roomId);
    
    // Check if there's a roomId in URL - if not, user intentionally left the room
    const urlRoomId = getRoomIdFromURL();
    if (!urlRoomId) {
      console.log("🚫 No roomId in URL, rejecting auto-reconnection");
      // Emit LEAVE_ROOM to clean up server-side
      socket.emit('LEAVE_ROOM');
      return;
    }
    
    setRoom(data.room);
    
    const isGameStarted = data.room.gameState.roomState !== RoomState.NOT_STARTED;
    setShowGame(isGameStarted);
    setShowLobby(!isGameStarted);
    
    toast({
      title: "✅ Reconnected",
      description: data.message || "Successfully reconnected to the room!",
    });
  }, [toast]);

  // Clear room state when navigating to home page without roomId
  useEffect(() => {
    const urlRoomId = getRoomIdFromURL();
    
    // If there's no roomId in URL, clear the room state
    if (!urlRoomId && room) {
      console.log("🏠 No roomId in URL, clearing room state");
      setRoom(null);
      setShowLobby(false);
      setShowGame(false);
    }
  }, []); // Run only on mount

  useEffect(() => {
    function handleKicked() {
      console.log("⚠️ Kicked from room");
      setRoom(null);
      setShowLobby(false);
      setShowGame(false);
      socket.disconnect();
    }

    function handlePlayerLeft() {
      if (room) {
        console.log("👋 Left room");
        setRoom(null);
        setShowLobby(false);
        setShowGame(false);
      }
    }

    function handlePlayerDisconnectedEvent(data: { playerName: string; playerId: string }) {
      console.log("⚠️ Player disconnected:", data.playerName);
      toast({
        title: "Player Disconnected",
        description: `${data.playerName} lost connection. They have 60 seconds to reconnect.`,
        variant: "default",
      });
    }

    function handlePlayerReconnectedEvent(data: { playerName: string; playerId: string }) {
      console.log("🔄 Player reconnected:", data.playerName);
      toast({
        title: "Player Reconnected",
        description: `${data.playerName} is back!`,
      });
    }

    socket.on(GameEvent.JOINED_ROOM, handleRoomJoin);
    socket.on(GameEvent.GAME_STARTED, handleGameStarted);
    socket.on("reconnected", handleReconnected);
    socket.on(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnectedEvent);
    socket.on(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnectedEvent);
    socket.on(GameEvent.KICKED, handleKicked);
    socket.on(GameEvent.PLAYER_LEFT, handlePlayerLeft);

    return () => {
      socket.off(GameEvent.JOINED_ROOM, handleRoomJoin);
      socket.off(GameEvent.GAME_STARTED, handleGameStarted);
      socket.off("reconnected", handleReconnected);
      socket.off(GameEvent.PLAYER_DISCONNECTED, handlePlayerDisconnectedEvent);
      socket.off(GameEvent.PLAYER_RECONNECTED, handlePlayerReconnectedEvent);
      socket.off(GameEvent.KICKED, handleKicked);
      socket.off(GameEvent.PLAYER_LEFT, handlePlayerLeft);
    };
  }, [room, toast, handleRoomJoin, handleGameStarted, handleReconnected]);

  return {
    room,
    shouldShowLobby,
    shouldShowGame,
  };
};
