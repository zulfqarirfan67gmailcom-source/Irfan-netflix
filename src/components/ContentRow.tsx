import {useRef} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Plus,
  Check,
  ThumbsUp,
  ChevronDown,
} from 'lucide-react';
import {UI_STRINGS} from '../i18n.ts';
import type {LangMode, MediaItem, WatchProgress} from '../types.ts';
import {PosterImage} from './PosterImage.tsx';

interface ContentRowProps {
  title: string;
  items: MediaItem[];
  isTopTen?: boolean;
  progressMap?: Record<string, WatchProgress>;
  onPlay: (item: MediaItem) => void;
  onMoreInfo: (item: MediaItem) => void;
  isInList: (id: string) => boolean;
  onToggleList: (item: MediaItem) => void;
  isLiked: (id: string) => boolean;
  onToggleLike: (id: string) => void;
  lang: LangMode;
}

export function ContentRow({
  title,
  items,
  isTopTen = false,
  progressMap = {},
  onPlay,
  onMoreInfo,
  isInList,
  onToggleList,
  isLiked,
  onToggleLike,
  lang,
}: ContentRowProps) {
  const t = UI_STRINGS[lang];
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scrollRow = (dir: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.8, 320);
    el.scrollBy({
      left: dir === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section className="group/row relative py-4 sm:py-5">
      <div className="mx-auto mb-2.5 flex max-w-[1600px] items-baseline justify-between px-4 sm:px-8 lg:px-14">
        <h2 className="text-base font-semibold tracking-tight text-[#e5e5e5] sm:text-xl">
          {title}
        </h2>
      </div>

      <div className="relative mx-auto max-w-[1600px]">
        {/* Left chevron */}
        <button
          type="button"
          onClick={() => scrollRow('left')}
          aria-label={`Scroll ${title} left`}
          className="absolute inset-y-0 left-0 z-20 hidden w-12 cursor-pointer items-center justify-center bg-black/55 text-white opacity-0 transition-opacity duration-200 hover:bg-black/80 group-hover/row:opacity-100 md:flex"
        >
          <ChevronLeft className="h-8 w-8" />
        </button>

        {/* Cards Rail */}
        <div
          ref={scrollerRef}
          dir="ltr"
          className="hide-scrollbar flex gap-2.5 overflow-x-auto scroll-smooth px-4 py-2 sm:gap-3 sm:px-8 lg:px-14"
        >
          {items.map((item, idx) => {
            const saved = isInList(item.id);
            const liked = isLiked(item.id);
            const prog = progressMap[item.id];
            const progressPct =
              prog && prog.duration > 0
                ? Math.min(98, Math.max(4, Math.round((prog.currentTime / prog.duration) * 100)))
                : 0;

            return (
              <div
                key={item.id}
                className={`group/card relative shrink-0 ${
                  isTopTen
                    ? 'flex w-[250px] items-end sm:w-[275px] lg:w-[295px]'
                    : 'w-[210px] sm:w-[245px] lg:w-[270px]'
                }`}
              >
                {isTopTen && (
                  <span
                    className="top10-stroke pointer-events-none -mr-5 select-none text-[125px] sm:-mr-6 sm:text-[148px]"
                    aria-hidden="true"
                  >
                    {idx + 1}
                  </span>
                )}

                <div
                  className={`relative z-10 overflow-hidden rounded bg-[#181818] transition-transform duration-200 ease-out group-hover/card:z-30 group-hover/card:scale-[1.06] group-hover/card:shadow-[0_14px_34px_rgba(0,0,0,0.8)] ${
                    isTopTen ? 'aspect-[16/10] flex-1' : 'aspect-video w-full'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlay(item)}
                    className="block h-full w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#e50914]"
                    aria-label={`${t.play} ${item.title}`}
                  >
                    <PosterImage
                      src={item.image}
                      alt={item.title}
                      title={item.title}
                      category={item.category}
                      year={item.year}
                    />
                  </button>

                  {item.isOriginal && (
                    <span
                      className="font-display pointer-events-none absolute top-2 left-2.5 text-2xl leading-none text-[#e50914] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                      aria-hidden="true"
                    >
                      N
                    </span>
                  )}

                  {item.isLive && (
                    <span className="pointer-events-none absolute top-2 right-2 rounded bg-[#e50914] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {t.liveBadge}
                    </span>
                  )}

                  {progressPct > 0 && (
                    <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
                      <div
                        className="h-full bg-[#e50914]"
                        style={{width: `${progressPct}%`}}
                      />
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/45 to-transparent p-3 opacity-0 transition-opacity duration-200 group-hover/card:pointer-events-auto group-hover/card:opacity-100">
                    <div className="mb-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlay(item);
                        }}
                        aria-label={`${t.play} ${item.title}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-black transition-colors hover:bg-white/85"
                      >
                        <Play className="ml-0.5 h-4 w-4 fill-black" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleList(item);
                        }}
                        aria-label={saved ? 'Remove from My List' : 'Add to My List'}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-black/50 text-white transition-colors hover:border-white"
                      >
                        {saved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLike(item.id);
                        }}
                        aria-label={liked ? 'Unlike' : 'Like'}
                        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                          liked
                            ? 'border-[#e50914] bg-[#e50914] text-white'
                            : 'border-white/60 bg-black/50 text-white hover:border-white'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoreInfo(item);
                        }}
                        aria-label={`${t.moreInfo} ${item.title}`}
                        className="ml-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-black/50 text-white transition-colors hover:border-white"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="truncate text-xs font-semibold text-white sm:text-[13px]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#b3b3b3] tabular-nums">
                      {item.year} · {item.duration} · {item.language ?? item.quality}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right chevron */}
        <button
          type="button"
          onClick={() => scrollRow('right')}
          aria-label={`Scroll ${title} right`}
          className="absolute inset-y-0 right-0 z-20 hidden w-12 cursor-pointer items-center justify-center bg-black/55 text-white opacity-0 transition-opacity duration-200 hover:bg-black/80 group-hover/row:opacity-100 md:flex"
        >
          <ChevronRight className="h-8 w-8" />
        </button>
      </div>
    </section>
  );
}
