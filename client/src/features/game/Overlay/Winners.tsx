import { useRoom } from "../../../context/RoomContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function Winners() {
  const navigate = useNavigate();
  const { roomId } = useRoom();

  useEffect(() => {
    // Navigate to leaderboard page when game ends
    if (roomId) {
      navigate(`/leaderboard?roomId=${roomId}`);
    }
  }, [navigate, roomId]);

  // Return null or loading state while navigating
  return (
    <div className="flex items-center justify-center h-full">
      <p className="text-white font-semibold">Loading results...</p>
    </div>
  );
}
