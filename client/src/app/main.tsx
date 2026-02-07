import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { RoomProvider } from '../context/RoomContext.tsx';
import { VoiceProvider } from '../context/VoiceContext.tsx';
import App from './App.tsx';
import Leaderboard from '../features/game/Leaderboard.tsx';
import MusicPlayer from '../features/test/MusicPlayer.tsx';
import AddWords from '../features/room/AddWords.tsx';
import HowToPlay from '../pages/HowToPlay.tsx';
import FAQ from '../pages/FAQ.tsx';
import About from '../pages/About.tsx';
import '../index.css';

// Enhanced service worker registration for PWA - Optimized for performance
// Register asynchronously to avoid blocking initial render
if ('serviceWorker' in navigator) {
  // Use requestIdleCallback for non-critical registration, fallback to immediate async
  const registerSW = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then(registration => {
        // Only log in development to avoid console overhead
        if (import.meta.env.DEV) {
          console.log('✅ Service Worker registered successfully:', registration.scope);
        }
        
        // Listen for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            if (import.meta.env.DEV) {
              console.log('🔄 New Service Worker found, installing...');
            }
            
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                if (import.meta.env.DEV) {
                  console.log('✅ New Service Worker installed, update available');
                }
              }
            });
          }
        });
        
        // Check for updates periodically (reduced frequency for better performance)
        setInterval(() => {
          registration.update();
        }, 5 * 60000); // Every 5 minutes instead of 1 minute

        // Handle messages from service worker
        navigator.serviceWorker.addEventListener('message', (event) => {
          if (event.data && event.data.type === 'SW_UPDATED') {
            if (import.meta.env.DEV) {
              console.log('📢 Service Worker updated');
            }
          }
        });
      })
      .catch(error => {
        // Only warn in development
        if (import.meta.env.DEV) {
          console.warn('⚠️ Service Worker registration failed:', error);
        }
      });
  };

  // Register immediately but asynchronously (non-blocking)
  if ('requestIdleCallback' in window) {
    requestIdleCallback(registerSW, { timeout: 2000 });
  } else {
    // Fallback: use setTimeout with 0 delay for async execution
    setTimeout(registerSW, 0);
  }

  // Listen for SKIP_WAITING message
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      window.location.reload();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <RoomProvider>
        <VoiceProvider>
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/test/music" element={<MusicPlayer />} />
            <Route path="/add-words" element={<AddWords />} />
            <Route path="/how-to-play" element={<HowToPlay />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </VoiceProvider>
      </RoomProvider>
    </BrowserRouter>
  </StrictMode>,
);
