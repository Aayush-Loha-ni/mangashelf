import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { EmptyState } from '../components/EmptyState';
import { SeriesCard } from '../components/SeriesCard';
import { allGenres, allPublishers, cx, getLibraryTotals } from '../lib/format';
import {
  SERIES_RATINGS,
  SERIES_STATUSES,
  SERIES_TYPES,
  type Series,
  type SeriesRating,
  type SeriesStatus,
  type SeriesType,
} from '../types';

const SORT_OPTIONS = [
  { value: 'updated', label: 'Recently updated' },
  { value: 'newest', label: 'Newest first' },
  { value: 'title', label: 'Title A to Z' },
  { value: 'chapters', label: 'Most chapters' },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]['value'];

function parseType(value: string | null): SeriesType | null {
  return value && (SERIES_TYPES as readonly string[]).includes(value) ? (value as SeriesType) : null;
}

function parseStatus(value: string | null): SeriesStatus | null {
  return value && (SERIES_STATUSES as readonly string[]).includes(value) ? (value as SeriesStatus) : null;
}

function parseRating(value: string | null): SeriesRating | null {
  return value && (SERIES_RATINGS as readonly string[]).includes(value) ? (value as SeriesRating) : null;
}

function parseSort(value: string | null): SortValue {
  return value && SORT_OPTIONS.some((option) => option.value === value) ? (value as SortValue) : 'updated';
}

function sortSeries(series: Series[], sort: SortValue): Series[] {
  return [...series].sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title);
    if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
    if (sort === 'chapters') {
      return b.chapters.length - a.chapters.length || b.updatedAt.localeCompare(a.updatedAt);
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function BrowsePage() {
  const { library } = useLibrary();
  const [searchParams, setSearchParams] = useSearchParams();

  const query = searchParams.get('q') || '';
  const typeFilter = parseType(searchParams.get('type'));
  const statusFilter = parseStatus(searchParams.get('status'));
  const ratingFilter = parseRating(searchParams.get('rating'));
  const genreFilter = searchParams.get('genre') || '';
  const publisherFilter = searchParams.get('publisher') || '';
  const sortBy = parseSort(searchParams.get('sort'));

  const genres = useMemo(() => (library ? allGenres(library) : []), [library]);
  const publishers = useMemo(() => (library ? allPublishers(library) : []), [library]);
  const totals = useMemo(() => (library ? getLibraryTotals(library) : null), [library]);

  const results = useMemo(() => {
    if (!library) return [];
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = library.series.filter((series) => {
      if (typeFilter && series.type !== typeFilter) return false;
      if (statusFilter && series.status !== statusFilter) return false;
      if (ratingFilter && (series.rating || 'Everyone') !== ratingFilter) return false;
      if (
        genreFilter &&
        !series.genres.some((genre) => genre.toLowerCase() === genreFilter.toLowerCase())
      ) {
        return false;
      }
      if (
        publisherFilter &&
        (series.publishedBy || '').toLowerCase() !== publisherFilter.toLowerCase()
      ) {
        return false;
      }
      if (tokens.length > 0) {
        const haystack = [
          series.title,
          series.altTitle || '',
          series.author,
          series.artist,
          series.publishedBy || '',
          series.type,
          series.rating || '',
          series.genres.join(' '),
          series.description,
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every((token) => haystack.includes(token))) return false;
      }
      return true;
    });
    return sortSeries(filtered, sortBy);
  }, [library, query, typeFilter, statusFilter, ratingFilter, genreFilter, publisherFilter, sortBy]);

  if (!library) return null;

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const hasFilters = Boolean(
    query ||
      typeFilter ||
      statusFilter ||
      ratingFilter ||
      genreFilter ||
      publisherFilter ||
      sortBy !== 'updated',
  );

  return (
    <>
      <section className="page-head container browse-head">
        <p className="eyebrow">The library</p>
        <h1>Find your next read.</h1>
        <p className="page-lede">
          Search {totals?.series || 0} fan-made stories across manga, manhwa, manhua and comics.
        </p>
      </section>

      <section className="container browse-controls" aria-label="Search and filter stories">
        <div className="browse-search">
          <Search size={20} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => updateParam('q', event.target.value)}
            placeholder="Search titles, creators, genres..."
            aria-label="Search titles, creators and genres"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              className="icon-button icon-button-quiet"
              onClick={() => updateParam('q', null)}
              aria-label="Clear search"
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="filter-row">
          <div className="segmented" role="group" aria-label="Filter by format">
            <button
              type="button"
              className={cx('segmented-button', !typeFilter && 'is-active')}
              aria-pressed={!typeFilter}
              onClick={() => updateParam('type', null)}
            >
              All formats
            </button>
            {SERIES_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className={cx('segmented-button', typeFilter === type && 'is-active')}
                aria-pressed={typeFilter === type}
                onClick={() => updateParam('type', type)}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="filter-selects">
            <label className="select-field">
              <span>Status</span>
              <select
                value={statusFilter || ''}
                onChange={(event) => updateParam('status', event.target.value)}
              >
                <option value="">Any status</option>
                {SERIES_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Rating</span>
              <select
                value={ratingFilter || ''}
                onChange={(event) => updateParam('rating', event.target.value)}
              >
                <option value="">Any rating</option>
                {SERIES_RATINGS.map((rating) => (
                  <option key={rating} value={rating}>
                    {rating}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Sort</span>
              <select value={sortBy} onChange={(event) => updateParam('sort', event.target.value)}>
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {genres.length > 0 && (
          <div className="genre-filter-row">
            <span className="genre-filter-label">Genres</span>
            <div className="chip-row">
              <button
                type="button"
                className={cx('chip', !genreFilter && 'is-active')}
                aria-pressed={!genreFilter}
                onClick={() => updateParam('genre', null)}
              >
                All genres
              </button>
              {genres.slice(0, 14).map((genre) => (
                <button
                  key={genre}
                  type="button"
                  className={cx('chip', genreFilter.toLowerCase() === genre.toLowerCase() && 'is-active')}
                  aria-pressed={genreFilter.toLowerCase() === genre.toLowerCase()}
                  onClick={() =>
                    updateParam(
                      'genre',
                      genreFilter.toLowerCase() === genre.toLowerCase() ? null : genre,
                    )
                  }
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>
        )}

        {publishers.length > 0 && (
          <div className="genre-filter-row">
            <span className="genre-filter-label">Publishers</span>
            <div className="chip-row">
              <button
                type="button"
                className={cx('chip', !publisherFilter && 'is-active')}
                aria-pressed={!publisherFilter}
                onClick={() => updateParam('publisher', null)}
              >
                All publishers
              </button>
              {publishers.slice(0, 14).map((publisher) => {
                const active = publisherFilter.toLowerCase() === publisher.toLowerCase();
                return (
                  <button
                    key={publisher}
                    type="button"
                    className={cx('chip', active && 'is-active')}
                    aria-pressed={active}
                    onClick={() => updateParam('publisher', active ? null : publisher)}
                  >
                    @{publisher}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="container browse-results" aria-live="polite">
        <div className="results-head">
          <p>
            <strong>{results.length}</strong> {results.length === 1 ? 'story' : 'stories'}
            {query.trim() && (
              <>
                {' '}
                for <span className="results-query">“{query.trim()}”</span>
              </>
            )}
            {publisherFilter && (
              <>
                {' '}
                by <span className="results-query">@{publisherFilter}</span>
              </>
            )}
            {!hasFilters && totals && (
              <span className="results-note">
                {' '}
                · {totals.chapters} chapters, {totals.pages} pages in total
              </span>
            )}
          </p>
          {hasFilters && (
            <button type="button" className="text-link" onClick={clearFilters}>
              Clear filters <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        {results.length > 0 ? (
          <div className="series-grid">
            {results.map((series) => (
              <SeriesCard key={series.id} series={series} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Search size={26} aria-hidden="true" />}
            title="No stories match that search."
            text="Try a shorter title, a creator name, or clear one of the filters."
            action={
              <button type="button" className="btn btn-primary" onClick={clearFilters}>
                Clear all filters
              </button>
            }
          />
        )}

        {results.length > 0 && results.length < library.series.length && (
          <p className="browse-footnote">
            Showing {results.length} of {library.series.length} stories.{' '}
            <Link to="/browse" className="text-link">
              View everything
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
