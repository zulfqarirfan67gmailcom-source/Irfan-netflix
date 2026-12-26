import Hls from 'hls.js';
import {useCallback, useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture2,
  Loader2,
  RefreshCw,
  ExternalLink,
  Subtitles,
  Languages,
  Square,
  X,
  Mic,
} from 'lucide-react';
import {LANG_OPTIONS, UI_STRINGS, getLangName, isRtlLang} from '../i18n.ts';
import type {
  DialogueCue,
  LangMode,
  MediaItem,
  StreamResolution,
  SubtitleTrack,
} from '../types.ts';
import {getMyFilmPlayableUrls} from '../utils/myFilmsDb.ts';

interface VideoPlayerProps {
  item: MediaItem;
  initialTime?: number;
  onClose: () => void;
  onProgress: (item: MediaItem, currentTime: number, duration: number) => void;
  lang: LangMode;
  onChangeLang: (lang: LangMode) => void;
}

interface HlsAudioTrack {
  id: number;
  name: string;
  lang?: string;
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const total = Math.floor(secs);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VideoPlayer({
  item,
  initialTime = 0,
  onClose,
  onProgress,
  lang,
  onChangeLang,
}: VideoPlayerProps) {
  const t = UI_STRINGS[lang];
  const rtl = isRtlLang(lang);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const resumedRef = useRef(false);
  const narrationAudioRef = useRef<HTMLAudioElement | null>(null);
  const dubAudioRef = useRef<HTMLAudioElement | null>(null);

  const isLocalUpload =
    item.source === 'upload' ||
    Boolean(item.isMyFilm) ||
    Boolean(item.directStreamUrl?.startsWith('blob:')) ||
    item.id.startsWith('myfilm-');
  const isYouTube = !isLocalUpload && item.streamKind === 'youtube';
  const isTikTok = !isLocalUpload && item.streamKind === 'tiktok';
  const isEmbedMode = !isLocalUpload && (isYouTube || isTikTok || item.streamKind === 'embed');
  const isHlsSource =
    !isLocalUpload &&
    (item.streamKind === 'hls' ||
      Boolean(item.directStreamUrl && /\.m3u8(\?|$)/i.test(item.directStreamUrl)));

  const freshUrlsRef = useRef<string[]>([]);
  const [reloadTick, setReloadTick] = useState(0);
  const [streamUrls, setStreamUrls] = useState<string[]>(
    item.directStreamUrl ? [item.directStreamUrl, ...(item.fallbackUrls ?? [])] : [],
  );
  const [urlIndex, setUrlIndex] = useState(0);
  const [subtitles, setSubtitles] = useState<SubtitleTrack[]>(item.subtitles ?? []);
  const [activeSubUrl, setActiveSubUrl] = useState<string>('off');
  const [resolving, setResolving] = useState(!isEmbedMode && (!item.directStreamUrl || isLocalUpload));
  const [streamError, setStreamError] = useState<string | null>(null);
  const [useArchiveEmbedFallback, setUseArchiveEmbedFallback] = useState(false);
  const [langFeedback, setLangFeedback] = useState<string | null>(null);

  const effectiveEmbedMode = !isLocalUpload && (isEmbedMode || useArchiveEmbedFallback);

  // Clean up any temporary Object URLs created specifically inside this player instance
  useEffect(() => {
    return () => {
      freshUrlsRef.current.forEach((u) => {
        if (u.startsWith('blob:') && u !== item.directStreamUrl) {
          URL.revokeObjectURL(u);
        }
      });
      freshUrlsRef.current = [];
    };
  }, [item.directStreamUrl]);

  // HLS Multi-Audio Tracks
  const [hlsAudioTracks, setHlsAudioTracks] = useState<HlsAudioTrack[]>([]);
  const [activeAudioTrack, setActiveAudioTrack] = useState<number>(0);

  // Language Drawer + Story Narration
  const [langPanelOpen, setLangPanelOpen] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [narrationText, setNarrationText] = useState<string | null>(null);
  const [narrationPlaying, setNarrationPlaying] = useState(false);
  const [narrationError, setNarrationError] = useState<string | null>(null);

  // Live Synced Dialogue Voice Dubbing State
  const [liveDubEnabled, setLiveDubEnabled] = useState(false);
  const [liveDubLoading, setLiveDubLoading] = useState(false);
  const [liveDubError, setLiveDubError] = useState<string | null>(null);
  const [dialogueCues, setDialogueCues] = useState<DialogueCue[]>([]);
  const [activeDubText, setActiveDubText] = useState<string | null>(null);
  const translatedBatchStartsRef = useRef<Set<number>>(new Set());
  const translatingRef = useRef(false);
  const lastSpokenCueIdxRef = useRef<number>(-1);
  const dialogueCuesRef = useRef<DialogueCue[]>([]);
  const volumeRef = useRef(1);

  useEffect(() => {
    dialogueCuesRef.current = dialogueCues;
  }, [dialogueCues]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(!isEmbedMode);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [hoverTime, setHoverTime] = useState<{pct: number; time: number} | null>(null);

  useEffect(() => {
    volumeRef.current = muted ? 0 : volume;
  }, [muted, volume]);

  const activeUrl = streamUrls[urlIndex] ?? '';

  const resolvedEmbedUrl = (() => {
    if (useArchiveEmbedFallback && item.source === 'archive' && item.identifier) {
      return `https://archive.org/embed/${encodeURIComponent(item.identifier)}?autoplay=1`;
    }
    if (!item.embedUrl) return '';
    if (!isYouTube) return item.embedUrl;
    try {
      const u = new URL(item.embedUrl);
      u.searchParams.set('hl', lang);
      u.searchParams.set('cc_lang_pref', lang);
      return u.toString();
    } catch {
      return item.embedUrl;
    }
  })();

  const stopAllVoices = useCallback(() => {
    if (narrationAudioRef.current) {
      narrationAudioRef.current.pause();
      narrationAudioRef.current = null;
    }
    if (dubAudioRef.current) {
      dubAudioRef.current.pause();
      dubAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setNarrationPlaying(false);
    if (videoRef.current) {
      videoRef.current.volume = volumeRef.current;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllVoices();
    };
  }, [stopAllVoices]);

  // Sync subtitles, HLS audio tracks, and dialogue translations whenever language switches
  useEffect(() => {
    translatedBatchStartsRef.current = new Set();
    lastSpokenCueIdxRef.current = -1;
    setActiveDubText(null);
    setNarrationError(null);
    setLiveDubError(null);
    setDialogueCues((prev) => prev.map((c) => ({start: c.start, end: c.end, text: c.text})));

    // Auto-select matching subtitle track if present
    if (subtitles.length > 0) {
      const matchSub = subtitles.find((s) =>
        s.lang.toLowerCase().startsWith(lang.toLowerCase()),
      );
      if (matchSub) setActiveSubUrl(matchSub.url);
    }

    // Auto-select matching HLS multi-audio track if present
    if (hlsRef.current && hlsAudioTracks.length > 0) {
      const matchTrack = hlsAudioTracks.find(
        (tr) =>
          (tr.lang && tr.lang.toLowerCase().startsWith(lang.toLowerCase())) ||
          tr.name.toLowerCase().includes(getLangName(lang).toLowerCase()),
      );
      if (matchTrack) {
        hlsRef.current.audioTrack = matchTrack.id;
        setActiveAudioTrack(matchTrack.id);
      }
    }
  }, [hlsAudioTracks, lang, subtitles]);

  const handleSelectLanguage = useCallback(
    (nextLang: LangMode) => {
      onChangeLang(nextLang);
      const opt = LANG_OPTIONS.find((o) => o.code === nextLang);
      setLangFeedback(opt ? `${opt.nativeLabel} (${opt.englishName})` : nextLang);
      window.setTimeout(() => setLangFeedback(null), 2600);
    },
    [onChangeLang],
  );

  // Load parsed timestamped dialogue cues for Live Dialogue Dub
  const ensureDialogueCues = useCallback(async (): Promise<DialogueCue[]> => {
    if (dialogueCuesRef.current.length > 0) return dialogueCuesRef.current;
    const rawSub =
      subtitles.find((s) => s.lang === 'en' && s.rawUrl)?.rawUrl ??
      subtitles.find((s) => s.rawUrl)?.rawUrl;
    if (!rawSub) {
      setLiveDubError(t.liveDubNoSubs);
      return [];
    }
    setLiveDubLoading(true);
    setLiveDubError(null);
    try {
      const res = await fetch(`/api/dialogue-cues?url=${encodeURIComponent(rawSub)}`);
      const data = (await res.json()) as {cues?: DialogueCue[]; error?: string};
      const cues = data.cues ?? [];
      if (cues.length === 0) {
        setLiveDubError(t.liveDubNoSubs);
        return [];
      }
      setDialogueCues(cues);
      dialogueCuesRef.current = cues;
      return cues;
    } catch {
      setLiveDubError(t.liveDubNoSubs);
      return [];
    } finally {
      setLiveDubLoading(false);
    }
  }, [subtitles, t.liveDubNoSubs]);

  // Translate a batch of 12 real actor lines starting near `startIndex`
  const translateCueBatch = useCallback(
    async (startIndex: number) => {
      const cues = dialogueCuesRef.current;
      if (!cues.length || startIndex < 0 || startIndex >= cues.length) return;
      const batchKey = Math.floor(startIndex / 12) * 12;
      if (translatedBatchStartsRef.current.has(batchKey) || translatingRef.current) return;

      const slice = cues.slice(batchKey, batchKey + 12);
      if (slice.length === 0) return;

      translatingRef.current = true;
      translatedBatchStartsRef.current.add(batchKey);
      try {
        const res = await fetch('/api/dub-cues', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            lines: slice.map((s) => s.text),
            language: lang,
          }),
        });
        if (!res.ok) {
          translatedBatchStartsRef.current.delete(batchKey);
          return;
        }
        const data = (await res.json()) as {translations?: string[]};
        if (Array.isArray(data.translations)) {
          setDialogueCues((prev) => {
            const next = [...prev];
            data.translations!.forEach((tr, offset) => {
              const idx = batchKey + offset;
              if (next[idx]) next[idx] = {...next[idx], translated: tr};
            });
            dialogueCuesRef.current = next;
            return next;
          });
        }
      } catch {
        translatedBatchStartsRef.current.delete(batchKey);
      } finally {
        translatingRef.current = false;
      }
    },
    [lang],
  );

  // Speak one translated actor dialogue line & duck original movie audio briefly
  const speakDialogueLine = useCallback(
    async (lineText: string) => {
      if (!lineText.trim()) return;
      if (dubAudioRef.current) {
        dubAudioRef.current.pause();
        dubAudioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (videoRef.current && !videoRef.current.muted) {
        videoRef.current.volume = Math.min(volumeRef.current, 0.16);
      }

      const restoreVolume = () => {
        if (videoRef.current && !videoRef.current.muted) {
          videoRef.current.volume = volumeRef.current;
        }
      };

      try {
        const res = await fetch('/api/speak-line', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({text: lineText, language: lang}),
        });
        if (res.ok) {
          const data = (await res.json()) as {audioBase64?: string; mimeType?: string};
          if (data.audioBase64) {
            const audio = new Audio(
              `data:${data.mimeType ?? 'audio/wav'};base64,${data.audioBase64}`,
            );
            dubAudioRef.current = audio;
            audio.onended = restoreVolume;
            audio.onerror = restoreVolume;
            await audio.play();
            return;
          }
        }
      } catch {
        // Fallback to browser SpeechSynthesis for instant playback
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(lineText);
        utter.lang =
          lang === 'ur' ? 'ur-PK' : lang === 'hi' ? 'hi-IN' : lang === 'sd' ? 'sd-IN' : 'en-US';
        utter.rate = 1.05;
        utter.onend = restoreVolume;
        utter.onerror = restoreVolume;
        window.speechSynthesis.speak(utter);
      } else {
        restoreVolume();
      }
    },
    [lang],
  );

  // Drive live dialogue cue sync while video plays
  useEffect(() => {
    if (!liveDubEnabled || effectiveEmbedMode) return;
    const cues = dialogueCuesRef.current;
    if (cues.length === 0) return;

    const activeIdx = cues.findIndex((c) => currentTime >= c.start && currentTime <= c.end + 0.5);
    const lookaheadIdx =
      activeIdx >= 0 ? activeIdx : cues.findIndex((c) => c.start >= currentTime);

    if (lookaheadIdx >= 0) {
      translateCueBatch(lookaheadIdx);
      if (lookaheadIdx + 12 < cues.length) {
        const nextStart = Math.floor((lookaheadIdx + 12) / 12) * 12;
        if (!translatedBatchStartsRef.current.has(nextStart) && !translatingRef.current) {
          translateCueBatch(nextStart);
        }
      }
    }

    if (activeIdx >= 0) {
      const cue = cues[activeIdx];
      const lineToDisplay = cue.translated || cue.text;
      setActiveDubText(lineToDisplay);
      if (cue.translated && activeIdx !== lastSpokenCueIdxRef.current && isPlaying) {
        lastSpokenCueIdxRef.current = activeIdx;
        speakDialogueLine(cue.translated);
      }
    } else if (activeDubText) {
      setActiveDubText(null);
    }
  }, [activeDubText, currentTime, effectiveEmbedMode, isPlaying, liveDubEnabled, speakDialogueLine, translateCueBatch]);

  const toggleLiveDub = async () => {
    if (liveDubEnabled) {
      setLiveDubEnabled(false);
      setActiveDubText(null);
      stopAllVoices();
      return;
    }
    const cues = await ensureDialogueCues();
    if (cues.length === 0) return;
    setLiveDubEnabled(true);
    const idx = Math.max(0, cues.findIndex((c) => c.end >= currentTime));
    translateCueBatch(idx);
  };

  const handleNarrate = useCallback(
    async (targetLang: LangMode) => {
      stopAllVoices();
      setNarrationError(null);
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
            language: targetLang,
          }),
        });
        const data = (await res.json()) as {
          translatedText?: string;
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!res.ok || !data.translatedText) {
          throw new Error(data.error || 'Could not generate narration.');
        }
        setNarrationText(data.translatedText);

        if (videoRef.current && !videoRef.current.paused && !videoRef.current.muted) {
          videoRef.current.volume = Math.min(volumeRef.current, 0.2);
        }

        const restoreVol = () => {
          setNarrationPlaying(false);
          if (videoRef.current && !videoRef.current.muted) {
            videoRef.current.volume = volumeRef.current;
          }
        };

        if (data.audioBase64) {
          const audio = new Audio(
            `data:${data.mimeType ?? 'audio/wav'};base64,${data.audioBase64}`,
          );
          narrationAudioRef.current = audio;
          audio.onended = restoreVol;
          audio.onerror = restoreVol;
          await audio.play();
          setNarrationPlaying(true);
        } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const utter = new SpeechSynthesisUtterance(data.translatedText);
          utter.lang =
            targetLang === 'ur'
              ? 'ur-PK'
              : targetLang === 'hi'
                ? 'hi-IN'
                : targetLang === 'sd'
                  ? 'sd-IN'
                  : 'en-US';
          utter.onend = restoreVol;
          window.speechSynthesis.speak(utter);
          setNarrationPlaying(true);
        }
      } catch (err) {
        // Fallback: speak title & description via browser SpeechSynthesis so audio always works
        const fallbackText =
          targetLang === 'ur'
            ? `${item.title}۔ ${item.description || ''}`
            : targetLang === 'sd'
              ? `${item.title}. ${item.description || ''}`
              : targetLang === 'hi'
                ? `${item.title}। ${item.description || ''}`
                : `${item.title}. ${item.description || ''}`;
        if (typeof window !== 'undefined' && 'speechSynthesis' in window && fallbackText.trim()) {
          setNarrationText(fallbackText);
          const utter = new SpeechSynthesisUtterance(fallbackText);
          utter.lang =
            targetLang === 'ur'
              ? 'ur-PK'
              : targetLang === 'hi'
                ? 'hi-IN'
                : targetLang === 'sd'
                  ? 'sd-IN'
                  : 'en-US';
          utter.onend = () => {
            setNarrationPlaying(false);
            if (videoRef.current && !videoRef.current.muted) {
              videoRef.current.volume = volumeRef.current;
            }
          };
          window.speechSynthesis.speak(utter);
          setNarrationPlaying(true);
          setNarrationError(null);
        } else {
          setNarrationError(
            err instanceof Error ? err.message : 'Narration unavailable right now.',
          );
        }
      } finally {
        setNarrating(false);
      }
    },
    [item.description, item.genre, item.title, item.year, stopAllVoices],
  );

  const resolveStream = useCallback(
    async (forceReload = false) => {
      setStreamError(null);

      // 1. Local uploaded / Auto Film Maker MP4/WebM: ALWAYS rehydrate fresh Blob URLs from IndexedDB
      if (isLocalUpload) {
        setResolving(true);
        setIsBuffering(true);
        try {
          const freshUrls = await getMyFilmPlayableUrls(item.id);
          // Track new object URLs so we revoke them cleanly on unmount
          freshUrlsRef.current.forEach((u) => {
            if (u.startsWith('blob:') && u !== item.directStreamUrl) URL.revokeObjectURL(u);
          });
          freshUrlsRef.current = freshUrls;

          const combined = [
            ...freshUrls,
            ...(item.directStreamUrl ? [item.directStreamUrl] : []),
            ...(item.fallbackUrls ?? []),
          ].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);

          if (combined.length === 0) {
            setStreamError('This uploaded video file could not be found in browser storage.');
            setIsBuffering(false);
          } else {
            setStreamUrls(combined);
            setUrlIndex(0);
            if (forceReload) setReloadTick((k) => k + 1);
          }
        } catch {
          const fallback = [
            ...(item.directStreamUrl ? [item.directStreamUrl] : []),
            ...(item.fallbackUrls ?? []),
          ].filter(Boolean);
          if (fallback.length > 0) {
            setStreamUrls(fallback);
            setUrlIndex(0);
            if (forceReload) setReloadTick((k) => k + 1);
          } else {
            setStreamError(t.streamErrorFallback);
          }
        } finally {
          setResolving(false);
        }
        return;
      }

      if (isEmbedMode) {
        setResolving(false);
        setIsBuffering(false);
        return;
      }

      if (item.streamKind === 'direct' || item.streamKind === 'hls') {
        const directList = [
          ...(item.directStreamUrl ? [item.directStreamUrl] : []),
          ...(item.fallbackUrls ?? []),
        ].filter(Boolean);
        setStreamUrls(directList);
        setUrlIndex(0);
        if (forceReload) setReloadTick((k) => k + 1);
        setResolving(false);
        return;
      }

      if (!item.directStreamUrl || forceReload) setResolving(true);
      try {
        const res = await fetch(`/api/stream/${encodeURIComponent(item.identifier)}`);
        if (!res.ok) throw new Error('Stream unavailable');
        const data = (await res.json()) as StreamResolution;
        const merged = [
          ...(item.directStreamUrl ? [item.directStreamUrl] : []),
          data.streamUrl,
          ...(data.fallbackUrls ?? []),
        ].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);
        setStreamUrls(merged);
        setUrlIndex(0);
        if (forceReload) setReloadTick((k) => k + 1);
        if (data.subtitles?.length) {
          setSubtitles(data.subtitles);
          const preferred = data.subtitles.find((s) => s.lang === lang);
          if (preferred) setActiveSubUrl(preferred.url);
        }
      } catch {
        if (!item.directStreamUrl) {
          if (item.source === 'archive' && item.identifier) {
            setUseArchiveEmbedFallback(true);
          } else {
            setStreamError(t.streamErrorFallback);
          }
        }
      } finally {
        setResolving(false);
      }
    },
    [
      isEmbedMode,
      isLocalUpload,
      item.directStreamUrl,
      item.fallbackUrls,
      item.id,
      item.identifier,
      item.source,
      item.streamKind,
      lang,
      t.streamErrorFallback,
    ],
  );

  useEffect(() => {
    resumedRef.current = false;
    setUseArchiveEmbedFallback(false);
    setSubtitles(item.subtitles ?? []);
    setStreamError(null);
    setIsBuffering(!isEmbedMode);
    void resolveStream(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.identifier]);

  // Attach HLS.js for .m3u8 live streams
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeUrl || effectiveEmbedMode || !isHlsSource) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({enableWorker: true, lowLatencyMode: true});
      hlsRef.current = hls;
      hls.loadSource(activeUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setIsBuffering(false);
        video.play().catch(() => {});
        const tracks: HlsAudioTrack[] = hls.audioTracks.map((tr, i) => ({
          id: i,
          name: tr.name || tr.lang || `Track ${i + 1}`,
          lang: tr.lang,
        }));
        setHlsAudioTracks(tracks);
        setActiveAudioTrack(hls.audioTrack >= 0 ? hls.audioTrack : 0);
      });
      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal) {
          setIsBuffering(false);
          setStreamError(t.streamErrorFallback);
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = activeUrl;
      video.play().catch(() => {});
    } else {
      setStreamError(t.streamErrorFallback);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeUrl, effectiveEmbedMode, isHlsSource, t.streamErrorFallback]);

  // Sync HTML5 text track visibility
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      const match = subtitles[i]?.url === activeSubUrl;
      tr.mode = !liveDubEnabled && activeSubUrl !== 'off' && match ? 'showing' : 'hidden';
    }
  }, [activeSubUrl, liveDubEnabled, subtitles]);

  const wakeControls = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      if (!langPanelOpen && videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 3200);
  }, [langPanelOpen]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    wakeControls();
    return () => {
      document.body.style.overflow = '';
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [wakeControls]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
    wakeControls();
  }, [wakeControls]);

  const seekBy = useCallback(
    (delta: number) => {
      const v = videoRef.current;
      if (!v) return;
      const next = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
      v.currentTime = next;
      setCurrentTime(next);
      lastSpokenCueIdxRef.current = -1;
      wakeControls();
    },
    [wakeControls],
  );

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    wakeControls();
  }, [wakeControls]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) await el.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // ignore
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (v.requestPictureInPicture) await v.requestPictureInPicture();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        if (langPanelOpen) setLangPanelOpen(false);
        else {
          stopAllVoices();
          onClose();
        }
      } else if (!effectiveEmbedMode && (e.key === ' ' || e.key === 'k')) {
        e.preventDefault();
        togglePlay();
      } else if (!effectiveEmbedMode && e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
      } else if (!effectiveEmbedMode && e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
      } else if (!effectiveEmbedMode && (e.key === 'm' || e.key === 'M')) {
        toggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [effectiveEmbedMode, langPanelOpen, onClose, seekBy, stopAllVoices, toggleFullscreen, toggleMute, togglePlay]);

  const handleVideoError = () => {
    if (isHlsSource) return;
    if (urlIndex + 1 < streamUrls.length) {
      setUrlIndex((i) => i + 1);
      setIsBuffering(true);
      setReloadTick((k) => k + 1);
    } else if (
      !isLocalUpload &&
      item.source === 'archive' &&
      item.identifier &&
      !useArchiveEmbedFallback
    ) {
      setUseArchiveEmbedFallback(true);
      setIsBuffering(false);
      setStreamError(null);
    } else {
      setIsBuffering(false);
      setStreamError(
        isLocalUpload
          ? 'This video file could not be decoded by your browser. Try retrying, or re-upload an MP4 (H.264) clip.'
          : t.streamErrorFallback,
      );
    }
  };

  const handleRetry = () => {
    setUrlIndex(0);
    setStreamError(null);
    setIsBuffering(true);
    setUseArchiveEmbedFallback(false);
    setReloadTick((k) => k + 1);
    void resolveStream(true).then(() => {
      const v = videoRef.current;
      if (v) {
        try {
          v.load();
          void v.play().catch(() => {});
        } catch {
          // ignore
        }
      }
    });
  };

  const openSourceUrl = item.archiveUrl || activeUrl || item.directStreamUrl || '';

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      dir={rtl ? 'rtl' : 'ltr'}
      onMouseMove={wakeControls}
      onTouchStart={wakeControls}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Playing ${item.title}`}
    >
      {/* YouTube / TikTok / Generic / Archive Fallback Embed Player */}
      {effectiveEmbedMode && resolvedEmbedUrl && (
        <div
          className={`flex h-full w-full items-center justify-center bg-black ${
            isTikTok ? 'pt-16 pb-4' : ''
          }`}
        >
          <iframe
            key={resolvedEmbedUrl}
            src={resolvedEmbedUrl}
            title={item.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className={
              isTikTok
                ? 'h-full w-full max-w-[420px] rounded-lg border border-white/10 bg-black'
                : 'h-full w-full border-0'
            }
          />
        </div>
      )}

      {/* HTML5 / Native Local Upload / HLS Video Player */}
      {!effectiveEmbedMode && activeUrl && !streamError && (
        <video
          key={isHlsSource ? `hls-${reloadTick}` : `${activeUrl}-${reloadTick}`}
          ref={videoRef}
          src={isHlsSource ? undefined : activeUrl}
          autoPlay
          playsInline
          controls={isLocalUpload}
          preload="auto"
          crossOrigin={!isLocalUpload && activeSubUrl !== 'off' ? 'anonymous' : undefined}
          onClick={isLocalUpload ? undefined : togglePlay}
          onPlay={() => {
            setIsPlaying(true);
            setIsBuffering(false);
            setStreamError(null);
          }}
          onPause={() => {
            setIsPlaying(false);
            setShowControls(true);
            stopAllVoices();
          }}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => {
            setIsBuffering(false);
            setStreamError(null);
          }}
          onLoadedData={() => setIsBuffering(false)}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setDuration(Number.isFinite(v.duration) ? v.duration : 0);
            setIsBuffering(false);
            if (!resumedRef.current && initialTime > 5 && initialTime < (v.duration || 0) - 10) {
              v.currentTime = initialTime;
              resumedRef.current = true;
            }
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setCurrentTime(v.currentTime);
            if (Math.floor(v.currentTime) % 3 === 0 && v.duration > 0) {
              onProgress(item, v.currentTime, v.duration);
            }
          }}
          onError={handleVideoError}
          className={`h-full w-full object-contain ${isLocalUpload ? '' : 'cursor-pointer'}`}
        >
          {subtitles.map((sub) => (
            <track
              key={sub.url}
              kind="subtitles"
              src={sub.url}
              srcLang={sub.lang}
              label={sub.label}
              default={sub.url === activeSubUrl}
            />
          ))}
        </video>
      )}

      {/* Live Translated Dialogue Subtitle Overlay */}
      {!effectiveEmbedMode && liveDubEnabled && activeDubText && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className="pointer-events-none absolute inset-x-4 bottom-24 z-10 flex justify-center sm:bottom-28"
        >
          <p className="max-w-3xl rounded-md bg-black/80 px-5 py-2 text-center text-base font-semibold leading-relaxed text-white shadow-lg sm:text-xl">
            {activeDubText}
          </p>
        </div>
      )}

      {/* Loading / Buffering Spinner */}
      {!effectiveEmbedMode && (resolving || (isBuffering && !streamError)) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/45">
          <Loader2 className="h-12 w-12 animate-spin text-[#e50914]" />
          <p className="mt-3 text-sm text-[#e5e5e5]">
            {resolving ? t.connectingStream : t.buffering}
          </p>
        </div>
      )}

      {/* Error Recovery Overlay */}
      {streamError && !effectiveEmbedMode && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/92 px-6 text-center">
          <p className="max-w-md text-base text-white">{streamError}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="flex cursor-pointer items-center gap-2 rounded bg-[#e50914] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#f40612]"
            >
              <RefreshCw className="h-4 w-4" />
              {t.retry}
            </button>
            {openSourceUrl && (
              <a
                href={openSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded bg-white/15 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/25"
              >
                <ExternalLink className="h-4 w-4" />
                {t.openExternal}
              </a>
            )}
          </div>
        </div>
      )}

      {/* Top Overlay Bar with Netflix Brand Mark */}
      <div
        className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 bg-gradient-to-b from-black/95 via-black/55 to-transparent px-4 py-4 transition-opacity duration-200 sm:px-8 ${
          effectiveEmbedMode || isLocalUpload || showControls || streamError || langPanelOpen
            ? 'opacity-100'
            : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopAllVoices();
              onClose();
            }}
            aria-label="Back to Browse"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-white/20"
          >
            <ArrowLeft className={`h-6 w-6 ${rtl ? 'rotate-180' : ''}`} />
          </button>
          <span className="font-display hidden text-2xl leading-none tracking-wider text-[#e50914] sm:inline">
            N
          </span>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 truncate text-base font-semibold text-white sm:text-lg">
              <span className="truncate">{item.title}</span>
              {item.isLive && (
                <span className="shrink-0 rounded bg-[#e50914] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white">
                  {t.liveBadge}
                </span>
              )}
            </h2>
            <p className="truncate text-xs text-[#b3b3b3] tabular-nums">
              {item.year} · {item.genre} · {item.language ?? 'Original'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!effectiveEmbedMode && subtitles.length > 0 && (
            <button
              type="button"
              onClick={toggleLiveDub}
              disabled={liveDubLoading}
              className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
                liveDubEnabled
                  ? 'bg-[#e50914] text-white'
                  : 'bg-white text-black hover:bg-white/85'
              }`}
            >
              {liveDubLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {liveDubEnabled ? t.liveDubOn : `${getLangName(lang)} Dub`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setLangPanelOpen((v) => !v)}
            className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded bg-black/65 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:text-sm"
          >
            <Languages className="h-4 w-4 text-[#e50914]" />
            <span className="hidden sm:inline">{t.audioAndSubtitles}</span>
          </button>

          {openSourceUrl && (
            <a
              href={openSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.openExternal}
              className="flex h-9 w-9 items-center justify-center rounded bg-black/65 text-white hover:bg-white/20"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>

      {/* Audio, Language, Live Dialogue Dub & Narration Drawer */}
      {langPanelOpen && (
        <div
          className={`absolute top-20 z-30 max-h-[calc(100vh-7rem)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg border border-white/15 bg-[#141414]/96 p-5 shadow-2xl ${
            rtl ? 'left-4 sm:left-8' : 'right-4 sm:right-8'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">{t.audioAndSubtitles}</h3>
            <button
              type="button"
              onClick={() => setLangPanelOpen(false)}
              className="cursor-pointer text-[#b3b3b3] hover:text-white"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Language Selection */}
          <div className="mt-4">
            <p className="mb-2 text-xs text-[#b3b3b3]">{t.playerLangLabel}</p>
            <div className="grid grid-cols-2 gap-1.5">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleSelectLanguage(opt.code)}
                  className={`cursor-pointer rounded px-2.5 py-2 text-xs font-semibold transition-colors ${
                    lang === opt.code
                      ? 'bg-[#e50914] text-white'
                      : 'bg-[#232323] text-[#e5e5e5] hover:bg-[#333333]'
                  }`}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>
            {langFeedback && (
              <p className="mt-2 rounded bg-[#46d369]/15 px-2.5 py-1.5 text-xs font-medium text-[#46d369]">
                ✓ {langFeedback}
              </p>
            )}
          </div>

          {/* Live Synced Dialogue Dubbing (Full Movie Actor Lines) */}
          {!effectiveEmbedMode && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="text-xs font-semibold text-white">{t.liveDubTitle}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#b3b3b3]">{t.liveDubHint}</p>
              <button
                type="button"
                disabled={liveDubLoading}
                onClick={toggleLiveDub}
                className={`mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded px-3 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                  liveDubEnabled
                    ? 'bg-[#e50914] text-white'
                    : 'bg-white text-black hover:bg-white/85'
                }`}
              >
                {liveDubLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t.liveDubLoading}
                  </>
                ) : liveDubEnabled ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-white" />
                    {t.liveDubOn}
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    {t.liveDubOff} ({getLangName(lang)})
                  </>
                )}
              </button>
              {liveDubError && (
                <p className="mt-2 text-[11px] leading-relaxed text-[#ff9f9f]">{liveDubError}</p>
              )}
            </div>
          )}

          {/* Native Multi-Audio Tracks (HLS) */}
          {hlsAudioTracks.length > 0 && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="mb-2 text-xs text-[#b3b3b3]">{t.nativeAudioTrack}</p>
              <div className="flex flex-wrap gap-1.5">
                {hlsAudioTracks.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => {
                      setActiveAudioTrack(tr.id);
                      if (hlsRef.current) hlsRef.current.audioTrack = tr.id;
                    }}
                    className={`cursor-pointer rounded px-2.5 py-1.5 text-xs ${
                      activeAudioTrack === tr.id
                        ? 'bg-white font-bold text-black'
                        : 'bg-[#232323] text-[#e5e5e5] hover:bg-[#333333]'
                    }`}
                  >
                    {tr.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Subtitles */}
          {!effectiveEmbedMode && subtitles.length > 0 && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs text-[#b3b3b3]">
                <Subtitles className="h-3.5 w-3.5" />
                {t.subtitlesLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSubUrl('off')}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-xs ${
                    activeSubUrl === 'off'
                      ? 'bg-white font-bold text-black'
                      : 'bg-[#232323] text-[#e5e5e5] hover:bg-[#333333]'
                  }`}
                >
                  {t.off}
                </button>
                {subtitles.map((sub) => (
                  <button
                    key={sub.url}
                    type="button"
                    onClick={() => setActiveSubUrl(sub.url)}
                    className={`cursor-pointer rounded px-2.5 py-1.5 text-xs ${
                      activeSubUrl === sub.url
                        ? 'bg-white font-bold text-black'
                        : 'bg-[#232323] text-[#e5e5e5] hover:bg-[#333333]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Story Narration Fallback */}
          <div className="mt-4 border-t border-white/10 pt-3">
            <p className="text-xs font-semibold text-white">{t.voiceSummaryTitle}</p>
            <div className="mt-2.5 flex items-center gap-2">
              {narrationPlaying ? (
                <button
                  type="button"
                  onClick={stopAllVoices}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded bg-[#e50914] px-3 py-2 text-xs font-bold text-white"
                >
                  <Square className="h-3.5 w-3.5 fill-white" />
                  {t.stopVoice}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={narrating}
                  onClick={() => handleNarrate(lang)}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded bg-[#252525] px-3 py-2 text-xs font-semibold text-white hover:bg-[#353535] disabled:opacity-60"
                >
                  {narrating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {t.generatingVoice}
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-[#e50914]" />
                      {t.listenInLang} {getLangName(lang)}
                    </>
                  )}
                </button>
              )}
            </div>
            {narrationError && <p className="mt-2 text-xs text-[#ff6b6b]">{narrationError}</p>}
            {narrationText && (
              <p className="mt-2 max-h-24 overflow-y-auto rounded bg-black/50 p-2 text-xs leading-relaxed text-[#e5e5e5]">
                {narrationText}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Bottom Controls Overlay (non-local HTML5 / HLS streams; local uploads use native browser controls) */}
      {!effectiveEmbedMode && !isLocalUpload && !streamError && (
        <div
          className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-5 pt-14 transition-opacity duration-200 sm:px-8 ${
            showControls || langPanelOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {!item.isLive && duration > 0 && (
            <div
              dir="ltr"
              className="group relative mb-4 flex h-5 cursor-pointer items-center"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                if (videoRef.current && duration > 0) {
                  videoRef.current.currentTime = pct * duration;
                  setCurrentTime(pct * duration);
                  lastSpokenCueIdxRef.current = -1;
                }
              }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setHoverTime({pct: pct * 100, time: pct * duration});
              }}
              onMouseLeave={() => setHoverTime(null)}
            >
              {hoverTime && (
                <span
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-black/90 px-2 py-0.5 text-xs text-white tabular-nums"
                  style={{left: `${hoverTime.pct}%`}}
                >
                  {formatTime(hoverTime.time)}
                </span>
              )}
              <div className="relative h-1 w-full rounded bg-white/30 transition-all group-hover:h-1.5">
                <div
                  className="absolute inset-y-0 left-0 rounded bg-[#e50914]"
                  style={{width: `${progressPct}%`}}
                />
                <span
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e50914] opacity-0 shadow transition-opacity group-hover:opacity-100"
                  style={{left: `${progressPct}%`}}
                />
              </div>
            </div>
          )}

          <div dir="ltr" className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-5">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="cursor-pointer text-white transition-transform hover:scale-110"
              >
                {isPlaying ? (
                  <Pause className="h-7 w-7 fill-white" />
                ) : (
                  <Play className="h-7 w-7 fill-white" />
                )}
              </button>

              {!item.isLive && (
                <>
                  <button
                    type="button"
                    onClick={() => seekBy(-10)}
                    aria-label="Rewind 10 seconds"
                    className="flex cursor-pointer items-center gap-1 text-white transition-transform hover:scale-105"
                  >
                    <RotateCcw className="h-5 w-5" />
                    <span className="hidden text-xs tabular-nums sm:inline">10</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => seekBy(10)}
                    aria-label="Forward 10 seconds"
                    className="flex cursor-pointer items-center gap-1 text-white transition-transform hover:scale-105"
                  >
                    <RotateCw className="h-5 w-5" />
                    <span className="hidden text-xs tabular-nums sm:inline">10</span>
                  </button>
                </>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="cursor-pointer text-white"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-5 w-5" />
                  ) : (
                    <Volume2 className="h-5 w-5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setVolume(next);
                    setMuted(next === 0);
                    if (videoRef.current) {
                      videoRef.current.volume = next;
                      videoRef.current.muted = next === 0;
                    }
                  }}
                  aria-label="Volume"
                  className="hidden h-1 w-20 cursor-pointer accent-[#e50914] sm:block"
                />
              </div>

              <span className="text-xs text-[#e5e5e5] tabular-nums sm:text-sm">
                {item.isLive
                  ? t.liveBadge
                  : `${formatTime(currentTime)} / ${formatTime(duration)}`}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              {!item.isLive && (
                <button
                  type="button"
                  onClick={() => {
                    const speeds = [0.75, 1, 1.25, 1.5, 2];
                    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
                    setSpeed(next);
                    if (videoRef.current) videoRef.current.playbackRate = next;
                  }}
                  aria-label="Change playback speed"
                  className="cursor-pointer rounded px-2 py-1 text-xs font-semibold text-white tabular-nums transition-colors hover:bg-white/15 sm:text-sm"
                >
                  {speed}×
                </button>
              )}

              <button
                type="button"
                onClick={togglePiP}
                aria-label="Picture in Picture"
                className="hidden cursor-pointer text-white transition-transform hover:scale-110 sm:block"
              >
                <PictureInPicture2 className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className="cursor-pointer text-white transition-transform hover:scale-110"
              >
                {isFullscreen ? (
                  <Minimize className="h-5 w-5" />
                ) : (
                  <Maximize className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
