'use client';

import { useCallback, useState } from 'react';
import type { ImgHTMLAttributes } from 'react';

type PhotoProps = Pick<ImgHTMLAttributes<HTMLImageElement>, 'className' | 'loading' | 'fetchPriority' | 'width' | 'height'> & {
  src: string;
  alt: string;
};

export default function CatererImage({ src, alt, ...props }: PhotoProps) {
  const [failedSource, setFailedSource] = useState<string>();
  const inspectImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) setFailedSource(src);
  }, [src]);

  if (failedSource === src) return null;
  return <img {...props} ref={inspectImage} src={src} alt={alt} onError={() => setFailedSource(src)} />;
}
