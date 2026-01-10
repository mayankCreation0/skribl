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
  Reaction = "reaction",
}
export interface IMessage {
  sender: string;
  message: string;
  type: MessageType;
}

export const Message = ({ message }: { message: IMessage }) => {
  let content = (
    <>
      <span className="font-bold text-gray-900 dark:text-white">{message.sender}</span>{" :  "}
      <span className="font-light text-gray-700 dark:text-gray-300">{message.message}</span>
    </>
  );
  let bgClass = "";
  let textColor = "text-gray-800 dark:text-gray-200";

  switch (message.type) {
    case MessageType.PlayerJoin:
      textColor = "text-green-700 dark:text-green-400";
      content = (
        <span className={textColor}>
          <span className="font-bold">{message.sender}</span> joined the game
        </span>
      );
      break;
    case MessageType.PlayerLeft:
      textColor = "text-red-700 dark:text-red-400";
      content = (
        <span className={textColor}>
          <span className="font-bold">{message.sender}</span> left the game
        </span>
      );
      break;
    case MessageType.Error:
      textColor = "text-red-700 dark:text-red-400";
      content = <span className={textColor}>{message.message}</span>;
      break;
    case MessageType.WordGuessed:
      bgClass = "bg-green-100 dark:bg-green-900/30";
      content = (
        <span className="text-green-700 dark:text-green-300  px-2 py-0.5 rounded-full inline-block shadow-sm">
          <span className="font-bold">{message.sender}</span> has guessed the word!
        </span>
      );
      break;
    case MessageType.WordChoosen:
      textColor = "text-blue-700 dark:text-blue-400";
      content = (
        <span className={textColor}>
          <span className="font-bold">{message.sender}</span> {message.message}
        </span>
      );
      break;
    case MessageType.GuessClose:
      textColor = "text-yellow-700 dark:text-yellow-400";
      content = (
        <span className={textColor}>
          '<span className="font-semibold">{message.message}</span>' is close
        </span>
      );
      break;
    case MessageType.WordWas:
      textColor = "text-purple-700 dark:text-purple-400";
      content = (
        <span className={textColor}>
          The word was '<span className="font-bold">{message.message}</span>'
        </span>
      );
      break;
    case MessageType.VoteKick:
      textColor = "text-red-700 dark:text-red-400";
      content = <span className={textColor}>{message.message}</span>;
      break;
    case MessageType.Reaction: {
      const isLike = message.message.includes("👍");
      textColor = isLike ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400";
      bgClass = isLike ? "bg-green-50 dark:bg-green-900/20" : "bg-red-50 dark:bg-red-900/20";
      content = (
        <span className={textColor}>
          <span className="font-bold">{message.sender}</span> {message.message}
        </span>
      );
      break;
    }
    default:
      break;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`mb-0.5 p-0.5 sm:px-2 sm:py-0.5 rounded-md ${bgClass} transition-colors duration-200 text-xs sm:text-sm`}
    >
      {content}
    </motion.div>
  );
};
export default Message;
