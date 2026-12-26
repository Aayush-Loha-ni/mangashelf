export const SERIES_TYPES = ['Manga', 'Manhwa', 'Manhua', 'Comics'] as const;
export type SeriesType = (typeof SERIES_TYPES)[number];

export const SERIES_STATUSES = ['Ongoing', 'Completed', 'Hiatus'] as const;
export type SeriesStatus = (typeof SERIES_STATUSES)[number];

export const GENRE_SUGGESTIONS = [
  'Action',
  'Adventure',
  'Comedy',
  'Cultivation',
  'Drama',
  'Fantasy',
  'Horror',
  'Isekai',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
] as const;

export interface ComicPage {
  src: string;
  width: number;
  height: number;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  pages: ComicPage[];
  createdAt: string;
  updatedAt?: string;
}

export interface Series {
  id: string;
  title: string;
  altTitle?: string;
  description: string;
  type: SeriesType;
  status: SeriesStatus;
  genres: string[];
  author: string;
  artist: string;
  year?: number;
  language?: string;
  cover: string;
  coverWidth?: number;
  coverHeight?: number;
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
  chapters: Chapter[];
}

export interface Library {
  version: number;
  updatedAt: string;
  series: Series[];
}

export interface RepoConfig {
  owner: string;
  repo: string;
  branch: string;
}

export interface PreparedImage {
  id: string;
  name: string;
  blob: Blob;
  width: number;
  height: number;
  ext: 'webp' | 'gif';
  mime: string;
  size: number;
  previewUrl: string;
}

export interface ReadingProgress {
  chapterId: string;
  pageIndex: number;
  percent: number;
  updatedAt: string;
}

export type ProgressMap = Record<string, ReadingProgress>;

export interface LatestChapter {
  series: Series;
  chapter: Chapter;
}

export interface StudioSeriesFields {
  title: string;
  altTitle: string;
  description: string;
  type: SeriesType;
  status: SeriesStatus;
  genres: string[];
  author: string;
  artist: string;
  year: string;
  language: string;
}
