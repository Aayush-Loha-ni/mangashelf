import type {
  Chapter,
  ComicPage,
  Library,
  PreparedImage,
  Series,
  SeriesRating,
  SeriesStatus,
  SeriesType,
  StudioSeriesFields,
} from '../types';
import { formatNumber, sortChaptersAsc } from './format';
import { uniqueChapterId, uniqueSeriesId, withNewChapter, withNewSeries, withUpdatedSeries, withoutSeries } from './libraryOps';
import type { RepoFile } from './github';

export interface CommitPlan {
  files: RepoFile[];
  deletedPaths: string[];
  nextLibrary: Library;
  commitMessage: string;
  seriesId: string;
  chapterId?: string;
  updatedAt: string;
}

export interface CleanSeriesFields {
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
  rating: SeriesRating;
}

export interface NewSeriesInput {
  fields: CleanSeriesFields;
  /** GitHub login of the publisher. Stored once, on first publish. */
  username: string;
  cover: PreparedImage;
  chapterNumber: number;
  chapterTitle: string;
  chapterNote?: string;
  pages: PreparedImage[];
}

export interface NewChapterInput {
  number: number;
  title: string;
  note?: string;
  pages: PreparedImage[];
}

function cleanGenreList(genres: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of genres) {
    const genre = raw.trim();
    const key = genre.toLowerCase();
    if (!genre || seen.has(key)) continue;
    seen.add(key);
    cleaned.push(genre);
  }
  return cleaned.slice(0, 8);
}

export function toCleanFields(input: StudioSeriesFields): CleanSeriesFields {
  const yearNumber = Number(input.year);
  return {
    title: input.title.trim(),
    altTitle: input.altTitle.trim() || undefined,
    description: input.description.trim(),
    type: input.type,
    status: input.status,
    genres: cleanGenreList(input.genres),
    author: input.author.trim() || 'Unknown creator',
    artist: input.artist.trim() || input.author.trim() || 'Unknown creator',
    year: Number.isFinite(yearNumber) && yearNumber > 0 ? Math.round(yearNumber) : undefined,
    language: input.language.trim() || undefined,
    rating: input.rating || 'Everyone',
  };
}

function jsonFile(library: Library): RepoFile {
  return {
    path: 'public/library.json',
    bytes: new TextEncoder().encode(`${JSON.stringify(library, null, 2)}\n`),
  };
}

/** Library paths are site-relative (`uploads/...`); in the repo they live under `public/`. */
function repoAssetPath(sitePath: string): string {
  const clean = sitePath.replace(/^\.?\//, '');
  return clean.startsWith('public/') ? clean : `public/${clean}`;
}

async function imageFile(sitePath: string, image: PreparedImage): Promise<RepoFile> {
  return { path: repoAssetPath(sitePath), bytes: new Uint8Array(await image.blob.arrayBuffer()) };
}

async function chapterFiles(
  seriesId: string,
  chapterId: string,
  pages: PreparedImage[],
): Promise<{ files: RepoFile[]; comicPages: ComicPage[] }> {
  const files: RepoFile[] = [];
  const comicPages: ComicPage[] = [];
  for (let index = 0; index < pages.length; index += 1) {
    const image = pages[index];
    const path = `uploads/${seriesId}/${chapterId}/${String(index + 1).padStart(3, '0')}.${image.ext}`;
    files.push(await imageFile(path, image));
    comicPages.push({ src: path, width: image.width, height: image.height });
  }
  return { files, comicPages };
}

export async function buildCreateSeriesCommit(
  library: Library,
  input: NewSeriesInput,
  nowIso: string,
): Promise<CommitPlan> {
  const seriesId = uniqueSeriesId(input.fields.title, library.series);
  const chapterId = `ch-${formatNumber(input.chapterNumber).replace('.', '-')}`;
  const coverPath = `uploads/${seriesId}/cover.${input.cover.ext}`;
  const files: RepoFile[] = [await imageFile(coverPath, input.cover)];

  const { files: pageFiles, comicPages } = await chapterFiles(seriesId, chapterId, input.pages);
  files.push(...pageFiles);

  const chapter: Chapter = {
    id: chapterId,
    number: input.chapterNumber,
    title: input.chapterTitle.trim(),
    note: input.chapterNote?.trim() || undefined,
    pages: comicPages,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const series: Series = {
    id: seriesId,
    ...input.fields,
    publishedBy: input.username,
    cover: coverPath,
    coverWidth: input.cover.width,
    coverHeight: input.cover.height,
    createdAt: nowIso,
    updatedAt: nowIso,
    chapters: [chapter],
  };

  const nextLibrary = withNewSeries(library, series, nowIso);
  files.push(jsonFile(nextLibrary));

  return {
    files,
    deletedPaths: [],
    nextLibrary,
    commitMessage: `Publish "${series.title}" - ${chapterId === 'ch-0' ? 'Prologue' : `Ch. ${formatNumber(input.chapterNumber)}`}`,
    seriesId,
    chapterId,
    updatedAt: nowIso,
  };
}

export async function buildEditSeriesCommit(
  library: Library,
  series: Series,
  fields: CleanSeriesFields,
  newCover: PreparedImage | null,
  nowIso: string,
): Promise<CommitPlan> {
  const files: RepoFile[] = [];
  let cover = series.cover;
  let coverWidth = series.coverWidth;
  let coverHeight = series.coverHeight;

  if (newCover) {
    cover = `uploads/${series.id}/cover-${Date.now()}.${newCover.ext}`;
    coverWidth = newCover.width;
    coverHeight = newCover.height;
    files.push(await imageFile(cover, newCover));
  }

  const updated: Series = {
    ...series,
    ...fields,
    cover,
    coverWidth,
    coverHeight,
    updatedAt: nowIso,
    chapters: sortChaptersAsc(series.chapters),
  };

  const nextLibrary = withUpdatedSeries(library, updated, nowIso);
  files.push(jsonFile(nextLibrary));

  return {
    files,
    deletedPaths: [],
    nextLibrary,
    commitMessage: `Update "${series.title}" details`,
    seriesId: series.id,
    updatedAt: nowIso,
  };
}

export async function buildAddChapterCommit(
  library: Library,
  series: Series,
  input: NewChapterInput,
  nowIso: string,
): Promise<CommitPlan> {
  const chapterId = uniqueChapterId(input.number, series.chapters);
  const { files: pageFiles, comicPages } = await chapterFiles(series.id, chapterId, input.pages);

  const chapter: Chapter = {
    id: chapterId,
    number: input.number,
    title: input.title.trim(),
    note: input.note?.trim() || undefined,
    pages: comicPages,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const { library: nextLibrary } = withNewChapter(library, series.id, chapter, nowIso);

  return {
    files: [...pageFiles, jsonFile(nextLibrary)],
    deletedPaths: [],
    nextLibrary,
    commitMessage: `Add Ch. ${formatNumber(input.number)} to "${series.title}"`,
    seriesId: series.id,
    chapterId,
    updatedAt: nowIso,
  };
}

export function buildDeleteSeriesCommit(
  library: Library,
  series: Series,
  nowIso: string,
): CommitPlan {
  const paths = new Set<string>();
  if (series.cover && !/^(https?:)?\/\//.test(series.cover)) paths.add(repoAssetPath(series.cover));
  for (const chapter of series.chapters) {
    for (const page of chapter.pages) {
      if (page.src && !/^(https?:)?\/\//.test(page.src)) paths.add(repoAssetPath(page.src));
    }
  }
  const nextLibrary = withoutSeries(library, series.id, nowIso);
  return {
    files: [jsonFile(nextLibrary)],
    deletedPaths: [...paths],
    nextLibrary,
    commitMessage: `Remove "${series.title}"`,
    seriesId: series.id,
    updatedAt: nowIso,
  };
}
