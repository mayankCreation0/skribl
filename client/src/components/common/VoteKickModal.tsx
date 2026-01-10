import { motion } from "framer-motion";
import { ThumbsUp, ThumbsDown, X, Clock } from "lucide-react";
import { cn } from "@/utils/utils";
import { useEffect, useState } from "react";

interface VoteKickModalProps {
  isOpen: boolean;
  initiatorName: string;
  targetPlayerName: string;
  voteEndsAt?: number; // Timestamp when voting ends
  onVote: (vote: 'upvote' | 'downvote') => void;
  onClose: () => void;
}

export function VoteKickModal({
  isOpen,
  initiatorName,
  targetPlayerName,
  voteEndsAt,
  onVote,
  onClose,
}: VoteKickModalProps) {
  const [timeRemaining, setTimeRemaining] = useState<number>(5);
  const [hasVoted, setHasVoted] = useState(false);

  useEffect(() => {
    if (!isOpen || !voteEndsAt) return;

    // Update countdown every 100ms for smooth animation
    const interval = setInterval(() => {
      const remaining = Math.max(0, voteEndsAt - Date.now());
      setTimeRemaining(Math.ceil(remaining / 1000));

      // Auto-close when time is up
      if (remaining <= 0) {
        clearInterval(interval);
        if (!hasVoted) {
          onClose();
        }
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isOpen, voteEndsAt, onClose, hasVoted]);

  if (!isOpen) return null;

  const handleVote = (vote: 'upvote' | 'downvote') => {
    setHasVoted(true);
    onVote(vote);
    // Modal will close immediately after voting
  };

  // Calculate progress percentage for the timer bar
  const progress = voteEndsAt ? Math.max(0, Math.min(100, ((voteEndsAt - Date.now()) / 5000) * 100)) : 100;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ duration: 0.2 }}
        className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 border-2 border-gray-200 dark:border-gray-700 relative"
      >
        {/* Timer Progress Bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gray-200 dark:bg-gray-700 rounded-t-2xl overflow-hidden">
          <motion.div
            className={cn(
              "h-full transition-colors",
              timeRemaining <= 2 ? "bg-red-500" : "bg-blue-500"
            )}
            initial={{ width: "100%" }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.1, ease: "linear" }}
          />
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        {/* Header */}
        <div className="text-center mb-6 mt-2">
          <div className="w-16 h-16 mx-auto mb-4 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
            <svg
              className="w-8 h-8 text-red-600 dark:text-red-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Vote to Kick Player
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-3">
            <span className="font-semibold text-gray-900 dark:text-white">{initiatorName}</span>
            {" "}wants to kick{" "}
            <span className="font-semibold text-red-600 dark:text-red-400">{targetPlayerName}</span>
          </p>
          {/* Timer Display */}
          <div className="flex items-center justify-center gap-2 text-sm">
            <Clock className={cn(
              "w-4 h-4",
              timeRemaining <= 2 ? "text-red-500" : "text-blue-500"
            )} />
            <span className={cn(
              "font-bold",
              timeRemaining <= 2 ? "text-red-500" : "text-blue-500"
            )}>
              {timeRemaining}s remaining
            </span>
          </div>
        </div>

        {/* Vote Buttons */}
        <div className="grid grid-cols-2 gap-4">
          {/* Upvote - Kick */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => handleVote('upvote')}
            className={cn(
              "flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all",
              "bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700",
              "hover:bg-red-100 dark:hover:bg-red-900/30 hover:border-red-400 dark:hover:border-red-600",
              "focus:outline-none focus:ring-4 focus:ring-red-200 dark:focus:ring-red-900/50"
            )}
          >
            <div className="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center">
              <ThumbsUp className="w-6 h-6 text-white" />
            </div>
            <div className="text-center">
              <p className="font-bold text-gray-900 dark:text-white mb-1">Kick</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">Remove player</p>
            </div>
          </motion.button>

          {/* Downvote - Keep */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => handleVote('downvote')}
            className={cn(
              "flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all",
              "bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700",
              "hover:bg-green-100 dark:hover:bg-green-900/30 hover:border-green-400 dark:hover:border-green-600",
              "focus:outline-none focus:ring-4 focus:ring-green-200 dark:focus:ring-green-900/50"
            )}
          >
            <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center">
              <ThumbsDown className="w-6 h-6 text-white" />
            </div>
            <div className="text-center">
              <p className="font-bold text-gray-900 dark:text-white mb-1">Keep</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">Player stays</p>
            </div>
          </motion.button>
        </div>

        {/* Info Text */}
        <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-4">
          Voting ends in {timeRemaining} seconds. Vote now or abstain.
        </p>
      </motion.div>
    </div>
  );
}
