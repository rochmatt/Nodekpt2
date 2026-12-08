import Image from 'next/image';

/** Optimize same-origin uploads; preserve arbitrary seller URLs and SVG fallbacks. */
export default function CatalogImage({ src, alt, priority = false, eager = false, ...props }) {
  const local = typeof src === 'string' && src.startsWith('/') && !src.startsWith('//');
  return <Image {...props} src={src} alt={alt} width={1280} height={800}
    sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
    loading={priority || eager ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined}
    unoptimized={!local || /\.svg(?:[?#]|$)/i.test(src)} />;
}
