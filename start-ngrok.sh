#!/bin/bash

echo "🚀 Starting both client and server tunnels via ngrok..."
echo ""
echo "Make sure both are running:"
echo "  ✓ Client: http://localhost:5173"
echo "  ✓ Server: http://localhost:8000"
echo ""

cd /Users/mayankraj/Documents/skrible

# Kill existing ngrok sessions first
pkill ngrok
sleep 2

# Start both tunnels
ngrok start --all --config=./ngrok.yml

# Note: This will show URLs for both:
# - client: Use this on Android
# - server: Use this in client/.env.local

