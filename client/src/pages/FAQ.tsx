import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';

interface FAQItem {
  question: string;
  answer: string | JSX.Element;
  category: string;
}

const faqData: FAQItem[] = [
  {
    category: "Getting Started",
    question: "What is skribl?",
    answer: "skribl is a free online multiplayer drawing and guessing game with built-in voice chat. Players take turns drawing a word while others try to guess it. The faster you guess correctly, the more points you earn! Unlike other drawing games, skribl includes integrated voice chat so you can talk with friends while playing."
  },
  {
    category: "Getting Started",
    question: "How do I start playing?",
    answer: "Simply enter your name on the homepage, then either create a new room or join an existing one with a room code. Share the room code with friends, wait for at least 2 players, and start the game!"
  },
  {
    category: "Getting Started",
    question: "Do I need to download anything?",
    answer: "No! skribl is completely browser-based. Just open the website and start playing instantly. No downloads, no registration, no app install required."
  },
  {
    category: "Getting Started",
    question: "Is skribl really free?",
    answer: "Yes! skribl is 100% free to play with no hidden costs, no ads, and no premium features. We believe gaming should be accessible to everyone."
  },
  {
    category: "Gameplay",
    question: "How many players can play?",
    answer: "You can play with 2 to 12 players in a single room. The minimum is 2 players, and the maximum is 12 to keep the game fun and manageable."
  },
  {
    category: "Gameplay",
    question: "How does scoring work?",
    answer: (
      <div>
        <p className="mb-2"><strong>For Guessers:</strong></p>
        <ul className="list-disc list-inside ml-4 mb-3">
          <li>Guess within 10 seconds: 500 points</li>
          <li>Guess within 20 seconds: 400 points</li>
          <li>Guess within 40 seconds: 300 points</li>
          <li>Guess within 60 seconds: 200 points</li>
          <li>Guess within 80 seconds: 100 points</li>
        </ul>
        <p><strong>For Drawers:</strong> You earn points when others guess your drawing correctly. The more players who guess, the more points you get!</p>
      </div>
    )
  },
  {
    category: "Gameplay",
    question: "How much time do I have to draw?",
    answer: "You have 80 seconds to draw your word. This gives enough time to create a recognizable drawing while keeping the game fast-paced and exciting."
  },
  {
    category: "Gameplay",
    question: "Can I use letters or numbers in my drawing?",
    answer: "No, you cannot use letters, numbers, or symbols in your drawings. This is against the rules! Draw only using shapes, lines, and colors to represent the word."
  },
  {
    category: "Gameplay",
    question: "What drawing tools are available?",
    answer: "You have access to pencils (various sizes), eraser, fill tool, line tool, rectangle tool, circle tool, and a clear canvas button. You can also choose from a full color palette."
  },
  {
    category: "Voice Chat",
    question: "How do I enable voice chat?",
    answer: "Click the microphone icon in the game interface. Your browser will ask for microphone permission - click 'Allow'. Once enabled, you can talk with all players in the room in real-time!"
  },
  {
    category: "Voice Chat",
    question: "Is voice chat mandatory?",
    answer: "No, voice chat is completely optional. You can play skribl without voice chat and just use text chat. However, we highly recommend trying voice chat as it makes the game much more fun and social!"
  },
  {
    category: "Voice Chat",
    question: "Can I mute specific players?",
    answer: "Yes! You can mute individual players if needed. Look for the volume/mute icon next to each player's name in the player list."
  },
  {
    category: "Voice Chat",
    question: "Why can't I hear anyone?",
    answer: "Make sure: (1) Your browser has microphone/audio permissions enabled, (2) Your volume is turned up, (3) Other players have their microphones enabled, (4) You're not blocking voice connections. Try refreshing the page and re-enabling voice chat."
  },
  {
    category: "Technical",
    question: "What devices can I play on?",
    answer: "skribl works on desktop computers, laptops, tablets, and smartphones! It's fully responsive and adapts to your screen size. We recommend desktop or tablet for the best drawing experience."
  },
  {
    category: "Technical",
    question: "Which browsers are supported?",
    answer: "skribl works best on modern browsers: Chrome, Firefox, Safari, Edge, and Opera. Make sure your browser is updated to the latest version for the best experience."
  },
  {
    category: "Technical",
    question: "The game is laggy. What can I do?",
    answer: "Try: (1) Closing other browser tabs, (2) Refreshing the page, (3) Checking your internet connection, (4) Using a different browser, (5) Disabling browser extensions that might interfere. If problems persist, try playing on a different device."
  },
  {
    category: "Technical",
    question: "My drawing isn't showing up for others!",
    answer: "This usually means connection issues. Try refreshing the page and rejoining the room. Make sure your internet connection is stable. If the problem continues, try creating a new room."
  },
  {
    category: "Technical",
    question: "Can I play on mobile?",
    answer: "Yes! skribl is mobile-friendly. However, drawing on a touchscreen is more challenging than using a mouse or stylus. We recommend using a tablet with a stylus for the best mobile experience."
  },
  {
    category: "Game Modes & Features",
    question: "Can I add custom words?",
    answer: "Yes! Room creators can add custom words to the game. This is perfect for playing with friends using inside jokes, specific themes, or educational content."
  },
  {
    category: "Game Modes & Features",
    question: "How do I become room host?",
    answer: "The person who creates the room becomes the host automatically. The host can adjust game settings, start the game, and add custom words. If the host leaves, another player becomes the host."
  },
  {
    category: "Game Modes & Features",
    question: "Can I save my drawings?",
    answer: "Currently, drawings are not automatically saved. However, you can take a screenshot of your drawing using your device's screenshot tool if you want to keep it!"
  },
  {
    category: "Privacy & Safety",
    question: "Is my data safe?",
    answer: "Yes! skribl doesn't require registration, so we don't collect personal information. Voice chat is peer-to-peer (not stored on servers), and all game data is temporary. We prioritize your privacy."
  },
  {
    category: "Privacy & Safety",
    question: "What if someone is being inappropriate?",
    answer: "You can mute individual players using voice chat controls. If someone draws inappropriate content, we recommend leaving the room and creating a new one with trusted friends only. Remember: play with people you know for the best experience!"
  },
  {
    category: "Troubleshooting",
    question: "I got disconnected from the game!",
    answer: "Connection issues can happen due to internet problems. Try refreshing the page and rejoining the room using the same room code. If the room no longer exists, the host may have closed it or everyone left."
  },
  {
    category: "Troubleshooting",
    question: "The room code doesn't work!",
    answer: "Make sure: (1) You're entering the code correctly (case-sensitive), (2) The room still exists (rooms close when everyone leaves), (3) The room isn't full (max 12 players). Ask the host to verify the room code."
  },
  {
    category: "Troubleshooting",
    question: "Why did my guess not count?",
    answer: "Your guess might have been slightly misspelled, or someone else guessed correctly first. Close guesses are shown in yellow to help guide you. Make sure to type exactly the right word!"
  },
  {
    category: "About skribl",
    question: "How is skribl different from skribbl.io?",
    answer: "skribl is completely different! While inspired by drawing games, skribl adds BUILT-IN VOICE CHAT, which skribbl.io doesn't have. We also have a more modern UI, better mobile support, and regular updates. Plus, skribl is ad-free!"
  },
  {
    category: "About skribl",
    question: "Can I suggest new features?",
    answer: "Absolutely! We love hearing from our players. Contact us through our social media or use the feedback form (coming soon). Your suggestions help make skribl better!"
  },
  {
    category: "About skribl",
    question: "Can I support skribl?",
    answer: "The best way to support us is by sharing skribl with friends, posting about it on social media, and playing regularly! Word of mouth helps us grow and continue improving the game."
  }
];

const FAQ: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const categories = ["All", ...Array.from(new Set(faqData.map(faq => faq.category)))];
  
  const filteredFAQs = selectedCategory === "All" 
    ? faqData 
    : faqData.filter(faq => faq.category === selectedCategory);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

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
          <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-100 dark:bg-purple-900/30 rounded-full mb-4">
            <HelpCircle className="w-8 h-8 text-purple-600 dark:text-purple-400" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400 mb-4">
            Frequently Asked Questions
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Got questions about skribl? Find answers to common questions about gameplay, 
            voice chat, technical issues, and more!
          </p>
        </div>

        {/* Category Filter */}
        <div className="mb-8 flex flex-wrap gap-2 justify-center">
          {categories.map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-full font-medium transition-all ${
                selectedCategory === category
                  ? 'bg-purple-600 text-white shadow-lg'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-gray-700'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* FAQ Items */}
        <div className="space-y-4">
          {filteredFAQs.map((faq, index) => (
            <div
              key={index}
              className="bg-white dark:bg-gray-900 rounded-xl shadow-lg overflow-hidden transition-all hover:shadow-xl"
            >
              <button
                onClick={() => toggleFAQ(index)}
                className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                <div className="flex-1 pr-4">
                  <div className="text-xs font-semibold text-purple-600 dark:text-purple-400 mb-1">
                    {faq.category}
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {faq.question}
                  </h3>
                </div>
                <div className="flex-shrink-0">
                  {openIndex === index ? (
                    <ChevronUp className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </div>
              </button>
              {openIndex === index && (
                <div className="px-6 pb-4 text-gray-600 dark:text-gray-400 animate-in fade-in slide-in-from-top-2">
                  {typeof faq.answer === 'string' ? <p>{faq.answer}</p> : faq.answer}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Still Have Questions */}
        <div className="mt-12 bg-gradient-to-r from-purple-500/10 to-pink-500/10 dark:from-purple-900/30 dark:to-pink-900/30 rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Still Have Questions?
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Can't find the answer you're looking for? Check out our How to Play guide or start playing to learn by doing!
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link
              to="/how-to-play"
              className="inline-flex items-center gap-2 bg-white dark:bg-gray-800 text-purple-600 dark:text-purple-400 font-semibold px-6 py-3 rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
            >
              How to Play Guide
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold px-6 py-3 rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
            >
              Start Playing Now
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border-t border-gray-200 dark:border-gray-800 mt-12">
        <div className="max-w-4xl mx-auto px-4 py-8 text-center text-gray-600 dark:text-gray-400">
          <p>© 2026 skribl. All rights reserved.</p>
          <div className="mt-2 space-x-4">
            <Link to="/how-to-play" className="hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
              How to Play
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

export default FAQ;
