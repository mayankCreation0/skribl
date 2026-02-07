import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Heart, Users, Mic, Zap, Globe, Shield, Sparkles } from 'lucide-react';

const About: React.FC = () => {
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
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full mb-4">
            <Heart className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400 mb-4">
            About skribl
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            The free multiplayer drawing game that brings friends together through art, 
            laughter, and real-time voice chat.
          </p>
        </div>

        {/* Our Story */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-yellow-500" />
            Our Story
          </h2>
          <div className="space-y-4 text-gray-600 dark:text-gray-400">
            <p>
              <strong className="text-gray-900 dark:text-white">skribl was born from a simple idea:</strong> What if drawing games 
              could be even more social and fun by adding voice chat?
            </p>
            <p>
              We love playing online drawing and guessing games with friends, but we always found ourselves opening 
              Discord or Zoom alongside the game just to talk. We thought: <em>"Why not build voice chat right into 
              the game?"</em>
            </p>
            <p>
              So we did! skribl combines the classic fun of drawing and guessing games with integrated, 
              high-quality voice chat. Now you can laugh, cheer, and strategize together without juggling 
              multiple apps.
            </p>
            <p>
              <strong className="text-gray-900 dark:text-white">Our mission:</strong> Create a completely free, 
              accessible, and genuinely fun multiplayer experience that brings people together, no matter where 
              they are in the world.
            </p>
          </div>
        </section>

        {/* What Makes Us Different */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
            What Makes skribl Different?
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                <Mic className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Built-in Voice Chat</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Unlike other drawing games, skribl has native voice chat powered by WebRTC. 
                  Talk with friends in crystal-clear quality without opening another app.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                <Zap className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Lightning Fast</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Built with modern tech (React + Socket.IO + WebRTC) for instant drawing updates, 
                  real-time guessing, and zero lag.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                <Shield className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">100% Free & Private</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  No ads, no paywalls, no data harvesting. We don't require registration, 
                  and voice chat is peer-to-peer (not stored on servers).
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-pink-100 dark:bg-pink-900/30 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-pink-600 dark:text-pink-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Play Anywhere</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Fully responsive design works on desktop, tablet, and mobile. No download, 
                  no app install - just open the website and play!
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center">
                <Globe className="w-6 h-6 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Global Community</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Join thousands of players worldwide. Play with friends, family, classmates, 
                  or make new friends online!
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-12 h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Always Improving</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  We regularly add new features, optimize performance, and listen to player 
                  feedback to make skribl better every day.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Use Cases */}
        <section className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 dark:from-purple-900/30 dark:to-pink-900/30 rounded-2xl shadow-lg p-8 mb-8 border-2 border-purple-200 dark:border-purple-700">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
            Perfect For...
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-gray-900 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">🎉 Virtual Hangouts</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Replace boring video calls with fun drawing sessions. Perfect for remote teams, 
                long-distance friends, or online communities.
              </p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">👨‍👩‍👧‍👦 Family Game Night</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Kid-friendly fun that everyone can enjoy. Great for families spread across different cities!
              </p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">🎓 Classroom Activities</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Teachers use skribl for vocabulary practice, creative exercises, and virtual classroom bonding.
              </p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">💼 Team Building</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Remote teams love skribl for virtual ice breakers, team bonding, and casual Friday fun!
              </p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">🎮 Gaming Sessions</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Take a break from competitive games and enjoy casual fun with your gaming group.
              </p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">💑 Date Night</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Couples in long-distance relationships find skribl a fun, interactive way to spend time together!
              </p>
            </div>
          </div>
        </section>

        {/* Tech Stack (Optional - can remove if too technical) */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
            Built With Modern Technology
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            skribl is built using cutting-edge web technologies to deliver the best possible experience:
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="text-2xl mb-2">⚛️</div>
              <div className="font-semibold text-sm text-gray-900 dark:text-white">React</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">UI Framework</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="text-2xl mb-2">🔌</div>
              <div className="font-semibold text-sm text-gray-900 dark:text-white">Socket.IO</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Real-time Sync</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="text-2xl mb-2">🎙️</div>
              <div className="font-semibold text-sm text-gray-900 dark:text-white">WebRTC</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Voice Chat</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="text-2xl mb-2">🎨</div>
              <div className="font-semibold text-sm text-gray-900 dark:text-white">Fabric.js</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Canvas Drawing</div>
            </div>
          </div>
        </section>

        {/* Stats (You can update these with real data) */}
        <section className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 dark:from-blue-900/30 dark:to-purple-900/30 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 text-center">
            skribl by the Numbers
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-purple-600 dark:text-purple-400 mb-2">15K+</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Happy Players</div>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-pink-600 dark:text-pink-400 mb-2">100K+</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Games Played</div>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-blue-600 dark:text-blue-400 mb-2">1M+</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Drawings Created</div>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-green-600 dark:text-green-400 mb-2">50+</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Countries</div>
            </div>
          </div>
        </section>

        {/* Our Values */}
        <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Our Values</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-purple-600 dark:text-purple-400 mb-1">🎮 Gaming Should Be Free</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                We believe fun shouldn't cost money. skribl is and always will be 100% free - no ads, no premium tiers, no hidden costs.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-purple-600 dark:text-purple-400 mb-1">🤝 Community First</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                We listen to our players and build features they actually want. Your feedback shapes skribl's future.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-purple-600 dark:text-purple-400 mb-1">🔒 Privacy Matters</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                No registration required. No data selling. Your privacy is non-negotiable.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-purple-600 dark:text-purple-400 mb-1">🌍 Accessible to All</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                skribl works on any device, any browser, anywhere in the world. No barriers to entry.
              </p>
            </div>
          </div>
        </section>

        {/* Call to Action */}
        <div className="text-center">
          <Link 
            to="/"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold px-8 py-4 rounded-full shadow-lg transform hover:scale-105 transition-all"
          >
            <span>Join the Fun - Play Now!</span>
            <Heart className="w-5 h-5" />
          </Link>
          <p className="mt-4 text-gray-600 dark:text-gray-400">
            Free Forever • No Download • No Registration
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
            <Link to="/how-to-play" className="hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
              How to Play
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default About;
