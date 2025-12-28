import { motion } from "framer-motion";

// eslint-disable-next-line react-refresh/only-export-components
export enum MessageType {
  Guess = "guess",
  PlayerLeft = "playerLeft",
  PlayerJoin = "playerJoin",
  WordGuessed = "wordGuessed",
  GuessClose = "guessClose",
  WordChoosen = "wordChosen",
  WordWas = "wordWas",
  Error = "error",
  VoteKick = "voteKick",
}
export interface IMessage {
  sender: string;
  message: string;
  type: MessageType;
}

export const Message = ({ message }: { message: IMessage }) => {
  let content = (
    <>
      <b className="text-gray-900 dark:text-white">{message.sender}</b> <span className="text-gray-800 dark:text-gray-200">{message.message}</span>
    </>
  );
  let bgClass = "bg-white/80 dark:bg-gray-800/80";

  switch (message.type) {
    case MessageType.PlayerJoin:
      bgClass = "bg-green-50 dark:bg-green-900/20";
      content = (
        <span className="text-green-700 dark:text-green-300">
          {message.sender} joined the game
        </span>
      );
      break;
    case MessageType.PlayerLeft:
      bgClass = "bg-red-50 dark:bg-red-900/20";
      content = (
        <span className="text-red-700 dark:text-red-300">{message.sender} left the game</span>
      );
      break;
    case MessageType.Error:
      bgClass = "bg-red-50 dark:bg-red-900/20";
      content = <span className="text-red-700 dark:text-red-300">{message.message}</span>;
      break;
    case MessageType.WordGuessed:
      bgClass = "bg-green-50 dark:bg-green-900/20";
      content = (
        <span className="text-green-600 dark:text-green-400 font-bold bg-green-100 dark:bg-green-900/30 px-2 py-0.5 rounded-full inline-block shadow-sm">
          <b>{message.sender}</b> has guessed the word!
        </span>
      );
      break;
    case MessageType.WordChoosen:
      bgClass = "bg-blue-50 dark:bg-blue-900/20";
      content = (
        <span className="text-blue-700 dark:text-blue-300">
          <b>{message.sender}</b> {message.message}
        </span>
      );
      break;
    case MessageType.GuessClose:
      bgClass = "bg-yellow-50 dark:bg-yellow-900/20";
      content = (
        <span className="text-yellow-700 dark:text-yellow-300">'{message.message}' is close</span>
      );
      break;
    case MessageType.WordWas:
      bgClass = "bg-purple-50 dark:bg-purple-900/20";
      content = (
        <span className="text-purple-700 dark:text-purple-300">
          The word was '<b>{message.message}</b>'
        </span>
      );
      break;
    case MessageType.VoteKick:
      bgClass = "bg-red-50 dark:bg-red-900/20";
      content = <span className="text-red-700 dark:text-red-300">{message.message}</span>;
      break;
    default:
      break;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`mb-1 p-1 sm:p-0 sm:px-2 sm:py-1 rounded-md ${bgClass} transition-colors duration-200 text-xs sm:text-base`}
    >
      {content}
    </motion.div>
  );
};
export default Message;
