# 🎨 SyncDrawGuess Server - Production-Grade Multiplayer Game

<div align="center">

[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green)](https://nodejs.org/)
[![Redis](https://img.shields.io/badge/Redis-7-red)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Docker-Ready-blue)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-ISC-yellow)](LICENSE)

**A production-ready, feature-rich multiplayer drawing and guessing game server that surpasses [skribbl.io](https://skribbl.io)**

🚀 **Now with automated CI/CD deployment to Google Cloud Run!** See [QUICKSTART.md](./QUICKSTART.md)

[Features](#features) • [Quick Start](#quick-start) • [Documentation](#documentation) • [Architecture](#architecture) • [Deployment](#deployment)

</div>

---

## 🌟 Features

### Core Gameplay
- ✨ **Real-time multiplayer** with WebSocket support
- 🎨 **Advanced drawing tools** with undo/redo functionality
- 🌍 **10+ languages** supported (English, Spanish, French, German, Italian, Dutch, Portuguese, Russian, Turkish, Chinese)
- 👥 **Up to 20 players** per room (configurable)
- 🎯 **Custom words** support
- 💡 **Smart hints** system
- 🏆 **Dynamic scoring** based on guess time

### Production-Ready Features

#### Security & Anti-Abuse
- 🛡️ **Advanced anti-cheat** detection
  - Drawing pattern analysis
  - Suspicious behavior tracking
  - Bot detection
  - IP banning system
- 🚦 **Multi-layer rate limiting**
  - Global rate limiting
  - Per-feature limits (drawing, guessing, room joins)
  - Socket-level throttling
- 🔒 **Input validation** with Zod
- 🧹 **Profanity filtering**
- 🔐 **Helmet.js** security headers
- ✅ **CORS** protection

#### Performance & Reliability
- ⚡ **Dual-layer caching** (Memory + Redis)
- 🔄 **Player reconnection** support (5-minute window)
- 💾 **Redis** for fast data storage
- 🎯 **Circuit breakers** for external services
- ⚖️ **Graceful shutdown** handling
- 🔁 **Automatic retry** mechanisms
- 📊 **Connection pooling**

#### Monitoring & Observability
- 📈 **Prometheus metrics** integration
- 🏥 **Health checks** (liveness, readiness, detailed)
- 📊 **Real-time statistics**
- 🪵 **Structured logging** with Winston
- 🎯 **Event loop** monitoring
- 💾 **Memory usage** tracking
- 🔍 **Request tracing**

#### DevOps & Deployment
- 🐳 **Docker & Docker Compose** ready
- 🚀 **Multi-stage builds** for optimization
- 🔄 **CI/CD pipeline** with GitHub Actions
- 📦 **Automated backups** and restore
- 🔐 **Environment-based** configuration
- 📝 **Comprehensive logging**
- 🏃 **Hot reload** in development

#### Admin Features
- 🎛️ **Admin API** with authentication
- 📊 **Server statistics** dashboard
- 👥 **Room management** (view, close)
- 🚫 **IP ban management**
- 📢 **Server-wide broadcasts**
- 🧹 **Cache management**
- 📈 **Anti-cheat monitoring**

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+ 
- Redis 7+ (or Docker)
- Yarn or npm

### Development Setup

```bash
# Clone the repository
git clone <repository-url>
cd SyncDrawGuess/server

# Install dependencies
yarn install

# Copy environment file
cp .env.example .env

# Start Redis (with Docker)
docker-compose up -d redis

# Start development server
yarn dev
```

The server will start on `http://localhost:8000`

### Docker Setup (Recommended for Production)

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f server

# Stop services
docker-compose down
```

### Available Services

- **Server**: `http://localhost:8000`
- **Redis**: `localhost:6379`
- **Redis Commander** (dev): `http://localhost:8081`
- **Prometheus** (monitoring): `http://localhost:9090`
- **Grafana** (monitoring): `http://localhost:3001`

---

## 📚 Documentation

- **[Quick Deployment Guide](./QUICKSTART.md)** - Deploy to Cloud Run in 5 minutes
- **[Full Deployment Documentation](./DEPLOYMENT.md)** - Complete CI/CD setup and troubleshooting
- **[API Documentation](./API_DOCUMENTATION.md)** - Complete API reference
- **[Environment Variables](#environment-variables)** - Configuration options
- **[Architecture](#architecture)** - System design

---

## 🚀 Deployment

### Cloud Run (Automated)

We provide a complete CI/CD pipeline for Google Cloud Run:

1. **[QUICKSTART.md](./QUICKSTART.md)** - Get deployed in 5 minutes
2. **[DEPLOYMENT.md](./DEPLOYMENT.md)** - Detailed setup and troubleshooting

**Features:**
- ✅ Automated testing on every PR
- ✅ Automated deployment on push to main
- ✅ Docker image building via GitHub Actions
- ✅ Health checks and rollback support
- ✅ Zero-downtime deployments
- ✅ Auto-scaling from 0 to 10 instances

### Manual Deployment

See [Docker Setup](#docker-setup-recommended-for-production) for self-hosted deployment.

---

## 🏗️ Architecture

### Technology Stack

```
┌─────────────────────────────────────┐
│         Client Applications         │
│    (Web, Mobile, Desktop)           │
└────────────┬────────────────────────┘
             │ WebSocket (Socket.IO)
             │ HTTP/REST
┌────────────▼────────────────────────┐
│       Express + Socket.IO           │
│  ┌─────────────────────────────┐   │
│  │  Rate Limiting & Validation │   │
│  │  Anti-Cheat Detection       │   │
│  │  Session Management         │   │
│  └─────────────────────────────┘   │
└────────────┬────────────────────────┘
             │
    ┌────────┴────────┐
    │                 │
┌───▼────┐      ┌────▼─────┐
│ Redis  │      │  Memory  │
│ Cache  │      │  Cache   │
└────────┘      └──────────┘
```

### Key Components

- **Express Server**: HTTP endpoints, middleware, admin API
- **Socket.IO**: Real-time bidirectional communication
- **Redis**: Session storage, room data, caching, reconnection data
- **Winston**: Structured logging
- **Zod**: Runtime type validation
- **Docker**: Containerization and orchestration

### Data Flow

```
Player Action → Socket.IO → Validation → Anti-Cheat → 
Game Logic → Redis Update → Broadcast → All Players
```

---

## ⚙️ Environment Variables

```bash
# Server Configuration
NODE_ENV=development          # development | production | test
PORT=8000                     # Server port

# Redis Configuration
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=              # Optional: Redis password
REDIS_DB=0                   # Redis database number

# CORS Configuration
CLIENT_URL=http://localhost:5173
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000

# Security Settings
RATE_LIMIT_WINDOW_MS=60000          # Rate limit window (1 minute)
RATE_LIMIT_MAX_REQUESTS=100         # Max requests per window
MAX_PLAYERS_PER_ROOM=20             # Maximum players per room
MAX_CUSTOM_WORDS=100                # Maximum custom words
MAX_WORD_LENGTH=50                  # Maximum word length

# Game Settings
ROOM_TTL_SECONDS=3600               # Room expiration (1 hour)
MAX_NAME_LENGTH=20                  # Maximum player name length
MIN_NAME_LENGTH=1                   # Minimum player name length

# Monitoring
SENTRY_DSN=                         # Optional: Sentry error tracking
LOG_LEVEL=info                      # error | warn | info | debug

# Admin API
ADMIN_API_KEY=your-secret-key       # API key for admin endpoints
```

---

## 🧪 Testing

```bash
# Run all tests
yarn test

# Run tests in watch mode
yarn test:watch

# Run integration tests only
yarn test:integration

# Generate coverage report
yarn test --coverage
```

### Test Coverage

- ✅ Unit tests for validation
- ✅ Unit tests for anti-cheat
- ✅ Integration tests for admin API
- ✅ Socket.IO event testing
- 🎯 Target: 70%+ code coverage

---

## 🛠️ Scripts

```bash
# Development
yarn dev                    # Start development server with hot reload
yarn build                  # Build for production
yarn start                  # Start production server

# Testing
yarn test                   # Run tests
yarn test:watch            # Watch mode
yarn test:integration      # Integration tests only

# Code Quality
yarn lint                   # Run ESLint
yarn format                 # Format with Prettier

# Backup & Restore
./start.sh                  # Start server with checks
./backup.sh                 # Create Redis backup
./restore.sh <backup>       # Restore from backup
```

---

## 📊 Monitoring

### Health Checks

- **Liveness**: `GET /health/live` - Is the server alive?
- **Readiness**: `GET /health/ready` - Is the server ready to accept traffic?
- **Detailed**: `GET /health` - Comprehensive health status

### Metrics

Access Prometheus metrics at `/metrics` or JSON format at `/api/metrics`

**Key Metrics:**
- HTTP requests (total, by method, by status)
- Active rooms, players, games
- Game events (starts, ends, guesses, draws)
- Error rates by type
- Rate limit hits
- Anti-cheat detections

### Logging

Structured logs are written to:
- `logs/combined.log` - All logs
- `logs/error.log` - Error logs only
- `logs/exceptions.log` - Uncaught exceptions
- `logs/rejections.log` - Unhandled promise rejections

---

## 🔒 Security Best Practices

1. **Always use HTTPS** in production
2. **Set strong ADMIN_API_KEY**
3. **Configure Redis password** for production
4. **Keep dependencies updated**: `yarn upgrade-interactive`
5. **Monitor logs** for suspicious activity
6. **Enable Sentry** for error tracking
7. **Use Docker secrets** for sensitive data
8. **Implement backup strategy**
9. **Regular security audits**: `yarn audit`
10. **Rate limit tuning** based on traffic

---

## 🚀 Deployment

### Docker Production Deployment

```bash
# Build and start
docker-compose -f docker-compose.yml up -d

# View logs
docker-compose logs -f server

# Scale if needed
docker-compose up -d --scale server=3

# Update
git pull
docker-compose build
docker-compose up -d
```

### Manual Deployment

```bash
# Build
yarn build

# Set production environment
export NODE_ENV=production

# Start with PM2 (recommended)
pm2 start dist/src/server.js --name syncdrawguess

# Or with node
node dist/src/server.js
```

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📝 License

ISC License - see LICENSE file for details

---

## 🎯 Roadmap

- [ ] WebRTC voice chat
- [ ] Spectator mode
- [ ] Tournaments and ranked matches
- [ ] Achievement system
- [ ] Replay functionality
- [ ] Mobile app (React Native)
- [ ] More game modes
- [ ] AI-powered moderation

---

## 🙏 Acknowledgments

- Inspired by [skribbl.io](https://skribbl.io)
- Built with amazing open-source tools
- Thanks to all contributors

---

<div align="center">

**Made with ❤️ by the SyncDrawGuess Team**

[Report Bug](https://github.com/yourusername/syncdrawguess/issues) • [Request Feature](https://github.com/yourusername/syncdrawguess/issues)

</div>

