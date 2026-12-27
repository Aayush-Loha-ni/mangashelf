import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { Chapter, Series } from '../types';
import { chapterLabel, cx, timeAgo, typeColor } from '../lib/format';
import { Cover } from './Cover';

interface SeriesCardProps {
  series: Series;
  chapter?: Chapter;
  rank?: number;
  showType?: boolean;
  statusLabel?: string;
}

export function SeriesCard({ series, chapter, rank, showType = true, statusLabel }: SeriesCardProps) {
  const style = { '--type-color': typeColor(series.type) } as CSSProperties;
  const updatedAt = chapter ? chapter.updatedAt || chapter.createdAt : series.updatedAt;
  const secondary = chapter
    ? chapter.title || `${chapterLabel(chapter)} is out now`
    : series.genres.slice(0, 2).join(' · ') || series.type;

  return (
    <Link to={`/series/${series.id}`} className="series-card" style={style}>
      <div className="series-card-cover">
        <Cover src={series.cover} alt={`${series.title} cover`} />
        {showType && <span className="type-badge">{series.type}</span>}
        {rank !== undefined && <span className="rank-badge">{String(rank).padStart(2, '0')}</span>}
        {chapter && <span className="chapter-badge">{chapterLabel(chapter)}</span>}
      </div>
      <div className="series-card-body">
        <h3>{series.title}</h3>
        <p className={cx('series-card-sub', chapter && 'is-chapter')}>{secondary}</p>
        <p className="series-card-meta">
          {chapter ? (
            `${timeAgo(updatedAt)} · ${chapterLabel(chapter)}`
          ) : statusLabel ? (
            <>
              <span className="card-status-pill">{statusLabel}</span>{' '}
              {series.chapters.length} {series.chapters.length === 1 ? 'chapter' : 'chapters'} ·{' '}
              {series.status}
            </>
          ) : (
            `${series.chapters.length} ${series.chapters.length === 1 ? 'chapter' : 'chapters'} · ${series.status}`
          )}
        </p>
      </div>
    </Link>
  );
}
