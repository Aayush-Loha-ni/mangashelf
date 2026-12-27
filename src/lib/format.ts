import type { Chapter, LatestChapter, Library, Series, SeriesType } from '../types';

/** Resolve a repository-relative path against the site's relative base. */
export function assetUrl(path: string): string {
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const base = import.meta.env.BASE_URL || './';
  return `${base}${path.replace(/^\.?\//, '')}`;
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const TYPE_META: Record<
  SeriesType,
  { label: string; short: string; color: string; blurb: string }
> = {
  Manga: {
    label: 'Manga',
    short: 'Manga',
    color: '#e9674a',
    blurb: 'Japanese-rooted stories, often read right to left.',
  },
  Manhwa: {
    label: 'Manhwa',
    short: 'Manhwa',
    color: '#9c8bf2',
    blurb: 'Korean comics, usually built for vertical scroll.',
  },
  Manhua: {
    label: 'Manhua',
    short: 'Manhua',
    color: '#2fc29c',
    blurb: 'Chinese comics, from cultivation epics to slice of life.',
  },
  Comics: {
    label: 'Comics',
    short: 'Comics',
    color: '#e3a63c',
    blurb: 'Western-style comics, graphic novels and everything between.',
  },
};

export function typeColor(type: SeriesType): string {
  return TYPE_META[type]?.color ?? 'var(--accent)';
}

export function formatNumber(value: number): string {
  const rounded = Number(value.toFixed(2));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/0+$/, '').replace(/\.$/, '');
}

export function chapterNumberToken(value: number): string {
  return formatNumber(value).replace('.', '-');
}

export function chapterShortLabel(value: number): string {
  return value === 0 ? 'Prologue' : `Ch. ${formatNumber(value)}`;
}

export function chapterLabel(chapter: Pick<Chapter, 'number'>): string {
  return chapterShortLabel(chapter.number);
}

export function isNewChapter(
  chapter: Pick<Chapter, 'createdAt' | 'updatedAt'>,
  now = Date.now(),
): boolean {
  const stamp = Date.parse(chapter.updatedAt || chapter.createdAt);
  return Number.isFinite(stamp) && now - stamp < 7 * 24 * 60 * 60 * 1000;
}

export function totalPages(series: Pick<Series, 'chapters'>): number {
  return series.chapters.reduce((sum, chapter) => sum + chapter.pages.length, 0);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function timeAgo(iso: string, now = Date.now()): string {
  const date = new Date(iso).getTime();
  if (Number.isNaN(date)) return '';
  const diff = Math.max(0, now - date);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const sameYear = new Date(date).getFullYear() === new Date(now).getFullYear();
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function sortChaptersAsc(chapters: Chapter[]): Chapter[] {
  return [...chapters].sort((a, b) => a.number - b.number || a.createdAt.localeCompare(b.createdAt));
}

export function sortChaptersDesc(chapters: Chapter[]): Chapter[] {
  return [...chapters].sort((a, b) => b.number - a.number || b.createdAt.localeCompare(a.createdAt));
}

export function getLatestChapters(library: Library): LatestChapter[] {
  const rows: LatestChapter[] = [];
  for (const series of library.series) {
    for (const chapter of series.chapters) {
      rows.push({ series, chapter });
    }
  }
  return rows.sort((a, b) => {
    const aDate = a.chapter.updatedAt || a.chapter.createdAt;
    const bDate = b.chapter.updatedAt || b.chapter.createdAt;
    return bDate.localeCompare(aDate);
  });
}

export function getAdjacentChapters(
  series: Series,
  chapterId: string,
): { prev: Chapter | null; next: Chapter | null } {
  const ordered = sortChaptersAsc(series.chapters);
  const index = ordered.findIndex((chapter) => chapter.id === chapterId);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? ordered[index - 1] : null,
    next: index < ordered.length - 1 ? ordered[index + 1] : null,
  };
}

export function getRelatedSeries(series: Series, library: Library, limit = 4): Series[] {
  const genres = new Set(series.genres.map((genre) => genre.toLowerCase()));
  return library.series
    .filter((candidate) => candidate.id !== series.id)
    .map((candidate) => {
      const shared = candidate.genres.filter((genre) => genres.has(genre.toLowerCase())).length;
      const score = shared * 3 + (candidate.type === series.type ? 2 : 0);
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score || b.candidate.updatedAt.localeCompare(a.candidate.updatedAt))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

export function getLibraryTotals(library: Library): { series: number; chapters: number; pages: number } {
  return library.series.reduce(
    (totals, series) => {
      totals.series += 1;
      totals.chapters += series.chapters.length;
      totals.pages += totalPages(series);
      return totals;
    },
    { series: 0, chapters: 0, pages: 0 },
  );
}

export function allGenres(library: Library): string[] {
  const counts = new Map<string, number>();
  for (const series of library.series) {
    for (const genre of series.genres) {
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([genre]) => genre);
}

export function allPublishers(library: Library): string[] {
  const counts = new Map<string, number>();
  for (const series of library.series) {
    if (!series.publishedBy) continue;
    counts.set(series.publishedBy, (counts.get(series.publishedBy) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([publisher]) => publisher);
}

export function firstUnreadChapter(series: Series, lastChapterId?: string): Chapter | null {
  const ordered = sortChaptersAsc(series.chapters);
  if (ordered.length === 0) return null;
  if (!lastChapterId) return ordered[0];
  const index = ordered.findIndex((chapter) => chapter.id === lastChapterId);
  if (index === -1) return ordered[0];
  return ordered[index + 1] || ordered[index];
}

export function readingMinutes(series: Series): number {
  return Math.max(1, Math.round(totalPages(series) * 0.6));
}
