import { useState, useEffect } from "react";
import { Shuffle } from "lucide-react";
import { getRandomAvatarId, getAvatarUrl } from "../../utils/avatarUtils";
import { cn } from "../../lib/utils";

interface AvatarSelectorProps {
  avatarId?: number;
  onChange?: (avatarId: number) => void;
  className?: string;
}

export default function AvatarSelector({ 
  avatarId = 1, 
  onChange,
  className 
}: AvatarSelectorProps) {
  const [currentAvatarId, setCurrentAvatarId] = useState(avatarId);

  useEffect(() => {
    setCurrentAvatarId(avatarId);
  }, [avatarId]);

  const handleRandomize = () => {
    const randomId = getRandomAvatarId();
    setCurrentAvatarId(randomId);
    onChange?.(randomId);
  };

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      {/* Avatar Display - 3D Pop-out Effect */}
      <div className="relative group">
        {/* Glow effect */}
        <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400 rounded-full blur-xl opacity-40 group-hover:opacity-60 transition-opacity duration-300 animate-pulse"></div>
        
        {/* Shadow layers for 3D effect */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/5 to-black/20 rounded-full transform translate-y-2 scale-95"></div>
        
        {/* Main Avatar Container */}
        <div className="relative w-32 h-32 md:w-40 md:h-40 rounded-full bg-gradient-to-br from-white to-gray-100 dark:from-gray-700 dark:to-gray-800 p-2 shadow-2xl transform group-hover:scale-105 transition-all duration-300 border-4 border-white dark:border-gray-600">
          {/* Inner circle with avatar */}
          <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 flex items-center justify-center shadow-inner">
            <img
              src={getAvatarUrl(currentAvatarId)}
              alt="Player Avatar"
              className="w-full h-full object-cover scale-90 transform group-hover:scale-95 transition-transform duration-300"
              onError={(e) => {
                e.currentTarget.src = "/logo.png";
              }}
            />
          </div>
          
          {/* Shine effect */}
          <div className="absolute top-0 left-0 w-full h-full rounded-full bg-gradient-to-tr from-white/40 via-transparent to-transparent opacity-50 pointer-events-none"></div>
        </div>
      </div>

      {/* Random Button */}
      <button
        onClick={handleRandomize}
        className="group relative px-6 py-3 rounded-xl font-bold text-sm md:text-base transition-all duration-300 hover:scale-105 active:scale-95 overflow-hidden"
      >
        {/* Gradient background */}
        <div className="absolute inset-0 bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 opacity-90 group-hover:opacity-100 transition-opacity"></div>
        
        {/* Animated shine */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-700"></div>
        
        <div className="relative flex items-center gap-2 text-white">
          <Shuffle className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
          Random Avatar
        </div>
      </button>
    </div>
  );
}

