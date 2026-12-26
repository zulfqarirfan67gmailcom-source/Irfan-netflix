import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Radio, Sparkles, Upload, Users} from 'lucide-react';
import {ALL_CURATED_ITEMS, CATALOG_ROWS, HERO_ITEMS} from './data/catalog.ts';
import {UI_STRINGS, isRtlLang} from './i18n.ts';
import type {
  AudioLangFilter,
  CatalogRow,
  CountryFilter,
  DurationFilter,
  GenreFilter,
  LangMode,
  LiveRoomInfo,
  MediaItem,
  WatchProgress,
} from './types.ts';
import {Navbar, type NavTab} from './components/Navbar.tsx';
import {HeroBillboard} from './components/HeroBillboard.tsx';
import {ContentRow} from './components/ContentRow.tsx';
import {DetailModal} from './components/DetailModal.tsx';
import {VideoPlayer} from './components/VideoPlayer.tsx';
import {SearchGrid, type SearchFilter} from './components/SearchGrid.tsx';
import {WorldFilterBar} from './components/WorldFilterBar.tsx';
import {LinkPlayerModal} from './components/LinkPlayerModal.tsx';
import {UploadFilmModal} from './components/UploadFilmModal.tsx';
import {AutoFilmMakerModal} from './components/AutoFilmMakerModal.tsx';
import {LiveDramaModal} from './components/LiveDramaModal.tsx';
import {deleteMyFilm, loadAllMyFilms, saveUploadedFilm} from './utils/myFilmsDb.ts';

const STORAGE_LIST = 'netflix_free_mylist_v1';
const STORAGE_LINKS = 'netflix_free_links_v1';
const STORAGE_LIKES = 'netflix_free_likes_v1';
const STORAGE_PROGRESS = 'netflix_free_progress_v1';
const STORAGE_LANG = 'netflix_free_lang_v2';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getRowTitle(row: CatalogRow, lang: LangMode): string {
  if (lang === 'ur') return row.titleUr;
  if (lang === 'hi') return row.titleHi;
  if (lang === 'sd') return row.titleSd;
  return row.title;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [lang, setLang] = useState<LangMode>(() => {
    const saved = readJson<string>(STORAGE_LANG, 'en');
    return ['en', 'ur', 'hi', 'sd'].includes(saved) ? (saved as LangMode) : 'en';
  });

  const t = UI_STRINGS[lang];
  const rtl = isRtlLang(lang);

  const [heroItems, setHeroItems] = useState<MediaItem[]>(HERO_ITEMS);
  const [rows, setRows] = useState<CatalogRow[]>(CATALOG_ROWS);

  const [myList, setMyList] = useState<MediaItem[]>(() =>
    readJson<MediaItem[]>(STORAGE_LIST, []),
  );
  const [savedLinks, setSavedLinks] = useState<MediaItem[]>(() =>
    readJson<MediaItem[]>(STORAGE_LINKS, []),
  );
  const [likedIds, setLikedIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_LIKES, []),
  );
  const [progressMap, setProgressMap] = useState<Record<string, WatchProgress>>(() =>
    readJson<Record<string, WatchProgress>>(STORAGE_PROGRESS, {}),
  );

  // World Filters + Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<SearchFilter>('all');
  const [countryFilter, setCountryFilter] = useState<CountryFilter>('all');
  const [genreFilter, setGenreFilter] = useState<GenreFilter>('all');
  const [audioLangFilter, setAudioLangFilter] = useState<AudioLangFilter>('all');
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all');

  const [liveItems, setLiveItems] = useState<MediaItem[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [livePage, setLivePage] = useState(1);
  const [liveHasMore, setLiveHasMore] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveLoadingMore, setLiveLoadingMore] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [myFilms, setMyFilms] = useState<MediaItem[]>([]);
  const [liveRooms, setLiveRooms] = useState<LiveRoomInfo[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const signalListenersRef = useRef<Set<(msg: Record<string, unknown>) => void>>(new Set());

  // Modals & Player
  const [detailItem, setDetailItem] = useState<MediaItem | null>(null);
  const [playingItem, setPlayingItem] = useState<MediaItem | null>(null);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [autoFilmModalOpen, setAutoFilmModalOpen] = useState(false);
  const [liveModal, setLiveModal] = useState<{
    mode: 'broadcast' | 'watch';
    room: LiveRoomInfo | null;
  } | null>(null);

  // Keep document lang & dir synced for proper RTL/LTR rendering
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }, [lang, rtl]);

  // Hydrate catalog from backend
  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {heroItems?: MediaItem[]; rows?: CatalogRow[]} | null) => {
        if (data?.heroItems?.length) setHeroItems(data.heroItems);
        if (data?.rows?.length) setRows(data.rows);
      })
      .catch(() => {});
  }, []);

  // Load user's uploaded & auto-edited My Films from IndexedDB
  useEffect(() => {
    let active = true;
    void loadAllMyFilms().then((films) => {
      if (active) setMyFilms(films);
    });
    return () => {
      active = false;
    };
  }, []);

  // Connect single shared WebSocket for real-time live drama broadcasts
  useEffect(() => {
    let unmounted = false;
    let reconnectTimer = 0;

    fetch('/api/live-rooms')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {rooms?: LiveRoomInfo[]} | null) => {
        if (!unmounted && Array.isArray(data?.rooms)) {
          setLiveRooms(data.rooms);
        }
      })
      .catch(() => {});

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
      wsRef.current = socket;

      socket.onopen = () => {
        if (!unmounted) setWsConnected(true);
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          if ((msg.type === 'init' || msg.type === 'rooms:update') && Array.isArray(msg.rooms)) {
            setLiveRooms(msg.rooms as LiveRoomInfo[]);
          }
          signalListenersRef.current.forEach((fn) => fn(msg));
        } catch {
          // ignore malformed messages
        }
      };

      socket.onclose = () => {
        if (wsRef.current === socket) wsRef.current = null;
        if (!unmounted) {
          setWsConnected(false);
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, []);

  const sendSignal = useCallback((payload: Record<string, unknown>): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const subscribeSignal = useCallback(
    (handler: (msg: Record<string, unknown>) => void) => {
      signalListenersRef.current.add(handler);
      return () => {
        signalListenersRef.current.delete(handler);
      };
    },
    [],
  );

  // Persist user data
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LIST, JSON.stringify(myList));
    } catch {
      // ignore
    }
  }, [myList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LINKS, JSON.stringify(savedLinks));
    } catch {
      // ignore
    }
  }, [savedLinks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LIKES, JSON.stringify(likedIds));
    } catch {
      // ignore
    }
  }, [likedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(progressMap));
    } catch {
      // ignore
    }
  }, [progressMap]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LANG, JSON.stringify(lang));
    } catch {
      // ignore
    }
  }, [lang]);

  const hasWorldFilters =
    countryFilter !== 'all' ||
    genreFilter !== 'all' ||
    audioLangFilter !== 'all' ||
    durationFilter !== 'all';

  const fetchLive = useCallback(
    async (
      q: string,
      category: SearchFilter,
      pageToLoad = 1,
      append = false,
    ) => {
      if (append) setLiveLoadingMore(true);
      else setLiveLoading(true);
      setLiveError(null);
      try {
        const params = new URLSearchParams({
          q,
          category,
          country: countryFilter,
          genre: genreFilter,
          audioLang: audioLangFilter,
          duration: durationFilter,
          page: String(pageToLoad),
        });
        const res = await fetch(`/api/search?${params.toString()}`);
        if (!res.ok) throw new Error('Network error');
        const data = (await res.json()) as {
          items?: MediaItem[];
          total?: number;
          hasMore?: boolean;
          page?: number;
          error?: string;
        };
        const incoming = data.items ?? [];
        if (append) {
          setLiveItems((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
          });
        } else {
          setLiveItems(incoming);
        }
        setLiveTotal(data.total ?? incoming.length);
        setLiveHasMore(Boolean(data.hasMore));
        setLivePage(pageToLoad);
        if (data.error) setLiveError(data.error);
      } catch {
        setLiveError(t.streamErrorFallback);
        if (!append) {
          setLiveItems(
            ALL_CURATED_ITEMS.filter((item) => {
              const catOk =
                category === 'all' || category === 'world' || item.category === category;
              const qOk =
                !q.trim() || item.title.toLowerCase().includes(q.trim().toLowerCase());
              return catOk && qOk;
            }),
          );
          setLiveHasMore(false);
        }
      } finally {
        setLiveLoading(false);
        setLiveLoadingMore(false);
      }
    },
    [audioLangFilter, countryFilter, durationFilter, genreFilter, t.streamErrorFallback],
  );

  // Trigger live search when typing, browsing a category tab, or applying world filters
  useEffect(() => {
    const trimmed = searchQuery.trim();
    const isCategoryTab = ['world', 'films', 'songs', 'cricket'].includes(activeTab);

    if (!trimmed && !isCategoryTab && !hasWorldFilters) {
      return;
    }

    const effectiveFilter: SearchFilter = trimmed
      ? searchFilter
      : isCategoryTab
        ? (activeTab as SearchFilter)
        : 'world';

    const timer = window.setTimeout(() => {
      fetchLive(trimmed, effectiveFilter, 1, false);
    }, trimmed ? 320 : 0);

    return () => window.clearTimeout(timer);
  }, [activeTab, fetchLive, hasWorldFilters, searchFilter, searchQuery]);

  const resetFilters = () => {
    setCountryFilter('all');
    setGenreFilter('all');
    setAudioLangFilter('all');
    setDurationFilter('all');
  };

  const isInList = useCallback(
    (id: string) => myList.some((m) => m.id === id),
    [myList],
  );

  const toggleList = useCallback((item: MediaItem) => {
    setMyList((prev) =>
      prev.some((m) => m.id === item.id)
        ? prev.filter((m) => m.id !== item.id)
        : [item, ...prev],
    );
  }, []);

  const isLiked = useCallback(
    (id: string) => likedIds.includes(id),
    [likedIds],
  );

  const toggleLike = useCallback((id: string) => {
    setLikedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const handlePlayCustomLink = useCallback((item: MediaItem, save: boolean) => {
    if (save) {
      setSavedLinks((prev) => [item, ...prev.filter((x) => x.archiveUrl !== item.archiveUrl)]);
    }
    setPlayingItem(item);
  }, []);

  const handleRemoveSavedLink = useCallback((id: string) => {
    setSavedLinks((prev) => prev.filter((x) => x.id !== id));
    setMyList((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const handleMyFilmAdded = useCallback((item: MediaItem, playNow: boolean) => {
    setMyFilms((prev) => [item, ...prev.filter((m) => m.id !== item.id)]);
    if (playNow) setPlayingItem(item);
  }, []);

  const handleRemoveMyFilm = useCallback((id: string) => {
    setMyFilms((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target?.directStreamUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.directStreamUrl);
      }
      return prev.filter((m) => m.id !== id);
    });
    setMyList((prev) => prev.filter((m) => m.id !== id));
    void deleteMyFilm(id).catch(() => {});
  }, []);

  const handleSaveLiveRecording = useCallback(
    async (blob: Blob, recTitle: string, recGenre: string, recLanguage: string) => {
      const saved = await saveUploadedFilm({
        file: blob,
        title: recTitle,
        description: 'Recorded live drama saved to My Films.',
        genre: `${recGenre} · Live Recording`,
        language: recLanguage,
      });
      setMyFilms((prev) => [saved, ...prev]);
    },
    [],
  );

  const saveProgress = useCallback(
    (item: MediaItem, currentTime: number, duration: number) => {
      if (!duration || currentTime < 2) return;
      setProgressMap((prev) => ({
        ...prev,
        [item.id]: {item, currentTime, duration, updatedAt: Date.now()},
      }));
    },
    [],
  );

  const continueWatchingItems = useMemo(() => {
    return Object.values(progressMap)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 12)
      .map((p) => p.item);
  }, [progressMap]);

  const relatedItems = useMemo(() => {
    if (!detailItem) return [];
    const sameCat = ALL_CURATED_ITEMS.filter(
      (i) => i.id !== detailItem.id && i.category === detailItem.category,
    );
    const others = ALL_CURATED_ITEMS.filter(
      (i) => i.id !== detailItem.id && i.category !== detailItem.category,
    );
    return [...sameCat, ...others].slice(0, 6);
  }, [detailItem]);

  const isSearching = searchQuery.trim().length > 0;
  const isCategoryBrowse = ['world', 'films', 'songs', 'cricket'].includes(activeTab);
  const showWorldGrid = isSearching || isCategoryBrowse || hasWorldFilters;

  const categoryHeading: Record<string, string> = {
    world: t.worldCinema,
    films: t.allFilms,
    songs: t.songsMusic,
    cricket: t.cricketHighlights,
  };

  const activeEffectiveFilter: SearchFilter = isSearching
    ? searchFilter
    : isCategoryBrowse
      ? (activeTab as SearchFilter)
      : 'world';

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#141414] text-white">
      <Navbar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (['world', 'films', 'songs', 'cricket'].includes(tab)) {
            setSearchFilter(tab as SearchFilter);
          } else {
            setSearchFilter('all');
          }
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        lang={lang}
        onChangeLang={setLang}
        onOpenLinkModal={() => setLinkModalOpen(true)}
        onOpenUploadModal={() => setUploadModalOpen(true)}
        onOpenAutoFilmModal={() => setAutoFilmModalOpen(true)}
        onOpenGoLive={() => setLiveModal({mode: 'broadcast', room: null})}
        myListCount={myList.length + myFilms.length}
        hasHistory={continueWatchingItems.length > 0}
        onClearHistory={() => setProgressMap({})}
      />

      <main>
        {activeTab === 'mylist' && !isSearching ? (
          <div className="pt-20">
            <SearchGrid
              heading={t.myFilms}
              items={myFilms}
              loading={false}
              error={null}
              filter="all"
              onPlay={setPlayingItem}
              onMoreInfo={setDetailItem}
              onRemoveMyFilm={handleRemoveMyFilm}
              isInList={isInList}
              onToggleList={toggleList}
              lang={lang}
              compactTop
            />
            {myFilms.length === 0 && (
              <div className="mx-auto -mt-20 mb-12 flex max-w-[1600px] flex-wrap items-center justify-center gap-3 px-4 sm:px-8 lg:px-14">
                <button
                  type="button"
                  onClick={() => setAutoFilmModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded bg-[#e50914] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#f40612]"
                >
                  <Sparkles className="h-4 w-4" />
                  {t.autoFilmTitle}
                </button>
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded bg-[#2a2a2a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3a3a3a]"
                >
                  <Upload className="h-4 w-4" />
                  {t.uploadMyFilm}
                </button>
              </div>
            )}
            <SearchGrid
              heading={t.myList}
              items={[
                ...savedLinks,
                ...myList.filter(
                  (m) =>
                    !savedLinks.some((s) => s.id === m.id) &&
                    !myFilms.some((f) => f.id === m.id),
                ),
              ]}
              loading={false}
              error={null}
              filter="all"
              onPlay={setPlayingItem}
              onMoreInfo={setDetailItem}
              onRemoveCustomLink={handleRemoveSavedLink}
              onRemoveMyFilm={handleRemoveMyFilm}
              isInList={isInList}
              onToggleList={toggleList}
              lang={lang}
              compactTop
            />
          </div>
        ) : showWorldGrid ? (
          <div className="pt-20">
            <WorldFilterBar
              lang={lang}
              onChangeLang={setLang}
              country={countryFilter}
              onChangeCountry={setCountryFilter}
              genre={genreFilter}
              onChangeGenre={setGenreFilter}
              audioLang={audioLangFilter}
              onChangeAudioLang={setAudioLangFilter}
              duration={durationFilter}
              onChangeDuration={setDurationFilter}
              onReset={resetFilters}
              onOpenLinkModal={() => setLinkModalOpen(true)}
              onOpenUploadModal={() => setUploadModalOpen(true)}
              onOpenAutoFilmModal={() => setAutoFilmModalOpen(true)}
              onOpenGoLive={() => setLiveModal({mode: 'broadcast', room: null})}
              showReset={hasWorldFilters}
              totalFound={liveTotal}
            />
            <SearchGrid
              heading={
                isSearching
                  ? `${t.resultsFor}: "${searchQuery.trim()}"`
                  : categoryHeading[activeTab] ?? t.worldCinema
              }
              items={liveItems}
              loading={liveLoading}
              loadingMore={liveLoadingMore}
              hasMore={liveHasMore}
              error={liveError}
              filter={searchFilter}
              showFilters={isSearching}
              onFilterChange={setSearchFilter}
              onLoadMore={() =>
                fetchLive(searchQuery.trim(), activeEffectiveFilter, livePage + 1, true)
              }
              onRetry={() => fetchLive(searchQuery.trim(), activeEffectiveFilter, 1, false)}
              onPlay={setPlayingItem}
              onMoreInfo={setDetailItem}
              isInList={isInList}
              onToggleList={toggleList}
              lang={lang}
              compactTop
            />
          </div>
        ) : (
          <>
            <HeroBillboard
              items={heroItems}
              onPlay={setPlayingItem}
              onMoreInfo={setDetailItem}
              isInList={isInList}
              onToggleList={toggleList}
              lang={lang}
            />

            <div className="relative z-10 -mt-10 bg-gradient-to-b from-transparent via-[#141414] to-[#141414]">
              <WorldFilterBar
                lang={lang}
                onChangeLang={setLang}
                country={countryFilter}
                onChangeCountry={setCountryFilter}
                genre={genreFilter}
                onChangeGenre={setGenreFilter}
                audioLang={audioLangFilter}
                onChangeAudioLang={setAudioLangFilter}
                duration={durationFilter}
                onChangeDuration={setDurationFilter}
                onReset={resetFilters}
                onOpenLinkModal={() => setLinkModalOpen(true)}
                onOpenUploadModal={() => setUploadModalOpen(true)}
                onOpenAutoFilmModal={() => setAutoFilmModalOpen(true)}
                onOpenGoLive={() => setLiveModal({mode: 'broadcast', room: null})}
              />
            </div>

            <div className="relative z-10 space-y-2 pb-16">
              {liveRooms.length > 0 && (
                <section
                  aria-label={t.liveNow}
                  className="mx-auto max-w-[1600px] px-4 py-4 sm:px-8 lg:px-14"
                >
                  <div className="mb-3 flex items-center gap-2.5">
                    <span className="flex items-center gap-1.5 rounded bg-[#e50914] px-2 py-0.5 text-[11px] font-bold text-white">
                      <Radio className="h-3 w-3 animate-pulse" />
                      {t.liveBadge}
                    </span>
                    <h2 className="text-lg font-bold text-white sm:text-xl">{t.liveNow}</h2>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {liveRooms.map((room) => (
                      <div
                        key={room.id}
                        className="flex items-center justify-between gap-4 rounded-lg bg-[#1d1d1d] p-4 ring-1 ring-[#e50914]/40 transition-colors hover:bg-[#252525]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">{room.title}</p>
                          <p className="mt-0.5 truncate text-xs text-[#b3b3b3]">
                            {room.hostName} · {room.genre} · {room.language}
                          </p>
                          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#e5e5e5] tabular-nums">
                            <Users className="h-3.5 w-3.5 text-[#e50914]" />
                            {room.viewerCount} {t.viewersWatching}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLiveModal({mode: 'watch', room})}
                          className="shrink-0 cursor-pointer rounded bg-[#e50914] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#f40612]"
                        >
                          {t.watchLive}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {myFilms.length > 0 && (
                <ContentRow
                  title={t.myFilms}
                  items={myFilms}
                  progressMap={progressMap}
                  onPlay={setPlayingItem}
                  onMoreInfo={setDetailItem}
                  isInList={isInList}
                  onToggleList={toggleList}
                  isLiked={isLiked}
                  onToggleLike={toggleLike}
                  lang={lang}
                />
              )}

              {savedLinks.length > 0 && (
                <ContentRow
                  title={t.savedLinks}
                  items={savedLinks}
                  progressMap={progressMap}
                  onPlay={setPlayingItem}
                  onMoreInfo={setDetailItem}
                  isInList={isInList}
                  onToggleList={toggleList}
                  isLiked={isLiked}
                  onToggleLike={toggleLike}
                  lang={lang}
                />
              )}

              {continueWatchingItems.length > 0 && (
                <ContentRow
                  title={t.continueWatching}
                  items={continueWatchingItems}
                  progressMap={progressMap}
                  onPlay={setPlayingItem}
                  onMoreInfo={setDetailItem}
                  isInList={isInList}
                  onToggleList={toggleList}
                  isLiked={isLiked}
                  onToggleLike={toggleLike}
                  lang={lang}
                />
              )}

              {rows.map((row) => (
                <ContentRow
                  key={row.id}
                  title={getRowTitle(row, lang)}
                  items={row.items}
                  isTopTen={row.isTopTen}
                  progressMap={progressMap}
                  onPlay={setPlayingItem}
                  onMoreInfo={setDetailItem}
                  isInList={isInList}
                  onToggleList={toggleList}
                  isLiked={isLiked}
                  onToggleLike={toggleLike}
                  lang={lang}
                />
              ))}
            </div>
          </>
        )}
      </main>

      {/* Quiet Dark Footer */}
      <footer className="border-t border-white/10 bg-[#141414] px-4 py-12 text-[#808080] sm:px-8 lg:px-14">
        <div className="mx-auto max-w-[1200px]">
          <p className="netflix-wordmark mb-6 text-2xl">NETFLIX</p>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 sm:text-[13px]">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveTab('world');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              className="cursor-pointer text-start hover:underline"
            >
              {t.navWorld}
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveTab('films');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              className="cursor-pointer text-start hover:underline"
            >
              {t.navFilms}
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveTab('songs');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              className="cursor-pointer text-start hover:underline"
            >
              {t.navSongs}
            </button>
            <button
              type="button"
              onClick={() => setLinkModalOpen(true)}
              className="cursor-pointer text-start hover:underline"
            >
              {t.playAnyLink}
            </button>
          </div>
          <p className="mt-8 text-xs text-[#6e6e6e]">{t.footerTagline}</p>
        </div>
      </footer>

      {detailItem && (
        <DetailModal
          item={detailItem}
          relatedItems={relatedItems}
          onClose={() => setDetailItem(null)}
          onPlay={(item) => setPlayingItem(item)}
          onSelectItem={(item) => setDetailItem(item)}
          isInList={isInList(detailItem.id)}
          onToggleList={toggleList}
          isLiked={isLiked(detailItem.id)}
          onToggleLike={toggleLike}
          lang={lang}
          onChangeLang={setLang}
        />
      )}

      {linkModalOpen && (
        <LinkPlayerModal
          lang={lang}
          savedLinks={savedLinks}
          onClose={() => setLinkModalOpen(false)}
          onPlayLink={handlePlayCustomLink}
          onRemoveSavedLink={handleRemoveSavedLink}
        />
      )}

      {uploadModalOpen && (
        <UploadFilmModal
          lang={lang}
          onClose={() => setUploadModalOpen(false)}
          onUploaded={handleMyFilmAdded}
        />
      )}

      {autoFilmModalOpen && (
        <AutoFilmMakerModal
          lang={lang}
          onClose={() => setAutoFilmModalOpen(false)}
          onFilmCreated={handleMyFilmAdded}
        />
      )}

      {liveModal && (
        <LiveDramaModal
          mode={liveModal.mode}
          initialRoom={liveModal.room}
          lang={lang}
          wsConnected={wsConnected}
          sendSignal={sendSignal}
          subscribeSignal={subscribeSignal}
          onClose={() => setLiveModal(null)}
          onSaveRecording={handleSaveLiveRecording}
        />
      )}

      {playingItem && (
        <VideoPlayer
          item={playingItem}
          initialTime={progressMap[playingItem.id]?.currentTime ?? 0}
          onClose={() => setPlayingItem(null)}
          onProgress={saveProgress}
          lang={lang}
          onChangeLang={setLang}
        />
      )}
    </div>
  );
}
