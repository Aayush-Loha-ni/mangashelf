import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Loader2,
  Maximize,
  Minimize,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePersistentState } from '../hooks/usePersistentState';
import {
  assetUrl,
  chapterLabel,
  cx,
  getAdjacentChapters,
  sortChaptersAsc,
} from '../lib/format';
import type {
  Chapter,
  ComicPage,
  ProgressMap,
  ReadingHistoryEntry,
  ReadingProgress,
  Series,
} from '../types';

type ReaderMode = 'scroll' | 'paged';
type ReaderBackground = 'ink' | 'black' | 'paper';

interface ReaderSettings {
  mode: ReaderMode;
  rtl: boolean;
  background: ReaderBackground;
  spread: boolean;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  mode: 'scroll',
  rtl: false,
  background: 'ink',
  spread: false,
};
const BACKGROUNDS: ReaderBackground[] = ['ink', 'black', 'paper'];

function sanitizeSettings(raw: ReaderSettings | null | undefined): ReaderSettings {
  const source = raw && typeof raw === 'object' ? raw : DEFAULT_SETTINGS;
  return {
    mode: source.mode === 'paged' ? 'paged' : 'scroll',
    rtl: Boolean(source.rtl),
    background: BACKGROUNDS.includes(source.background) ? source.background : 'ink',
    spread: Boolean(source.spread),
  };
}

export function ReaderPage() {
  const { seriesId = '', chapterId = '' } = useParams<{ seriesId: string; chapterId: string }>();
  const { library } = useLibrary();
  const [progressMap, setProgressMap] =
    usePersistentState<ProgressMap>('panel:progress', {});
  const [bookmarks, setBookmarks] = usePersistentState<string[]>('panel:bookmarks', []);
  const [rawSettings, setRawSettings] = usePersistentState<ReaderSettings>(
    'panel:reader-settings',
    DEFAULT_SETTINGS,
  );
  const [, setHistory] = usePersistentState<ReadingHistoryEntry[]>('panel:history', []);

  const settings = useMemo(() => sanitizeSettings(rawSettings), [rawSettings]);

  const handleSave = useCallback(
    (id: string, entry: ReadingProgress) => {
      setProgressMap((previous) => ({ ...previous, [id]: entry }));
    },
    [setProgressMap],
  );

  const series = library?.series.find((item) => item.id === seriesId) || null;
  const chapter = series?.chapters.find((item) => item.id === chapterId) || null;

  // Remember the last chapters a reader opened, newest first.
  useEffect(() => {
    if (!series || !chapter) return;
    const entry: ReadingHistoryEntry = {
      seriesId: series.id,
      chapterId: chapter.id,
      readAt: new Date().toISOString(),
    };
    setHistory((previous) => [
      entry,
      ...previous.filter(
        (item) => !(item.seriesId === series.id && item.chapterId === chapter.id),
      ),
    ].slice(0, 40));
  }, [series, chapter, setHistory]);

  if (!series || !chapter) {
    return (
      <div className="reader-missing">
        <div className="reader-missing-card">
          <span className="reader-missing-icon">
            <ImageOff size={28} aria-hidden="true" />
          </span>
          <p className="eyebrow">Reader</p>
          <h1>That chapter is not on the shelf.</h1>
          <p>The series may have been removed, or the link may be out of date.</p>
          <div className="reader-missing-actions">
            <Link to="/" className="btn btn-primary">
              Back to home
            </Link>
            <Link to="/browse" className="btn btn-ghost">
              Browse the library
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ReaderView
      key={`${series.id}/${chapter.id}`}
      series={series}
      chapter={chapter}
      saved={progressMap[series.id]}
      onSave={handleSave}
      settings={settings}
      onSettingsChange={setRawSettings}
      bookmarked={bookmarks.includes(series.id)}
      onToggleBookmark={() =>
        setBookmarks((previous) =>
          previous.includes(series.id)
            ? previous.filter((id) => id !== series.id)
            : [series.id, ...previous],
        )
      }
    />
  );
}

interface ReaderViewProps {
  series: Series;
  chapter: Chapter;
  saved?: ReadingProgress;
  onSave: (seriesId: string, entry: ReadingProgress) => void;
  settings: ReaderSettings;
  onSettingsChange: Dispatch<SetStateAction<ReaderSettings>>;
  bookmarked: boolean;
  onToggleBookmark: () => void;
}

function ReaderView({
  series,
  chapter,
  saved,
  onSave,
  settings,
  onSettingsChange,
  bookmarked,
  onToggleBookmark,
}: ReaderViewProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const startFresh = searchParams.get('start') === '1';
  const pages = chapter.pages;

  const { next: nextChapter } = useMemo(
    () => getAdjacentChapters(series, chapter.id),
    [series, chapter.id],
  );
  const orderedChapters = useMemo(() => sortChaptersAsc(series.chapters), [series.chapters]);
  const chapterPosition = orderedChapters.findIndex((item) => item.id === chapter.id) + 1;

  const resumable =
    saved && saved.chapterId === chapter.id && !startFresh && pages.length > 0
      ? Math.min(Math.max(0, saved.pageIndex), pages.length - 1)
      : 0;
  const resumePercent =
    saved && saved.chapterId === chapter.id && !startFresh
      ? Math.min(100, Math.max(0, saved.percent))
      : 0;

  const alignedStart = settings.spread ? resumable - (resumable % 2) : resumable;
  const [pageIndex, setPageIndex] = useState(alignedStart);
  const [activePage, setActivePage] = useState(alignedStart);
  const [scrollPercent, setScrollPercent] = useState(resumePercent);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);
  const timerRef = useRef<number | null>(null);
  const latestRef = useRef<ReadingProgress>({
    chapterId: chapter.id,
    pageIndex: resumable,
    percent: Math.round(resumePercent),
    updatedAt: new Date().toISOString(),
  });

  const queueSave = useCallback(
    (nextPage: number, percent: number, immediate = false) => {
      const entry: ReadingProgress = {
        chapterId: chapter.id,
        pageIndex: nextPage,
        percent: Math.round(Math.min(100, Math.max(0, percent))),
        updatedAt: new Date().toISOString(),
      };
      latestRef.current = entry;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (immediate) {
        onSave(series.id, entry);
      } else {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          onSave(series.id, { ...latestRef.current, updatedAt: new Date().toISOString() });
        }, 650);
      }
    },
    [chapter.id, onSave, series.id],
  );

  const scrollToPage = useCallback((index: number) => {
    const container = scrollRef.current;
    const node = pageRefs.current[index];
    if (!container || !node) return;
    const top =
      node.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 10;
    container.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
  }, []);

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;
    const max = container.scrollHeight - container.clientHeight;
    const percent = max <= 0 ? 100 : Math.min(100, Math.max(0, (container.scrollTop / max) * 100));
    const containerRect = container.getBoundingClientRect();
    const marker = containerRect.top + containerRect.height * 0.45;
    let current = 0;
    pageRefs.current.forEach((node, index) => {
      if (node && node.getBoundingClientRect().top <= marker) current = index;
    });
    if (max > 0 && max - container.scrollTop < 4) current = pages.length - 1;
    setScrollPercent(percent);
    setActivePage(current);
    queueSave(current, percent);
  };

  const pagedStep = settings.spread ? 2 : 1;

  const showPage = (next: number, span?: number) => {
    if (pages.length === 0) return;
    const clamped = Math.min(pages.length - 1, Math.max(0, next));
    const pageSpan = span ?? (settings.mode === 'paged' && settings.spread ? 2 : 1);
    setPageIndex(clamped);
    setActivePage(clamped);
    queueSave(clamped, (Math.min(pages.length, clamped + pageSpan) / pages.length) * 100, true);
  };

  const goForward = () => {
    if (pageIndex + pagedStep < pages.length) {
      showPage(pageIndex + pagedStep);
    } else if (nextChapter) {
      navigate(`/read/${series.id}/${nextChapter.id}`);
    } else {
      navigate(`/series/${series.id}`);
    }
  };

  const goBackward = () => {
    if (pageIndex > 0) showPage(Math.max(0, pageIndex - pagedStep));
  };

  const switchMode = (mode: ReaderMode) => {
    if (mode === settings.mode) return;
    if (mode === 'paged') {
      const aligned = settings.spread ? activePage - (activePage % 2) : activePage;
      setPageIndex(aligned);
      setActivePage(aligned);
    }
    onSettingsChange({ ...settings, mode });
  };

  const setSpread = (spread: boolean) => {
    if (spread === settings.spread) return;
    onSettingsChange({ ...settings, spread });
    const aligned = spread ? pageIndex - (pageIndex % 2) : pageIndex;
    if (aligned !== pageIndex) showPage(aligned, spread ? 2 : 1);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  };

  // Lock the page scroll while the reader fills the viewport.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // Save the opening position and flush a pending scroll position when leaving.
  useEffect(() => {
    onSave(series.id, latestRef.current);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
        onSave(series.id, { ...latestRef.current, updatedAt: new Date().toISOString() });
      }
    };
    // This reader view is keyed by chapter, so this runs once per chapter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When scroll mode starts (or resumes), line up the saved page.
  useEffect(() => {
    if (settings.mode !== 'scroll') return;
    const frame = window.requestAnimationFrame(() => {
      if (activePage > 0) scrollToPage(activePage);
      else scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
    // Only run when the mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.mode]);

  // Preload the neighboring pages in paged mode.
  useEffect(() => {
    if (settings.mode !== 'paged') return;
    const neighbors = settings.spread
      ? [pageIndex + 1, pageIndex + 2, pageIndex - 1, pageIndex - 2]
      : [pageIndex + 1, pageIndex - 1];
    for (const index of neighbors) {
      const page = pages[index];
      if (!page) continue;
      const preload = new Image();
      preload.src = assetUrl(page.src);
    }
  }, [pageIndex, pages, settings.mode, settings.spread]);

  // Keyboard controls.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        return;
      }
      if (settings.mode !== 'paged') return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (settings.rtl) goBackward();
        else goForward();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (settings.rtl) goForward();
        else goBackward();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Keep the fullscreen icon in sync with the browser.
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const spreadOrder =
    settings.spread && pages.length > 1
      ? settings.rtl
        ? [pageIndex + 1, pageIndex]
        : [pageIndex, pageIndex + 1]
      : [pageIndex];
  const pagedItems = spreadOrder
    .filter((index) => index >= 0 && index < pages.length)
    .map((index) => ({ page: pages[index], index }));

  const progressPercent =
    pages.length === 0
      ? 0
      : settings.mode === 'paged'
        ? ((pageIndex + pagedItems.length) / pages.length) * 100
        : scrollPercent;

  const chapterHeading = `${chapter.number === 0 ? 'Prologue' : chapterLabel(chapter)}${
    chapter.title ? ` · ${chapter.title}` : ''
  }`;

  if (pages.length === 0) {
    return (
      <div className="reader" data-bg={settings.background}>
        <div className="reader-empty">
          <div>
            <span className="reader-missing-icon">
              <BookOpen size={26} aria-hidden="true" />
            </span>
            <p className="eyebrow">Reader</p>
            <h1>No pages in this chapter yet.</h1>
            <p>The creator has not uploaded pages here. Check back soon or pick another chapter.</p>
            <Link to={`/series/${series.id}`} className="btn btn-primary">
              Back to {series.title}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isLastPage = pageIndex + pagedItems.length >= pages.length;
  const nextActionLabel = !isLastPage ? 'Next page' : nextChapter ? 'Next chapter' : 'Finish chapter';
  const isPaged = settings.mode === 'paged';

  return (
    <div className="reader" data-bg={settings.background}>
      <header className="reader-top">
        <div className="reader-top-inner">
          <Link to={`/series/${series.id}`} className="reader-exit" aria-label="Back to series">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <div className="reader-title">
            <Link to={`/series/${series.id}`}>{series.title}</Link>
            <span>{chapterHeading}</span>
          </div>
          <div className="reader-actions">
            <button
              type="button"
              className={cx('reader-icon-button', bookmarked && 'is-active')}
              onClick={onToggleBookmark}
              aria-label={bookmarked ? 'Remove from shelf' : 'Save to shelf'}
              aria-pressed={bookmarked}
              title={bookmarked ? 'On your shelf' : 'Save to shelf'}
            >
              {bookmarked ? (
                <BookmarkCheck size={19} aria-hidden="true" />
              ) : (
                <Bookmark size={19} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className={cx('reader-icon-button', settingsOpen && 'is-active')}
              onClick={() => setSettingsOpen((value) => !value)}
              aria-label="Reader settings"
              aria-expanded={settingsOpen}
              title="Reader settings"
            >
              <SlidersHorizontal size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="reader-icon-button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize size={19} aria-hidden="true" />
              ) : (
                <Maximize size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
        <div className="reader-progress" aria-hidden="true">
          <span style={{ width: `${progressPercent}%` }} />
        </div>
      </header>

      {settingsOpen && (
        <>
          <button
            type="button"
            className="reader-scrim"
            aria-label="Close reader settings"
            tabIndex={-1}
            onClick={() => setSettingsOpen(false)}
          />
          <div className="reader-settings" role="dialog" aria-label="Reader settings">
            <div className="reader-settings-head">
              <strong>Reader settings</strong>
              <button
                type="button"
                className="icon-button icon-button-quiet"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close reader settings"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="setting-group">
              <span className="setting-label">Reading mode</span>
              <div className="setting-options">
                <button
                  type="button"
                  className={cx(settings.mode === 'scroll' && 'is-active')}
                  onClick={() => switchMode('scroll')}
                  aria-pressed={settings.mode === 'scroll'}
                >
                  Scroll
                </button>
                <button
                  type="button"
                  className={cx(settings.mode === 'paged' && 'is-active')}
                  onClick={() => switchMode('paged')}
                  aria-pressed={settings.mode === 'paged'}
                >
                  Paged
                </button>
              </div>
            </div>

            <div className="setting-group">
              <span className="setting-label">Reading direction</span>
              <div className="setting-options">
                <button
                  type="button"
                  className={cx(!settings.rtl && 'is-active')}
                  onClick={() => onSettingsChange({ ...settings, rtl: false })}
                  aria-pressed={!settings.rtl}
                >
                  Left to right
                </button>
                <button
                  type="button"
                  className={cx(settings.rtl && 'is-active')}
                  onClick={() => onSettingsChange({ ...settings, rtl: true })}
                  aria-pressed={settings.rtl}
                >
                  Right to left
                </button>
              </div>
              <p className="setting-hint">Used in Paged mode. Manga usually reads right to left.</p>
            </div>

            <div className="setting-group">
              <span className="setting-label">Background</span>
              <div className="setting-swatches">
                {BACKGROUNDS.map((background) => (
                  <button
                    key={background}
                    type="button"
                    className={cx(
                      'setting-swatch',
                      `swatch-${background}`,
                      settings.background === background && 'is-active',
                    )}
                    onClick={() => onSettingsChange({ ...settings, background })}
                    aria-pressed={settings.background === background}
                  >
                    <span aria-hidden="true" />
                    {background[0].toUpperCase() + background.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {isPaged && (
              <div className="setting-group">
                <span className="setting-label">Page layout</span>
                <div className="setting-options">
                  <button
                    type="button"
                    className={cx(!settings.spread && 'is-active')}
                    onClick={() => setSpread(false)}
                    aria-pressed={!settings.spread}
                  >
                    Single page
                  </button>
                  <button
                    type="button"
                    className={cx(settings.spread && 'is-active')}
                    onClick={() => setSpread(true)}
                    aria-pressed={settings.spread}
                  >
                    Double page
                  </button>
                </div>
                <p className="setting-hint">Double page shows two pages side by side.</p>
              </div>
            )}

            {isPaged && (
              <p className="setting-keys">
                <kbd>←</kbd>
                <kbd>→</kbd> turn pages. Click the edges too.
              </p>
            )}
          </div>
        </>
      )}

      <main className="reader-body">
        {!isPaged ? (
          <>
            <div className="reader-scroll" ref={scrollRef} onScroll={handleScroll} tabIndex={-1}>
              <div className="reader-pages">
                {pages.map((page, index) => (
                  <div
                    key={`${page.src}-${index}`}
                    className="reader-page"
                    ref={(node) => {
                      pageRefs.current[index] = node;
                    }}
                    style={{ aspectRatio: `${page.width} / ${page.height}` }}
                  >
                    <ReaderImage
                      page={page}
                      index={index}
                      eager={index < 2}
                      alt={`${series.title}, ${chapterLabel(chapter)}, page ${index + 1}`}
                    />
                  </div>
                ))}

                <div className="reader-end">
                  <p className="eyebrow">End of {chapterLabel(chapter)}</p>
                  <h2>
                    {nextChapter
                      ? 'Ready for the next one?'
                      : chapter.number === 0
                        ? 'That is the prologue.'
                        : 'You are all caught up.'}
                  </h2>
                  <p>
                    {nextChapter
                      ? `Continue with ${chapterLabel(nextChapter)}${
                          nextChapter.title ? ` · ${nextChapter.title}` : ''
                        }.`
                      : 'New chapters will appear here when the creator publishes them.'}
                  </p>
                  {chapter.note && (
                    <blockquote className="reader-note">
                      <span>From {series.author}</span>
                      <p>{chapter.note}</p>
                    </blockquote>
                  )}
                  <div className="reader-end-actions">
                    {nextChapter && (
                      <Link
                        to={`/read/${series.id}/${nextChapter.id}`}
                        className="btn btn-primary btn-lg"
                      >
                        <span>
                          Next chapter
                          <small>{chapterLabel(nextChapter)}</small>
                        </span>
                        <ArrowRight size={18} aria-hidden="true" />
                      </Link>
                    )}
                    <Link to={`/series/${series.id}`} className="btn btn-ghost btn-lg">
                      Back to series
                    </Link>
                  </div>
                  <p className="reader-end-note">
                    {chapterPosition} of {orderedChapters.length} chapters · {series.title}
                  </p>
                </div>
              </div>
            </div>

            {pages.length > 1 && (
              <div className="reader-scroll-pill" aria-hidden="true">
                {activePage + 1} / {pages.length}
              </div>
            )}
          </>
        ) : (
          <div className="reader-paged">
            <div className="reader-paged-stage">
              <div className={cx('reader-paged-frame', pagedItems.length > 1 && 'is-spread')}>
                {pagedItems.map((item) => (
                  <ReaderImage
                    key={`${item.page.src}-${item.index}`}
                    page={item.page}
                    index={item.index}
                    eager
                    paged
                    alt={`${series.title}, ${chapterLabel(chapter)}, page ${item.index + 1}`}
                  />
                ))}
              </div>
            </div>

            {chapter.note && isLastPage && (
              <div className="reader-paged-note" role="note">
                <span>From {series.author}</span>
                <p>{chapter.note}</p>
              </div>
            )}

            <button
              type="button"
              className="reader-zone reader-zone-left"
              onClick={settings.rtl ? goForward : goBackward}
              disabled={!settings.rtl && pageIndex === 0}
              aria-label={settings.rtl ? 'Next page' : 'Previous page'}
            >
              <span className="reader-zone-hint" aria-hidden="true">
                <ChevronLeft size={26} />
              </span>
            </button>
            <button
              type="button"
              className="reader-zone reader-zone-right"
              onClick={settings.rtl ? goBackward : goForward}
              disabled={settings.rtl && pageIndex === 0}
              aria-label={
                settings.rtl
                  ? 'Previous page'
                  : isLastPage && nextChapter
                    ? 'Next chapter'
                    : isLastPage
                      ? 'Finish chapter'
                      : 'Next page'
              }
            >
              <span className="reader-zone-hint" aria-hidden="true">
                <ChevronRight size={26} />
              </span>
            </button>

            <div className="reader-paged-bar">
              <button
                type="button"
                className="reader-page-button"
                onClick={goBackward}
                disabled={pageIndex === 0}
              >
                <ChevronLeft size={18} aria-hidden="true" /> Previous
              </button>
              <span className="reader-page-indicator">
                {pagedItems.length > 1 ? (
                  <>
                    Pages <strong>{pageIndex + 1}–{pageIndex + pagedItems.length}</strong> /{' '}
                    {pages.length}
                  </>
                ) : (
                  <>
                    Page <strong>{pageIndex + 1}</strong> / {pages.length}
                  </>
                )}
              </span>
              <button type="button" className="reader-page-button is-next" onClick={goForward}>
                {nextActionLabel}
                {isLastPage && !nextChapter ? (
                  <Check size={17} aria-hidden="true" />
                ) : (
                  <ChevronRight size={18} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

interface ReaderImageProps {
  page: ComicPage;
  index: number;
  eager?: boolean;
  paged?: boolean;
  alt: string;
}

function ReaderImage({ page, index, eager = false, paged = false, alt }: ReaderImageProps) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const url = assetUrl(page.src);

  useEffect(() => {
    setState('loading');
    const img = imgRef.current;
    // A cached page can finish before the load handler runs. Check it here.
    if (img?.complete) {
      setState(img.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [url]);

  return (
    <>
      <img
        ref={imgRef}
        className={cx(
          'reader-img',
          paged && 'is-paged',
          state === 'loaded' && 'is-loaded',
          state === 'error' && 'is-error',
        )}
        src={url}
        width={page.width}
        height={page.height}
        alt={state === 'error' ? '' : alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setState('loaded')}
        onError={() => setState('error')}
      />
      {state === 'loading' && (
        <span className="reader-loader" aria-hidden="true">
          <Loader2 size={22} className="spin" />
        </span>
      )}
      {state === 'error' && (
        <span className="reader-error" role="alert">
          <ImageOff size={22} aria-hidden="true" />
          <strong>Page {index + 1} did not load.</strong>
          <small>Check your connection, then refresh the page.</small>
        </span>
      )}
    </>
  );
}
