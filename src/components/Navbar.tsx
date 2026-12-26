import {useEffect, useRef, useState} from 'react';
import {
  Search,
  X,
  ChevronDown,
  Menu,
  Bookmark,
  Globe,
  Trash2,
  Link2,
  Upload,
  Radio,
  Sparkles,
} from 'lucide-react';
import {LANG_OPTIONS, UI_STRINGS, isRtlLang} from '../i18n.ts';
import type {LangMode} from '../types.ts';

export type NavTab = 'home' | 'world' | 'films' | 'songs' | 'cricket' | 'mylist';
export type {LangMode};

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  lang: LangMode;
  onChangeLang: (lang: LangMode) => void;
  onOpenLinkModal: () => void;
  onOpenUploadModal: () => void;
  onOpenAutoFilmModal: () => void;
  onOpenGoLive: () => void;
  myListCount: number;
  hasHistory: boolean;
  onClearHistory: () => void;
}

export function Navbar({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  lang,
  onChangeLang,
  onOpenLinkModal,
  onOpenUploadModal,
  onOpenAutoFilmModal,
  onOpenGoLive,
  myListCount,
  hasHistory,
  onClearHistory,
}: NavbarProps) {
  const t = UI_STRINGS[lang];
  const rtl = isRtlLang(lang);

  const navItems: Array<{id: NavTab; label: string}> = [
    {id: 'home', label: t.navHome},
    {id: 'world', label: t.navWorld},
    {id: 'films', label: t.navFilms},
    {id: 'songs', label: t.navSongs},
    {id: 'cricket', label: t.navCricket},
    {id: 'mylist', label: t.navMyList},
  ];

  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-200 ${
        scrolled || searchQuery || mobileMenuOpen
          ? 'bg-[#141414]/98 shadow-[0_2px_16px_rgba(0,0,0,0.65)]'
          : 'bg-gradient-to-b from-black/85 via-black/45 to-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-14">
        {/* Zone 1 & 2: Brand Wordmark + Nav */}
        <div className="flex min-w-0 items-center gap-6 lg:gap-10">
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onSelectTab('home');
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            className="netflix-wordmark shrink-0 cursor-pointer whitespace-nowrap text-[30px] tracking-wider transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e50914] sm:text-[34px]"
            aria-label="Netflix Home"
          >
            NETFLIX
          </button>

          <nav
            className="hidden items-center gap-5 md:flex lg:gap-6"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id && !searchQuery;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSelectTab(item.id);
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  className={`cursor-pointer whitespace-nowrap shrink-0 text-[13px] transition-colors lg:text-sm ${
                    active
                      ? 'font-semibold text-white'
                      : 'font-normal text-[#e5e5e5]/80 hover:text-white'
                  } focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e50914]`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Zone 3: Search + Profile */}
        <div className="flex shrink-0 items-center gap-3 sm:gap-4">
          {searchOpen || searchQuery ? (
            <div className="flex items-center border border-white/75 bg-black/85 px-2.5 py-1.5 transition-all">
              <Search className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="mx-2 w-36 bg-transparent text-sm text-white placeholder-[#999999] focus:outline-none sm:w-52 md:w-64"
              />
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setSearchOpen(false);
                }}
                aria-label="Close search"
                className="cursor-pointer text-[#b3b3b3] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded text-white transition-colors hover:text-[#b3b3b3] focus-visible:outline-2 focus-visible:outline-[#e50914]"
            >
              <Search className="h-5 w-5" />
            </button>
          )}

          {/* Compact Red GO LIVE Button */}
          <button
            type="button"
            onClick={onOpenGoLive}
            className="hidden shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-[#e50914] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#f40612] sm:flex"
          >
            <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t.goLive}
          </button>

          {/* Profile dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-label="Account menu"
              className="flex cursor-pointer items-center gap-1.5 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e50914]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded bg-[#e50914] text-sm font-bold text-white">
                N
              </span>
              <ChevronDown
                className={`hidden h-4 w-4 text-white transition-transform duration-200 sm:block ${
                  profileOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {profileOpen && (
              <div
                className={`absolute mt-2.5 w-60 border border-white/15 bg-[#141414]/98 py-2 shadow-2xl ${
                  rtl ? 'left-0' : 'right-0'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenAutoFilmModal();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-start text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  <Sparkles className="h-4 w-4 text-[#e50914]" />
                  {t.autoFilmTitle}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenUploadModal();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-start text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  <Upload className="h-4 w-4 text-[#e50914]" />
                  {t.uploadMyFilm}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenGoLive();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-start text-sm font-semibold text-[#ff5a62] transition-colors hover:bg-white/10"
                >
                  <Radio className="h-4 w-4 text-[#e50914]" />
                  {t.goLive}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenLinkModal();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 border-t border-white/10 px-4 py-2.5 text-start text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  <Link2 className="h-4 w-4 text-[#b3b3b3]" />
                  {t.playAnyLink}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSelectTab('mylist');
                    setProfileOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-start text-sm text-[#e5e5e5] transition-colors hover:bg-white/10"
                >
                  <span className="flex items-center gap-2.5">
                    <Bookmark className="h-4 w-4 text-[#b3b3b3]" />
                    {t.myList}
                  </span>
                  <span className="text-xs text-[#b3b3b3] tabular-nums">{myListCount}</span>
                </button>

                <div className="border-t border-white/10 px-4 py-2.5">
                  <p className="mb-2 flex items-center gap-2 text-xs text-[#b3b3b3]">
                    <Globe className="h-3.5 w-3.5" />
                    {t.playerLangLabel}
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {LANG_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          onChangeLang(opt.code);
                          setProfileOpen(false);
                        }}
                        className={`cursor-pointer rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          lang === opt.code
                            ? 'bg-[#e50914] text-white'
                            : 'bg-[#232323] text-[#e5e5e5] hover:bg-[#333333]'
                        }`}
                      >
                        {opt.nativeLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {hasHistory && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setProfileOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 border-t border-white/10 px-4 py-2.5 text-start text-sm text-[#e5e5e5] transition-colors hover:bg-white/10"
                  >
                    <Trash2 className="h-4 w-4 text-[#e50914]" />
                    {t.clearHistory}
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded text-white md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          className="border-t border-white/10 bg-[#141414] px-4 py-3 md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id && !searchQuery;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  className={`cursor-pointer rounded px-3 py-2.5 text-start text-sm transition-colors ${
                    active
                      ? 'bg-[#e50914] font-semibold text-white'
                      : 'text-[#e5e5e5] hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenGoLive();
              }}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded bg-[#e50914] py-2.5 text-xs font-bold text-white"
            >
              <Radio className="h-4 w-4" />
              {t.goLive}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAutoFilmModal();
              }}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded bg-[#282828] py-2.5 text-xs font-bold text-white"
            >
              <Sparkles className="h-4 w-4 text-[#e50914]" />
              {t.autoFilmTitle}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenUploadModal();
              }}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded bg-[#282828] py-2.5 text-xs font-semibold text-white"
            >
              <Upload className="h-4 w-4" />
              {t.uploadMyFilm}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLinkModal();
              }}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded bg-white py-2.5 text-xs font-bold text-black"
            >
              <Link2 className="h-4 w-4" />
              {t.playAnyLink}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
