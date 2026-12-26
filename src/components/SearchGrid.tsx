import {Play, Plus, Check, ChevronDown, RefreshCw, Loader2, Trash2} from 'lucide-react';
import {UI_STRINGS} from '../i18n.ts';
import type {LangMode, MediaItem} from '../types.ts';
import {PosterImage} from './PosterImage.tsx';

export type SearchFilter = 'all' | 'world' | 'films' | 'songs' | 'cricket' | 'upcoming';

interface SearchGridProps {
  heading: string;
  items: MediaItem[];
  loading: boolean;
  loadingMore?: boolean;
  hasMore?: boolean;
  error: string | null;
  filter: SearchFilter;
  showFilters?: boolean;
  onFilterChange?: (filter: SearchFilter) => void;
  onLoadMore?: () => void;
  onRetry?: () => void;
  onPlay: (item: MediaItem) => void;
  onMoreInfo: (item: MediaItem) => void;
  onRemoveCustomLink?: (id: string) => void;
  onRemoveMyFilm?: (id: string) => void;
  isInList: (id: string) => boolean;
  onToggleList: (item: MediaItem) => void;
  lang: LangMode;
  compactTop?: boolean;
}

export function SearchGrid({
  heading,
  items,
  loading,
  loadingMore = false,
  hasMore = false,
  error,
  filter,
  showFilters = false,
  onFilterChange,
  onLoadMore,
  onRetry,
  onPlay,
  onMoreInfo,
  onRemoveCustomLink,
  onRemoveMyFilm,
  isInList,
  onToggleList,
  lang,
  compactTop = false,
}: SearchGridProps) {
  const t = UI_STRINGS[lang];

  const filters: Array<{id: SearchFilter; label: string}> = [
    {id: 'all', label: t.navHome},
    {id: 'films', label: t.navFilms},
    {id: 'songs', label: t.navSongs},
    {id: 'cricket', label: t.navCricket},
    {id: 'upcoming', label: t.navUpcoming},
  ];

  return (
    <section
      className={`mx-auto min-h-[55vh] max-w-[1600px] px-4 pb-20 sm:px-8 lg:px-14 ${
        compactTop ? 'pt-6' : 'pt-24'
      }`}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {heading}
        </h1>

        {showFilters && onFilterChange && (
          <div className="flex flex-wrap items-center gap-1 rounded bg-[#202020] p-1">
            {filters.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFilterChange(f.id)}
                  className={`cursor-pointer whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                    active ? 'bg-[#e50914] text-white' : 'text-[#b3b3b3] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded bg-[#232323] p-5">
          <p className="text-sm text-[#e5e5e5]">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="flex cursor-pointer items-center gap-2 rounded bg-[#e50914] px-4 py-2 text-xs font-semibold text-white hover:bg-[#f40612]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t.retry}
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({length: 10}).map((_, i) => (
            <div
              key={i}
              className="aspect-video w-full animate-pulse rounded bg-[#232323]"
              aria-hidden="true"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-lg font-medium text-white">{t.noTitles}</p>
          <p className="mt-2 max-w-md text-sm text-[#b3b3b3]">{t.noTitlesSub}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {items.map((item) => {
              const saved = isInList(item.id);
              return (
                <div
                  key={item.id}
                  className="group relative overflow-hidden rounded bg-[#181818] transition-transform duration-200 hover:z-20 hover:scale-[1.04]"
                >
                  <div className="relative aspect-video w-full">
                    <button
                      type="button"
                      onClick={() => onPlay(item)}
                      aria-label={`${t.play} ${item.title}`}
                      className="block h-full w-full cursor-pointer text-start"
                    >
                      <PosterImage
                        src={item.image}
                        alt={item.title}
                        title={item.title}
                        category={item.category}
                        year={item.year}
                      />
                    </button>

                    {item.isLive && (
                      <span className="pointer-events-none absolute top-2 right-2 rounded bg-[#e50914] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {t.liveBadge}
                      </span>
                    )}

                    <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/40 to-transparent p-2.5 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPlay(item)}
                          aria-label={`${t.play} ${item.title}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-black hover:bg-white/85"
                        >
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-black" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleList(item)}
                          aria-label={saved ? 'Remove from My List' : 'Add to My List'}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-black/50 text-white hover:border-white"
                        >
                          {saved ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        </button>
                        {((item.isCustomLink && onRemoveCustomLink) ||
                          (item.isMyFilm && onRemoveMyFilm)) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (item.isMyFilm && onRemoveMyFilm) onRemoveMyFilm(item.id);
                              else if (item.isCustomLink && onRemoveCustomLink)
                                onRemoveCustomLink(item.id);
                            }}
                            aria-label={t.remove}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-black/50 text-white hover:border-[#e50914] hover:text-[#e50914]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onMoreInfo(item)}
                          aria-label={`${t.moreInfo} ${item.title}`}
                          className="ms-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-black/50 text-white hover:border-white"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5">
                    <p className="truncate text-xs font-semibold text-white sm:text-sm">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#b3b3b3] tabular-nums">
                      {item.year} · {item.duration}
                      {item.language ? ` · ${item.language}` : ''}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {hasMore && onLoadMore && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="flex cursor-pointer items-center gap-2 rounded bg-[#232323] px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#e50914] disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                {loadingMore ? t.loading : t.loadMore}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
