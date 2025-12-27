# Multi-stage build optimized for Cloud Run
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies using npm (more reliable for CI/CD)
RUN npm ci --only=production=false

# Build the application
FROM base AS builder
WORKDIR /app

# Copy dependencies and source
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build TypeScript
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app

# Set environment to production
ENV NODE_ENV=production

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 serveruser

# Copy built application
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/words ./words
COPY --from=builder /app/package*.json ./

# Install only production dependencies
RUN npm ci --only=production && \
    npm cache clean --force

# Create logs directory
RUN mkdir -p logs && chown -R serveruser:nodejs logs

# Switch to non-root user
USER serveruser

# Cloud Run uses PORT environment variable
ENV PORT=8000
EXPOSE 8000

# Health check (Cloud Run has its own health checks, but keep for local testing)
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:8000/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1) })"

# Start the application
CMD ["node", "dist/src/server.js"]

