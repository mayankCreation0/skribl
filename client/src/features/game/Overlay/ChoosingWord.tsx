import { useRoom } from "../../../context/RoomContext";

export default function ChoosingWord() {
  const { currentPlayer } = useRoom();
  return (
    <div className="flex flex-col items-center gap-2 bg-black/60 backdrop-blur-md rounded-xl p-4 md:p-6 border-2 border-white/20 shadow-2xl">
      <span className="font-bold text-white text-base md:text-xl text-center px-2">
        <span
          className="font-extrabold"
          style={{
            color: currentPlayer?.color,
          }}
        >
          {currentPlayer?.name}
        </span>{" "}
        is choosing a word
      </span>
      <span className="text-sm text-gray-300 animate-pulse">
        Please wait...
      </span>
    </div>
  );
}
