import {useState} from 'react';
import {Film, Music, Trophy, Sparkles} from 'lucide-react';
import type {MediaCategory} from '../types.ts';

interface PosterImageProps {
  src: string;
  alt: string;
  title: string;
  category?: MediaCategory;
  year?: string;
  className?: string;
  priority?: boolean;
}

const FALLBACK_GRADIENTS: Record<MediaCategory, string> = {
  films: 'from-[#2a1012] via-[#1b1b1b] to-[#111111]',
  songs: 'from-[#26141a] via-[#1b1518] to-[#111111]',
  cricket: 'from-[#10261b] via-[#161c18] to-[#101211]',
  upcoming: 'from-[#2b1214] via-[#1c1617] to-[#101010]',
};

export function PosterImage({
  src,
  alt,
  title,
  category = 'films',
  year,
  className = '',
  priority = false,
}: PosterImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const Icon =
    category === 'songs'
      ? Music
      : category === 'cricket'
        ? Trophy
        : category === 'upcoming'
          ? Sparkles
          : Film;

  if (failed || !src) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br p-4 text-center ${FALLBACK_GRADIENTS[category]} ${className}`}
      >
        <Icon className="mb-2 h-6 w-6 text-[#e50914]/80" aria-hidden="true" />
        <span className="font-display line-clamp-2 text-xl tracking-wide text-white/95">
          {title}
        </span>
        {year && (
          <span className="mt-1 text-xs text-[#b3b3b3] tabular-nums">{year}</span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#1a1a1a] ${className}`}>
      {!loaded && (
        <div
          className={`absolute inset-0 bg-gradient-to-br ${FALLBACK_GRADIENTS[category]} animate-pulse`}
          aria-hidden="true"
        />
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
