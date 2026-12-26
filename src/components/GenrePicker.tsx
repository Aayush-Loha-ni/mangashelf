import { useState, type KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { GENRE_SUGGESTIONS } from '../types';

interface GenrePickerProps {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}

const MAX_GENRES = 8;

export function GenrePicker({ value, onChange, disabled = false }: GenrePickerProps) {
  const [custom, setCustom] = useState('');

  const has = (genre: string) => value.some((item) => item.toLowerCase() === genre.toLowerCase());

  const add = (raw: string) => {
    const genre = raw.trim();
    if (!genre || has(genre) || value.length >= MAX_GENRES) return;
    onChange([...value, genre]);
    setCustom('');
  };

  const remove = (genre: string) => {
    onChange(value.filter((item) => item.toLowerCase() !== genre.toLowerCase()));
  };

  const suggestions = GENRE_SUGGESTIONS.filter((genre) => !has(genre)).slice(0, 12);

  const handleCustomKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      add(custom);
    }
  };

  return (
    <div className="genre-picker">
      {value.length > 0 && (
        <div className="genre-selected">
          {value.map((genre) => (
            <span key={genre} className="genre-chip is-selected">
              {genre}
              <button
                type="button"
                onClick={() => remove(genre)}
                aria-label={`Remove ${genre}`}
                disabled={disabled}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="genre-suggestions">
        {suggestions.map((genre) => (
          <button
            key={genre}
            type="button"
            className="genre-chip"
            onClick={() => add(genre)}
            disabled={disabled || value.length >= MAX_GENRES}
          >
            <Plus size={12} aria-hidden="true" />
            {genre}
          </button>
        ))}
      </div>

      <div className="genre-custom">
        <input
          type="text"
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={handleCustomKey}
          placeholder="Add your own genre"
          aria-label="Add a custom genre"
          maxLength={24}
          disabled={disabled || value.length >= MAX_GENRES}
        />
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => add(custom)}
          disabled={disabled || !custom.trim() || value.length >= MAX_GENRES}
        >
          Add
        </button>
      </div>
      <p className="field-hint">
        {value.length >= MAX_GENRES
          ? 'Maximum of 8 genres reached.'
          : 'Pick up to 8. Genres power search and the Browse filters.'}
      </p>
    </div>
  );
}
