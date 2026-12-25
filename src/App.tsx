import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { ConnectModal } from './components/layout/ConnectModal';
import { ToastContainer } from './components/common/ToastContainer';
import { HomePage } from './pages/HomePage';
import { PlayHubPage } from './pages/PlayHubPage';
import { BotsPage } from './pages/BotsPage';
import { BotGamePage } from './pages/BotGamePage';
import { FriendRoomPage } from './pages/FriendRoomPage';
import { LocalGamePage } from './pages/LocalGamePage';
import { ReviewPage } from './pages/ReviewPage';
import { AnalysisPage } from './pages/AnalysisPage';
import { PuzzlesPage } from './pages/PuzzlesPage';
import { LearnPage } from './pages/LearnPage';
import { ProfilePage } from './pages/ProfilePage';
import { ArchivePage } from './pages/ArchivePage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-primary)] text-[var(--text-primary)]">
          <Sidebar />
          <main className="flex-1 min-w-0 overflow-x-hidden">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/play" element={<PlayHubPage />} />
              <Route path="/play/local" element={<LocalGamePage />} />
              <Route path="/play/bot/:botId" element={<BotGamePage />} />
              <Route path="/play/friend/:roomId" element={<FriendRoomPage />} />
              <Route path="/bots" element={<BotsPage />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/analysis" element={<AnalysisPage />} />
              <Route path="/puzzles" element={<PuzzlesPage />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/archive" element={<ArchivePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </main>
        </div>
        <ConnectModal />
        <ToastContainer />
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
