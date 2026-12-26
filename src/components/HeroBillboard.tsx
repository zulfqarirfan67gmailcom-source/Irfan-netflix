import {useEffect, useState} from 'react';
import {Info, Play, Plus, Check} from 'lucide-react';
import {UI_STRINGS} from '../i18n.ts';
import type {LangMode, MediaItem} from '../types.ts';
import {PosterImage} from './PosterImage.tsx';

interface HeroBillboardProps {
  items: MediaItem[];
  onPlay: (item: MediaItem) => void;
  onMoreInfo: (item: MediaItem) => void;
  isInList: (id: string) => boolean;
  onToggleList: (item: MediaItem) => void;
  lang: LangMode;
}

export function HeroBillboard({
  items,
  onPlay,
  onMoreInfo,
  isInList,
  onToggleList,
  lang,
}: HeroBillboardProps) {
  const t = UI_STRINGS[lang];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [items.length]);

  const current = items[activeIndex] ?? items[0];
  if (!current) return null;

  const saved = isInList(current.id);

  return (
    <section className="relative h-[70vh] min-h-[500px] max-h-[780px] w-full overflow-hidden bg-[#141414]">
      {/* Backdrop Key Art */}
      <div className="absolute inset-0">
        <PosterImage
          key={current.id}
          src={current.backdrop ?? current.image}
          alt={current.title}
          title={current.title}
          category={current.category}
          year={current.year}
          priority
        />
      </div>

      {/* Measured Netflix contrast scrims */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#141414]/95 via-[#141414]/55 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/25 to-black/30"
        aria-hidden="true"
      />

      {/* Foreground Copy & Actions */}
      <div className="relative mx-auto flex h-full max-w-[1600px] items-end px-4 pb-16 sm:px-8 sm:pb-20 lg:px-14 lg:pb-24">
        <div className="max-w-xl lg:max-w-2xl">
          <div className="mb-2 flex items-center gap-2">
            <span className="font-display text-2xl leading-none tracking-wider text-[#e50914]">
              N
            </span>
            <span className="text-xs font-semibold tracking-[0.26em] text-[#e5e5e5] uppercase">
              {current.category === 'cricket'
                ? 'Cricket'
                : current.category === 'songs'
                  ? 'Music'
                  : 'Film'}
            </span>
          </div>

          <h1 className="font-display text-balance text-[clamp(3rem,6.5vw,5.4rem)] leading-[0.95] tracking-wide text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.75)]">
            {current.title}
          </h1>

          {/* Unboxed metadata */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-[#d4d4d4] tabular-nums sm:text-sm">
            <span>{current.year}</span>
            <span aria-hidden="true" className="text-[#808080]">·</span>
            <span>{current.duration}</span>
            <span aria-hidden="true" className="text-[#808080]">·</span>
            <span>{current.genre}</span>
            <span aria-hidden="true" className="text-[#808080]">·</span>
            <span className="font-semibold text-white">{current.quality}</span>
          </div>

          <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-relaxed text-[#e5e5e5]/92 sm:text-base">
            {current.description}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onPlay(current)}
              className="flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded bg-white px-6 py-2.5 text-sm font-bold text-black transition-colors hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-7 sm:py-3 sm:text-base"
            >
              <Play className="h-5 w-5 fill-black text-black" aria-hidden="true" />
              {t.play}
            </button>

            <button
              type="button"
              onClick={() => onMoreInfo(current)}
              className="flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded bg-[#6d6d6e]/70 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d6d6e]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-7 sm:py-3 sm:text-base"
            >
              <Info className="h-5 w-5" aria-hidden="true" />
              {t.moreInfo}
            </button>

            <button
              type="button"
              onClick={() => onToggleList(current)}
              aria-label={saved ? 'Remove from My List' : 'Add to My List'}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-black/35 text-white transition-colors hover:border-white hover:bg-white/15 sm:h-12 sm:w-12"
            >
              {saved ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Rating + Hero Slide Switcher */}
        <div className="ms-auto hidden flex-col items-end gap-4 sm:flex">
          <div className="flex items-center gap-2">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Show ${item.title}`}
                className={`h-1 cursor-pointer transition-all duration-200 ${
                  idx === activeIndex ? 'w-7 bg-[#e50914]' : 'w-3.5 bg-white/40 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
          <div className="bg-black/55 px-4 py-1.5 text-xs font-medium tracking-wider text-white/90">
            {current.rating}
          </div>
        </div>
      </div>
    </section>
  );
}
