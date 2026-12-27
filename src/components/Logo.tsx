import { Link } from 'react-router-dom';

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="logo-mark"
    >
      <rect width="36" height="36" rx="11" fill="var(--accent, #2f52e8)" />
      <rect x="7.5" y="6.5" width="10.5" height="23" rx="3.2" fill="#0a0c10" />
      <rect x="20.5" y="6.5" width="8" height="10.5" rx="2.8" fill="#0a0c10" />
      <rect x="20.5" y="19.5" width="8" height="10" rx="2.8" fill="#f4f4f0" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="MangaShelf home">
      <LogoMark />
      <span className="logo-word">
        mangashelf<span className="logo-dot">.</span>
      </span>
    </Link>
  );
}
