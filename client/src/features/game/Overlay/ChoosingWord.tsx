import { useRoom } from "../../../context/RoomContext";

export default function ChoosingWord() {
  const { currentPlayer } = useRoom();
  return (
    <span className="font-bold text-white text-base md:text-2xl text-center px-2">
      <span
        style={{
          color: currentPlayer?.color,
        }}
      >
        {currentPlayer?.name}
      </span>{" "}
      is choosing a word
    </span>
  );
}
