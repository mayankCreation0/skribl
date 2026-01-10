import { useRoom } from "../../../context/RoomContext";

export default function ChoosingWord() {
  const { currentPlayer } = useRoom();
  return (
    <div className="flex flex-col items-center gap-2 bg-gradient-to-br from-black/90 via-purple-900/80 to-black/90 backdrop-blur-lg rounded-xl p-4 md:p-6 border-2 border-purple-500/40 shadow-2xl">
      <span className="font-bold text-white text-base md:text-xl text-center px-2 drop-shadow-lg">
        <span
          className="font-extrabold"
          style={{
            color: currentPlayer?.color,
            textShadow: '0 2px 8px rgba(0,0,0,0.8)',
          }}
        >
          {currentPlayer?.name}
        </span>{" "}
        is choosing a word
      </span>
      <span className="text-sm text-gray-200 animate-pulse drop-shadow-md">
        Please wait...
      </span>
    </div>
  );
}
