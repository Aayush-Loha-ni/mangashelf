import { useEffect, useRef, useState } from 'react';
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
  const imgRef = useRef<HTMLImageElement | null>(null);
  const url = assetUrl(src);

  useEffect(() => {
    setStatus('loading');
    const img = imgRef.current;
    // A cached image can finish before the load handler runs. Check it here.
    if (img?.complete) {
      setStatus(img.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [url]);

  return (
    <div className={cx('cover', className)} data-state={status}>
      {status === 'error' ? (
        <div className="cover-fallback" role="img" aria-label={`${alt} (cover unavailable)`}>
          <ImageOff size={24} aria-hidden="true" />
          <span>Cover unavailable</span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={url}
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
