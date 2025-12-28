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
    <div className={cn("flex flex-col items-center mt-20 md:mt-24", className)}>
      {/* Avatar Display - Pop-out Effect with Corner Button */}
      <div className="relative group">
        {/* Border container - half height of avatar for pop-out effect */}
        <div className="relative w-40 h-20 md:w-48 md:h-24 rounded-full bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 overflow-visible shadow-lg">
          {/* Glow effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400 rounded-full blur-xl opacity-20 group-hover:opacity-30 transition-opacity duration-300"></div>
        </div>
        
        {/* Avatar - positioned to overflow the border container */}
        <div className="absolute -top-16 md:-top-20 left-1/2 -translate-x-1/2 w-32 h-32 md:w-40 md:h-40">
          {/* Shadow layers for 3D effect */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/5 to-black/20 rounded-full transform translate-y-2 scale-95"></div>
          
          {/* Main Avatar Container - No white background */}
          <div className="relative w-full h-full rounded-full overflow-hidden shadow-2xl transform group-hover:scale-105 transition-all duration-300">
            {/* Avatar image - fills entire container */}
            <img
              src={getAvatarUrl(currentAvatarId)}
              alt="Player Avatar"
              className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                e.currentTarget.src = "/logo.png";
              }}
            />
          </div>
          
          {/* Random Button - Corner positioned */}
          <button
            onClick={handleRandomize}
            aria-label="Randomize avatar"
            className="absolute bottom-0 right-0 w-10 h-10 md:w-12 md:h-12 rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 hover:from-purple-600 hover:via-pink-600 hover:to-blue-600 shadow-lg hover:shadow-xl transform hover:scale-110 active:scale-95 transition-all duration-300 flex items-center justify-center group/btn border-3 border-white dark:border-gray-800"
          >
            <Shuffle className="w-5 h-5 md:w-6 md:h-6 text-white group-hover/btn:rotate-180 transition-transform duration-500 relative z-10" />
          </button>
        </div>
      </div>
    </div>
  );
}

