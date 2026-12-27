import { Link } from 'react-router-dom';
import { ArrowUpRight, Github } from 'lucide-react';
import { useGitHub } from '../context/GitHubContext';
import { KoFiButton } from './KoFiButton';
import { Logo } from './Logo';

export function Footer() {
  const { config, repoUrl } = useGitHub();
  const hasRepo = Boolean(config.owner && config.repo);

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Logo />
          <p className="footer-tagline">Fan-made comics, panel by panel.</p>
          <p className="footer-note">
            A home for original manga, manhwa, manhua and comics. Only upload work you made or have
            permission to share.
          </p>
          <KoFiButton className="footer-kofi" />
        </div>

        <div className="footer-col">
          <h3>Read</h3>
          <Link to="/">Home</Link>
          <Link to="/browse">Browse all stories</Link>
          <Link to="/bookmarks">Your shelf</Link>
        </div>

        <div className="footer-col">
          <h3>Create</h3>
          <Link to="/studio">Creator Studio</Link>
          <Link to="/studio/new">Publish a new series</Link>
          <Link to="/browse?type=Manhwa">Read manhwa</Link>
        </div>

        <div className="footer-col footer-github">
          <h3>Built on GitHub</h3>
          <p>
            Pages are stored in a GitHub repository and served by GitHub Pages. No database, no
            separate server.
          </p>
          {hasRepo && (
            <a href={repoUrl} target="_blank" rel="noreferrer" className="footer-repo-link">
              <Github size={16} aria-hidden="true" />
              {config.owner}/{config.repo}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© 2026 MangaShelf. Stories belong to their creators.</span>
        <span className="footer-bottom-note">Made for fan-made stories.</span>
      </div>
    </footer>
  );
}
