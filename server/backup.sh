#!/bin/bash

# Redis Backup Utility for SyncDrawGuess
# This script creates backups of Redis data and room states

set -e

# Configuration
BACKUP_DIR="./backups"
REDIS_HOST="${REDIS_HOST:-localhost}"
REDIS_PORT="${REDIS_PORT:-6379}"
REDIS_PASSWORD="${REDIS_PASSWORD:-}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="redis_backup_${TIMESTAMP}.rdb"
RETENTION_DAYS=7

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Redis Backup Utility${NC}"
echo -e "${GREEN}========================================${NC}"

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Check if Redis is running
echo -e "\n${YELLOW}Checking Redis connection...${NC}"
if command -v redis-cli &> /dev/null; then
    if redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Redis is running${NC}"
    else
        echo -e "${RED}✗ Redis is not running${NC}"
        exit 1
    fi
else
    echo -e "${RED}✗ redis-cli not found${NC}"
    exit 1
fi

# Trigger Redis save
echo -e "\n${YELLOW}Triggering Redis BGSAVE...${NC}"
redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" BGSAVE

# Wait for save to complete
echo -e "${YELLOW}Waiting for save to complete...${NC}"
sleep 2

while [ "$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" LASTSAVE)" = "$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" LASTSAVE)" ]; do
    sleep 1
done

echo -e "${GREEN}✓ Redis save completed${NC}"

# Find Redis dump file
REDIS_DUMP_PATH=$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" CONFIG GET dir | tail -1)/dump.rdb

if [ -f "$REDIS_DUMP_PATH" ]; then
    echo -e "\n${YELLOW}Copying dump file...${NC}"
    cp "$REDIS_DUMP_PATH" "$BACKUP_DIR/$BACKUP_FILE"
    echo -e "${GREEN}✓ Backup created: $BACKUP_DIR/$BACKUP_FILE${NC}"
    
    # Get file size
    SIZE=$(du -h "$BACKUP_DIR/$BACKUP_FILE" | cut -f1)
    echo -e "${GREEN}  Size: $SIZE${NC}"
else
    echo -e "${RED}✗ Redis dump file not found${NC}"
    exit 1
fi

# Export room data as JSON
echo -e "\n${YELLOW}Exporting room data...${NC}"
ROOM_BACKUP_FILE="$BACKUP_DIR/rooms_${TIMESTAMP}.json"

# Use redis-cli to export all room keys
redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" --scan --pattern "room:*" | while read -r key; do
    echo "$key: $(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" GET "$key")" >> "$ROOM_BACKUP_FILE"
done

if [ -f "$ROOM_BACKUP_FILE" ]; then
    echo -e "${GREEN}✓ Room data exported: $ROOM_BACKUP_FILE${NC}"
else
    echo -e "${YELLOW}⚠ No room data to export${NC}"
fi

# Compress backups
echo -e "\n${YELLOW}Compressing backups...${NC}"
ARCHIVE_NAME="backup_${TIMESTAMP}.tar.gz"
tar -czf "$BACKUP_DIR/$ARCHIVE_NAME" -C "$BACKUP_DIR" "$BACKUP_FILE" "rooms_${TIMESTAMP}.json" 2>/dev/null || true

if [ -f "$BACKUP_DIR/$ARCHIVE_NAME" ]; then
    echo -e "${GREEN}✓ Archive created: $BACKUP_DIR/$ARCHIVE_NAME${NC}"
    
    # Remove uncompressed files
    rm -f "$BACKUP_DIR/$BACKUP_FILE"
    rm -f "$ROOM_BACKUP_FILE"
fi

# Clean up old backups
echo -e "\n${YELLOW}Cleaning up old backups (older than ${RETENTION_DAYS} days)...${NC}"
DELETED=$(find "$BACKUP_DIR" -name "backup_*.tar.gz" -type f -mtime +$RETENTION_DAYS -delete -print | wc -l)
echo -e "${GREEN}✓ Deleted $DELETED old backup(s)${NC}"

# Show backup summary
echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}  Backup Summary${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "Timestamp: ${TIMESTAMP}"
echo -e "Location: ${BACKUP_DIR}"
echo -e "Archive: ${ARCHIVE_NAME}"
echo -e "\nRecent backups:"
ls -lh "$BACKUP_DIR"/*.tar.gz | tail -5

echo -e "\n${GREEN}✓ Backup completed successfully!${NC}"

