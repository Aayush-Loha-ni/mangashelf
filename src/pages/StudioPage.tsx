import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ExternalLink,
  FileText,
  Github,
  Layers,
  Library,
  PenLine,
  Plus,
  UploadCloud,
} from 'lucide-react';
import { useAppActions } from '../context/AppActionsContext';
import { useGitHub } from '../context/GitHubContext';
import { useLibrary } from '../context/LibraryContext';
import { Cover } from '../components/Cover';
import { EmptyState } from '../components/EmptyState';
import { StudioGate } from '../components/StudioGate';
import {
  cx,
  getLibraryTotals,
  pluralize,
  timeAgo,
  totalPages,
  typeColor,
} from '../lib/format';

export function StudioPage() {
  const { isConnected, config, repoUrl, publisher } = useGitHub();
  const { library } = useLibrary();
  const { openConnect } = useAppActions();

  if (!isConnected || !library) return <StudioGate />;

  const series = [...library.series].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const totals = getLibraryTotals(library);
  const formats = new Set(series.map((item) => item.type)).size;

  const stats = [
    {
      label: 'Stories',
      value: totals.series,
      hint: 'in the library',
      icon: <Library size={18} aria-hidden="true" />,
    },
    {
      label: 'Chapters',
      value: totals.chapters,
      hint: 'published across all series',
      icon: <BookOpen size={18} aria-hidden="true" />,
    },
    {
      label: 'Pages',
      value: totals.pages,
      hint: 'optimized and ready to read',
      icon: <FileText size={18} aria-hidden="true" />,
    },
    {
      label: 'Formats',
      value: `${formats} / 4`,
      hint: 'manga, manhwa, manhua, comics',
      icon: <Layers size={18} aria-hidden="true" />,
    },
  ];

  return (
    <>
      <header className="page-head container studio-head">
        <div>
          <p className="eyebrow">Creator Studio</p>
          <h1>Your studio.</h1>
          <p className="page-lede">
            Publish chapters without leaving the browser. Every upload becomes one clean commit in
            your GitHub repository.
          </p>
        </div>
        <div className="page-head-actions">
          <a href={repoUrl} target="_blank" rel="noreferrer" className="btn btn-ghost">
            <Github size={17} aria-hidden="true" /> View repo
          </a>
          <Link to="/studio/new" className="btn btn-primary">
            <Plus size={17} aria-hidden="true" /> New series
          </Link>
        </div>
      </header>

      <div className="container studio-dashboard">
        <div className="studio-status-bar">
          <span className="studio-status-copy">
            <span className="live-dot" aria-hidden="true" />
            Connected to{' '}
            <a href={repoUrl} target="_blank" rel="noreferrer">
              {config.owner}/{config.repo} <ExternalLink size={13} aria-hidden="true" />
            </a>
            <code>{config.branch}</code>
            {publisher && (
              <span className="studio-publisher">
                Publishing as <strong>@{publisher}</strong>
              </span>
            )}
          </span>
          <button type="button" className="text-link" onClick={openConnect}>
            Change connection
          </button>
        </div>

        <div className="studio-stats">
          {stats.map((stat) => (
            <div className="stat-card" key={stat.label}>
              <span className="stat-icon">{stat.icon}</span>
              <span className="stat-label">{stat.label}</span>
              <strong className="stat-value">{stat.value}</strong>
              <span className="stat-hint">{stat.hint}</span>
            </div>
          ))}
        </div>

        <div className="studio-list-head">
          <div>
            <p className="eyebrow">Your library</p>
            <h2>Manage your stories.</h2>
          </div>
          <span className="pill">{pluralize(series.length, 'series', 'series')}</span>
        </div>

        {series.length > 0 ? (
          <div className="studio-list">
            {series.map((item) => {
              const style = { '--type-color': typeColor(item.type) } as CSSProperties;
              return (
                <article className="studio-row" key={item.id} style={style}>
                  <Cover src={item.cover} alt={`${item.title} cover`} className="studio-row-cover" />
                  <div className="studio-row-main">
                    <div className="studio-row-title">
                      <h3>{item.title}</h3>
                      <span className="type-badge is-solid">{item.type}</span>
                      <span className={cx('status-pill', `status-${item.status.toLowerCase()}`)}>
                        <span className="status-dot" aria-hidden="true" /> {item.status}
                      </span>
                    </div>
                    <p className="studio-row-genres">
                      {item.genres.length > 0 ? item.genres.join(' · ') : 'No genres yet'}
                    </p>
                    <div className="studio-row-meta">
                      {item.publishedBy && <span>@{item.publishedBy}</span>}
                      <span>{pluralize(item.chapters.length, 'chapter')}</span>
                      <span>{pluralize(totalPages(item), 'page')}</span>
                      <span>Updated {timeAgo(item.updatedAt)}</span>
                    </div>
                  </div>
                  <div className="studio-row-actions">
                    <Link to={`/series/${item.id}`} className="btn btn-ghost btn-sm">
                      <ExternalLink size={15} aria-hidden="true" /> View
                    </Link>
                    <Link to={`/studio/series/${item.id}/edit`} className="btn btn-ghost btn-sm">
                      <PenLine size={15} aria-hidden="true" /> Edit
                    </Link>
                    <Link to={`/studio/series/${item.id}/chapter`} className="btn btn-primary btn-sm">
                      <Plus size={15} aria-hidden="true" /> Add chapter
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<UploadCloud size={28} aria-hidden="true" />}
            title="No stories yet."
            text="Publish your first series with a cover, details and a first chapter. Panel commits everything to your repo."
            action={
              <Link to="/studio/new" className="btn btn-primary btn-lg">
                <Plus size={17} aria-hidden="true" /> New series
              </Link>
            }
          />
        )}

        <div className="studio-tip">
          <span className="studio-tip-icon">
            <UploadCloud size={20} aria-hidden="true" />
          </span>
          <div>
            <strong>How uploads work</strong>
            <p>
              Images are converted to WebP and compressed in your browser before upload. Covers cap at
              720 × 1080 and pages at 1600 × 8000. GIFs stay animated up to 10 MB. Every publish is one
              commit to <code>{config.branch}</code>, and GitHub Pages rebuilds the site in about a
              minute.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
