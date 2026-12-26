import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { assetUrl, cx } from '../lib/format';

interface CoverProps {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

export function Cover({ src, alt, className, eager }: CoverProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  useEffect(() => {
    setStatus('loading');
  }, [src]);

  return (
    <div className={cx('cover', className)} data-state={status}>
      {status === 'error' ? (
        <div className="cover-fallback" role="img" aria-label={`${alt} (cover unavailable)`}>
          <ImageOff size={24} aria-hidden="true" />
          <span>Cover unavailable</span>
        </div>
      ) : (
        <img
          src={assetUrl(src)}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
        />
      )}
    </div>
  );
}
