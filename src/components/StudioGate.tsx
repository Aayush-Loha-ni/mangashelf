import { Github, GitCommitHorizontal, Image, ShieldCheck, UploadCloud } from 'lucide-react';
import { useAppActions } from '../context/AppActionsContext';

export function StudioGate() {
  const { openConnect } = useAppActions();

  return (
    <div className="container studio-gate">
      <div className="gate-card">
        <div className="gate-icon">
          <UploadCloud size={28} aria-hidden="true" />
        </div>
        <p className="eyebrow">Creator Studio</p>
        <h1>Publish straight from your repo.</h1>
        <p className="gate-lede">
          Upload a cover and chapter pages in your browser. Panel compresses the images, writes the
          library entry and sends everything to GitHub as one clean commit. GitHub Pages puts it live.
        </p>

        <div className="gate-steps">
          <div className="gate-step">
            <span className="gate-step-icon">
              <Github size={19} aria-hidden="true" />
            </span>
            <strong>Connect GitHub</strong>
            <p>A fine-grained token with access to one repository.</p>
          </div>
          <div className="gate-step">
            <span className="gate-step-icon">
              <Image size={19} aria-hidden="true" />
            </span>
            <strong>Add your pages</strong>
            <p>Drop in a cover, story details and chapter images.</p>
          </div>
          <div className="gate-step">
            <span className="gate-step-icon">
              <GitCommitHorizontal size={19} aria-hidden="true" />
            </span>
            <strong>Publish</strong>
            <p>One commit goes to your repo and Pages rebuilds the site.</p>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-lg gate-button" onClick={openConnect}>
          <Github size={19} aria-hidden="true" /> Connect GitHub to start
        </button>

        <p className="gate-security">
          <ShieldCheck size={16} aria-hidden="true" />
          The token stays in this browser tab. Panel has no server and never sees your password.
        </p>
      </div>
    </div>
  );
}
