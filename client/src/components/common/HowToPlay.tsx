import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useIsMobile from "../../hooks/useIsMobile";

// Import SVGs
import choosingSvg from "../../assets/infosvgs/choosing.svg";
import drawingSvg from "../../assets/infosvgs/drawing.svg";
import guessingSvg from "../../assets/infosvgs/guessing.svg";
import makefriendsSvg from "../../assets/infosvgs/makefriends.svg";
import callingSvg from "../../assets/infosvgs/calling.svg";
import chatingSvg from "../../assets/infosvgs/chating.svg";

interface HowToPlayStep {
  title: string;
  description: string;
  svg: string;
}

const steps: HowToPlayStep[] = [
  {
    title: "Choose Your Word",
    description: "Select a word from three options when it's your turn to draw",
    svg: choosingSvg,
  },
  {
    title: "Draw Your Word",
    description: "Use the canvas tools to draw and help others guess your word",
    svg: drawingSvg,
  },
  {
    title: "Guess the Drawing",
    description: "Type your guesses in the chat when others are drawing",
    svg: guessingSvg,
  },
  {
    title: "Chat & Connect",
    description: "Communicate with other players through text chat",
    svg: chatingSvg,
  },
  {
    title: "Voice Chat",
    description: "Enable voice chat for a more interactive experience",
    svg: callingSvg,
  },
  {
    title: "Make Friends",
    description: "Play together, have fun, and make new friends!",
    svg: makefriendsSvg,
  },
];

export default function HowToPlay() {
  const isMobile = useIsMobile();
  const [currentStep, setCurrentStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Auto-advance slider on mobile
  useEffect(() => {
    if (!isMobile || isPaused) return;

    const interval = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 4000); // Change slide every 4 seconds

    return () => clearInterval(interval);
  }, [isMobile, isPaused]);

  const goToStep = (index: number) => {
    setCurrentStep(index);
    setIsPaused(true);
    setTimeout(() => setIsPaused(false), 8000); // Resume auto-play after 8 seconds
  };

  const nextStep = () => {
    goToStep((currentStep + 1) % steps.length);
  };

  const prevStep = () => {
    goToStep((currentStep - 1 + steps.length) % steps.length);
  };

  if (isMobile) {
    // Mobile: Slider with auto-advance
    return (
      <div className="w-full max-w-md mx-auto mt-8 mb-6">
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-6 bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent">
          How to Play
        </h2>

        <div className="relative bg-white/90 dark:bg-black/90 backdrop-blur-sm rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800 p-6">
          {/* Slider Content */}
          <div className="relative h-72 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ duration: 0.3 }}
                className="absolute inset-0 flex flex-col items-center justify-center text-center px-4"
              >
                <motion.img
                  src={steps[currentStep].svg}
                  alt={steps[currentStep].title}
                  className="w-40 h-40 mb-4 object-contain [filter:invert(1)_brightness(0)_saturate(100%)] dark:[filter:none]"
                  animate={{
                    y: [0, -10, 0],
                    scale: [1, 1.05, 1],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                />
                <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-white">
                  {steps[currentStep].title}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {steps[currentStep].description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Navigation Arrows */}
          <div className="flex items-center justify-between mt-4">
            <button
              onClick={prevStep}
              className="p-2 rounded-full bg-purple-500/20 hover:bg-purple-500/30 transition-colors"
              aria-label="Previous step"
            >
              <ChevronLeft className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </button>

            {/* Dots Indicator */}
            <div className="flex gap-2">
              {steps.map((_, index) => (
                <button
                  key={index}
                  onClick={() => goToStep(index)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    index === currentStep
                      ? "w-8 bg-gradient-to-r from-purple-600 to-pink-600"
                      : "w-2 bg-gray-300 dark:bg-gray-600"
                  }`}
                  aria-label={`Go to step ${index + 1}`}
                />
              ))}
            </div>

            <button
              onClick={nextStep}
              className="p-2 rounded-full bg-purple-500/20 hover:bg-purple-500/30 transition-colors"
              aria-label="Next step"
            >
              <ChevronRight className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Desktop: Grid layout
  return (
    <div className="w-full max-w-5xl mx-auto mt-12 mb-8">
      <h2 className="text-3xl md:text-4xl font-bold text-center mb-8 bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent">
        How to Play
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {steps.map((step, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.1 }}
            className="relative group"
          >
            <div className="h-full bg-white/90 dark:bg-black/90 backdrop-blur-sm rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800 p-6 hover:border-purple-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-purple-500/20">
              {/* Step Number */}
              <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-sm">
                {index + 1}
              </div>

              {/* SVG Image */}
              <div className="flex justify-center mb-4">
                <motion.img
                  src={step.svg}
                  alt={step.title}
                  className="w-32 h-32 object-contain [filter:invert(1)_brightness(0)_saturate(100%)] dark:[filter:none]"
                  animate={{
                    y: [0, -8, 0],
                    rotate: [-2, 2, -2],
                  }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: index * 0.2,
                  }}
                  whileHover={{
                    scale: 1.15,
                    rotate: 0,
                    transition: { duration: 0.2 }
                  }}
                />
              </div>

              {/* Content */}
              <h3 className="text-lg font-bold mb-2 text-center text-gray-900 dark:text-white">
                {step.title}
              </h3>
              <p className="text-sm text-center text-gray-600 dark:text-gray-400">
                {step.description}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

