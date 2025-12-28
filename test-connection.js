const io = require('socket.io-client');

const SERVER_URL = 'https://skrible-server-621851199274.us-central1.run.app';

console.log('🔌 Testing connection to:', SERVER_URL);

const socket = io(SERVER_URL, {
  transports: ['polling', 'websocket'], // Try polling first
  reconnection: true,
  reconnectionAttempts: 3,
  timeout: 10000,
});

socket.on('connect', () => {
  console.log('✅ Connected successfully!');
  console.log('Socket ID:', socket.id);
  socket.disconnect();
  process.exit(0);
});

socket.on('connect_error', (error) => {
  console.error('❌ Connection error:', error.message);
  console.error('Full error:', error);
});

socket.on('error', (error) => {
  console.error('❌ Socket error:', error);
});

setTimeout(() => {
  console.log('❌ Connection timeout after 15 seconds');
  socket.disconnect();
  process.exit(1);
}, 15000);

