# 🎨 skribl - Multiplayer Drawing Game

<div align="center">

![skribl Logo](public/logo.png)

**Free Online Multiplayer Drawing & Guessing Game**

[Play Now](https://skribl.vercel.app) | [Report Bug](https://github.com/yourusername/skribl/issues) | [Request Feature](https://github.com/yourusername/skribl/issues)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-blue)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF)](https://vitejs.dev/)

</div>

---

## 📖 About

skribl is a fun, interactive multiplayer drawing and guessing game with integrated voice chat where players take turns drawing words while others try to guess what's being drawn. Talk with friends while you play, compete in real-time, earn points for correct guesses, and climb the leaderboard!

### ✨ Key Features

- 🎨 **Real-time Drawing Canvas** - Smooth, responsive drawing with multiple colors and tools
- 👥 **Multiplayer Support** - Play with 2-12 players simultaneously
- 🎤 **Voice Chat** - Talk with friends while playing using integrated WebRTC voice communication
- 💬 **Live Chat System** - Text chat with other players in real-time
- 🏆 **Scoring System** - Earn points for quick guesses and creative drawings
- 🎮 **Multiple Game Modes** - Public rooms, private rooms, custom words
- 📱 **Responsive Design** - Play on desktop, tablet, or mobile
- 🌙 **Dark Mode** - Easy on the eyes with theme switching
- 🔒 **Private Rooms** - Create password-protected games for friends
- 🎯 **Custom Word Lists** - Add your own words to make it more fun
- ⚡ **Fast & Lightweight** - Optimized for performance

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- A deployed backend server (see [server README](../server/README.md))

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/skribl.git

# Navigate to client directory
cd skribl/client

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:5173`

### Environment Setup

Create a `.env` file based on `.env.example`:

```env
VITE_SERVER_URL=http://localhost:8000
```

For production, set this to your deployed server URL.

## 🏗️ Building for Production

```bash
# Build the application
npm run build

# Preview the production build
npm run preview

# Clean build (removes cache)
npm run build:prod
```

The optimized production build will be in the `dist/` directory.

## 📦 Tech Stack

### Core

- **React 18.3** - UI library
- **TypeScript 5.5** - Type safety
- **Vite 5.4** - Build tool and dev server
- **Socket.io Client** - Real-time communication

### UI & Styling

- **Tailwind CSS** - Utility-first CSS framework
- **Radix UI** - Accessible component primitives
- **Framer Motion** - Smooth animations
- **Lucide React** - Beautiful icons

### Canvas & Drawing

- **Fabric.js** - Powerful canvas library for drawing

### State Management

- **Zustand** - Lightweight state management
- **React Context** - For shared state

## 📁 Project Structure

```
client/
├── public/              # Static assets
│   ├── logo.png        # App logo and favicon
│   ├── robots.txt      # SEO crawler instructions
│   ├── sitemap.xml     # SEO sitemap
│   └── manifest.json   # PWA manifest
├── src/
│   ├── app/            # Application setup
│   ├── components/     # Reusable components
│   ├── features/       # Feature-specific components
│   ├── hooks/          # Custom React hooks
│   ├── services/       # API and socket services
│   ├── store/          # State management
│   ├── types/          # TypeScript type definitions
│   └── utils/          # Utility functions
├── index.html          # HTML entry point (SEO optimized)
├── vite.config.ts      # Vite configuration
├── tsconfig.json       # TypeScript configuration
└── package.json        # Dependencies and scripts
```

## 🎯 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run tests |
| `npm run clean` | Clean build artifacts |
| `npm run build:prod` | Clean and build for production |

## 🌐 Deployment

### Deploy to Vercel (Recommended)

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.

**Quick Deploy:**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yourusername/skribl)

1. Click the button above
2. Set environment variable: `VITE_SERVER_URL`
3. Deploy!

### Other Platforms

- **Netlify**: Works out of the box with Vite
- **Cloudflare Pages**: Supports Vite builds
- **AWS Amplify**: Configure build settings
- **GitHub Pages**: Requires additional routing setup

## 🔍 SEO Optimization

This project is fully optimized for search engines:

- ✅ Comprehensive meta tags (Open Graph, Twitter Cards)
- ✅ JSON-LD structured data (VideoGame, WebApplication schemas)
- ✅ XML sitemap for search engines
- ✅ robots.txt for crawler instructions
- ✅ PWA manifest for app-like experience
- ✅ Semantic HTML5 structure
- ✅ Mobile-responsive design
- ✅ Fast loading times (<3s)
- ✅ Accessible components (WCAG compliant)

### Submit Your Site

After deployment, submit to search engines:

- [Google Search Console](https://search.google.com/search-console)
- [Bing Webmaster Tools](https://www.bing.com/webmasters)
- [Yandex Webmaster](https://webmaster.yandex.com)

## 🎨 Features in Detail

### Real-time Drawing

- Multiple brush sizes and colors
- Eraser tool
- Undo/Redo functionality
- Clear canvas option
- Smooth brush strokes with pressure sensitivity

### Game Mechanics

- Turn-based gameplay
- Timer for each round
- Point scoring based on guess speed
- Word difficulty levels (Easy, Medium, Hard)
- Custom word lists support
- Multiple language support

### Social Features

- **Voice Chat** - WebRTC-powered real-time voice communication
- Live text chat during gameplay
- Player avatars
- Real-time player list
- Connection status indicators
- Reconnection handling
- Kick player functionality (host)

## 🛠️ Configuration

### Vite Configuration

The `vite.config.ts` includes:

- Path aliasing (`@/` for `src/`)
- Code splitting for optimal bundle sizes
- Asset optimization and hashing
- Terser minification with console.log removal
- Production-ready build settings

### TypeScript Configuration

- Strict type checking enabled
- Path aliases configured
- Modern ES2020 target
- React JSX support

## 🐛 Troubleshooting

### Common Issues

**Build fails with TypeScript errors:**
```bash
# Check for errors
npm run lint

# Clean and rebuild
npm run build:prod
```

**WebSocket connection fails:**
- Verify `VITE_SERVER_URL` is set correctly
- Ensure server is running and accessible
- Check CORS settings on server

**Routing issues (404 on refresh):**
- Ensure your hosting platform supports SPA routing
- Check `vercel.json` for proper rewrite rules

## 📊 Performance

### Optimization Techniques

- ⚡ Lazy loading of routes
- 🎨 Code splitting by vendor
- 📦 Asset compression and caching
- 🗜️ Minification with Terser
- 💾 Efficient bundle sizes
- 🚀 CDN delivery

### Lighthouse Scores

Target scores:
- Performance: 90+
- Accessibility: 95+
- Best Practices: 95+
- SEO: 100

## 🔐 Security

Security features implemented:

- Content Security Policy headers
- XSS protection
- Clickjacking prevention
- MIME sniffing prevention
- HTTPS enforcement (via Vercel)
- Secure WebSocket connections (WSS)

## 🤝 Contributing

Contributions are welcome! Here's how:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](../LICENSE) file for details.

## 🙏 Acknowledgments

- [Skribbl.io](https://skribbl.io/) for inspiration
- [Radix UI](https://www.radix-ui.com/) for accessible components
- [Fabric.js](http://fabricjs.com/) for canvas functionality
- [Socket.io](https://socket.io/) for real-time communication

## 📞 Support

- 📧 Email: support@skribl.com
- 💬 Discord: [Join our community](https://discord.gg/skribl)
- 🐦 Twitter: [@skribleGame](https://twitter.com/skribleGame)
- 🐛 Issues: [GitHub Issues](https://github.com/yourusername/skribl/issues)

## 🗺️ Roadmap

- [x] Voice chat support ✅
- [ ] Mobile app (React Native)
- [ ] Tournament mode
- [ ] Leaderboards and achievements
- [ ] More drawing tools (shapes, fill)
- [ ] Replay system
- [ ] Spectator mode
- [ ] Custom themes
- [ ] Integration with Discord

---

<div align="center">

**Made with ❤️ by the skribl Team**

[⬆ back to top](#-skribl---multiplayer-drawing-game)

</div>
