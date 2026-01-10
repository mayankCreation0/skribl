import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

export default function Footer() {
  return (
    <footer className="w-full mt-12 py-6 border-t border-white/20 dark:border-white/10 bg-gradient-to-r from-purple-500/5 via-pink-500/5 to-blue-500/5">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col md:flex-row items-center justify-center gap-2 text-center"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 animate-pulse" />
            <p className="text-sm md:text-base font-medium bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent">
              Draw Your Imagination, Guess The Creation, Win Together!
            </p>
            <Sparkles className="w-4 h-4 text-pink-600 dark:text-pink-400 animate-pulse" />
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="text-center mt-3 text-xs text-gray-500 dark:text-gray-400"
        >
          Made with 💜 for creative minds
        </motion.div>
      </div>
    </footer>
  );
}

