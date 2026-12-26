import {useCallback, useEffect, useRef, useState} from 'react';
import {X, Play, Plus, Check, ThumbsUp, Volume2, Square, Loader2} from 'lucide-react';
import {LANG_OPTIONS, UI_STRINGS, getLangName, isRtlLang} from '../i18n.ts';
import type {LangMode, MediaItem} from '../types.ts';
import {PosterImage} from './PosterImage.tsx';

interface DetailModalProps {
  item: MediaItem;
  relatedItems: MediaItem[];
  onClose: () => void;
  onPlay: (item: MediaItem) => void;
  onSelectItem: (item: MediaItem) => void;
  isInList: boolean;
  onToggleList: (item: MediaItem) => void;
  isLiked: boolean;
  onToggleLike: (id: string) => void;
  lang: LangMode;
  onChangeLang: (lang: LangMode) => void;
}

export function DetailModal({
  item,
  relatedItems,
  onClose,
  onPlay,
  onSelectItem,
  isInList,
  onToggleList,
  isLiked,
  onToggleLike,
  lang,
  onChangeLang,
}: DetailModalProps) {
  const t = UI_STRINGS[lang];
  const rtl = isRtlLang(lang);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [narrating, setNarrating] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);
  const [voiceText, setVoiceText] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const stopVoice = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingVoice(false);
  }, []);

  useEffect(() => {
    stopVoice();
    setVoiceText(null);
    setVoiceError(null);
  }, [item.id, lang, stopVoice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopVoice();
        onClose();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      stopVoice();
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, stopVoice]);

  const handleListenStory = async () => {
    stopVoice();
    setVoiceError(null);
    setNarrating(true);
    try {
      const res = await fetch('/api/narrate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          title: item.title,
          description: item.description,
          genre: item.genre,
          year: item.year,
          language: lang,
        }),
      });
      const data = (await res.json()) as {
        translatedText?: string;
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.translatedText) {
        throw new Error(data.error || 'Could not load voice narration.');
      }
      setVoiceText(data.translatedText);

      if (data.audioBase64) {
        const audio = new Audio(
          `data:${data.mimeType ?? 'audio/wav'};base64,${data.audioBase64}`,
        );
        audioRef.current = audio;
        audio.onended = () => setPlayingVoice(false);
        audio.onerror = () => setPlayingVoice(false);
        await audio.play();
        setPlayingVoice(true);
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(data.translatedText);
        utter.lang =
          lang === 'ur' ? 'ur-PK' : lang === 'hi' ? 'hi-IN' : lang === 'sd' ? 'sd-IN' : 'en-US';
        utter.onend = () => setPlayingVoice(false);
        window.speechSynthesis.speak(utter);
        setPlayingVoice(true);
      }
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'Unable to play narration right now.',
      );
    } finally {
      setNarrating(false);
    }
  };

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-0 sm:p-6 md:p-10"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={() => {
        stopVoice();
        onClose();
      }}
    >
      <div
        className="relative my-auto w-full max-w-[880px] overflow-hidden bg-[#181818] shadow-[0_24px_80px_rgba(0,0,0,0.9)] sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={() => {
            stopVoice();
            onClose();
          }}
          aria-label="Close details"
          className={`absolute top-4 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#181818]/90 text-white transition-colors hover:bg-[#2a2a2a] ${
            rtl ? 'left-4' : 'right-4'
          }`}
        >
          <X className="h-5 w-5" />
        </button>

        {/* Top widescreen banner */}
        <div className="relative aspect-video w-full bg-black">
          <PosterImage
            src={item.backdrop ?? item.image}
            alt={item.title}
            title={item.title}
            category={item.category}
            year={item.year}
            priority
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#181818] via-[#181818]/30 to-transparent"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
            <h2 className="font-display text-4xl leading-none tracking-wide text-white sm:text-5xl">
              {item.title}
            </h2>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  stopVoice();
                  onClose();
                  onPlay(item);
                }}
                className="flex cursor-pointer items-center gap-2 rounded bg-white px-7 py-2.5 text-sm font-bold text-black transition-colors hover:bg-white/85 sm:text-base"
              >
                <Play className="h-5 w-5 fill-black text-black" />
                {t.play}
              </button>

              <button
                type="button"
                onClick={() => onToggleList(item)}
                aria-label={isInList ? 'Remove from My List' : 'Add to My List'}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-black/45 text-white transition-colors hover:border-white"
              >
                {isInList ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              </button>

              <button
                type="button"
                onClick={() => onToggleLike(item.id)}
                aria-label={isLiked ? 'Unlike' : 'Like'}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                  isLiked
                    ? 'border-[#e50914] bg-[#e50914] text-white'
                    : 'border-white/60 bg-black/45 text-white hover:border-white'
                }`}
              >
                <ThumbsUp className="h-4 w-4" />
              </button>

              {playingVoice ? (
                <button
                  type="button"
                  onClick={stopVoice}
                  className="flex cursor-pointer items-center gap-2 rounded bg-[#e50914] px-4 py-2.5 text-xs font-bold text-white sm:text-sm"
                >
                  <Square className="h-4 w-4 fill-white" />
                  {t.stopVoice}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={narrating}
                  onClick={handleListenStory}
                  className="flex cursor-pointer items-center gap-2 rounded bg-[#2a2a2a]/90 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3a3a3a] disabled:opacity-60 sm:text-sm"
                >
                  {narrating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[#e50914]" />
                  )}
                  {narrating
                    ? t.generatingVoice
                    : `${t.listenInLang} ${getLangName(lang)}`}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Details Body */}
        <div className="grid grid-cols-1 gap-6 px-6 pb-8 pt-2 sm:grid-cols-3 sm:px-10">
          <div className="sm:col-span-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#d4d4d4] tabular-nums">
              <span className="font-semibold text-[#46d369]">{t.freeStream}</span>
              <span aria-hidden="true">·</span>
              <span>{item.year}</span>
              <span aria-hidden="true">·</span>
              <span>{item.duration}</span>
              <span aria-hidden="true">·</span>
              <span>{item.rating}</span>
              <span aria-hidden="true">·</span>
              <span>{item.quality}</span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#e5e5e5] sm:text-[15px]">
              {item.description}
            </p>

            {/* Quick Voice Language Switcher */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLang(opt.code)}
                  className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    lang === opt.code
                      ? 'bg-[#e50914] text-white'
                      : 'bg-[#252525] text-[#d4d4d4] hover:bg-[#353535]'
                  }`}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>

            {voiceError && (
              <p className="mt-3 text-xs text-[#ff6b6b]">{voiceError}</p>
            )}
            {voiceText && (
              <p className="mt-3 rounded bg-[#232323] p-3 text-sm leading-relaxed text-white">
                {voiceText}
              </p>
            )}
          </div>

          <div className="space-y-2 text-xs text-[#b3b3b3] sm:text-sm">
            <p>
              <span className="text-[#777777]">{t.genreLabel}</span>
              <span className="text-[#e5e5e5]">{item.genre}</span>
            </p>
            {item.language && (
              <p>
                <span className="text-[#777777]">{t.languageLabel}</span>
                <span className="text-[#e5e5e5]">{item.language}</span>
              </p>
            )}
            <p>
              <span className="text-[#777777]">{t.sourceLabel}</span>
              <span className="text-[#e5e5e5]">
                {item.source === 'open'
                  ? 'Open Cinema'
                  : item.source === 'link'
                    ? 'Custom Link'
                    : 'Public Archive'}
              </span>
            </p>
          </div>
        </div>

        {/* More Like This */}
        {relatedItems.length > 0 && (
          <div className="border-t border-white/10 px-6 pb-8 pt-6 sm:px-10">
            <h3 className="mb-4 text-lg font-semibold text-white">{t.moreLikeThis}</h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {relatedItems.slice(0, 6).map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectItem(rel)}
                  className="group cursor-pointer overflow-hidden rounded bg-[#242424] text-start transition-colors hover:bg-[#2f2f2f]"
                >
                  <div className="relative aspect-video w-full overflow-hidden">
                    <PosterImage
                      src={rel.image}
                      alt={rel.title}
                      title={rel.title}
                      category={rel.category}
                      year={rel.year}
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-black/60 text-white">
                        <Play className="ml-0.5 h-5 w-5 fill-white" />
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5">
                    <p className="truncate text-sm font-semibold text-white">{rel.title}</p>
                    <p className="mt-1 text-xs text-[#b3b3b3] tabular-nums">
                      {rel.year} · {rel.duration}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#b3b3b3]">
                      {rel.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
