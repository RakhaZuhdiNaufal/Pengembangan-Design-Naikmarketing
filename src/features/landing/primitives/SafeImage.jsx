import { useState } from 'react';

// Img dengan fallback
export default function SafeImage({ src, alt = '', className = '', fallback = null, priority = false, ...rest }) {
  const [errored, setErrored] = useState(false);
  if (errored || !src) return fallback;
  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchpriority={priority ? 'high' : 'auto'}
      decoding="async"
      className={className}
      onError={() => setErrored(true)}
      {...rest}
    />
  );
}
