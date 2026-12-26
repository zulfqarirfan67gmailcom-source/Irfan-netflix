import {useEffect, useRef, useState, type DragEvent} from 'react';
import {
  Check,
  Film,
  Loader2,
  Music,
  Play,
  Sparkles,
  Subtitles,
  Upload,
  X,
} from 'lucide-react';
import {UI_STRINGS} from '../i18n.ts';
import type {DialogueCue, LangMode, MediaItem} from '../types.ts';
import {
  extractAudioWavBase64,
  generateFilmPoster,
  renderAutoFilm,
  type MusicMood,
} from '../utils/autoFilmRenderer.ts';
import {saveUploadedFilm} from '../utils/myFilmsDb.ts';

interface AutoFilmMakerModalProps {
  lang: LangMode;
  onClose: () => void;
  onFilmCreated: (item: MediaItem, playNow: boolean) => void;
}

const SUB_LANGS: Array<{id: LangMode; label: string}> = [
  {id: 'ur', label: 'اردو (Urdu)'},
  {id: 'sd', label: 'سنڌي (Sindhi)'},
  {id: 'hi', label: 'हिन्दी (Hindi)'},
  {id: 'en', label: 'English'},
];

const MUSIC_MOODS: Array<{id: MusicMood; label: string}> = [
  {id: 'emotional', label: 'Emotional Piano Pad'},
  {id: 'drama', label: 'Cinematic Drama'},
  {id: 'comedy', label: 'Light & Warm'},
  {id: 'horror', label: 'Dark Suspense'},
];

export function AutoFilmMakerModal({
  lang,
  onClose,
  onFilmCreated,
}: AutoFilmMakerModalProps) {
  const t = UI_STRINGS[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [subLang, setSubLang] = useState<LangMode>(lang === 'sd' ? 'sd' : lang === 'hi' ? 'hi' : 'ur');
  const [musicMood, setMusicMood] = useState<MusicMood>('emotional');
  const [addIntro, setAddIntro] = useState(true);
  const [addSubtitles, setAddSubtitles] = useState(true);
  const [addMusic, setAddMusic] = useState(true);
  const [addTransitions, setAddTransitions] = useState(true);
  const [dragging, setDragging] = useState(false);

  const [status, setStatus] = useState<'idle' | 'subtitles' | 'poster' | 'rendering' | 'saving' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [posterPreview, setPosterPreview] = useState('');
  const [tagline, setTagline] = useState('');
  const [cuesCount, setCuesCount] = useState<number | null>(null);
  const [createdItem, setCreatedItem] = useState<MediaItem | null>(null);

  const busy = status !== 'idle' && status !== 'done';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      abortRef.current?.abort();
    };
  }, [busy, onClose]);

  const handleSelectFile = (next: File | null | undefined) => {
    if (!next) return;
    if (!next.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v)$/i.test(next.name)) {
      setError(t.uploadErrorNoFile);
      return;
    }
    setError(null);
    setFile(next);
    setPosterPreview('');
    setCreatedItem(null);
    setStatus('idle');
    if (!title.trim()) {
      setTitle(next.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    handleSelectFile(e.dataTransfer.files?.[0]);
  };

  const handleCreateFilm = async () => {
    if (!file) {
      setError(t.uploadErrorNoFile);
      return;
    }
    const filmTitle = title.trim() || 'My Film';
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setProgress(5);
    setCuesCount(null);

    try {
      // 1. Generate Netflix-style poster thumbnail & get clip duration
      setStatus('poster');
      const initialPoster = await generateFilmPoster({
        file,
        title: filmTitle,
        tagline: '',
        year: String(new Date().getFullYear()),
        genre: 'Auto Film',
        subtitleLang: subLang,
      });
      setPosterPreview(initialPoster.posterDataUrl);
      setProgress(16);

      // 2. Transcribe clip audio & generate Urdu / Sindhi / Hindi / English subtitles
      let cues: DialogueCue[] = [];
      let filmTagline = '';
      if (addSubtitles) {
        setStatus('subtitles');
        const wav = await extractAudioWavBase64(file);
        try {
          const resp = await fetch('/api/auto-film/subtitles', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              title: filmTitle,
              targetLang: subLang,
              durationSec: initialPoster.durationSec,
              audioBase64: wav?.audioBase64 ?? '',
              mimeType: wav?.mimeType ?? 'audio/wav',
            }),
            signal: controller.signal,
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              cues?: DialogueCue[];
              tagline?: string;
            };
            cues = Array.isArray(data.cues) ? data.cues : [];
            filmTagline = data.tagline ?? '';
          }
        } catch (subErr) {
          console.warn('Subtitle generation skipped:', subErr);
        }
        setTagline(filmTagline);
        setCuesCount(cues.length);
      }

      // Regenerate poster with poetic tagline if one was returned
      let finalPoster = initialPoster;
      if (filmTagline) {
        finalPoster = await generateFilmPoster({
          file,
          title: filmTitle,
          tagline: filmTagline,
          year: String(new Date().getFullYear()),
          genre: 'Auto Film',
          subtitleLang: subLang,
        });
        setPosterPreview(finalPoster.posterDataUrl);
      }
      setProgress(28);

      // 3. Render full edited film with Intro, Transitions, Soft Music & Subtitles
      setStatus('rendering');
      const rendered = await renderAutoFilm({
        file,
        title: filmTitle,
        tagline: filmTagline,
        cues,
        subtitleLang: subLang,
        musicMood,
        addMusic,
        addIntro,
        addTransitions,
        frameCanvas: finalPoster.frameCanvas,
        posterDataUrl: finalPoster.posterDataUrl,
        durationSec: finalPoster.durationSec,
        signal: controller.signal,
        onProgress: (p) => setProgress(28 + Math.round(p * 0.65)),
      });

      // 4. Save directly to My Films in IndexedDB
      setStatus('saving');
      setProgress(96);
      const langLabel =
        subLang === 'ur'
          ? 'Urdu'
          : subLang === 'sd'
            ? 'Sindhi'
            : subLang === 'hi'
              ? 'Hindi'
              : 'English';
      const saved = await saveUploadedFilm({
        file: rendered.blob,
        originalFile: file,
        title: filmTitle,
        description:
          filmTagline ||
          `Auto-edited film with title intro, transitions, ${addMusic ? 'soft music' : 'original audio'}, and ${langLabel} subtitles.`,
        genre: `Auto Film · ${langLabel}`,
        language: langLabel,
        customThumbnail: rendered.posterDataUrl,
        customDuration: rendered.durationLabel,
        isAutoFilm: true,
      });

      setProgress(100);
      setStatus('done');
      setCreatedItem(saved);
      onFilmCreated(saved, false);
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('Auto Film Maker error:', err);
      setError('Could not finish editing this video. Please try a shorter MP4 clip.');
      setStatus('idle');
    }
  };

  const stepLabel =
    status === 'poster'
      ? 'Creating film poster thumbnail...'
      : status === 'subtitles'
        ? 'Listening & creating Urdu / Sindhi subtitles...'
        : status === 'rendering'
          ? 'Editing intro, transitions, music & subtitles...'
          : status === 'saving'
            ? 'Saving movie to My Films...'
            : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Auto Film Maker"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-[#181818] p-6 shadow-2xl ring-1 ring-white/15 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
          className="absolute top-4 end-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#2a2a2a] text-white transition-colors hover:bg-[#3d3d3d] disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 pe-10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#e50914] text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">{t.autoFilmTitle}</h2>
            <p className="mt-0.5 text-xs text-[#b3b3b3] sm:text-sm">{t.autoFilmSub}</p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/*"
          onChange={(e) => handleSelectFile(e.target.files?.[0])}
          className="hidden"
        />

        {status === 'done' && createdItem ? (
          <div className="mt-6 space-y-5">
            <div className="overflow-hidden rounded-lg bg-black ring-1 ring-white/10">
              {createdItem.image && (
                <img
                  src={createdItem.image}
                  alt={createdItem.title}
                  className="aspect-video w-full object-cover"
                />
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#202020] p-4">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-[#46d369]">
                    <Check className="h-4 w-4" />
                    {t.autoFilmReady}
                  </p>
                  <p className="mt-1 text-base font-bold text-white">{createdItem.title}</p>
                  <p className="text-xs text-[#b3b3b3]">
                    {createdItem.duration} · {createdItem.language}
                    {cuesCount !== null && cuesCount > 0 ? ` · ${cuesCount} subtitles` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onFilmCreated(createdItem, true);
                    onClose();
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#f40612]"
                >
                  <Play className="h-4 w-4 fill-white" />
                  {t.playNow}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`mt-5 rounded-lg border-2 border-dashed transition-colors ${
                dragging
                  ? 'border-[#e50914] bg-[#e50914]/10'
                  : 'border-white/20 bg-[#121212] hover:border-white/40'
              }`}
            >
              {posterPreview ? (
                <div className="relative overflow-hidden rounded-md">
                  <img
                    src={posterPreview}
                    alt="Generated poster preview"
                    className="aspect-video w-full object-cover"
                  />
                  {tagline && (
                    <p className="bg-[#202020] px-4 py-2 text-center text-xs text-[#d4d4d4]">
                      {tagline}
                    </p>
                  )}
                </div>
              ) : file ? (
                <div className="flex items-center justify-between gap-3 px-4 py-5">
                  <span className="flex min-w-0 items-center gap-2.5 text-sm text-white">
                    <Film className="h-5 w-5 shrink-0 text-[#e50914]" />
                    <span className="truncate font-medium">{file.name}</span>
                  </span>
                  {!busy && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="shrink-0 cursor-pointer text-xs font-semibold text-[#e50914] hover:underline"
                    >
                      Change
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full cursor-pointer flex-col items-center justify-center px-6 py-8 text-center"
                >
                  <Upload className="mb-2.5 h-8 w-8 text-[#e50914]" />
                  <span className="text-sm font-semibold text-white">{t.chooseVideoFile}</span>
                  <span className="mt-1 text-xs text-[#b3b3b3]">{t.dropVideoHint}</span>
                </button>
              )}
            </div>

            {/* Settings */}
            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="autofilm-title"
                  className="mb-1.5 block text-xs font-medium text-[#d4d4d4]"
                >
                  Film Title
                </label>
                <input
                  id="autofilm-title"
                  type="text"
                  disabled={busy}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sindh Memories"
                  className="w-full rounded border border-white/15 bg-[#252525] px-3.5 py-2.5 text-sm text-white placeholder-[#888] focus:border-[#e50914] focus:outline-none disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="autofilm-sublang"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#d4d4d4]"
                  >
                    <Subtitles className="h-3.5 w-3.5 text-[#e50914]" />
                    Subtitle Language
                  </label>
                  <select
                    id="autofilm-sublang"
                    disabled={busy}
                    value={subLang}
                    onChange={(e) => setSubLang(e.target.value as LangMode)}
                    className="w-full cursor-pointer rounded border border-white/15 bg-[#252525] px-3 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none disabled:opacity-60"
                  >
                    {SUB_LANGS.map((l) => (
                      <option key={l.id} value={l.id} className="bg-[#181818]">
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="autofilm-music"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#d4d4d4]"
                  >
                    <Music className="h-3.5 w-3.5 text-[#e50914]" />
                    Soft Background Music
                  </label>
                  <select
                    id="autofilm-music"
                    disabled={busy || !addMusic}
                    value={musicMood}
                    onChange={(e) => setMusicMood(e.target.value as MusicMood)}
                    className="w-full cursor-pointer rounded border border-white/15 bg-[#252525] px-3 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none disabled:opacity-50"
                  >
                    {MUSIC_MOODS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#181818]">
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-[#e5e5e5] sm:grid-cols-4">
                {[
                  {label: 'Movie Intro', checked: addIntro, set: setAddIntro},
                  {label: 'Auto Subtitles', checked: addSubtitles, set: setAddSubtitles},
                  {label: 'Soft Music', checked: addMusic, set: setAddMusic},
                  {label: 'Transitions', checked: addTransitions, set: setAddTransitions},
                ].map((opt) => (
                  <label
                    key={opt.label}
                    className="flex cursor-pointer items-center gap-2 rounded bg-[#232323] px-3 py-2 transition-colors hover:bg-[#2c2c2c]"
                  >
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={opt.checked}
                      onChange={(e) => opt.set(e.target.checked)}
                      className="accent-[#e50914]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {busy && (
              <div className="mt-5 rounded-lg bg-[#202020] p-4">
                <div className="flex items-center justify-between text-xs text-white">
                  <span className="flex items-center gap-2 font-medium">
                    <Loader2 className="h-4 w-4 animate-spin text-[#e50914]" />
                    {stepLabel}
                  </span>
                  <span className="tabular-nums text-[#b3b3b3]">{progress}%</span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#e50914] transition-all duration-300"
                    style={{width: `${progress}%`}}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#999999]">
                  Keep this window open while your film renders in real time.
                </p>
              </div>
            )}

            {error && (
              <p className="mt-4 rounded bg-[#e50914]/15 px-3 py-2 text-xs text-[#ff8b8b]">
                {error}
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="cursor-pointer rounded bg-[#2a2a2a] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3a3a3a] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !file}
                onClick={() => void handleCreateFilm()}
                className="flex cursor-pointer items-center gap-2 rounded bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#f40612] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {t.autoFilmButton}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
