import type {LangMode, MediaItem, StreamKind} from '../types.ts';

export interface ParsedLink {
  ok: boolean;
  kind?: StreamKind;
  originalUrl: string;
  embedUrl?: string;
  streamUrl?: string;
  archiveIdentifier?: string;
  isLive?: boolean;
  suggestedTitle?: string;
  thumbnail?: string;
}

export function extractYouTubeId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return id && /^[a-zA-Z0-9_-]{6,15}$/.test(id) ? id : null;
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') {
      const v = url.searchParams.get('v');
      return v && /^[a-zA-Z0-9_-]{6,15}$/.test(v) ? v : null;
    }
    const parts = url.pathname.split('/').filter(Boolean);
    if (['embed', 'shorts', 'live', 'v'].includes(parts[0] ?? '') && parts[1]) {
      const id = parts[1];
      return /^[a-zA-Z0-9_-]{6,15}$/.test(id) ? id : null;
    }
  }
  return null;
}

export function parseUniversalLink(rawInput: string, lang: LangMode = 'en'): ParsedLink {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {ok: false, originalUrl: ''};
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(normalized)) {
      normalized = `https://${normalized}`;
    } else {
      return {ok: false, originalUrl: trimmed};
    }
  }

  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    return {ok: false, originalUrl: trimmed};
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return {ok: false, originalUrl: trimmed};
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const lowerPath = url.pathname.toLowerCase();
  const hlParam = lang === 'ur' ? 'ur' : lang === 'hi' ? 'hi' : lang === 'sd' ? 'sd' : 'en';

  // 1. YouTube (watch, youtu.be, shorts, live, embed)
  const ytId = extractYouTubeId(url);
  if (ytId) {
    const isLive = lowerPath.startsWith('/live/');
    const startRaw = url.searchParams.get('t') ?? url.searchParams.get('start');
    const startSec = startRaw ? parseInt(startRaw.replace(/[^\d]/g, ''), 10) : 0;
    const params = new URLSearchParams({
      autoplay: '1',
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      cc_load_policy: '1',
      hl: hlParam,
      cc_lang_pref: hlParam,
    });
    if (startSec > 0) params.set('start', String(startSec));
    return {
      ok: true,
      kind: 'youtube',
      originalUrl: url.toString(),
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?${params.toString()}`,
      isLive,
      suggestedTitle: isLive ? 'YouTube Live Stream' : 'YouTube Film',
      thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  // 1b. TikTok video clip
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const match = url.pathname.match(/\/video\/(\d+)/);
    if (match?.[1]) {
      const videoId = match[1];
      return {
        ok: true,
        kind: 'tiktok',
        originalUrl: url.toString(),
        embedUrl: `https://www.tiktok.com/embed/v2/${videoId}`,
        suggestedTitle: 'TikTok Clip',
      };
    }
    return {
      ok: true,
      kind: 'tiktok',
      originalUrl: url.toString(),
      embedUrl: url.toString(),
      suggestedTitle: 'TikTok Link',
    };
  }

  // 2. Internet Archive
  if (host === 'archive.org') {
    const parts = url.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'details' || parts[0] === 'embed' || parts[0] === 'download') && parts[1]) {
      const identifier = decodeURIComponent(parts[1]);
      return {
        ok: true,
        kind: 'archive',
        originalUrl: url.toString(),
        archiveIdentifier: identifier,
        suggestedTitle: identifier.replace(/[_-]+/g, ' ').slice(0, 60),
        thumbnail: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
      };
    }
  }

  // 3. Live HLS (.m3u8)
  if (lowerPath.includes('.m3u8') || url.search.toLowerCase().includes('.m3u8')) {
    return {
      ok: true,
      kind: 'hls',
      originalUrl: url.toString(),
      streamUrl: url.toString(),
      isLive: true,
      suggestedTitle: `Live Stream (${host})`,
    };
  }

  // 4. Direct video file (.mp4, .webm, .mov, .m4v, .ogg, .ogv)
  if (/\.(mp4|webm|mov|m4v|ogg|ogv)(\?|$)/i.test(url.pathname + url.search)) {
    const lastSeg = url.pathname.split('/').filter(Boolean).pop() ?? 'Video Stream';
    return {
      ok: true,
      kind: 'direct',
      originalUrl: url.toString(),
      streamUrl: url.toString(),
      suggestedTitle: decodeURIComponent(lastSeg).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60),
    };
  }

  // 5. Dailymotion
  if (host === 'dailymotion.com' || host === 'dai.ly') {
    const parts = url.pathname.split('/').filter(Boolean);
    const id = host === 'dai.ly' ? parts[0] : parts[0] === 'video' ? parts[1] : null;
    if (id) {
      const cleanId = id.split('_')[0];
      return {
        ok: true,
        kind: 'embed',
        originalUrl: url.toString(),
        embedUrl: `https://www.dailymotion.com/embed/video/${encodeURIComponent(cleanId)}?autoplay=1`,
        suggestedTitle: 'Dailymotion Video',
      };
    }
  }

  // 6. Vimeo
  if (host === 'vimeo.com') {
    const id = url.pathname.split('/').filter(Boolean).find((p) => /^\d+$/.test(p));
    if (id) {
      return {
        ok: true,
        kind: 'embed',
        originalUrl: url.toString(),
        embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1`,
        suggestedTitle: 'Vimeo Video',
      };
    }
  }

  // 7. Twitch
  if (host === 'twitch.tv') {
    const channel = url.pathname.split('/').filter(Boolean)[0];
    if (channel && !['videos', 'directory', 'settings'].includes(channel)) {
      const parent = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      return {
        ok: true,
        kind: 'embed',
        originalUrl: url.toString(),
        embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(parent)}&autoplay=true`,
        isLive: true,
        suggestedTitle: `Twitch Live: ${channel}`,
      };
    }
  }

  // 8. Generic embed fallback for any other https live/video URL
  return {
    ok: true,
    kind: 'embed',
    originalUrl: url.toString(),
    embedUrl: url.toString(),
    isLive: lowerPath.includes('live'),
    suggestedTitle: `Stream (${host})`,
  };
}

export function buildMediaItemFromLink(
  parsed: ParsedLink,
  customTitle: string,
  languageLabel: string,
): MediaItem {
  const title = customTitle.trim() || parsed.suggestedTitle || 'Custom Link';
  const id = `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    identifier: parsed.archiveIdentifier ?? id,
    title,
    description:
      parsed.kind === 'youtube'
        ? 'YouTube film or live clip loaded in your player.'
        : parsed.kind === 'tiktok'
          ? 'TikTok clip loaded in your player.'
          : parsed.kind === 'hls'
            ? 'Live HLS stream loaded directly into the app player.'
            : parsed.kind === 'direct'
              ? 'Direct video link loaded directly into the app player.'
              : 'Custom external video or live stream link.',
    year: parsed.isLive ? 'LIVE' : 'Link',
    duration: parsed.isLive ? 'Live' : 'Stream',
    genre:
      parsed.kind === 'youtube'
        ? 'YouTube · Link'
        : parsed.kind === 'tiktok'
          ? 'TikTok · Clip'
          : parsed.kind === 'hls'
            ? 'Live Stream · HLS'
            : 'Custom Link',
    category: 'films',
    rating: 'HD',
    quality: parsed.isLive ? 'LIVE' : 'HD',
    image: parsed.thumbnail ?? '',
    directStreamUrl: parsed.streamUrl,
    embedUrl: parsed.embedUrl,
    streamKind: parsed.kind,
    source: parsed.kind === 'archive' ? 'archive' : 'link',
    archiveUrl: parsed.originalUrl,
    isLive: Boolean(parsed.isLive),
    isCustomLink: true,
    language: languageLabel || 'Original',
  };
}
