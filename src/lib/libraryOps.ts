import type { Chapter, Library, Series } from '../types';
import { chapterNumberToken, sortChaptersAsc } from './format';

export function slugify(value: string): string {
  const base = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 52)
    .replace(/-+$/g, '');
  return base || 'series';
}

export function randomSuffix(length = 4): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const values = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < length; i += 1) values[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('');
}

export function uniqueSeriesId(title: string, series: Series[]): string {
  const base = slugify(title);
  const taken = new Set(series.map((item) => item.id));
  if (!taken.has(base)) return base;
  let candidate = `${base}-${randomSuffix()}`;
  while (taken.has(candidate)) candidate = `${base}-${randomSuffix()}`;
  return candidate;
}

export function uniqueChapterId(number: number, chapters: Chapter[]): string {
  const base = `ch-${chapterNumberToken(number)}`;
  const taken = new Set(chapters.map((item) => item.id));
  if (!taken.has(base)) return base;
  let candidate = `${base}-${randomSuffix()}`;
  while (taken.has(candidate)) candidate = `${base}-${randomSuffix()}`;
  return candidate;
}

export function withNewSeries(library: Library, series: Series, nowIso: string): Library {
  return {
    ...library,
    version: library.version || 1,
    updatedAt: nowIso,
    series: [series, ...library.series],
  };
}

export function withUpdatedSeries(library: Library, series: Series, nowIso: string): Library {
  return {
    ...library,
    version: library.version || 1,
    updatedAt: nowIso,
    series: library.series.map((item) => (item.id === series.id ? series : item)),
  };
}

export function withNewChapter(
  library: Library,
  seriesId: string,
  chapter: Chapter,
  nowIso: string,
): { library: Library; series: Series | null } {
  let nextSeries: Series | null = null;
  const series = library.series.map((item) => {
    if (item.id !== seriesId) return item;
    nextSeries = {
      ...item,
      updatedAt: nowIso,
      chapters: sortChaptersAsc([...item.chapters, chapter]),
    };
    return nextSeries;
  });
  return {
    series: nextSeries,
    library: { ...library, version: library.version || 1, updatedAt: nowIso, series },
  };
}

export function withoutSeries(library: Library, seriesId: string, nowIso: string): Library {
  return {
    ...library,
    version: library.version || 1,
    updatedAt: nowIso,
    series: library.series.filter((item) => item.id !== seriesId),
  };
}
