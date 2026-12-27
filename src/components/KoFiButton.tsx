import { Heart } from 'lucide-react';

export const KOFI_URL = 'https://ko-fi.com/aayume';

interface KoFiButtonProps {
  className?: string;
  label?: string;
}

export function KoFiButton({ className, label = 'Support on Ko-fi' }: KoFiButtonProps) {
  return (
    <a
      href={KOFI_URL}
      target="_blank"
      rel="noreferrer"
      className={className ? `kofi-button ${className}` : 'kofi-button'}
    >
      <Heart size={15} aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
