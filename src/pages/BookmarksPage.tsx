import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, BookOpen, History } from 'lucide-react';
import { usePersistentState } from '../hooks/usePersistentState';
import { useLibrary } from '../context/LibraryContext';
import { Cover } from '../components/Cover';
import { EmptyState } from '../components/EmptyState';
import { SeriesCard } from '../components/SeriesCard';
import { SectionHead } from '../components/SectionHead';
import { chapterLabel, cx, timeAgo, typeColor } from '../lib/format';
import {
  SHELF_STATUSES,
  type Chapter,
  type ProgressMap,
  type ReadingHistoryEntry,
  type Series,
  type ShelfStatus,
} from '../types';

interface ContinueItem {
  series: Series;
  chapter: Chapter;
  percent: number;
  updatedAt: string;
}

interface HistoryItem {
  series: Series;
  chapter: Chapter;
  readAt: string;
}

type StatusFilter = 'All' | ShelfStatus;

export function BookmarksPage() {
  const { library } = useLibrary();
  const [bookmarks] = usePersistentState<string[]>('panel:bookmarks', []);
  const [progress] = usePersistentState<ProgressMap>('panel:progress', {});
  const [statuses] = usePersistentState<Record<string, ShelfStatus>>('panel:shelf-status', {});
  const [history] = usePersistentState<ReadingHistoryEntry[]>('panel:history', []);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  const data = useMemo(() => {
    if (!library) return { saved: [], continueItems: [], historyItems: [] };
    const saved = bookmarks
      .map((id) => library.series.find((series) => series.id === id))
      .filter((series): series is Series => Boolean(series));

    const continueItems: ContinueItem[] = [];
    for (const [seriesId, entry] of Object.entries(progress)) {
      const series = library.series.find((item) => item.id === seriesId);
      const chapter = series?.chapters.find((item) => item.id === entry.chapterId);
      if (!series || !chapter) continue;
      continueItems.push({ series, chapter, percent: entry.percent, updatedAt: entry.updatedAt });
    }
    continueItems.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const historyItems: HistoryItem[] = [];
    for (const entry of history) {
      const series = library.series.find((item) => item.id === entry.seriesId);
      const chapter = series?.chapters.find((item) => item.id === entry.chapterId);
      if (!series || !chapter) continue;
      historyItems.push({ series, chapter, readAt: entry.readAt });
    }

    return { saved, continueItems, historyItems: historyItems.slice(0, 8) };
  }, [library, bookmarks, progress, history]);

  if (!library) return null;
  const { saved, continueItems, historyItems } = data;
  const isEmpty = saved.length === 0 && continueItems.length === 0 && historyItems.length === 0;

  const statusOptions: StatusFilter[] = ['All', ...SHELF_STATUSES];
  const countFor = (option: StatusFilter) =>
    option === 'All' ? saved.length : saved.filter((series) => statuses[series.id] === option).length;
  const visibleSaved =
    statusFilter === 'All' ? saved : saved.filter((series) => statuses[series.id] === statusFilter);

  return (
    <>
      <section className="page-head container">
        <p className="eyebrow">Your shelf</p>
        <h1>Stories you want to keep.</h1>
        <p className="page-lede">
          Saved series, reading statuses, history and progress live in this browser only. No account
          needed.
        </p>
      </section>

      <div className="container bookmarks-page">
        {isEmpty ? (
          <EmptyState
            icon={<Bookmark size={28} aria-hidden="true" />}
            title="Your shelf is empty."
            text="Tap Save to shelf on any series, set a reading status, or start reading. Your bookmarks, statuses, history and progress will show up here."
            action={
              <Link to="/browse" className="btn btn-primary btn-lg">
                Find a story <ArrowRight size={17} aria-hidden="true" />
              </Link>
            }
          />
        ) : (
          <>
            {continueItems.length > 0 && (
              <section className="shelf-section">
                <SectionHead eyebrow="In progress" title="Keep going." />
                <div className="shelf-list">
                  {continueItems.map(({ series, chapter, percent }) => (
                    <Link
                      key={series.id}
                      to={`/read/${series.id}/${chapter.id}`}
                      className="shelf-row"
                      style={{ '--type-color': typeColor(series.type) } as CSSProperties}
                    >
                      <Cover src={series.cover} alt={`${series.title} cover`} className="shelf-cover" />
                      <div className="shelf-row-info">
                        <span className="type-label">
                          {series.type} · {series.status}
                        </span>
                        <h3>{series.title}</h3>
                        <p>
                          {chapterLabel(chapter)}
                          {chapter.title ? ` · ${chapter.title}` : ''}
                        </p>
                        <div className="shelf-progress">
                          <div className="continue-bar" aria-hidden="true">
                            <span style={{ width: `${Math.max(4, Math.min(100, percent))}%` }} />
                          </div>
                          <span>{Math.round(percent)}%</span>
                        </div>
                      </div>
                      <span className="btn btn-ghost shelf-action">
                        <BookOpen size={16} aria-hidden="true" /> Continue
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {historyItems.length > 0 && (
              <section className="shelf-section">
                <SectionHead eyebrow="Reading history" title="Recently opened." />
                <div className="history-list">
                  {historyItems.map(({ series, chapter, readAt }) => (
                    <Link
                      key={`${series.id}-${chapter.id}`}
                      to={`/read/${series.id}/${chapter.id}`}
                      className="history-row"
                      style={{ '--type-color': typeColor(series.type) } as CSSProperties}
                    >
                      <Cover src={series.cover} alt="" className="history-cover" />
                      <span className="history-info">
                        <span className="type-label">{series.type}</span>
                        <strong>{series.title}</strong>
                        <span className="history-chapter">
                          {chapterLabel(chapter)}
                          {chapter.title ? ` · ${chapter.title}` : ''}
                        </span>
                      </span>
                      <span className="history-time">
                        <History size={13} aria-hidden="true" /> {timeAgo(readAt)}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {saved.length > 0 && (
              <section className="shelf-section">
                <SectionHead
                  eyebrow="Saved series"
                  title={`${saved.length} on your shelf.`}
                  actionLabel="Add more"
                  actionTo="/browse"
                />
                <div className="tab-ribbon shelf-tabs" role="group" aria-label="Filter saved series by reading status">
                  {statusOptions.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={cx('tab-button', statusFilter === option && 'is-active')}
                      aria-pressed={statusFilter === option}
                      onClick={() => setStatusFilter(option)}
                    >
                      {option} ({countFor(option)})
                    </button>
                  ))}
                </div>
                {visibleSaved.length > 0 ? (
                  <div className="series-grid">
                    {visibleSaved.map((series) => (
                      <SeriesCard key={series.id} series={series} statusLabel={statuses[series.id]} />
                    ))}
                  </div>
                ) : (
                  <p className="inline-empty">
                    No saved series with this status yet. Open a series and pick a reading status to
                    group it here.
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
