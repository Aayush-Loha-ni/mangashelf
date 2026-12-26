import { useMemo, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, BookOpen } from 'lucide-react';
import { usePersistentState } from '../hooks/usePersistentState';
import { useLibrary } from '../context/LibraryContext';
import { Cover } from '../components/Cover';
import { EmptyState } from '../components/EmptyState';
import { SeriesCard } from '../components/SeriesCard';
import { SectionHead } from '../components/SectionHead';
import { chapterLabel, typeColor } from '../lib/format';
import type { Chapter, ProgressMap, Series } from '../types';

interface ContinueItem {
  series: Series;
  chapter: Chapter;
  percent: number;
  updatedAt: string;
}

export function BookmarksPage() {
  const { library } = useLibrary();
  const [bookmarks] = usePersistentState<string[]>('panel:bookmarks', []);
  const [progress] = usePersistentState<ProgressMap>('panel:progress', {});

  const data = useMemo(() => {
    if (!library) return { saved: [], continueItems: [] };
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
    return { saved, continueItems };
  }, [library, bookmarks, progress]);

  if (!library) return null;
  const { saved, continueItems } = data;
  const isEmpty = saved.length === 0 && continueItems.length === 0;

  return (
    <>
      <section className="page-head container">
        <p className="eyebrow">Your shelf</p>
        <h1>Stories you want to keep.</h1>
        <p className="page-lede">
          Saved series and reading progress live in this browser only. No account needed.
        </p>
      </section>

      <div className="container bookmarks-page">
        {isEmpty ? (
          <EmptyState
            icon={<Bookmark size={28} aria-hidden="true" />}
            title="Your shelf is empty."
            text="Tap Save to shelf on any series, or start reading. Your bookmarks and progress will show up here."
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

            {saved.length > 0 && (
              <section className="shelf-section">
                <SectionHead
                  eyebrow="Saved series"
                  title={`${saved.length} on your shelf.`}
                  actionLabel="Add more"
                  actionTo="/browse"
                />
                <div className="series-grid">
                  {saved.map((series) => (
                    <SeriesCard key={series.id} series={series} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
