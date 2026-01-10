import { useEffect, useState } from "react";
import { useRoom } from "../../context/RoomContext";
import { EndTurnData, GameEvent, RoomState } from "../../types";
import { socket } from "../../services/socket";
import ChoosingWord from "./Overlay/ChoosingWord";
import WordSelector from "./Overlay/WordSelector";
import Winners from "./Overlay/Winners";
import { AnimatePresence, motion } from "framer-motion";

export default function OverlayContent() {
  const { roomState, wordChoices, wordChoiceTime } = useRoom();
  const [word, setWord] = useState<string>("");
  
  // Derive wordsReady from wordChoices.length
  const wordsReady = wordChoices.length > 0;

  // NO automatic cleanup based on roomState!
  // The component stays mounted throughout the game,
  // and words/wordsReady are managed by RoomContext

  useEffect(() => {
    function handleWord(_: unknown, data: EndTurnData) {
      setWord(data.word);
    }
    
    socket.on(GameEvent.TURN_END, handleWord);

    return () => {
      socket.off(GameEvent.TURN_END, handleWord);
    };
  }, []);
  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: roomState === RoomState.DRAWING ? 0 : 1 }}
      transition={{ duration: 0.4, ease: "easeInOut" }}
      className={`absolute w-full h-full bg-black/75 top-0 flex items-center justify-center  ${
        roomState === RoomState.DRAWING && "pointer-events-none"
      }`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={roomState}
          initial={{ y: "-50%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "50%", opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
          className="w-full h-full flex items-center justify-center"
        >
          {/* Removed GameSettings - now handled by Lobby component */}
          {roomState === RoomState.CHOOSING_WORD && <ChoosingWord />}
          {roomState === RoomState.PLAYER_CHOOSE_WORD && wordsReady && (
            <WordSelector words={wordChoices} time={wordChoiceTime} />
          )}
          {roomState === RoomState.WINNER && <Winners />}
          {roomState === RoomState.GUESSED && (
            <div className="bg-gradient-to-br from-black/90 via-green-900/60 to-black/90 backdrop-blur-lg rounded-xl px-6 py-4 border-2 border-green-500/40 shadow-2xl">
              <span className="font-bold text-white text-lg md:text-2xl drop-shadow-lg">
                The word was <strong className="text-green-400 drop-shadow-lg">{word}</strong>
              </span>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
