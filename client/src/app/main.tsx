import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { RoomProvider } from '../context/RoomContext.tsx';
import App from './App.tsx';
import Leaderboard from '../features/game/Leaderboard.tsx';
import '../index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <RoomProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
        </Routes>
      </RoomProvider>
    </BrowserRouter>
  </StrictMode>,
);
