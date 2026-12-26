import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { cx } from '../lib/format';

export type LiveState = 'waiting' | 'live' | 'timeout';

interface PublishSuccessProps {
  eyebrow: string;
  heading: string;
  description: string;
  commitUrl: string;
  actionsUrl: string;
  openTo: string;
  openLabel: string;
  backTo: string;
  liveState: LiveState;
}

export function PublishSuccess({
  eyebrow,
  heading,
  description,
  commitUrl,
  actionsUrl,
  openTo,
  openLabel,
  backTo,
  liveState,
}: PublishSuccessProps) {
  return (
    <div className="container success-page">
      <div className="success-card">
        <div className={cx('success-mark', liveState === 'live' && 'is-live')}>
          <Check size={34} strokeWidth={2.4} aria-hidden="true" />
        </div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{heading}</h1>
        <p className="success-desc">{description}</p>

        <div className={cx('live-status', `is-${liveState}`)} role="status">
          {liveState === 'waiting' && (
            <>
              <Loader2 size={22} className="spin" aria-hidden="true" />
              <div>
                <strong>Saved to GitHub.</strong>
                <span>GitHub Pages is rebuilding. This usually takes 30 to 90 seconds.</span>
              </div>
            </>
          )}
          {liveState === 'live' && (
            <>
              <CheckCircle2 size={22} aria-hidden="true" />
              <div>
                <strong>Your update is live.</strong>
                <span>The library and the new pages are now on your site.</span>
              </div>
            </>
          )}
          {liveState === 'timeout' && (
            <>
              <Clock size={22} aria-hidden="true" />
              <div>
                <strong>Your commit is saved.</strong>
                <span>
                  The live site has not refreshed yet. Check GitHub Actions for the build, then open the
                  new page below.
                </span>
              </div>
            </>
          )}
        </div>

        <div className="success-actions">
          {liveState === 'waiting' ? (
            <span className="btn btn-primary btn-lg is-disabled" aria-disabled="true">
              <Loader2 size={18} className="spin" aria-hidden="true" />
              {openLabel}
            </span>
          ) : (
            <Link to={openTo} className="btn btn-primary btn-lg">
              {openLabel} <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          )}
          <Link to={backTo} className="btn btn-ghost btn-lg">
            <ArrowLeft size={18} aria-hidden="true" /> Back to Studio
          </Link>
        </div>

        <div className="success-links">
          <a href={commitUrl} target="_blank" rel="noreferrer">
            View commit <ExternalLink size={14} aria-hidden="true" />
          </a>
          <a href={actionsUrl} target="_blank" rel="noreferrer">
            GitHub Actions <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
