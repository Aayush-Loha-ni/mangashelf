import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';

export function NotFoundPage() {
  return (
    <div className="container not-found-page">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={<Compass size={28} aria-hidden="true" />}
        title="This shelf is empty."
        text="The page you were looking for does not exist. Head back home or browse the library for your next read."
        action={
          <div className="not-found-actions">
            <Link to="/" className="btn btn-primary">
              Back to home
            </Link>
            <Link to="/browse" className="btn btn-ghost">
              Browse stories
            </Link>
          </div>
        }
      />
    </div>
  );
}
