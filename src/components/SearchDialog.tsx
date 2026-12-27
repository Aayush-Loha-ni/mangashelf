import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { allGenres, typeColor } from '../lib/format';
import { Cover } from './Cover';

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SearchDialog({ open, onClose }: SearchDialogProps) {
  const { library } = useLibrary();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const genres = useMemo(() => (library ? allGenres(library).slice(0, 6) : []), [library]);

  const results = useMemo(() => {
    if (!library) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return [...library.series]
        .sort(
          (a, b) =>
            Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
            b.updatedAt.localeCompare(a.updatedAt),
        )
        .slice(0, 5);
    }
    const tokens = needle.split(/\s+/).filter(Boolean);
    return library.series
      .filter((series) => {
        const haystack = [
          series.title,
          series.altTitle || '',
          series.author,
          series.artist,
          series.type,
          series.rating || '',
          series.genres.join(' '),
          series.description,
        ]
          .join(' ')
          .toLowerCase();
        return tokens.every((token) => haystack.includes(token));
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 6);
  }, [library, query]);

  if (!open || !library) return null;

  const openLibrary = () => {
    const trimmed = query.trim();
    navigate(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : '/browse');
    onClose();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    openLibrary();
  };

  return (
    <div
      className="modal-backdrop search-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Search the library">
        <form className="search-form" onSubmit={submit}>
          <Search size={20} aria-hidden="true" className="search-form-icon" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, creators, genres..."
            aria-label="Search titles, creators and genres"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="icon-button icon-button-quiet" onClick={onClose} aria-label="Close search">
            <X size={18} aria-hidden="true" />
          </button>
        </form>

        <div className="search-body">
          <div className="search-body-head">
            <span>{query.trim() ? `${results.length} ${results.length === 1 ? 'match' : 'matches'}` : 'Start here'}</span>
            {query.trim() && (
              <button type="button" className="text-link" onClick={() => setQuery('')}>
                Clear
              </button>
            )}
          </div>

          {results.length > 0 ? (
            <ul className="search-results">
              {results.map((series) => (
                <li key={series.id}>
                  <Link to={`/series/${series.id}`} className="search-result" onClick={onClose}>
                    <Cover src={series.cover} alt="" className="search-result-cover" />
                    <span className="search-result-copy">
                      <strong>{series.title}</strong>
                      <span>
                        {series.type} · {series.genres.slice(0, 2).join(' · ')}
                      </span>
                    </span>
                    <span
                      className="type-dot"
                      style={{ background: typeColor(series.type) }}
                      aria-hidden="true"
                    />
                    <ArrowRight size={16} aria-hidden="true" className="search-result-arrow" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="search-empty">
              <p>
                No stories match <strong>“{query.trim()}”</strong>.
              </p>
              <span>Try a shorter title, a creator name, or a genre.</span>
            </div>
          )}

          {!query.trim() && genres.length > 0 && (
            <div className="search-genres">
              <span>Browse by genre</span>
              <div className="chip-row">
                {genres.map((genre) => (
                  <Link
                    key={genre}
                    to={`/browse?genre=${encodeURIComponent(genre)}`}
                    className="chip"
                    onClick={onClose}
                  >
                    {genre}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="search-footer">
          <span>
            <kbd>Esc</kbd> to close
          </span>
          <button type="button" className="search-submit" onClick={openLibrary}>
            <CornerDownLeft size={14} aria-hidden="true" />
            {query.trim() ? 'See all results' : 'Open the library'}
          </button>
        </div>
      </div>
    </div>
  );
}
