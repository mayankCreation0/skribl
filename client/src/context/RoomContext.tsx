import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  DrawData,
  GameEvent,
  GameState,
  Languages,
  Player,
  Room,
  RoomState,
  Settings,
  SettingValue,
} from "../types";
import { socket } from "../services/socket";

interface RoomContextValue {
  roomId: string;
  players: Player[];
  creator: string | null;
  currentPlayer: Player | null;
  currentRound: number;
  drawingData: DrawData[];
  guessedWords: string[];
  word: string;
  settings: Settings;
  changeSetting: (setting: SettingValue, value: string) => void;
  setRoom: (room: Room) => void; // Optional: function to update the room context
  myTurn: boolean;
  me: Player | null;
  roomState: RoomState;
  isPrivateRoom: boolean;
  mutePlayer: (playerId: string) => void;
  removeMute: (playerId: string) => void;
  mutedPlayers: string[];
  // Word selection
  wordChoices: string[];
  wordChoiceTime: number;
}
const RoomContext = createContext<RoomContextValue | undefined>(undefined);

// eslint-disable-next-line react-refresh/only-export-components
export const useRoom = () => {
  const context = useContext(RoomContext);
  if (context === undefined) {
    throw new Error("useRoom must be used within a RoomProvider");
  }
  return context;
};

interface RoomProviderProps {
  children: ReactNode;
}

export const RoomProvider: React.FC<RoomProviderProps> = ({ children }) => {
  const [room, setRoom] = useState<Room>({
    roomId: "",
    creator: "",
    players: [],
    gameState: {
      currentRound: 0,
      drawingData: [],
      guessedWords: [],
      word: "",
      currentPlayer: 0,
      roomState: RoomState.NOT_STARTED,
      timerStartedAt: new Date(),
      hintLetters: [],
    },
    settings: {
      players: 0,
      drawTime: 0,
      rounds: 0,
      onlyCustomWords: false,
      customWords: [],
      wordCount: 0,
      hints: 0,
      language: Languages.en,
    },
    isPrivate: false,
  });
  const [myTurn, setIsmyTrun] = useState(false);
  const [me, setMe] = useState<Player | null>(null);
  const [roomState, setRoomState] = useState<RoomState>(RoomState.NOT_STARTED);
  const [mutedPlayers, setMutedPlayers] = useState<string[]>([]);
  const [wordChoices, setWordChoices] = useState<string[]>([]);
  const [wordChoiceTime, setWordChoiceTime] = useState(30);


  function addPlayer(player: Player) {
    setRoom((p) => {
      return { ...p, players: [...p.players, player] };
    });
  }
  function removePlayer(player: Player) {
    setRoom((p) => {
      return {
        ...p,
        players: p.players.filter((e) => e.playerId != player.playerId),
      };
    });
  }

  function setTurn(room: Room) {
    setRoomState(RoomState.GUESSED);
    setIsmyTrun(false); // Reset myTurn when round ends
    joinedRoom(room);
  }

  function changeSetting(setting: SettingValue, value: string) {
    const settings = room.settings;
    switch (setting) {
      case SettingValue.players:
        settings.players = parseInt(value);
        break;
      case SettingValue.drawTime:
        settings.drawTime = parseInt(value);
        break;
      case SettingValue.rounds:
        settings.rounds = parseInt(value);
        break;
      default:
        break;
    }
    setRoom({ ...room, settings });
  }
  function joinedRoom(room: Room) {
    setRoom(room);
    setMe(room.players.find((p) => p.playerId === socket.id) ?? null);
  }

  function wordChosen(_data?: { word?: string; time?: number }) {
    setRoomState(RoomState.DRAWING);
    // myTurn is already set correctly from choseWord(), keep it as is
    // The drawer's turn continues into the drawing phase
  }

  function choseWord(data: { words: string[]; time: number }) {
    // If we receive CHOOSE_WORD event, it means it's OUR turn to choose
    // The server only sends this event to the current player
    console.log('🎯 RoomContext received CHOOSE_WORD:', data);
    setWordChoices(data.words);
    setWordChoiceTime(data.time);
    setRoomState(RoomState.PLAYER_CHOOSE_WORD);
    setIsmyTrun(true);
  }
  function choosingWord() {
    // If we receive CHOOSING_WORD event, it means SOMEONE ELSE is choosing
    setRoomState(RoomState.CHOOSING_WORD);
    setIsmyTrun(false);
  }

  function gameStarted(room: Room) {
    // When game starts, don't set myTurn here
    // Let the CHOOSE_WORD/CHOOSING_WORD events handle turn management
    joinedRoom(room);
  }

  function gameEnded({ room, time }: { room: Room; time: number }) {
    setRoomState(RoomState.WINNER);
    setTimeout(() => {
      setRoomState(RoomState.NOT_STARTED);
    }, time * 1000);
    joinedRoom(room);
  }

  function updateGameState({ gameState, room: updatedRoom }: { gameState: GameState; room?: Room }) {
    console.log('🔄 Updating game state:', { 
      roomState: gameState.roomState, 
      currentRound: gameState.currentRound,
      hasFullRoom: !!updatedRoom 
    });
    
    // If we received full room data (mid-game rejoin), update everything
    if (updatedRoom) {
      setRoom(updatedRoom);
      
      // Determine if it's our turn based on current player
      const currentPlayer = updatedRoom.players[updatedRoom.gameState.currentPlayer];
      const isMyTurn = currentPlayer?.playerId === socket.id;
      setIsmyTrun(isMyTurn);
      
      // Set room state based on game state
      if (updatedRoom.gameState.roomState === RoomState.CHOOSING_WORD) {
        if (isMyTurn) {
          setRoomState(RoomState.PLAYER_CHOOSE_WORD);
        } else {
          setRoomState(RoomState.CHOOSING_WORD);
        }
      } else {
        setRoomState(updatedRoom.gameState.roomState);
      }
      
      console.log('🎮 Full room sync completed:', {
        roomState: updatedRoom.gameState.roomState,
        isMyTurn,
        currentRound: updatedRoom.gameState.currentRound,
        playersCount: updatedRoom.players.length,
      });
    } else {
      // Just update game state (original behavior for incremental updates)
      setRoom((p) => {
        return { ...p, gameState };
      });
      setRoomState(gameState.roomState);
    }
  }

  function mutePlayer(playerId: string) {
    setMutedPlayers((prevMutedPlayers) => [...prevMutedPlayers, playerId]);
  }
  function removeMute(playerId: string) {
    setMutedPlayers((prevMutedPlayers) =>
      prevMutedPlayers.filter((id) => id !== playerId)
    );
  }

  function playerGuessed(guessedPlayer: Player) {
    // Update the player's guessed status in the room
    setRoom((prevRoom) => {
      const updatedPlayers = prevRoom.players.map((p) =>
        p.playerId === guessedPlayer.playerId
          ? { ...p, guessed: true, guessedAt: guessedPlayer.guessedAt }
          : p
      );
      return {
        ...prevRoom,
        players: updatedPlayers,
      };
    });
  }

  useEffect(() => {
    socket.on(GameEvent.JOINED_ROOM, joinedRoom);
    socket.on(GameEvent.WORD_CHOSEN, wordChosen);
    socket.on(GameEvent.TURN_END, setTurn);
    socket.on(GameEvent.GAME_STARTED, gameStarted);
    socket.on(GameEvent.GAME_ENDED, gameEnded);
    socket.on(GameEvent.PLAYER_JOINED, addPlayer);
    socket.on(GameEvent.PLAYER_LEFT, removePlayer);
    socket.on(GameEvent.CHOOSE_WORD, choseWord);
    socket.on(GameEvent.GUESS_WORD_CHOSEN, wordChosen);
    socket.on(GameEvent.CHOOSING_WORD, choosingWord);
    socket.on(GameEvent.GAME_STATE, updateGameState);
    socket.on(GameEvent.GUESSED, playerGuessed);

    return () => {
      socket.off(GameEvent.JOINED_ROOM, joinedRoom);
      socket.off(GameEvent.GAME_STARTED, gameStarted);
      socket.off(GameEvent.GAME_ENDED, gameEnded);
      socket.off(GameEvent.TURN_END, setTurn);
      socket.off(GameEvent.PLAYER_JOINED, addPlayer);
      socket.off(GameEvent.PLAYER_LEFT, removePlayer);
      socket.off(GameEvent.WORD_CHOSEN, wordChosen);
      socket.off(GameEvent.GUESS_WORD_CHOSEN, wordChosen);
      socket.off(GameEvent.CHOOSE_WORD, choseWord);
      socket.off(GameEvent.CHOOSING_WORD, choosingWord);
      socket.off(GameEvent.GAME_STATE, updateGameState);
      socket.off(GameEvent.GUESSED, playerGuessed);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentPlayer = room.players[room.gameState.currentPlayer] || null;

  const contextValue: RoomContextValue = {
    roomId: room.roomId,
    players: room.players,
    creator: room.creator,
    currentRound: room.gameState.currentRound,
    drawingData: room.gameState.drawingData,
    guessedWords: room.gameState.guessedWords,
    word: room.gameState.word,
    settings: room.settings,
    setRoom: (newRoom: Room) => setRoom(newRoom),
    currentPlayer,
    changeSetting,
    myTurn,
    me,
    roomState: roomState,
    isPrivateRoom: room.isPrivate,
    mutePlayer,
    removeMute,
    mutedPlayers,
    wordChoices,
    wordChoiceTime,
  };

  return (
    <RoomContext.Provider value={contextValue}>{children}</RoomContext.Provider>
  );
};
