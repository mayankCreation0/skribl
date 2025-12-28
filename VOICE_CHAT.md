# Voice Chat Implementation

## Overview
This implementation adds peer-to-peer (P2P) voice chat to the Skrible game using WebRTC technology. Players can enable their microphone to talk to each other in real-time during gameplay.

## Architecture

### Technology Stack
- **WebRTC** - Peer-to-peer audio streaming
- **simple-peer** - WebRTC wrapper library for easier implementation
- **Socket.IO** - Signaling server for WebRTC handshake
- **React Context** - State management for voice features

### How It Works

1. **Initialization**: When a player joins a room, the voice service initializes with the socket connection
2. **Microphone Access**: User clicks the mic button → Browser requests microphone permission
3. **Joining Voice**: Once granted, the player joins voice chat and notifies other players via Socket.IO
4. **WebRTC Handshake**: Peer connections are established using the offer/answer/ICE candidate exchange pattern
5. **Audio Streaming**: Audio streams directly between peers (no server relay)
6. **Visual Indicators**: Green mic icons show which players are in voice chat

## File Structure

### Client Files
```
client/src/
├── services/
│   └── voiceService.ts          # Core WebRTC logic
├── context/
│   └── VoiceContext.tsx         # React state management
├── features/
│   └── voice/
│       ├── VoiceControls.tsx    # Microphone toggle button
│       └── VoiceIndicator.tsx   # Shows who's in voice
└── types/
    └── index.ts                 # Voice-related types
```

### Server Files
```
server/src/
├── socket/
│   └── socketHandlers.ts        # Voice signaling handlers
└── types/
    └── index.ts                 # Voice event types
```

## Socket Events

### VOICE_SIGNAL
Relays WebRTC signals (offer/answer/ICE candidates) between peers
- Sent by: Client
- Received by: Specific peer via server relay

### VOICE_USER_JOINED
Notifies room when a user enables their microphone
- Sent by: Client enabling voice
- Received by: All other room members

### VOICE_USER_LEFT
Notifies room when a user disables their microphone
- Sent by: Client disabling voice
- Received by: All other room members

## Features Implemented

✅ Microphone toggle button (floating bottom-right)
✅ Peer-to-peer audio streaming
✅ Visual indicators showing who's in voice
✅ Microphone permission handling
✅ Auto cleanup on disconnect
✅ Echo cancellation & noise suppression
✅ Works on both mobile and desktop
✅ Real-time connection management

## Browser Compatibility

- ✅ Chrome/Edge (full support)
- ✅ Firefox (full support)
- ✅ Safari (iOS 11+, works with limitations)
- ⚠️ Mobile browsers require HTTPS in production

## Usage

### For Users
1. Join a game room
2. Click the microphone button (bottom-right corner)
3. Grant microphone permission when prompted
4. Green mic icon appears next to your name in player list
5. Talk with other players who have voice enabled
6. Click mic button again to leave voice chat

### For Developers

#### Enable voice in a component
```typescript
import { useVoice } from '../context/VoiceContext'

const MyComponent = () => {
  const { isMicEnabled, toggleMicrophone } = useVoice()
  
  return (
    <button onClick={toggleMicrophone}>
      {isMicEnabled ? 'Disable Mic' : 'Enable Mic'}
    </button>
  )
}
```

#### Check if user is in voice
```typescript
import { useVoice } from '../context/VoiceContext'

const MyComponent = () => {
  const { activeVoiceUsers } = useVoice()
  
  const isUserInVoice = activeVoiceUsers.has(playerId)
  // ...
}
```

## Technical Details

### WebRTC Configuration
- **STUN servers**: Google STUN servers for NAT traversal
- **Audio constraints**:
  - Echo cancellation: enabled
  - Noise suppression: enabled
  - Auto gain control: enabled

### Peer Connection Flow
1. User A enables mic → broadcasts VOICE_USER_JOINED
2. User B receives event → creates peer connection as receiver
3. User A creates peer connection as initiator → sends offer
4. User B receives offer → sends answer
5. Both exchange ICE candidates
6. Connection established → audio flows

### Cleanup
- Peer connections destroyed on disconnect
- Audio elements removed from DOM
- MediaStream tracks stopped
- Socket listeners cleaned up

## Known Limitations

1. **Scalability**: P2P architecture works best for 2-8 players. Beyond that, consider implementing an SFU (Selective Forwarding Unit)
2. **Bandwidth**: Each user sends audio to all other users individually
3. **Firewall/NAT**: Some strict firewalls may block P2P connections (STUN helps but not 100% guaranteed)
4. **Mobile**: iOS requires user interaction to start audio playback

## Future Enhancements

Possible improvements for later:
- 🎯 Push-to-talk mode (hold spacebar)
- 🎯 Voice activity detection (visual indicator when speaking)
- 🎯 Volume controls for individual players
- 🎯 Audio device selection dropdown
- 🎯 Spatial audio (3D positioning)
- 🎯 Server-side recording
- 🎯 SFU implementation for larger rooms

## Troubleshooting

### Voice not working?
1. Check browser permissions (Settings → Privacy → Microphone)
2. Ensure HTTPS in production (required for getUserMedia)
3. Check browser console for WebRTC errors
4. Verify firewall doesn't block UDP traffic

### Poor audio quality?
1. Check internet connection
2. Reduce number of active voice users
3. Close bandwidth-heavy applications
4. Try different STUN/TURN servers

### Echo or feedback?
1. Use headphones
2. Reduce speaker volume
3. Enable browser echo cancellation

## Testing

To test locally:
1. Start the server: `cd server && npm run dev`
2. Start the client: `cd client && npm run dev`
3. Open two browser windows
4. Join the same room
5. Enable microphone in both windows
6. Speak and verify audio is heard in other window

Note: Test in incognito/private mode to avoid caching issues.

