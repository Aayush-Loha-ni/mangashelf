import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  ImagePlus,
  Info,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useGitHub } from '../context/GitHubContext';
import { useLibrary } from '../context/LibraryContext';
import { Cover } from '../components/Cover';
import { EmptyState } from '../components/EmptyState';
import { FileDrop } from '../components/FileDrop';
import { GenrePicker } from '../components/GenrePicker';
import { PagePicker } from '../components/PagePicker';
import { PublishOverlay } from '../components/PublishOverlay';
import { PublishSuccess, type LiveState } from '../components/PublishSuccess';
import { StudioGate } from '../components/StudioGate';
import { TypeGlyph } from '../components/TypeGlyph';
import { commitFiles } from '../lib/github';
import { formatBytes, pluralize, TYPE_META } from '../lib/format';
import { prepareImage, revokeImage } from '../lib/images';
import {
  buildCreateSeriesCommit,
  buildDeleteSeriesCommit,
  buildEditSeriesCommit,
  toCleanFields,
  type CommitPlan,
} from '../lib/publish';
import {
  SERIES_RATINGS,
  SERIES_STATUSES,
  SERIES_TYPES,
  type PreparedImage,
  type Series,
  type SeriesRating,
  type SeriesType,
  type StudioSeriesFields,
} from '../types';

const TYPE_HINTS: Record<SeriesType, string> = {
  Manga: 'Japanese roots',
  Manhwa: 'Korean roots',
  Manhua: 'Chinese roots',
  Comics: 'Western roots',
};

interface SuccessState {
  eyebrow: string;
  heading: string;
  description: string;
  commitUrl: string;
  openTo: string;
  openLabel: string;
  liveState: LiveState;
}

function fieldsFromSeries(series: Series): StudioSeriesFields {
  return {
    title: series.title,
    altTitle: series.altTitle || '',
    description: series.description,
    type: series.type,
    status: series.status,
    genres: [...series.genres],
    author: series.author,
    artist: series.artist,
    year: series.year ? String(series.year) : '',
    language: series.language || '',
    rating: series.rating || 'Everyone',
  };
}

function emptyFields(): StudioSeriesFields {
  return {
    title: '',
    altTitle: '',
    description: '',
    type: 'Manga',
    status: 'Ongoing',
    genres: [],
    author: '',
    artist: '',
    year: String(new Date().getFullYear()),
    language: 'English',
    rating: 'Everyone',
  };
}

export function SeriesFormPage() {
  const { isConnected } = useGitHub();
  if (!isConnected) return <StudioGate />;
  return <SeriesForm />;
}

function SeriesForm() {
  const { seriesId } = useParams<{ seriesId: string }>();
  const isEdit = Boolean(seriesId);
  const navigate = useNavigate();
  const { library, applyLibrary, waitForLiveLibrary } = useLibrary();
  const { config, token, isConnected, actionsUrl, publisher, resolvePublisher } = useGitHub();

  const existing = isEdit && seriesId ? library?.series.find((item) => item.id === seriesId) || null : null;

  const [fields, setFields] = useState<StudioSeriesFields>(() =>
    existing ? fieldsFromSeries(existing) : emptyFields(),
  );
  const [cover, setCover] = useState<PreparedImage | null>(null);
  const [pages, setPages] = useState<PreparedImage[]>([]);
  const [chapterNumber, setChapterNumber] = useState('1');
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterNote, setChapterNote] = useState('');
  const [coverBusy, setCoverBusy] = useState(false);
  const [pageBusy, setPageBusy] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [phase, setPhase] = useState<'editing' | 'publishing' | 'done'>('editing');
  const [progressMessage, setProgressMessage] = useState('');
  const [success, setSuccess] = useState<SuccessState | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const coverRef = useRef<PreparedImage | null>(null);
  const pagesRef = useRef<PreparedImage[]>([]);

  useEffect(() => {
    coverRef.current = cover;
  }, [cover]);

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(
    () => () => {
      revokeImage(coverRef.current);
      pagesRef.current.forEach((page) => revokeImage(page));
    },
    [],
  );

  const isPublishing = phase === 'publishing';
  const busy = isPublishing || coverBusy || Boolean(pageBusy);

  const updateField = <K extends keyof StudioSeriesFields>(key: K, value: StudioSeriesFields[K]) => {
    setFields((previous) => ({ ...previous, [key]: value }));
  };

  const handleCoverFiles = async (files: File[]) => {
    const file = files[0];
    if (!file || coverBusy || isPublishing) return;
    setFormError(null);
    setFormNotice(null);
    setCoverBusy(true);
    try {
      const prepared = await prepareImage(file, { kind: 'cover' });
      if (cover) revokeImage(cover);
      setCover(prepared);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'That cover could not be prepared.');
    } finally {
      setCoverBusy(false);
    }
  };

  const removeCover = () => {
    if (coverBusy || isPublishing) return;
    if (cover) revokeImage(cover);
    setCover(null);
  };

  const validate = (): string | null => {
    if (fields.title.trim().length < 2) return 'Add a title with at least 2 characters.';
    if (fields.description.trim().length < 20) {
      return 'Add a short description with at least 20 characters.';
    }
    if (!fields.author.trim()) return 'Add an author or creator name.';
    if (fields.genres.length === 0) return 'Pick at least one genre.';
    if (fields.year.trim()) {
      const year = Number(fields.year);
      if (!Number.isFinite(year) || year < 1900 || year > 2100) {
        return 'Enter a year between 1900 and 2100, or leave it blank.';
      }
    }
    if (!isEdit) {
      if (!cover) return 'Add a cover image.';
      if (pages.length === 0) return 'Add at least one page for the first chapter.';
      const number = Number(chapterNumber);
      if (!Number.isFinite(number) || number < 0 || number > 9999) {
        return 'Enter a chapter number of 0 or more. Use 0 for a prologue.';
      }
    }
    return null;
  };

  const showError = (message: string) => {
    setFormError(message);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    setFormNotice(null);

    const validation = validate();
    if (validation) {
      showError(validation);
      return;
    }
    if (!library || !token || !isConnected) {
      showError('Connect GitHub before publishing.');
      return;
    }

    setPhase('publishing');
    setProgressMessage('Preparing your files…');

    try {
      const now = new Date().toISOString();
      const clean = toCleanFields(fields);
      let plan: CommitPlan;
      let publishedAs: string | null = null;

      if (isEdit) {
        if (!existing) {
          setPhase('editing');
          showError('This series is no longer in the library.');
          return;
        }
        plan = await buildEditSeriesCommit(library, existing, clean, cover, now);
      } else {
        if (!cover) {
          setPhase('editing');
          showError('Add a cover image.');
          return;
        }
        publishedAs = await resolvePublisher();
        plan = await buildCreateSeriesCommit(
          library,
          {
            fields: clean,
            username: publishedAs,
            cover,
            chapterNumber: Number(chapterNumber),
            chapterTitle,
            chapterNote,
            pages,
          },
          now,
        );
      }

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
        eyebrow: isEdit ? 'Series updated' : 'Series published',
        heading: isEdit ? 'Details saved.' : 'Your series is on its way.',
        description: isEdit
          ? 'The updated details are committed to your library. Sit tight while GitHub Pages publishes the change.'
          : `The cover, first chapter and library entry went to GitHub in one commit under @${publishedAs}. Sit tight while GitHub Pages publishes your series.`,
        commitUrl: commit.commitUrl,
        openTo: `/series/${plan.seriesId}`,
        openLabel: isEdit ? 'Open series' : 'Open your series',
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

  const handleDelete = async () => {
    if (!existing || !token || !library || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const plan = buildDeleteSeriesCommit(library, existing, new Date().toISOString());
      await commitFiles(config, token, plan.files, plan.commitMessage, {
        deletes: plan.deletedPaths,
      });
      applyLibrary(plan.nextLibrary);
      navigate('/studio');
    } catch (caught) {
      setDeleteError(caught instanceof Error ? caught.message : 'Delete failed. Try again.');
      setDeleting(false);
    }
  };

  if (isEdit && !existing) {
    return (
      <div className="container not-found-page">
        <EmptyState
          icon={<ImagePlus size={28} aria-hidden="true" />}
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

  const hasCoverPreview = Boolean(cover || existing);
  const yearValue = fields.year;

  return (
    <>
      <div className="page-head page-head-compact container">
        <Link to="/studio" className="back-link">
          <ArrowLeft size={15} aria-hidden="true" /> Studio
        </Link>
        <p className="eyebrow">{isEdit ? 'Edit series' : 'New series'}</p>
        <h1>{isEdit ? 'Polish the details.' : 'Put your story on the shelf.'}</h1>
        <p className="page-lede">
          {isEdit
            ? 'Update how this series appears in the library. Changes go live after the next Pages build.'
            : 'Add a cover, story details and the first chapter. Panel compresses the images and commits everything to GitHub in one go.'}
        </p>
      </div>

      <div className="container">
        <div className="publisher-strip">
          <AtSign size={16} aria-hidden="true" />
          {isEdit ? (
            existing?.publishedBy ? (
              <span>
                Published by <strong>@{existing.publishedBy}</strong>. Editing keeps this username.
              </span>
            ) : (
              <span>This series was published before usernames, so it has no publisher username.</span>
            )
          ) : publisher ? (
            <span>
              Publishing as <strong>@{publisher}</strong>. Every series you publish uses this GitHub
              username.
            </span>
          ) : (
            <span>
              Your GitHub username becomes your unique creator username when you publish your first
              series.
            </span>
          )}
        </div>
      </div>

      <form className="container studio-form" onSubmit={handleSubmit} noValidate>
        <div className="form-layout">
          <section className="form-card cover-card">
            <div className="form-card-head">
              <div>
                <p className="eyebrow">Step 01</p>
                <h2>Cover art</h2>
              </div>
              {cover && <span className="pill">New cover ready</span>}
            </div>

            <FileDrop
              onFiles={(files) => void handleCoverFiles(files)}
              multiple={false}
              disabled={coverBusy || isPublishing}
              ariaLabel="Choose a cover image"
              className="cover-drop"
            >
              {hasCoverPreview ? (
                <div className="cover-drop-preview">
                  {cover ? (
                    <img src={cover.previewUrl} alt="New cover preview" />
                  ) : existing ? (
                    <Cover src={existing.cover} alt={`${existing.title} cover`} />
                  ) : null}
                  <span className="cover-drop-overlay">
                    {coverBusy ? (
                      <Loader2 size={20} className="spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus size={20} aria-hidden="true" />
                    )}
                    {coverBusy ? 'Optimizing cover…' : 'Change cover'}
                  </span>
                </div>
              ) : (
                <div className="drop-empty">
                  <span className="drop-icon">
                    {coverBusy ? (
                      <Loader2 size={24} className="spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus size={24} aria-hidden="true" />
                    )}
                  </span>
                  <strong>{coverBusy ? 'Optimizing cover…' : 'Drop a cover here'}</strong>
                  <span>or click to choose an image</span>
                </div>
              )}
            </FileDrop>

            {cover && (
              <div className="cover-file-meta">
                <span>
                  <strong>{cover.name}</strong> · {cover.width} × {cover.height} ·{' '}
                  {formatBytes(cover.size)}
                </span>
                <button
                  type="button"
                  className="text-link text-link-danger"
                  onClick={removeCover}
                  disabled={coverBusy || isPublishing}
                >
                  <Trash2 size={14} aria-hidden="true" /> {isEdit ? 'Remove new cover' : 'Remove'}
                </button>
              </div>
            )}
            <p className="field-hint">
              {existing
                ? 'Keep the current cover, or drop a new image to replace it. Covers compress to 720 × 1080 WebP.'
                : 'JPG, PNG, WebP or GIF. Best at 2:3. Covers compress to 720 × 1080 WebP.'}
            </p>
          </section>

          <section className="form-card">
            <div className="form-card-head">
              <div>
                <p className="eyebrow">Story details</p>
                <h2>The basics</h2>
              </div>
              <span className="pill">Step 02</span>
            </div>

            <div className="form-grid two">
              <label className="field">
                <span>
                  Title <em>*</em>
                </span>
                <input
                  type="text"
                  value={fields.title}
                  onChange={(event) => updateField('title', event.target.value)}
                  placeholder="e.g. Ashfall Ronin"
                  maxLength={100}
                  disabled={isPublishing}
                />
              </label>
              <label className="field">
                <span>
                  Alternate title <small>optional</small>
                </span>
                <input
                  type="text"
                  value={fields.altTitle}
                  onChange={(event) => updateField('altTitle', event.target.value)}
                  placeholder="Romanized or original title"
                  maxLength={100}
                  disabled={isPublishing}
                />
              </label>
            </div>

            <fieldset className="field field-full type-fieldset">
              <legend>
                Format <em>*</em>
              </legend>
              <div className="type-picker">
                {SERIES_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={`type-option${fields.type === type ? ' is-active' : ''}`}
                    style={{ '--type-color': TYPE_META[type].color } as CSSProperties}
                    onClick={() => updateField('type', type)}
                    aria-pressed={fields.type === type}
                    disabled={isPublishing}
                    title={TYPE_META[type].blurb}
                  >
                    <span className="type-option-icon">
                      <TypeGlyph type={type} size={19} />
                    </span>
                    <span>
                      <strong>{type}</strong>
                      <small>{TYPE_HINTS[type]}</small>
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="form-grid two">
              <label className="field">
                <span>Status</span>
                <select
                  value={fields.status}
                  onChange={(event) =>
                    updateField('status', event.target.value as StudioSeriesFields['status'])
                  }
                  disabled={isPublishing}
                >
                  {SERIES_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Content rating</span>
                <select
                  value={fields.rating}
                  onChange={(event) => updateField('rating', event.target.value as SeriesRating)}
                  disabled={isPublishing}
                >
                  {SERIES_RATINGS.map((rating) => (
                    <option key={rating} value={rating}>
                      {rating}
                    </option>
                  ))}
                </select>
                <span className="field-hint">
                  Everyone, Teen or Mature. Readers can filter by this.
                </span>
              </label>
            </div>

            <div className="form-grid two">
              <label className="field">
                <span>
                  Year <small>optional</small>
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={yearValue}
                  onChange={(event) => updateField('year', event.target.value.replace(/[^\d]/g, ''))}
                  placeholder="2026"
                  maxLength={4}
                  disabled={isPublishing}
                />
              </label>
              <label className="field">
                <span>
                  Language <small>optional</small>
                </span>
                <input
                  type="text"
                  value={fields.language}
                  onChange={(event) => updateField('language', event.target.value)}
                  placeholder="English"
                  maxLength={30}
                  disabled={isPublishing}
                />
              </label>
            </div>

            <div className="form-grid two">
              <label className="field">
                <span>
                  Author <em>*</em>
                </span>
                <input
                  type="text"
                  value={fields.author}
                  onChange={(event) => updateField('author', event.target.value)}
                  placeholder="Writer or creator name"
                  maxLength={80}
                  disabled={isPublishing}
                />
              </label>
              <label className="field">
                <span>
                  Artist <small>optional</small>
                </span>
                <input
                  type="text"
                  value={fields.artist}
                  onChange={(event) => updateField('artist', event.target.value)}
                  placeholder="Same as author if left blank"
                  maxLength={80}
                  disabled={isPublishing}
                />
              </label>
            </div>

            <div className="field">
              <span>
                Genres <em>*</em>
              </span>
              <GenrePicker
                value={fields.genres}
                onChange={(next) => updateField('genres', next)}
                disabled={isPublishing}
              />
            </div>

            <label className="field">
              <span>
                Description <em>*</em>
              </span>
              <textarea
                rows={5}
                value={fields.description}
                onChange={(event) => updateField('description', event.target.value)}
                placeholder="What is the story about? Who is it for?"
                maxLength={600}
                disabled={isPublishing}
              />
              <span className="field-counter">{fields.description.length} / 600</span>
            </label>
          </section>
        </div>

        {!isEdit && (
          <section className="form-card chapter-form-card">
            <div className="form-card-head">
              <div>
                <p className="eyebrow">Step 03</p>
                <h2>First chapter</h2>
              </div>
              <span className="pill">Required</span>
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
                  value={chapterNumber}
                  onChange={(event) => setChapterNumber(event.target.value)}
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
                  value={chapterTitle}
                  onChange={(event) => setChapterTitle(event.target.value)}
                  placeholder="e.g. The Road of Ash"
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
                value={chapterNote}
                onChange={(event) => setChapterNote(event.target.value)}
                placeholder="A short note shown at the end of the chapter"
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
                JPG, PNG, WebP or GIF, up to 25 MB each. Pages resize to 1600 px wide and compress in
                your browser. Up to 80 pages per chapter.
              </p>
            </div>
          </section>
        )}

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
            {isEdit
              ? 'Saving creates one commit to your repository.'
              : `Publishing creates one commit with ${
                  pages.length + 2
                } files: cover, ${pluralize(pages.length, 'page')} and library.json.`}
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
              {coverBusy
                ? 'Optimizing cover…'
                : pageBusy
                  ? 'Optimizing pages…'
                  : isEdit
                    ? 'Save changes'
                    : 'Publish to GitHub'}
            </button>
          </div>
        </div>

        {isEdit && existing && (
          <section className="danger-zone">
            <div>
              <h2>Delete this series</h2>
              <p>
                Removes the series, its chapters and its uploaded files from the library. This creates
                a commit and cannot be undone from Panel.
              </p>
            </div>
            {!deleteOpen ? (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={16} aria-hidden="true" /> Delete series
              </button>
            ) : (
              <div className="delete-confirm" role="alertdialog" aria-label="Confirm series delete">
                <p>
                  Delete <strong>{existing.title}</strong> permanently?
                </p>
                <div className="delete-confirm-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setDeleteOpen(false);
                      setDeleteError(null);
                    }}
                    disabled={deleting}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                  >
                    {deleting ? (
                      <Loader2 size={15} className="spin" aria-hidden="true" />
                    ) : (
                      <Trash2 size={15} aria-hidden="true" />
                    )}
                    {deleting ? 'Deleting…' : 'Yes, delete it'}
                  </button>
                </div>
                {deleteError && (
                  <p className="form-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{deleteError}</span>
                  </p>
                )}
              </div>
            )}
          </section>
        )}
      </form>

      {isPublishing && <PublishOverlay message={progressMessage} />}
    </>
  );
}
