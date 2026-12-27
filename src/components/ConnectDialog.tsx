import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Github,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useGitHub } from '../context/GitHubContext';
import { GitHubError } from '../lib/github';

interface ConnectDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ConnectDialog({ open, onClose }: ConnectDialogProps) {
  const { config, isConnected, repoUrl, connect, disconnect } = useGitHub();
  const [owner, setOwner] = useState(config.owner);
  const [repo, setRepo] = useState(config.repo);
  const [branch, setBranch] = useState(config.branch || 'main');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setOwner(config.owner);
    setRepo(config.repo);
    setBranch(config.branch || 'main');
    setToken('');
    setError(null);
    setShowToken(false);
    setBusy(false);
  }, [open, config.owner, config.repo, config.branch]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!owner.trim() || !repo.trim()) {
      setError('Enter the repository owner and name.');
      return;
    }
    if (!token.trim()) {
      setError('Paste a fine-grained GitHub token.');
      tokenRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      await connect({ owner, repo, branch, token });
      onClose();
    } catch (caught) {
      if (caught instanceof GitHubError) setError(caught.message);
      else setError('Could not connect to GitHub. Check the details and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = () => {
    disconnect();
    setToken('');
    setError(null);
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="connect-dialog" role="dialog" aria-modal="true" aria-label="Connect GitHub">
        <div className="connect-head">
          <div className="connect-heading">
            <span className="connect-icon">
              <Github size={20} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Creator Studio</p>
              <h2>{isConnected ? 'GitHub is connected.' : 'Connect your GitHub repo.'}</h2>
            </div>
          </div>
          <button type="button" className="icon-button icon-button-quiet" onClick={onClose} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {isConnected ? (
          <div className="connect-body">
            <div className="connected-card">
              <CheckCircle2 size={26} aria-hidden="true" />
              <div>
                <strong>
                  {config.owner}/{config.repo}
                </strong>
                <span>
                  Branch <code>{config.branch}</code> · uploads are committed straight to this repository.
                </span>
              </div>
            </div>
            <p className="connect-security">
              <ShieldCheck size={16} aria-hidden="true" />
              Your token is kept in this tab only. Closing the tab signs you out.
            </p>
            <div className="connect-actions">
              <button type="button" className="btn btn-danger-outline" onClick={handleDisconnect}>
                Disconnect
              </button>
              <a href={repoUrl} target="_blank" rel="noreferrer" className="btn btn-ghost">
                Open repo <ExternalLink size={15} aria-hidden="true" />
              </a>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form className="connect-body" onSubmit={handleSubmit}>
            <ol className="connect-steps">
              <li>
                <span className="step-num">1</span>
                <div>
                  <strong>Create a fine-grained token</strong>
                  <p>
                    Open GitHub token settings and choose <em>Generate new token</em>.{' '}
                    <a
                      href="https://github.com/settings/personal-access-tokens/new"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open token settings <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </p>
                </div>
              </li>
              <li>
                <span className="step-num">2</span>
                <div>
                  <strong>Give it access to this repo only</strong>
                  <p>
                    Repository access: <em>Only select repositories</em> →{' '}
                    <code>{owner || 'owner'}/{repo || 'repo'}</code>. Permissions:{' '}
                    <em>Contents: Read and write</em>.
                  </p>
                </div>
              </li>
              <li>
                <span className="step-num">3</span>
                <div>
                  <strong>Paste the token below</strong>
                  <p>Panel checks the repo and branch before saving the connection.</p>
                </div>
              </li>
            </ol>

            <div className="connect-fields">
              <label className="field">
                <span>Repository owner</span>
                <input
                  type="text"
                  value={owner}
                  onChange={(event) => setOwner(event.target.value)}
                  placeholder="your-username"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                />
              </label>
              <label className="field">
                <span>Repository name</span>
                <input
                  type="text"
                  value={repo}
                  onChange={(event) => setRepo(event.target.value)}
                  placeholder="mangashelf"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                />
              </label>
              <label className="field">
                <span>Branch</span>
                <input
                  type="text"
                  value={branch}
                  onChange={(event) => setBranch(event.target.value)}
                  placeholder="main"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                />
              </label>
              <label className="field field-token">
                <span>Fine-grained token</span>
                <div className="token-input">
                  <input
                    ref={tokenRef}
                    type={showToken ? 'text' : 'password'}
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    placeholder="github_pat_..."
                    autoComplete="off"
                    spellCheck={false}
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="icon-button icon-button-quiet"
                    onClick={() => setShowToken((value) => !value)}
                    aria-label={showToken ? 'Hide token' : 'Show token'}
                    disabled={busy}
                  >
                    {showToken ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
              </label>
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <p className="connect-security">
              <ShieldCheck size={16} aria-hidden="true" />
              The token stays in this tab's session storage. It is sent only to GitHub and never
              committed to the repository.
            </p>

            <div className="connect-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <Loader2 size={17} className="spin" aria-hidden="true" /> : <Github size={17} aria-hidden="true" />}
                {busy ? 'Checking access…' : 'Connect and verify'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
