import {Link2, Radio, RotateCcw, Sparkles, Upload} from 'lucide-react';
import {
  AUDIO_LANG_OPTIONS,
  COUNTRY_OPTIONS,
  DURATION_OPTIONS,
  GENRE_OPTIONS,
  LANG_OPTIONS,
  UI_STRINGS,
} from '../i18n.ts';
import type {
  AudioLangFilter,
  CountryFilter,
  DurationFilter,
  GenreFilter,
  LangMode,
} from '../types.ts';

interface WorldFilterBarProps {
  lang: LangMode;
  onChangeLang: (lang: LangMode) => void;
  country: CountryFilter;
  onChangeCountry: (country: CountryFilter) => void;
  genre: GenreFilter;
  onChangeGenre: (genre: GenreFilter) => void;
  audioLang: AudioLangFilter;
  onChangeAudioLang: (audioLang: AudioLangFilter) => void;
  duration: DurationFilter;
  onChangeDuration: (duration: DurationFilter) => void;
  onReset: () => void;
  onOpenLinkModal: () => void;
  onOpenUploadModal: () => void;
  onOpenAutoFilmModal: () => void;
  onOpenGoLive: () => void;
  showReset?: boolean;
  totalFound?: number;
}

export function WorldFilterBar({
  lang,
  onChangeLang,
  country,
  onChangeCountry,
  genre,
  onChangeGenre,
  audioLang,
  onChangeAudioLang,
  duration,
  onChangeDuration,
  onReset,
  onOpenLinkModal,
  onOpenUploadModal,
  onOpenAutoFilmModal,
  onOpenGoLive,
  showReset = false,
  totalFound,
}: WorldFilterBarProps) {
  const t = UI_STRINGS[lang];
  const hasActiveFilter =
    country !== 'all' || genre !== 'all' || audioLang !== 'all' || duration !== 'all';

  const quickMoods: Array<{
    key: string;
    label: Record<LangMode, string>;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'comedy',
      label: {en: 'Funny & Comedy', ur: 'فنی اور کامیڈی', hi: 'मजेदार और कॉमेडी', sd: 'مزيدار ۽ ڪاميڊي'},
      active: genre === 'comedy',
      onClick: () => onChangeGenre(genre === 'comedy' ? 'all' : 'comedy'),
    },
    {
      key: 'horror',
      label: {en: 'Horror & Ghost', ur: 'بھوتیا اور ہارر', hi: 'भूत और हॉरर', sd: 'ڀوتيا ۽ هارر'},
      active: genre === 'horror',
      onClick: () => onChangeGenre(genre === 'horror' ? 'all' : 'horror'),
    },
    {
      key: 'drama',
      label: {en: 'Sad & Emotional', ur: 'دکھ والی اور جذباتی', hi: 'दर्द भरी और भावुक', sd: 'اداس ۽ جذباتي'},
      active: genre === 'drama',
      onClick: () => onChangeGenre(genre === 'drama' ? 'all' : 'drama'),
    },
    {
      key: 'epic',
      label: {en: '2h+ Long Films', ur: '2+ گھنٹے لمبی فلمیں', hi: '2+ घंटे लंबी फिल्में', sd: '2+ ڪلاڪ ڊگهيون فلمون'},
      active: duration === 'epic',
      onClick: () => onChangeDuration(duration === 'epic' ? 'all' : 'epic'),
    },
  ];

  return (
    <section
      aria-label={t.filterWorldTitle}
      className="mx-auto max-w-[1600px] px-4 py-4 sm:px-8 lg:px-14"
    >
      <div className="border-y border-white/10 py-4">
        {/* Top Row: Language Switcher + Play Any Link (YouTube, TikTok, Live) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#b3b3b3]">{t.playerLangLabel}:</span>
            <div className="flex flex-wrap items-center gap-1 rounded bg-[#1f1f1f] p-1">
              {LANG_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLang(opt.code)}
                    className={`cursor-pointer whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#e50914] text-white'
                        : 'text-[#d4d4d4] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAutoFilmModal}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-white/25 bg-[#242424] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:border-white hover:bg-[#323232] sm:text-sm"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#e50914]" aria-hidden="true" />
              {t.autoFilmTitle}
            </button>

            <button
              type="button"
              onClick={onOpenUploadModal}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-[#242424] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#343434] sm:text-sm"
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.uploadMyFilm}
            </button>

            <button
              type="button"
              onClick={onOpenGoLive}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-[#e50914] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#f40612] sm:text-sm"
            >
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.goLive}
            </button>

            <button
              type="button"
              onClick={onOpenLinkModal}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded bg-white px-3.5 py-2 text-xs font-bold text-black transition-colors hover:bg-white/85 sm:text-sm"
            >
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t.playAnyLink}
            </button>
          </div>
        </div>

        {/* Second Row: Country Buttons + Quick Moods + Selects */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded bg-[#1f1f1f] p-1">
              {COUNTRY_OPTIONS.map((opt) => {
                const active = country === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeCountry(opt.id)}
                    className={`cursor-pointer whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors sm:text-[13px] ${
                      active ? 'bg-[#e50914] text-white' : 'text-[#b3b3b3] hover:text-white'
                    }`}
                  >
                    {opt.labels[lang]}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {quickMoods.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={m.onClick}
                  className={`cursor-pointer whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    m.active
                      ? 'bg-white font-bold text-black'
                      : 'bg-[#252525] text-[#e5e5e5] hover:bg-[#353535]'
                  }`}
                >
                  {m.label[lang]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={genre}
              onChange={(e) => onChangeGenre(e.target.value as GenreFilter)}
              aria-label="Filter by genre"
              className="cursor-pointer rounded border border-white/15 bg-[#1f1f1f] px-3 py-2 text-xs text-white transition-colors hover:border-white/35 focus:border-[#e50914] focus:outline-none sm:text-[13px]"
            >
              {GENRE_OPTIONS.map((g) => (
                <option key={g.id} value={g.id} className="bg-[#181818] text-white">
                  {g.labels[lang]}
                </option>
              ))}
            </select>

            <select
              value={audioLang}
              onChange={(e) => onChangeAudioLang(e.target.value as AudioLangFilter)}
              aria-label="Filter by film language"
              className="cursor-pointer rounded border border-white/15 bg-[#1f1f1f] px-3 py-2 text-xs text-white transition-colors hover:border-white/35 focus:border-[#e50914] focus:outline-none sm:text-[13px]"
            >
              {AUDIO_LANG_OPTIONS.map((l) => (
                <option key={l.id} value={l.id} className="bg-[#181818] text-white">
                  {l.labels[lang]}
                </option>
              ))}
            </select>

            <select
              value={duration}
              onChange={(e) => onChangeDuration(e.target.value as DurationFilter)}
              aria-label="Filter by duration"
              className="cursor-pointer rounded border border-white/15 bg-[#1f1f1f] px-3 py-2 text-xs text-white transition-colors hover:border-white/35 focus:border-[#e50914] focus:outline-none sm:text-[13px]"
            >
              {DURATION_OPTIONS.map((d) => (
                <option key={d.id} value={d.id} className="bg-[#181818] text-white">
                  {d.labels[lang]}
                </option>
              ))}
            </select>

            {(showReset || hasActiveFilter) && (
              <button
                type="button"
                onClick={onReset}
                className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-2 text-xs font-medium text-[#b3b3b3] transition-colors hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t.filterReset}
              </button>
            )}
          </div>
        </div>

        {typeof totalFound === 'number' && totalFound > 0 && hasActiveFilter && (
          <p className="mt-3 text-xs text-[#b3b3b3] tabular-nums">
            {totalFound.toLocaleString()} {t.foundCount}
          </p>
        )}
      </div>
    </section>
  );
}
