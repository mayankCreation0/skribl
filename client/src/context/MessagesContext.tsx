import React, { createContext, useEffect, useState } from "react";
import { EndTurnData, GameEvent, Player } from "../types";
import { socket } from "../services/socket";
import { IMessage, MessageType } from "../features/chat/Message";
import { useRoom } from "./RoomContext";

interface MessagesContextValue {
  messages: IMessage[];
}

export const MessageContext = createContext<MessagesContextValue | undefined>(
  undefined
);

export default function MessagesContext({
  children,
}: {
  children: React.ReactNode;
}) {
  const [messages, setMessages] = useState<IMessage[]>([]);
  const { currentPlayer, mutedPlayers } = useRoom();

  function addMessageToChat(message: string, player: Player) {
    if (player.guessed && player.playerId != socket.id) return;
    if (mutedPlayers.includes(player.playerId)) return;
    
    // Check if this is a reaction message
    if (message.startsWith('👍 REACTION:LIKE:') || message.startsWith('👎 REACTION:DISLIKE:')) {
      const isLike = message.startsWith('👍 REACTION:LIKE:');
      const playerName = message.split(':')[2];
      const emoji = isLike ? '👍' : '👎';
      const action = isLike ? 'liked' : 'disliked';
      
      setMessages((prevMessages) => [
        ...prevMessages,
        {
          sender: playerName,
          message: `${emoji} ${action} the drawing`,
          type: MessageType.Reaction,
        },
      ]);
      return;
    }
    
    // Regular guess message
    setMessages((prevMessages) => [
      ...prevMessages,
      { sender: player.name, message, type: MessageType.Guess },
    ]);
  }

  function addPlayerJoinMessage(player: Player) {
    // Don't show own join message
    if (player.playerId === socket.id) return;
    
    setMessages((prevMessages) => [
      ...prevMessages,
      { sender: player.name, message: "", type: MessageType.PlayerJoin },
    ]);
  }

  function addPlayerLeftMessage(player: Player) {
    setMessages((prevMessages) => [
      ...prevMessages,
      { sender: player.name, message: "", type: MessageType.PlayerLeft },
    ]);
  }
  function addErrorMessage(message: string) {
    setMessages((prevMessages) => [
      ...prevMessages,
      { sender: "", message, type: MessageType.Error },
    ]);
  }

  function addGuessedMessage(player: Player) {
    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: player.name,
        message: "has guessed the word",
        type: MessageType.WordGuessed,
      },
    ]);
  }
  function addWordChosen() {
    if (!currentPlayer) return;
    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: currentPlayer.name,
        message: "is now drawing",
        type: MessageType.WordChoosen,
      },
    ]);
  }

  function addWordWas(_: unknown, data: EndTurnData) {
    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: "",
        message: data.word,
        type: MessageType.WordWas,
      },
    ]);
  }

  function handleVoteKicking({
    voter,
    player: votee,
    votes,
    votesNeeded,
  }: {
    voter: string;
    player: string;
    votes: number;
    votesNeeded: number;
  }) {
    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: "",
        message: `${voter} is voting to kick ${votee} (${votes}/${votesNeeded})`,
        type: MessageType.VoteKick,
      },
    ]);
  }

  // Remove the useEffect that adds own join message
  // Players should only see when OTHER players join
  // useEffect(() => {
  //   if (me) {
  //     addPlayerJoinMessage(me);
  //   }
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, []);

  useEffect(() => {
    // REMOVED: clearChat on game start to maintain message persistence
    // Messages should persist throughout lobby -> game -> leaderboard
    socket.on(GameEvent.GUESS, addMessageToChat);
    socket.on(GameEvent.GUESSED, addGuessedMessage);
    socket.on(GameEvent.PLAYER_JOINED, addPlayerJoinMessage);
    socket.on(GameEvent.PLAYER_LEFT, addPlayerLeftMessage);
    socket.on(GameEvent.WORD_CHOSEN, addWordChosen);
    socket.on(GameEvent.GUESS_WORD_CHOSEN, addWordChosen); // Also listen to this event for non-drawers
    socket.on(GameEvent.TURN_END, addWordWas);
    socket.on(GameEvent.KICKING_VOTE, handleVoteKicking);
    socket.on("error", addErrorMessage);

    return () => {
      socket.off(GameEvent.GUESS, addMessageToChat);
      socket.off(GameEvent.PLAYER_JOINED, addPlayerJoinMessage);
      socket.off(GameEvent.PLAYER_LEFT, addPlayerLeftMessage);
      socket.off(GameEvent.GUESSED, addGuessedMessage);
      socket.off(GameEvent.WORD_CHOSEN, addWordChosen);
      socket.off(GameEvent.GUESS_WORD_CHOSEN, addWordChosen); // Clean up this listener too
      socket.off(GameEvent.TURN_END, addWordWas);
      socket.off(GameEvent.KICKING_VOTE, handleVoteKicking);
      socket.off("error", addErrorMessage);
    };
  });

  return (
    <MessageContext.Provider
      value={{
        messages,
      }}
    >
      {children}
    </MessageContext.Provider>
  );
}
