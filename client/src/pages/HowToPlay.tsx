import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Users, Pencil, MessageSquare, Mic, Trophy, Clock, Star } from 'lucide-react';

const HowToPlay: React.FC = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-blue-500/10 dark:from-purple-900/20 dark:via-pink-900/20 dark:to-blue-900/20">
      {/* Header */}
      <header className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-800 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Back to Game</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-12">
        {/* Title Section */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400 mb-4">
            How to Play skribl
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            The ultimate multiplayer drawing and guessing game with built-in voice chat! 
            Learn how to play in just 5 minutes.
          </p>
        </div>

        {/* Quick Start */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Star className="w-6 h-6 text-yellow-500" />
            Quick Start
          </h2>
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-purple-500 text-white rounded-full flex items-center justify-center font-bold">
                1
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Create or Join a Room</h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Enter your name and either create a new room or join an existing one with a room code.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-purple-500 text-white rounded-full flex items-center justify-center font-bold">
                2
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Wait for Players</h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Share the room code with friends. You need at least 2 players to start the game.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-purple-500 text-white rounded-full flex items-center justify-center font-bold">
                3
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Start Drawing!</h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Take turns drawing and guessing. The faster you guess correctly, the more points you earn!
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Game Rules */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Trophy className="w-6 h-6 text-yellow-500" />
            Game Rules
          </h2>
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-lg text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <Users className="w-5 h-5 text-purple-500" />
                Players & Turns
              </h3>
              <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 ml-7">
                <li>Play with 2-12 players</li>
                <li>Each player gets a turn to draw</li>
                <li>Everyone else tries to guess what you're drawing</li>
                <li>The game continues for multiple rounds</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-lg text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <Pencil className="w-5 h-5 text-purple-500" />
                Drawing Your Turn
              </h3>
              <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 ml-7">
                <li>You'll be given a word to draw (3 word choices to pick from)</li>
                <li>Draw the word using the drawing tools provided</li>
                <li>You have 80 seconds to draw</li>
                <li>You cannot use letters, numbers, or symbols in your drawing</li>
                <li>You earn points when others guess your drawing correctly</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-lg text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-purple-500" />
                Guessing
              </h3>
              <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-400 ml-7">
                <li>Type your guess in the chat box</li>
                <li>Correct guesses are highlighted in green</li>
                <li>Guess faster to earn more points!</li>
                <li>First to guess correctly gets the most points</li>
                <li>Close guesses are shown to help you</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-lg text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <Clock className="w-5 h-5 text-purple-500" />
                Scoring System
              </h3>
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 space-y-2 text-gray-700 dark:text-gray-300">
                <p><strong>For Guessers:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Guess within 10 seconds: 500 points</li>
                  <li>Guess within 20 seconds: 400 points</li>
                  <li>Guess within 40 seconds: 300 points</li>
                  <li>Guess within 60 seconds: 200 points</li>
                  <li>Guess within 80 seconds: 100 points</li>
                </ul>
                <p className="mt-3"><strong>For Drawers:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>You earn points when players guess correctly</li>
                  <li>The more players who guess, the more points you get</li>
                  <li>Clear drawings = more guesses = more points!</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Drawing Tools */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Pencil className="w-6 h-6 text-purple-500" />
            Drawing Tools
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Brush Tools</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-400 ml-4">
                <li><strong>Pencil:</strong> Free-hand drawing</li>
                <li><strong>Brush Sizes:</strong> Thin, medium, thick</li>
                <li><strong>Eraser:</strong> Remove mistakes</li>
                <li><strong>Fill Tool:</strong> Fill enclosed areas with color</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Shape Tools</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-400 ml-4">
                <li><strong>Line:</strong> Draw straight lines</li>
                <li><strong>Rectangle:</strong> Draw squares and rectangles</li>
                <li><strong>Circle:</strong> Draw perfect circles</li>
                <li><strong>Clear Canvas:</strong> Start over completely</li>
              </ul>
            </div>
          </div>
          <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <p className="text-blue-900 dark:text-blue-200">
              <strong>💡 Pro Tip:</strong> Use shapes for quick, clean drawings. A perfect circle for a ball, 
              rectangles for buildings, and fill tool for coloring large areas!
            </p>
          </div>
        </section>

        {/* Voice Chat Feature */}
        <section className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 dark:from-purple-900/30 dark:to-pink-900/30 rounded-2xl shadow-lg p-8 mb-8 border-2 border-purple-200 dark:border-purple-700">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Mic className="w-6 h-6 text-purple-500" />
            Voice Chat (Unique Feature!)
          </h2>
          <div className="space-y-4">
            <p className="text-gray-700 dark:text-gray-300">
              Unlike other drawing games, <strong>skribl includes built-in voice chat!</strong> Talk with your 
              friends in real-time while playing.
            </p>
            <div className="space-y-2">
              <h3 className="font-semibold text-gray-900 dark:text-white">How to Use Voice Chat:</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-400 ml-4">
                <li>Click the microphone icon to enable/disable your mic</li>
                <li>Your browser will ask for microphone permission (allow it)</li>
                <li>Voice chat is peer-to-peer for the best quality</li>
                <li>You can mute individual players if needed</li>
              </ul>
            </div>
            <div className="mt-4 p-4 bg-purple-100 dark:bg-purple-900/40 rounded-lg">
              <p className="text-purple-900 dark:text-purple-200">
                <strong>⭐ Why Voice Chat Matters:</strong> It makes the game 10x more fun! Laugh together, 
                give hints (without revealing the word!), and enjoy the social experience of playing together.
              </p>
            </div>
          </div>
        </section>

        {/* Tips & Strategies */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Tips & Strategies</h2>
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-lg text-purple-600 dark:text-purple-400 mb-2">
                🎨 For Drawers:
              </h3>
              <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-400 ml-4">
                <li>Start with basic shapes, then add details</li>
                <li>Draw the most recognizable features first</li>
                <li>Use fill tool to make your drawing clearer</li>
                <li>Don't overthink it - simple drawings often work best!</li>
                <li>Use the entire canvas - don't draw too small</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-lg text-purple-600 dark:text-purple-400 mb-2">
                🔍 For Guessers:
              </h3>
              <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-400 ml-4">
                <li>Look at the word length hint (number of letters shown as underscores)</li>
                <li>Watch how the drawing evolves - early guesses earn more points</li>
                <li>Think of common objects, animals, and actions</li>
                <li>Try related words if your first guess is close</li>
                <li>Use voice chat to collaborate (but don't give it away!)</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Call to Action */}
        <div className="text-center">
          <Link 
            to="/"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold px-8 py-4 rounded-full shadow-lg transform hover:scale-105 transition-all"
          >
            <span>Start Playing Now!</span>
            <Star className="w-5 h-5" />
          </Link>
          <p className="mt-4 text-gray-600 dark:text-gray-400">
            100% Free • No Download • No Registration Required
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border-t border-gray-200 dark:border-gray-800 mt-12">
        <div className="max-w-4xl mx-auto px-4 py-8 text-center text-gray-600 dark:text-gray-400">
          <p>© 2026 skribl. All rights reserved.</p>
          <div className="mt-2 space-x-4">
            <Link to="/faq" className="hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
              FAQ
            </Link>
            <Link to="/about" className="hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
              About
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HowToPlay;
