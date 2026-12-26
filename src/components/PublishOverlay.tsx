import { Loader2 } from 'lucide-react';

export function PublishOverlay({ message }: { message: string }) {
  return (
    <div className="publish-overlay" role="alertdialog" aria-modal="true" aria-label="Publishing to GitHub">
      <div className="publish-modal">
        <div className="publish-spinner">
          <Loader2 size={28} className="spin" aria-hidden="true" />
        </div>
        <p className="eyebrow">Publishing</p>
        <h2>Sending to GitHub…</h2>
        <p role="status">{message}</p>
        <p className="publish-note">Keep this tab open. Each file goes straight to your repository.</p>
      </div>
    </div>
  );
}
