import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, BookOpen, Info, Loader2, UploadCloud } from 'lucide-react';
import { useGitHub } from '../context/GitHubContext';
import { useLibrary } from '../context/LibraryContext';
import { Cover } from '../components/Cover';
import { EmptyState } from '../components/EmptyState';
import { PagePicker } from '../components/PagePicker';
import { PublishOverlay } from '../components/PublishOverlay';
import { PublishSuccess, type LiveState } from '../components/PublishSuccess';
import { StudioGate } from '../components/StudioGate';
import { commitFiles } from '../lib/github';
import {
  chapterShortLabel,
  formatNumber,
  pluralize,
  timeAgo,
  totalPages,
  typeColor,
} from '../lib/format';
import { revokeImage } from '../lib/images';
import { buildAddChapterCommit } from '../lib/publish';
import type { PreparedImage } from '../types';

interface SuccessState {
  eyebrow: string;
  heading: string;
  description: string;
  commitUrl: string;
  openTo: string;
  openLabel: string;
  liveState: LiveState;
}

export function ChapterFormPage() {
  const { isConnected } = useGitHub();
  if (!isConnected) return <StudioGate />;
  return <ChapterForm />;
}

function ChapterForm() {
  const { seriesId } = useParams<{ seriesId: string }>();
  const { library, applyLibrary, waitForLiveLibrary } = useLibrary();
  const { config, token, isConnected, actionsUrl } = useGitHub();

  const existing = seriesId ? library?.series.find((item) => item.id === seriesId) || null : null;
  const suggestedNumber = existing
    ? existing.chapters.length > 0
      ? Math.max(...existing.chapters.map((chapter) => chapter.number)) + 1
      : 1
    : 1;

  const [numberValue, setNumberValue] = useState(() => String(Number(suggestedNumber.toFixed(2))));
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [pages, setPages] = useState<PreparedImage[]>([]);
  const [pageBusy, setPageBusy] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [phase, setPhase] = useState<'editing' | 'publishing' | 'done'>('editing');
  const [progressMessage, setProgressMessage] = useState('');
  const [success, setSuccess] = useState<SuccessState | null>(null);

  const pagesRef = useRef<PreparedImage[]>([]);

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(
    () => () => {
      pagesRef.current.forEach((page) => revokeImage(page));
    },
    [],
  );

  const isPublishing = phase === 'publishing';
  const busy = isPublishing || Boolean(pageBusy);

  const showError = (message: string) => {
    setFormError(message);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    setFormNotice(null);

    if (!existing || !library) {
      showError('This series is no longer in the library.');
      return;
    }
    if (!token || !isConnected) {
      showError('Connect GitHub before publishing.');
      return;
    }

    const number = Number(numberValue);
    if (!Number.isFinite(number) || number < 0 || number > 9999) {
      showError('Enter a chapter number of 0 or more. Use 0 for a prologue.');
      return;
    }
    if (pages.length === 0) {
      showError('Add at least one page for this chapter.');
      return;
    }

    setPhase('publishing');
    setProgressMessage('Preparing your files…');

    try {
      const plan = await buildAddChapterCommit(
        library,
        existing,
        { number, title, note, pages },
        new Date().toISOString(),
      );

      const commit = await commitFiles(config, token, plan.files, plan.commitMessage, {
        deletes: plan.deletedPaths,
        onProgress: (progress) => {
          if (progress.stage === 'preparing') setProgressMessage('Reading the current branch…');
          else if (progress.stage === 'uploading') {
            setProgressMessage(`Uploading ${progress.done} of ${progress.total} files…`);
          } else setProgressMessage('Writing one clean commit…');
        },
      });

      applyLibrary(plan.nextLibrary);
      setSuccess({
        eyebrow: 'Chapter published',
        heading:
          number === 0
            ? 'Prologue is on its way.'
            : `Chapter ${formatNumber(number)} is on its way.`,
        description: `“${
          title.trim() || chapterShortLabel(number)
        }” was added to ${existing.title}. Pages and library.json went to GitHub in one commit. Sit tight while Pages publishes the chapter.`,
        commitUrl: commit.commitUrl,
        openTo: `/read/${plan.seriesId}/${plan.chapterId}`,
        openLabel: 'Open chapter',
        liveState: 'waiting',
      });
      setPhase('done');
      window.scrollTo({ top: 0 });

      const live = await waitForLiveLibrary(
        (next) => Date.parse(next.updatedAt) >= Date.parse(plan.updatedAt),
        import.meta.env.DEV ? 7000 : 150000,
      );
      setSuccess((previous) =>
        previous ? { ...previous, liveState: live ? 'live' : 'timeout' } : previous,
      );
    } catch (caught) {
      setPhase('editing');
      showError(caught instanceof Error ? caught.message : 'Publishing failed. Try again.');
    }
  };

  if (!existing) {
    return (
      <div className="container not-found-page">
        <EmptyState
          icon={<BookOpen size={28} aria-hidden="true" />}
          title="That series is no longer in the library."
          text="It may have been removed in another tab, or deleted directly in the repository."
          action={
            <Link to="/studio" className="btn btn-primary">
              Back to Studio
            </Link>
          }
        />
      </div>
    );
  }

  if (phase === 'done' && success) {
    return (
      <PublishSuccess
        eyebrow={success.eyebrow}
        heading={success.heading}
        description={success.description}
        commitUrl={success.commitUrl}
        actionsUrl={actionsUrl}
        openTo={success.openTo}
        openLabel={success.openLabel}
        backTo="/studio"
        liveState={success.liveState}
      />
    );
  }

  return (
    <>
      <div className="page-head page-head-compact container">
        <Link to="/studio" className="back-link">
          <ArrowLeft size={15} aria-hidden="true" /> Studio
        </Link>
        <p className="eyebrow">Add a chapter</p>
        <h1>Continue the story.</h1>
        <p className="page-lede">
          New pages go live in the reader as soon as GitHub Pages finishes its build.
        </p>
      </div>

      <div className="container">
        <div
          className="series-context"
          style={{ '--type-color': typeColor(existing.type) } as CSSProperties}
        >
          <Cover
            src={existing.cover}
            alt={`${existing.title} cover`}
            className="series-context-cover"
          />
          <div className="series-context-copy">
            <span className="type-label">
              {existing.type} · {existing.status}
            </span>
            <h2>{existing.title}</h2>
            <p>
              {pluralize(existing.chapters.length, 'chapter')} · {pluralize(totalPages(existing), 'page')}{' '}
              · Updated {timeAgo(existing.updatedAt)}
            </p>
          </div>
          <Link to={`/series/${existing.id}`} className="btn btn-ghost btn-sm">
            View series
          </Link>
        </div>
      </div>

      <form className="container studio-form" onSubmit={handleSubmit} noValidate>
        <section className="form-card">
          <div className="form-card-head">
            <div>
              <p className="eyebrow">Chapter details</p>
              <h2>Add to {existing.title}</h2>
            </div>
            <span className="pill">Next up: {chapterShortLabel(suggestedNumber)}</span>
          </div>

          <div className="form-grid two">
            <label className="field">
              <span>
                Chapter number <em>*</em>
              </span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={numberValue}
                onChange={(event) => setNumberValue(event.target.value)}
                disabled={isPublishing}
              />
              <span className="field-hint">Use 0 for a prologue. Decimals like 1.5 are fine.</span>
            </label>
            <label className="field">
              <span>
                Chapter title <small>optional</small>
              </span>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. The Hunter's Lantern"
                maxLength={100}
                disabled={isPublishing}
              />
            </label>
          </div>

          <label className="field">
            <span>
              Author note <small>optional</small>
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="A short note for readers at the end of the chapter"
              maxLength={300}
              disabled={isPublishing}
            />
          </label>

          <div className="field">
            <span>
              Pages <em>*</em>
            </span>
            <PagePicker
              pages={pages}
              onChange={setPages}
              onBusyChange={setPageBusy}
              onNotice={setFormNotice}
              onError={setFormError}
              disabled={isPublishing}
            />
            <p className="field-hint">
              JPG, PNG, WebP or GIF, up to 25 MB each. Pages are added in filename order; use the
              arrows to reorder. Up to 80 pages per chapter.
            </p>
          </div>
        </section>

        {(formError || formNotice) && (
          <div className="form-messages">
            {formError && (
              <p className="form-error" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{formError}</span>
              </p>
            )}
            {formNotice && (
              <p className="form-notice" role="status">
                <Info size={17} aria-hidden="true" />
                <span>{formNotice}</span>
              </p>
            )}
          </div>
        )}

        <div className="form-actions">
          <p className="form-actions-note">
            Publishing creates one commit with {pluralize(pages.length, 'page')} and library.json.
          </p>
          <div className="form-actions-buttons">
            <Link to="/studio" className="btn btn-ghost">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? (
                <Loader2 size={18} className="spin" aria-hidden="true" />
              ) : (
                <UploadCloud size={18} aria-hidden="true" />
              )}
              {pageBusy ? 'Optimizing pages…' : 'Publish chapter'}
            </button>
          </div>
        </div>
      </form>

      {isPublishing && <PublishOverlay message={progressMessage} />}
    </>
  );
}
