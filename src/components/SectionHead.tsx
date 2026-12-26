import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface SectionHeadProps {
  eyebrow: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionTo?: string;
  children?: ReactNode;
}

export function SectionHead({ eyebrow, title, description, actionLabel, actionTo, children }: SectionHeadProps) {
  return (
    <div className="section-head">
      <div className="section-head-copy">
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {description && <p className="section-desc">{description}</p>}
      </div>
      {children}
      {actionLabel && actionTo && (
        <Link to={actionTo} className="text-link section-action">
          {actionLabel} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
