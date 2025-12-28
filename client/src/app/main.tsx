import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { RoomProvider } from '../context/RoomContext.tsx';
import { VoiceProvider } from '../context/VoiceContext.tsx';
import App from './App.tsx';
import Leaderboard from '../features/game/Leaderboard.tsx';
import '../index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <RoomProvider>
        <VoiceProvider>
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
          </Routes>
        </VoiceProvider>
      </RoomProvider>
    </BrowserRouter>
  </StrictMode>,
);
