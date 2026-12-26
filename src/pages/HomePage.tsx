import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  GitCommitHorizontal,
  Upload,
  UploadCloud,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePersistentState } from '../hooks/usePersistentState';
import { Cover } from '../components/Cover';
import { SectionHead } from '../components/SectionHead';
import { SeriesCard } from '../components/SeriesCard';
import { TypeGlyph } from '../components/TypeGlyph';
import {
  assetUrl,
  chapterLabel,
  cx,
  getLatestChapters,
  getLibraryTotals,
  pluralize,
  sortChaptersDesc,
  TYPE_META,
  typeColor,
} from '../lib/format';
import { SERIES_TYPES, type Chapter, type ProgressMap, type Series, type SeriesType } from '../types';

type UpdateTab = 'All' | SeriesType;

interface ContinueItem {
  series: Series;
  chapter: Chapter;
  percent: number;
  updatedAt: string;
}

const TICKER_WORDS = ['Manga', 'Manhwa', 'Manhua', 'Comics', 'Fan-made', 'Free to read'];

export function HomePage() {
  const { library } = useLibrary();
  const [progress] = usePersistentState<ProgressMap>('panel:progress', {});
  const [tab, setTab] = useState<UpdateTab>('All');

  const data = useMemo(() => {
    if (!library) return null;
    const totals = getLibraryTotals(library);
    const latest = getLatestChapters(library);
    const picks = [...library.series].sort(
      (a, b) =>
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        b.updatedAt.localeCompare(a.updatedAt),
    );
    const featured = picks[0] || null;
    const featuredChapter = featured ? sortChaptersDesc(featured.chapters)[0] || null : null;

    const continueItems: ContinueItem[] = [];
    for (const [seriesId, entry] of Object.entries(progress)) {
      const series = library.series.find((item) => item.id === seriesId);
      const chapter = series?.chapters.find((item) => item.id === entry.chapterId);
      if (!series || !chapter) continue;
      continueItems.push({ series, chapter, percent: entry.percent, updatedAt: entry.updatedAt });
    }
    continueItems.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const typeCounts = SERIES_TYPES.map((type) => ({
      type,
      count: library.series.filter((series) => series.type === type).length,
    }));

    return {
      totals,
      latest,
      picks,
      featured,
      featuredChapter,
      continueItems: continueItems.slice(0, 3),
      typeCounts,
    };
  }, [library, progress]);

  if (!library || !data) return null;
  const { totals, latest, picks, featured, featuredChapter, continueItems, typeCounts } = data;

  if (!featured) {
    return (
      <div className="container">
        <section className="hero hero-empty">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-dot" /> A fresh shelf
            </p>
            <h1>
              Small crews.
              <br />
              <span className="hero-accent">Big worlds.</span>
            </h1>
            <p className="hero-lede">
              This library is empty for now. Open Creator Studio and publish the first fan-made story
              straight from your GitHub repository.
            </p>
            <div className="hero-actions">
              <Link to="/studio" className="btn btn-primary btn-lg">
                <UploadCloud size={18} aria-hidden="true" /> Publish the first story
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const leftPoster = picks[1];
  const rightPoster = picks[2];
  const sidePicks = picks.slice(1, 3);
  const tabs: UpdateTab[] = ['All', ...SERIES_TYPES];
  const updates = latest.filter(({ series }) => tab === 'All' || series.type === tab).slice(0, 8);
  const proofCovers = picks.slice(0, 3);

  return (
    <>
      <section className="container hero">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">
            <span className="eyebrow-dot" /> Fan-made comics · Free to read
          </p>
          <h1>
            Small crews.
            <br />
            <span className="hero-accent">Big worlds.</span>
          </h1>
          <p className="hero-lede">
            Original manga, manhwa, manhua and comics from independent creators. Read free, or publish
            your own straight from GitHub.
          </p>
          <div className="hero-actions">
            <Link to="/browse" className="btn btn-primary btn-lg">
              Start reading <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/studio" className="btn btn-ghost btn-lg">
              <Upload size={17} aria-hidden="true" /> Publish your work
            </Link>
          </div>
          <div className="hero-proof">
            <div className="proof-stack" aria-hidden="true">
              {proofCovers.map((series) => (
                <Cover key={series.id} src={series.cover} alt="" className="proof-cover" />
              ))}
            </div>
            <p>
              <strong>{pluralize(totals.series, 'original story', 'original stories')}</strong>
              <span>
                {pluralize(totals.chapters, 'chapter')} · 4 formats · 100% fan-made
              </span>
            </p>
          </div>
        </div>

        <div className="hero-stage">
          <div className="hero-stage-glow" aria-hidden="true" />
          <span className="hero-grid-mark" aria-hidden="true">
            EST. 2026
          </span>

          {leftPoster && (
            <Link
              to={`/series/${leftPoster.id}`}
              className="hero-poster poster-left"
              style={{ '--type-color': typeColor(leftPoster.type) } as CSSProperties}
              aria-label={`${leftPoster.title}, ${leftPoster.type}`}
            >
              <Cover src={leftPoster.cover} alt={`${leftPoster.title} cover`} />
            </Link>
          )}
          {rightPoster && (
            <Link
              to={`/series/${rightPoster.id}`}
              className="hero-poster poster-right"
              style={{ '--type-color': typeColor(rightPoster.type) } as CSSProperties}
              aria-label={`${rightPoster.title}, ${rightPoster.type}`}
            >
              <Cover src={rightPoster.cover} alt={`${rightPoster.title} cover`} />
            </Link>
          )}

          <Link
            to={`/series/${featured.id}`}
            className="hero-poster poster-main"
            style={{ '--type-color': typeColor(featured.type) } as CSSProperties}
          >
            <Cover src={featured.cover} alt={`${featured.title} cover`} eager />
            <span className="poster-tag">
              <span>{featured.type}</span>
              <strong>{featured.title}</strong>
            </span>
          </Link>

          {featuredChapter && (
            <Link to={`/series/${featured.id}`} className="hero-chip">
              <span className="hero-chip-icon">
                <BookOpen size={16} aria-hidden="true" />
              </span>
              <span className="hero-chip-copy">
                <small>Latest chapter</small>
                <strong>{featuredChapter.title || chapterLabel(featuredChapter)}</strong>
              </span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          )}

          <span className="hero-sticker" aria-hidden="true">
            Made by fans
            <br />
            for fans
          </span>
        </div>
      </section>

      <div className="format-ticker" aria-hidden="true">
        <div className="format-ticker-track">
          {[0, 1].map((group) => (
            <div className="format-ticker-group" key={group}>
              {TICKER_WORDS.map((word) => (
                <span key={word}>
                  {word}
                  <i>✦</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {continueItems.length > 0 && (
        <section className="container section">
          <SectionHead
            eyebrow="Your shelf"
            title="Pick up where you left off."
            actionLabel="View shelf"
            actionTo="/bookmarks"
          />
          <div className="continue-grid">
            {continueItems.map(({ series, chapter, percent }) => (
              <Link
                key={series.id}
                to={`/read/${series.id}/${chapter.id}`}
                className="continue-card"
                style={{ '--type-color': typeColor(series.type) } as CSSProperties}
              >
                <Cover src={series.cover} alt="" className="continue-cover" />
                <div className="continue-info">
                  <span className="continue-type">{series.type}</span>
                  <h3>{series.title}</h3>
                  <p>
                    {chapterLabel(chapter)}
                    {chapter.title ? ` · ${chapter.title}` : ''}
                  </p>
                  <div className="continue-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(4, Math.min(100, percent))}%` }} />
                  </div>
                  <small>{Math.round(percent)}% read</small>
                </div>
                <span className="continue-arrow">
                  <ArrowRight size={18} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container section picks-section">
        <SectionHead
          eyebrow="Editor's picks"
          title="Start here."
          actionLabel={`Browse all ${totals.series}`}
          actionTo="/browse"
        />
        <div className={cx('picks-grid', sidePicks.length === 0 && 'is-single')}>
          <Link
            to={`/series/${featured.id}`}
            className="pick-feature"
            style={{ '--type-color': typeColor(featured.type) } as CSSProperties}
          >
            <div
              className="pick-feature-backdrop"
              style={{ backgroundImage: `url(${assetUrl(featured.cover)})` }}
              aria-hidden="true"
            />
            <div className="pick-feature-cover">
              <Cover src={featured.cover} alt={`${featured.title} cover`} />
              <span className="type-badge is-solid">{featured.type}</span>
            </div>
            <div className="pick-feature-copy">
              <p className="eyebrow">Featured story</p>
              <h3>{featured.title}</h3>
              <p className="pick-feature-desc">{featured.description}</p>
              <div className="chip-row">
                {featured.genres.slice(0, 3).map((genre) => (
                  <span className="chip chip-static" key={genre}>
                    {genre}
                  </span>
                ))}
              </div>
              <span className="pick-feature-cta">
                Read now <ArrowUpRight size={18} aria-hidden="true" />
              </span>
            </div>
          </Link>

          {sidePicks.length > 0 && (
            <div className="picks-side">
              {sidePicks.map((series, index) => (
                <Link
                  key={series.id}
                  to={`/series/${series.id}`}
                  className="pick-row"
                  style={{ '--type-color': typeColor(series.type) } as CSSProperties}
                >
                  <span className="pick-row-number" aria-hidden="true">
                    {String(index + 2).padStart(2, '0')}
                  </span>
                  <Cover src={series.cover} alt={`${series.title} cover`} className="pick-row-cover" />
                  <span className="pick-row-copy">
                    <span className="type-label">
                      {series.type} · {series.status}
                    </span>
                    <h3>{series.title}</h3>
                    <span>
                      {series.genres.slice(0, 2).join(' · ')} · {pluralize(series.chapters.length, 'chapter')}
                    </span>
                  </span>
                  <ArrowUpRight size={18} aria-hidden="true" className="pick-row-arrow" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="container section updates-section">
        <SectionHead
          eyebrow="Fresh chapters"
          title="Latest updates."
          actionLabel="See the full library"
          actionTo="/browse?sort=updated"
        />
        <div className="tab-ribbon" role="group" aria-label="Filter latest updates by format">
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              className={cx('tab-button', tab === item && 'is-active')}
              aria-pressed={tab === item}
              onClick={() => setTab(item)}
            >
              {item}
            </button>
          ))}
        </div>
        {updates.length > 0 ? (
          <div className="updates-grid">
            {updates.map(({ series, chapter }) => (
              <SeriesCard key={`${series.id}-${chapter.id}`} series={series} chapter={chapter} />
            ))}
          </div>
        ) : (
          <p className="inline-empty">No chapters in this format yet. Try another tab.</p>
        )}
      </section>

      <section className="container section formats-section">
        <SectionHead
          eyebrow="Four ways to tell a story"
          title="Find your format."
          description="Every format works the same way on Panel: open a series, pick a chapter, read in scroll or page mode."
        />
        <div className="format-grid">
          {typeCounts.map(({ type, count }, index) => {
            const meta = TYPE_META[type];
            return (
              <Link
                key={type}
                to={`/browse?type=${encodeURIComponent(type)}`}
                className="format-tile"
                style={{ '--type-color': meta.color } as CSSProperties}
              >
                <div className="format-tile-top">
                  <span className="format-icon">
                    <TypeGlyph type={type} size={22} />
                  </span>
                  <span className="format-index" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="format-tile-bottom">
                  <span className="format-count">{pluralize(count, 'series', 'series')}</span>
                  <h3>{meta.label}</h3>
                  <p>{meta.blurb}</p>
                  <span className="format-link">
                    Explore {meta.label} <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="container section creator-section">
        <div className="creator-cta">
          <div className="creator-copy">
            <p className="eyebrow is-on-accent">For creators</p>
            <h2>
              Your story.
              <br />
              Your repo.
              <br />
              Your readers.
            </h2>
            <p>
              Upload chapters in your browser. Panel compresses the pages and commits them to your
              GitHub repository in one clean commit. GitHub Pages does the rest.
            </p>
            <Link to="/studio" className="btn btn-dark btn-lg">
              <UploadCloud size={18} aria-hidden="true" /> Open Creator Studio
            </Link>
          </div>

          <div className="creator-side">
            <div className="creator-steps">
              <div className="creator-step">
                <span className="creator-step-num">01</span>
                <div>
                  <strong>Drop in your pages</strong>
                  <p>Cover, details and chapter images. Panel optimizes each image before upload.</p>
                </div>
              </div>
              <div className="creator-step">
                <span className="creator-step-num">02</span>
                <div>
                  <strong>One clean commit</strong>
                  <p>Images and <code>library.json</code> land together. Nothing is half-saved.</p>
                </div>
              </div>
              <div className="creator-step">
                <span className="creator-step-num">03</span>
                <div>
                  <strong>Pages takes it live</strong>
                  <p>No database, no server bills. Just your repo and a static site.</p>
                </div>
              </div>
            </div>

            <div className="commit-card" aria-hidden="true">
              <div className="commit-card-top">
                <span className="commit-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="commit-branch">
                  <GitCommitHorizontal size={14} /> main
                </span>
              </div>
              <div className="commit-line">
                <span className="commit-check">
                  <Check size={14} />
                </span>
                <span>
                  <strong>Publish “Your Story” — Ch. 1</strong>
                  <small>1 commit · images + public/library.json</small>
                </span>
              </div>
              <div className="commit-meta">
                <span>main</span>
                <span>now</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
