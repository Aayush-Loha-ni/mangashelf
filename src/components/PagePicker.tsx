import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import type { PreparedImage } from '../types';
import { cx, formatBytes, pluralize } from '../lib/format';
import { isAcceptedImage, MAX_UPLOAD_BYTES, prepareImage, revokeImage } from '../lib/images';
import { FileDrop } from './FileDrop';

const MAX_PAGES = 80;

interface PagePickerProps {
  pages: PreparedImage[];
  onChange: (next: PreparedImage[]) => void;
  onBusyChange?: (message: string | null) => void;
  onNotice?: (message: string | null) => void;
  onError?: (message: string | null) => void;
  disabled?: boolean;
  maxPages?: number;
}

export function PagePicker({
  pages,
  onChange,
  onBusyChange,
  onNotice,
  onError,
  disabled = false,
  maxPages = MAX_PAGES,
}: PagePickerProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleFiles = async (files: File[]) => {
    if (busy || disabled) return;
    onError?.(null);
    onNotice?.(null);

    const remaining = maxPages - pages.length;
    if (remaining <= 0) {
      onNotice?.(`This chapter already has the maximum of ${maxPages} pages.`);
      return;
    }

    const sorted = [...files].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
    );
    const invalid = sorted.filter((file) => !isAcceptedImage(file));
    const tooBig = sorted.filter((file) => isAcceptedImage(file) && file.size > MAX_UPLOAD_BYTES);
    const candidates = sorted.filter((file) => isAcceptedImage(file) && file.size <= MAX_UPLOAD_BYTES);
    const overflow = Math.max(0, candidates.length - remaining);
    const usable = candidates.slice(0, remaining);

    if (usable.length === 0) {
      onNotice?.('No pages were added. Use JPG, PNG, WebP or GIF images under 25 MB each.');
      return;
    }

    const added: PreparedImage[] = [];
    const failures: string[] = [];

    const announce = (message: string) => {
      if (!mountedRef.current) return;
      setBusy(message);
      onBusyChange?.(message);
    };

    try {
      for (let index = 0; index < usable.length; index += 1) {
        const file = usable[index];
        announce(`Optimizing ${file.name} · ${index + 1} of ${usable.length}`);
        try {
          const prepared = await prepareImage(file, { kind: 'page' });
          if (!mountedRef.current) {
            revokeImage(prepared);
            return;
          }
          added.push(prepared);
        } catch (caught) {
          failures.push(caught instanceof Error ? caught.message : `Could not prepare ${file.name}.`);
        }
      }
    } finally {
      if (mountedRef.current) {
        setBusy(null);
        onBusyChange?.(null);
        if (added.length > 0) onChange([...pages, ...added]);

        const notes: string[] = [];
        if (invalid.length > 0) {
          notes.push(`${invalid.length} unsupported ${invalid.length === 1 ? 'file was' : 'files were'} skipped`);
        }
        if (tooBig.length > 0) notes.push(`${tooBig.length} ${tooBig.length === 1 ? 'file was' : 'files were'} over 25 MB`);
        if (overflow > 0) notes.push(`${overflow} left out because the limit is ${maxPages} pages`);
        if (failures.length > 0) notes.push(failures[0]);

        if (notes.length > 0) {
          const prefix =
            added.length > 0
              ? `Added ${pluralize(added.length, 'page')}.`
              : 'No pages were added.';
          onNotice?.(`${prefix} ${notes.join('. ')}.`);
        }
      }
    }
  };

  const movePage = (index: number, direction: -1 | 1) => {
    if (busy || disabled) return;
    const target = index + direction;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const removePage = (index: number) => {
    if (busy || disabled) return;
    const target = pages[index];
    revokeImage(target);
    onChange(pages.filter((_, itemIndex) => itemIndex !== index));
  };

  const isDisabled = disabled || Boolean(busy);
  const totalBytes = pages.reduce((sum, page) => sum + page.size, 0);

  return (
    <div className="page-picker">
      <FileDrop
        onFiles={(files) => void handleFiles(files)}
        multiple
        disabled={isDisabled}
        ariaLabel="Choose chapter pages"
        className="pages-drop"
      >
        <span className="drop-icon">
          {busy ? <Loader2 size={22} className="spin" aria-hidden="true" /> : <ImagePlus size={22} aria-hidden="true" />}
        </span>
        <span className="drop-text">
          <strong>{busy || 'Drop chapter pages here'}</strong>
          <span>or click to choose several images. They are added in filename order.</span>
        </span>
      </FileDrop>

      {pages.length > 0 ? (
        <div className="page-editor">
          <div className="page-editor-head">
            <span>
              <strong>{pluralize(pages.length, 'page')}</strong> in reading order
            </span>
            <span>{formatBytes(totalBytes)} after compression</span>
          </div>
          <ol className="page-list">
            {pages.map((page, index) => (
              <li key={page.id} className="page-item">
                <span className="page-item-num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="page-thumb">
                  <img src={page.previewUrl} alt={`Page ${index + 1} preview`} draggable={false} />
                </div>
                <div className="page-item-info">
                  <strong>Page {index + 1}</strong>
                  <span title={page.name}>{page.name}</span>
                  <small>
                    {page.width} × {page.height} · {formatBytes(page.size)}
                  </small>
                </div>
                <div className="page-item-actions">
                  <button
                    type="button"
                    className="icon-button icon-button-quiet"
                    onClick={() => movePage(index, -1)}
                    disabled={isDisabled || index === 0}
                    aria-label={`Move page ${index + 1} earlier`}
                    title="Move earlier"
                  >
                    <ArrowUp size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={cx('icon-button icon-button-quiet')}
                    onClick={() => movePage(index, 1)}
                    disabled={isDisabled || index === pages.length - 1}
                    aria-label={`Move page ${index + 1} later`}
                    title="Move later"
                  >
                    <ArrowDown size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-quiet icon-button-danger"
                    onClick={() => removePage(index)}
                    disabled={isDisabled}
                    aria-label={`Remove page ${index + 1}`}
                    title="Remove page"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        !busy && <p className="pages-empty-hint">No pages yet. Add at least one image to publish this chapter.</p>
      )}
    </div>
  );
}
