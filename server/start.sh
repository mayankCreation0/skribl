#!/bin/bash

# SyncDrawGuess Server Startup Script
# This script starts the server with proper configuration for development or production

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}================================${NC}"
echo -e "${GREEN}  SyncDrawGuess Server Startup ${NC}"
echo -e "${GREEN}================================${NC}"

# Check if .env exists, if not copy from .env.example
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  .env file not found. Creating from .env.example...${NC}"
    if [ -f .env.example ]; then
        cp .env.example .env
        echo -e "${GREEN}✓ Created .env file${NC}"
    else
        echo -e "${RED}✗ .env.example not found!${NC}"
        exit 1
    fi
fi

# Load environment variables
source .env

# Check if Redis is running
echo -e "\n${YELLOW}Checking Redis connection...${NC}"
if command -v redis-cli &> /dev/null; then
    if redis-cli -h localhost -p 6379 ping > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Redis is running${NC}"
    else
        echo -e "${YELLOW}⚠️  Redis is not running. Starting with Docker...${NC}"
        docker-compose up -d redis
        sleep 3
    fi
else
    echo -e "${YELLOW}⚠️  redis-cli not found. Starting Redis with Docker...${NC}"
    docker-compose up -d redis
    sleep 3
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}✗ Node.js version 18 or higher is required${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Node.js version: $(node -v)${NC}"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "\n${YELLOW}Installing dependencies...${NC}"
    yarn install
    echo -e "${GREEN}✓ Dependencies installed${NC}"
fi

# Create logs directory if it doesn't exist
mkdir -p logs

# Start the server
echo -e "\n${GREEN}Starting server on port ${PORT:-8000}...${NC}"
echo -e "${GREEN}Environment: ${NODE_ENV:-development}${NC}"
echo -e "${GREEN}================================${NC}\n"

if [ "$NODE_ENV" = "production" ]; then
    # Production mode
    if [ ! -d "dist" ]; then
        echo -e "${YELLOW}Building application...${NC}"
        yarn build
    fi
    node dist/src/server.js
else
    # Development mode with hot reload
    yarn dev
fi

