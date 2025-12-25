#!/bin/bash

# Redis Restore Utility for SyncDrawGuess
# This script restores Redis data from backup

set -e

# Configuration
BACKUP_DIR="./backups"
REDIS_HOST="${REDIS_HOST:-localhost}"
REDIS_PORT="${REDIS_PORT:-6379}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0;33m'

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Redis Restore Utility${NC}"
echo -e "${GREEN}========================================${NC}"

# Check if backup file is provided
if [ -z "$1" ]; then
    echo -e "${YELLOW}Available backups:${NC}"
    ls -lh "$BACKUP_DIR"/*.tar.gz 2>/dev/null || echo "No backups found"
    echo -e "\n${YELLOW}Usage: $0 <backup_file>${NC}"
    echo -e "Example: $0 backup_20240101_120000.tar.gz"
    exit 1
fi

BACKUP_FILE="$1"
BACKUP_PATH="$BACKUP_DIR/$BACKUP_FILE"

# Check if backup exists
if [ ! -f "$BACKUP_PATH" ]; then
    echo -e "${RED}✗ Backup file not found: $BACKUP_PATH${NC}"
    exit 1
fi

echo -e "\n${YELLOW}Backup file: $BACKUP_PATH${NC}"
echo -e "${YELLOW}Size: $(du -h "$BACKUP_PATH" | cut -f1)${NC}"

# Confirm restore
echo -e "\n${RED}WARNING: This will overwrite current Redis data!${NC}"
read -p "Are you sure you want to continue? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo -e "${YELLOW}Restore cancelled${NC}"
    exit 0
fi

# Extract backup
echo -e "\n${YELLOW}Extracting backup...${NC}"
TEMP_DIR=$(mktemp -d)
tar -xzf "$BACKUP_PATH" -C "$TEMP_DIR"
echo -e "${GREEN}✓ Backup extracted${NC}"

# Stop Redis (if using systemd)
echo -e "\n${YELLOW}Stopping Redis...${NC}"
if command -v systemctl &> /dev/null; then
    sudo systemctl stop redis 2>/dev/null || true
elif command -v brew &> /dev/null; then
    brew services stop redis 2>/dev/null || true
else
    redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" SHUTDOWN NOSAVE 2>/dev/null || true
fi

sleep 2
echo -e "${GREEN}✓ Redis stopped${NC}"

# Find Redis data directory
REDIS_DIR=$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" CONFIG GET dir 2>/dev/null | tail -1 || echo "/var/lib/redis")

# Restore dump file
echo -e "\n${YELLOW}Restoring dump file...${NC}"
RDB_FILE=$(find "$TEMP_DIR" -name "*.rdb" | head -1)

if [ -f "$RDB_FILE" ]; then
    cp "$RDB_FILE" "$REDIS_DIR/dump.rdb"
    echo -e "${GREEN}✓ Dump file restored${NC}"
else
    echo -e "${RED}✗ No RDB file found in backup${NC}"
    rm -rf "$TEMP_DIR"
    exit 1
fi

# Start Redis
echo -e "\n${YELLOW}Starting Redis...${NC}"
if command -v systemctl &> /dev/null; then
    sudo systemctl start redis
elif command -v brew &> /dev/null; then
    brew services start redis
else
    redis-server --daemonize yes
fi

sleep 2

# Check if Redis is running
if redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Redis started${NC}"
else
    echo -e "${RED}✗ Failed to start Redis${NC}"
    exit 1
fi

# Verify restore
KEYS_COUNT=$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" DBSIZE | cut -d' ' -f2)
echo -e "\n${GREEN}✓ Restore completed successfully!${NC}"
echo -e "${GREEN}  Total keys restored: $KEYS_COUNT${NC}"

# Clean up
rm -rf "$TEMP_DIR"

echo -e "\n${GREEN}========================================${NC}"

