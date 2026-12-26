import { useCallback, useEffect, useMemo, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { GitHubProvider } from './context/GitHubContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { AppActionsContext, type AppActions } from './context/AppActionsContext';
import { ConnectDialog } from './components/ConnectDialog';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LogoMark } from './components/Logo';
import { SearchDialog } from './components/SearchDialog';
import { BookmarksPage } from './pages/BookmarksPage';
import { BrowsePage } from './pages/BrowsePage';
import { ChapterFormPage } from './pages/ChapterFormPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ReaderPage } from './pages/ReaderPage';
import { SeriesFormPage } from './pages/SeriesFormPage';
import { SeriesPage } from './pages/SeriesPage';
import { StudioPage } from './pages/StudioPage';

function BootScreen() {
  return (
    <div className="boot-screen" role="status" aria-live="polite">
      <div className="boot-mark">
        <LogoMark size={44} />
      </div>
      <p className="eyebrow">Panel</p>
      <h1>Opening the library…</h1>
      <div className="boot-progress" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="boot-screen">
      <div className="boot-mark is-error">
        <AlertTriangle size={26} aria-hidden="true" />
      </div>
      <p className="eyebrow">Library unavailable</p>
      <h1>We could not open the shelf.</h1>
      <p className="boot-message">{message}</p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        <RotateCw size={16} aria-hidden="true" /> Try again
      </button>
    </div>
  );
}

function AppShell() {
  const { library, loading, error, reload } = useLibrary();
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const openConnect = useCallback(() => setConnectOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const closeConnect = useCallback(() => setConnectOpen(false), []);

  const actions = useMemo<AppActions>(() => ({ openSearch, openConnect }), [openSearch, openConnect]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  if (loading) return <BootScreen />;
  if (error || !library) {
    return (
      <ErrorScreen
        message={error || 'The library file could not be loaded.'}
        onRetry={() => void reload()}
      />
    );
  }

  const isReader = location.pathname.startsWith('/read/');

  if (isReader) {
    return (
      <AppActionsContext.Provider value={actions}>
        <Routes>
          <Route path="/read/:seriesId/:chapterId" element={<ReaderPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <SearchDialog open={searchOpen} onClose={closeSearch} />
        <ConnectDialog open={connectOpen} onClose={closeConnect} />
      </AppActionsContext.Provider>
    );
  }

  return (
    <AppActionsContext.Provider value={actions}>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/bookmarks" element={<BookmarksPage />} />
            <Route path="/series/:seriesId" element={<SeriesPage />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/studio/new" element={<SeriesFormPage />} />
            <Route path="/studio/series/:seriesId/edit" element={<SeriesFormPage />} />
            <Route path="/studio/series/:seriesId/chapter" element={<ChapterFormPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <Footer />
      </div>
      <SearchDialog open={searchOpen} onClose={closeSearch} />
      <ConnectDialog open={connectOpen} onClose={closeConnect} />
    </AppActionsContext.Provider>
  );
}


export default function App() {
  return (
    <HashRouter>
      <LibraryProvider>
        <GitHubProvider>
          <AppShell />
        </GitHubProvider>
      </LibraryProvider>
    </HashRouter>
  );
}
