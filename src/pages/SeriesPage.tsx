import { useMemo, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  Clock,
  FileText,
  Layers,
  Plus,
  Settings2,
  Share2,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useGitHub } from '../context/GitHubContext';
import { usePersistentState } from '../hooks/usePersistentState';
import { Cover } from '../components/Cover';
import { EmptyState } from '../components/EmptyState';
import { SeriesCard } from '../components/SeriesCard';
import { SectionHead } from '../components/SectionHead';
import {
  assetUrl,
  chapterLabel,
  cx,
  formatDate,
  formatNumber,
  getAdjacentChapters,
  getRelatedSeries,
  isNewChapter,
  pluralize,
  readingMinutes,
  sortChaptersAsc,
  sortChaptersDesc,
  timeAgo,
  totalPages,
  typeColor,
} from '../lib/format';
import { SHELF_STATUSES, type ProgressMap, type ShelfStatus } from '../types';

export function SeriesPage() {
  const { seriesId } = useParams<{ seriesId: string }>();
  const { library } = useLibrary();
  const { isConnected } = useGitHub();
  const [bookmarks, setBookmarks] = usePersistentState<string[]>('panel:bookmarks', []);
  const [progressMap] = usePersistentState<ProgressMap>('panel:progress', {});
  const [shelfStatuses, setShelfStatuses] = usePersistentState<Record<string, ShelfStatus>>(
    'panel:shelf-status',
    {},
  );
  const [linkCopied, setLinkCopied] = useState(false);

  const series = useMemo(
    () => library?.series.find((item) => item.id === seriesId) || null,
    [library, seriesId],
  );

  const related = useMemo(
    () => (series && library ? getRelatedSeries(series, library, 4) : []),
    [series, library],
  );

  if (!series) {
    return (
      <div className="container not-found-page">
        <EmptyState
          icon={<BookOpen size={28} aria-hidden="true" />}
          title="That series is not on the shelf."
          text="It may have been removed from the library. Try a new search or browse everything."
          action={
            <Link to="/browse" className="btn btn-primary">
              Browse the library
            </Link>
          }
        />
      </div>
    );
  }

  const saved = bookmarks.includes(series.id);
  const progress = progressMap[series.id];
  const orderedAsc = sortChaptersAsc(series.chapters);
  const orderedDesc = sortChaptersDesc(series.chapters);
  const readChapter = progress
    ? series.chapters.find((chapter) => chapter.id === progress.chapterId) || null
    : null;
  const nextAfterRead = readChapter ? getAdjacentChapters(series, readChapter.id).next : null;

  let resumeChapter = orderedAsc[0] || null;
  let ctaLabel = 'Start reading';
  let startFresh = false;

  if (readChapter && progress) {
    if (progress.percent >= 95) {
      if (nextAfterRead) {
        resumeChapter = nextAfterRead;
        ctaLabel = 'Continue reading';
      } else {
        resumeChapter = readChapter;
        ctaLabel = 'Read again';
        startFresh = true;
      }
    } else {
      resumeChapter = readChapter;
      ctaLabel = 'Continue reading';
    }
  }

  const readerTo = resumeChapter
    ? `/read/${series.id}/${resumeChapter.id}${startFresh ? '?start=1' : ''}`
    : '';
  const resumeLabel = resumeChapter ? chapterLabel(resumeChapter) : '';
  const pages = totalPages(series);
  const typeStyle = { '--type-color': typeColor(series.type) } as CSSProperties;

  const shelfStatus = shelfStatuses[series.id] || null;

  const toggleBookmark = () => {
    if (saved) {
      setBookmarks((previous) => previous.filter((id) => id !== series.id));
      setShelfStatuses((previous) => {
        if (!(series.id in previous)) return previous;
        const next = { ...previous };
        delete next[series.id];
        return next;
      });
    } else {
      setBookmarks((previous) => [series.id, ...previous]);
    }
  };

  const setStatus = (status: ShelfStatus | null) => {
    setShelfStatuses((previous) => {
      const next = { ...previous };
      if (status) next[series.id] = status;
      else delete next[series.id];
      return next;
    });
    if (status) {
      setBookmarks((previous) =>
        previous.includes(series.id) ? previous : [series.id, ...previous],
      );
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/series/${series.id}`;
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      // Clipboard access can be blocked; fall back to a temporary text field.
      try {
        const field = document.createElement('textarea');
        field.value = url;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        copied = document.execCommand('copy');
        field.remove();
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  return (
    <article className="series-page">
      <div
        className="series-backdrop"
        style={{ backgroundImage: `url(${assetUrl(series.cover)})` }}
        aria-hidden="true"
      />

      <div className="container">
        <Link to="/browse" className="back-link series-back">
          <ArrowLeft size={15} aria-hidden="true" /> All stories
        </Link>
      </div>

      <header className="container series-hero" style={typeStyle}>
        <div className="series-cover-wrap">
          <Cover src={series.cover} alt={`${series.title} cover`} className="series-cover" eager />
        </div>

        <div className="series-info">
          <div className="series-badges">
            <span className="type-badge is-solid">{series.type}</span>
            <span className={cx('status-pill', `status-${series.status.toLowerCase()}`)}>
              <span className="status-dot" aria-hidden="true" /> {series.status}
            </span>
            {series.rating && (
              <span className={cx('rating-badge', `rating-${series.rating.toLowerCase()}`)}>
                {series.rating}
              </span>
            )}
            {series.year && <span className="series-badge-plain">{series.year}</span>}
            {series.language && <span className="series-badge-plain">{series.language}</span>}
          </div>

          <h1>{series.title}</h1>
          {series.altTitle && <p className="series-alt">{series.altTitle}</p>}

          <p className="series-byline">
            {series.author === series.artist ? (
              <>
                Story and art by <strong>{series.author}</strong>
              </>
            ) : (
              <>
                Story by <strong>{series.author}</strong> · Art by <strong>{series.artist}</strong>
              </>
            )}
          </p>

          {series.publishedBy && (
            <p className="series-publisher">
              Published by{' '}
              <Link
                to={`/browse?publisher=${encodeURIComponent(series.publishedBy)}`}
                title={`See all stories by @${series.publishedBy}`}
              >
                <strong>@{series.publishedBy}</strong>
              </Link>
            </p>
          )}

          <div className="series-genres">
            {series.genres.map((genre) => (
              <Link
                key={genre}
                to={`/browse?genre=${encodeURIComponent(genre)}`}
                className="chip"
              >
                {genre}
              </Link>
            ))}
          </div>

          <p className="series-desc">{series.description}</p>

          <div className="series-facts">
            <span>
              <Layers size={16} aria-hidden="true" /> {pluralize(series.chapters.length, 'chapter')}
            </span>
            <span>
              <FileText size={16} aria-hidden="true" /> {pluralize(pages, 'page')}
            </span>
            <span>
              <Clock size={16} aria-hidden="true" /> About {readingMinutes(series)} min
            </span>
          </div>

          <div className="series-actions">
            {resumeChapter ? (
              <Link to={readerTo} className="btn btn-primary btn-lg series-read-button">
                <BookOpen size={18} aria-hidden="true" />
                <span>
                  {ctaLabel}
                  <small>{resumeLabel}</small>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" disabled>
                <BookOpen size={18} aria-hidden="true" /> No chapters yet
              </button>
            )}
            <button
              type="button"
              className={cx('btn btn-ghost btn-lg bookmark-button', saved && 'is-saved')}
              onClick={toggleBookmark}
              aria-pressed={saved}
            >
              {saved ? (
                <BookmarkCheck size={18} aria-hidden="true" />
              ) : (
                <Bookmark size={18} aria-hidden="true" />
              )}
              {saved ? 'On your shelf' : 'Save to shelf'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-lg series-share"
              onClick={() => void handleShare()}
            >
              {linkCopied ? (
                <Check size={18} aria-hidden="true" />
              ) : (
                <Share2 size={18} aria-hidden="true" />
              )}
              {linkCopied ? 'Link copied' : 'Share'}
            </button>
          </div>

          <div className="shelf-status-row" role="group" aria-label="Reading status">
            <span className="shelf-status-label">Reading status</span>
            {SHELF_STATUSES.map((status) => {
              const active = shelfStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  className={cx('chip', 'shelf-chip', active && 'is-active')}
                  aria-pressed={active}
                  onClick={() => setStatus(active ? null : status)}
                >
                  {status}
                </button>
              );
            })}
          </div>

          <p className="series-updated">
            Updated {timeAgo(series.updatedAt)} · First published {formatDate(series.createdAt)}
          </p>
        </div>
      </header>

      <div className="container">
        <div className="series-body">
          <section className="chapter-panel" aria-labelledby="chapter-list-title">
            <div className="chapter-panel-head">
              <div>
                <p className="eyebrow">Chapter list</p>
                <h2 id="chapter-list-title">Read the story.</h2>
              </div>
              <span className="pill">
                {pluralize(series.chapters.length, 'chapter')} · newest first
              </span>
            </div>

            {orderedDesc.length > 0 ? (
              <ol className="chapter-list">
                {orderedDesc.map((chapter) => {
                  const isCurrent = progress?.chapterId === chapter.id;
                  return (
                    <li key={chapter.id}>
                      <Link
                        to={`/read/${series.id}/${chapter.id}`}
                        className={cx('chapter-row', isCurrent && 'is-current')}
                      >
                        <span className="chapter-num" aria-hidden="true">
                          {chapter.number === 0 ? '0' : formatNumber(chapter.number).padStart(2, '0')}
                        </span>
                        <span className="chapter-main">
                          <span className="chapter-title-row">
                            <span className="chapter-title">
                              {chapter.title || chapterLabel(chapter)}
                            </span>
                            {isNewChapter(chapter) && <span className="new-pill">New</span>}
                          </span>
                          <span className="chapter-meta">
                            {chapter.number === 0 ? 'Prologue' : `Chapter ${formatNumber(chapter.number)}`}
                            {' · '}
                            {pluralize(chapter.pages.length, 'page')}
                            {' · '}
                            {timeAgo(chapter.updatedAt || chapter.createdAt)}
                          </span>
                        </span>
                        {isCurrent && progress && (
                          <span className="reading-pill">Reading · {Math.round(progress.percent)}%</span>
                        )}
                        <span className="chapter-arrow" aria-hidden="true">
                          <ArrowRight size={18} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <EmptyState
                compact
                icon={<BookOpen size={24} aria-hidden="true" />}
                title="No chapters yet."
                text={
                  isConnected
                    ? 'This series is waiting for its first chapter. Open Creator Studio to add one.'
                    : 'This series is waiting for its first chapter. The creator can add one from Creator Studio.'
                }
                action={
                  isConnected ? (
                    <Link to={`/studio/series/${series.id}/chapter`} className="btn btn-primary">
                      <Plus size={16} aria-hidden="true" /> Add first chapter
                    </Link>
                  ) : undefined
                }
              />
            )}
          </section>

          <aside className="series-aside">
            <div className="detail-card">
              <h3>Story details</h3>
              <dl className="detail-list">
                <div>
                  <dt>Author</dt>
                  <dd>{series.author}</dd>
                </div>
                <div>
                  <dt>Artist</dt>
                  <dd>{series.artist}</dd>
                </div>
                {series.publishedBy && (
                  <div>
                    <dt>Publisher</dt>
                    <dd>
                      <Link to={`/browse?publisher=${encodeURIComponent(series.publishedBy)}`}>
                        @{series.publishedBy}
                      </Link>
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Format</dt>
                  <dd>{series.type}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{series.status}</dd>
                </div>
                {series.rating && (
                  <div>
                    <dt>Rating</dt>
                    <dd>{series.rating}</dd>
                  </div>
                )}
                {series.year && (
                  <div>
                    <dt>Year</dt>
                    <dd>{series.year}</dd>
                  </div>
                )}
                {series.language && (
                  <div>
                    <dt>Language</dt>
                    <dd>{series.language}</dd>
                  </div>
                )}
                <div>
                  <dt>Last update</dt>
                  <dd>{formatDate(series.updatedAt)}</dd>
                </div>
              </dl>
              <p className="detail-note">Fan-made work. Rights stay with the creator.</p>
            </div>

            {isConnected && (
              <div className="detail-card creator-mini">
                <h3>Creator tools</h3>
                <p>Update the details or add a new chapter from your studio.</p>
                <div className="creator-mini-actions">
                  <Link
                    to={`/studio/series/${series.id}/edit`}
                    className="btn btn-ghost btn-sm"
                  >
                    <Settings2 size={15} aria-hidden="true" /> Edit series
                  </Link>
                  <Link
                    to={`/studio/series/${series.id}/chapter`}
                    className="btn btn-primary btn-sm"
                  >
                    <Plus size={15} aria-hidden="true" /> Add chapter
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>

        {related.length > 0 && (
          <section className="related-section">
            <SectionHead
              eyebrow="More like this"
              title="If you liked this, try next."
              actionLabel="Browse all"
              actionTo={`/browse?type=${encodeURIComponent(series.type)}`}
            />
            <div className="series-grid">
              {related.map((item) => (
                <SeriesCard key={item.id} series={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
