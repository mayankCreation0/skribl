#!/bin/bash

echo "🚀 Starting both client and server tunnels via Cloudflared..."
echo ""
echo "Make sure both are running:"
echo "  ✓ Client: http://localhost:5173"
echo "  ✓ Server: http://localhost:8000"
echo ""

# Get the actual script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Kill existing cloudflared sessions first
pkill cloudflared
sleep 2

# Create a temporary file to store the URLs
SERVER_LOG="/tmp/cloudflared-server.log"
CLIENT_LOG="/tmp/cloudflared-client.log"

# Clear previous logs
> "$SERVER_LOG"
> "$CLIENT_LOG"

echo "Starting tunnels..."
echo ""

# Start server tunnel in background (use 127.0.0.1 instead of localhost to force IPv4)
cloudflared tunnel --url http://127.0.0.1:8000 > "$SERVER_LOG" 2>&1 &
SERVER_PID=$!

# Start client tunnel in background
cloudflared tunnel --url http://127.0.0.1:5173 > "$CLIENT_LOG" 2>&1 &
CLIENT_PID=$!

# Wait for URLs to be generated
echo "⏳ Waiting for tunnel URLs..."
sleep 8

# Extract and display URLs
echo ""
echo "=========================================="
echo "✅ Tunnels are running!"
echo "=========================================="
echo ""

if [ -f "$SERVER_LOG" ]; then
    SERVER_URL=$(grep -o 'https://[^[:space:]]*\.trycloudflare\.com' "$SERVER_LOG" | head -1)
    if [ -n "$SERVER_URL" ]; then
        echo "🖥️  SERVER: $SERVER_URL"
        echo "   → Use this URL in client/.env.local"
        echo ""
        
        # Automatically update client .env.local
        echo "VITE_SERVER_URL=$SERVER_URL" > "$SCRIPT_DIR/client/.env.local"
        echo "✅ Updated client/.env.local with server URL"
        echo ""
    fi
fi

if [ -f "$CLIENT_LOG" ]; then
    CLIENT_URL=$(grep -o 'https://[^[:space:]]*\.trycloudflare\.com' "$CLIENT_LOG" | head -1)
    if [ -n "$CLIENT_URL" ]; then
        echo "📱 CLIENT: $CLIENT_URL"
        echo "   → Use this URL on your Android device"
        echo ""
    fi
fi

echo "=========================================="
echo ""

# Save URLs to a file for easy access
URLS_FILE="$SCRIPT_DIR/tunnel-urls.txt"
echo "=== CLOUDFLARE TUNNEL URLS ===" > "$URLS_FILE"
echo "Generated: $(date)" >> "$URLS_FILE"
echo "" >> "$URLS_FILE"
echo "📱 CLIENT (Frontend): $CLIENT_URL" >> "$URLS_FILE"
echo "🖥️  SERVER (Backend):  $SERVER_URL" >> "$URLS_FILE"
echo "" >> "$URLS_FILE"
echo "✅ URLs saved to: tunnel-urls.txt" >> "$URLS_FILE"

echo "💡 Tips:"
echo "   - Restart your client dev server to use the new URL"
echo "   - Press Ctrl+C to stop all tunnels"
echo "   - URLs saved to: tunnel-urls.txt"
echo ""
echo "📋 Process IDs:"
echo "   Server tunnel: $SERVER_PID"
echo "   Client tunnel: $CLIENT_PID"
echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                    🌐 YOUR TUNNEL URLS 🌐                      ║"
echo "╠════════════════════════════════════════════════════════════════╣"
echo "║                                                                ║"
echo "║  📱 FRONTEND (Open this in your browser):                     ║"
printf "║  %-62s║\n" "$CLIENT_URL"
echo "║                                                                ║"
echo "║  🖥️  BACKEND (Already configured):                            ║"
printf "║  %-62s║\n" "$SERVER_URL"
echo "║                                                                ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Keep script running and show logs
trap "echo ''; echo 'Stopping tunnels...'; kill $SERVER_PID $CLIENT_PID 2>/dev/null; exit" SIGINT SIGTERM

# Follow the logs
echo "📝 Tunnel logs (Ctrl+C to stop):"
echo "=========================================="
tail -f "$SERVER_LOG" "$CLIENT_LOG" &
TAIL_PID=$!

# Wait for background processes
wait $SERVER_PID $CLIENT_PID

# Cleanup
kill $TAIL_PID 2>/dev/null

