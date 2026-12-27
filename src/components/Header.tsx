import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Bookmark,
  Compass,
  Home,
  Menu,
  Moon,
  Search,
  Sun,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAppActions } from '../context/AppActionsContext';
import { cx } from '../lib/format';
import { KoFiButton } from './KoFiButton';
import { Logo } from './Logo';

type Theme = 'dark' | 'light';

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('panel:theme', theme);
  } catch {
    // Theme just will not persist if storage is blocked.
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f1e9' : '#0c0d0f');
}

export function Header() {
  const { openSearch } = useAppActions();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(currentTheme);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      openSearch();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openSearch]);

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  const navClass = ({ isActive }: { isActive: boolean }) => cx('nav-link', isActive && 'is-active');

  return (
    <header className={cx('site-header', scrolled && 'is-scrolled', mobileOpen && 'menu-open')}>
      <div className="container header-inner">
        <Logo />

        <nav className="desktop-nav" aria-label="Main navigation">
          <NavLink to="/" end className={navClass}>
            Home
          </NavLink>
          <NavLink to="/browse" className={navClass}>
            Browse
          </NavLink>
          <NavLink to="/bookmarks" className={navClass}>
            Bookmarks
          </NavLink>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="search-trigger"
            onClick={openSearch}
            aria-label="Search the library"
          >
            <Search size={17} aria-hidden="true" />
            <span>Search</span>
            <kbd>/</kbd>
          </button>
          <KoFiButton className="header-kofi" />
          <button
            type="button"
            className="icon-button desktop-theme"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <NavLink to="/studio" className="btn btn-primary btn-sm header-studio">
            <Upload size={15} aria-hidden="true" />
            <span>Studio</span>
          </NavLink>
          <button
            type="button"
            className="icon-button mobile-menu-button"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
          >
            {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-panel" id="mobile-navigation">
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <NavLink to="/" end className={navClass} onClick={() => setMobileOpen(false)}>
              <Home size={18} aria-hidden="true" /> Home
            </NavLink>
            <NavLink to="/browse" className={navClass} onClick={() => setMobileOpen(false)}>
              <Compass size={18} aria-hidden="true" /> Browse
            </NavLink>
            <NavLink to="/bookmarks" className={navClass} onClick={() => setMobileOpen(false)}>
              <Bookmark size={18} aria-hidden="true" /> Bookmarks
            </NavLink>
            <NavLink to="/studio" className={navClass} onClick={() => setMobileOpen(false)}>
              <UploadCloud size={18} aria-hidden="true" /> Creator Studio
            </NavLink>
          </nav>
          <div className="mobile-panel-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setMobileOpen(false);
                openSearch();
              }}
            >
              <Search size={17} aria-hidden="true" /> Search the library
            </button>
            <button type="button" className="btn btn-ghost" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            <KoFiButton className="mobile-kofi" />
          </div>
        </div>
      )}
    </header>
  );
}
