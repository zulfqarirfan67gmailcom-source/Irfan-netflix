import {GoogleGenAI} from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {WebSocket, WebSocketServer} from 'ws';
import {ALL_CURATED_ITEMS, CATALOG_ROWS, HERO_ITEMS} from './src/data/catalog.ts';
import type {
  LiveChatMessage,
  LiveRoomInfo,
  MediaCategory,
  MediaItem,
  StreamResolution,
  SubtitleTrack,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini text client & dedicated v1beta audio client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const app = express();
const defaultJsonParser = express.json({limit: '1mb'});
app.use((req, res, next) => {
  if (req.path === '/api/auto-film/subtitles') {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});

// In-memory caches
const streamCache = new Map<string, {data: StreamResolution; expiresAt: number}>();
const searchCache = new Map<
  string,
  {data: {items: MediaItem[]; total: number; hasMore: boolean; page: number}; expiresAt: number}
>();
const narrationCache = new Map<
  string,
  {data: {translatedText: string; audioBase64?: string; mimeType?: string}; expiresAt: number}
>();

const BLOCKED_KEYWORDS = [
  'sex',
  'porn',
  'xxx',
  'nude',
  'nudist',
  'erotic',
  'adult only',
  'kamasutra',
  'exploitation',
  'molester',
  'fetish',
  'hentai',
  'playboy',
  'stripping',
  'nsfw',
  'concentration camp',
  'nazi',
  'holocaust',
  'gore',
  'twerk',
  'adult film star',
];

function isSafeItem(text: string): boolean {
  const lower = text.toLowerCase();
  return !BLOCKED_KEYWORDS.some((kw) => lower.includes(kw));
}

function stripHtml(raw: unknown): string {
  if (!raw) return '';
  const str = Array.isArray(raw) ? String(raw[0] ?? '') : String(raw);
  return str
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 360);
}

function parseMinutes(raw: unknown): number | null {
  if (!raw) return null;
  const str = String(raw).trim();
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(str)) {
    const parts = str.split(':').map(Number);
    if (parts.length === 3) return parts[0] * 60 + parts[1];
    return parts[0];
  }
  const minMatch = str.match(/(\d+(?:\.\d+)?)\s*min/i);
  if (minMatch) return Math.round(Number(minMatch[1]));
  const num = Number(str);
  if (!Number.isNaN(num) && num > 0) {
    return Math.round(num / 60);
  }
  return null;
}

function formatDuration(raw: unknown): string {
  if (!raw) return 'Full';
  const str = String(raw).trim();
  const mins = parseMinutes(raw);
  if (mins !== null && mins > 0) {
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    return `${Math.max(1, mins)}m`;
  }
  return str.slice(0, 12);
}

function normalizeLanguageLabel(raw: unknown): string {
  if (!raw) return 'Free Stream';
  const s = (Array.isArray(raw) ? raw.join(', ') : String(raw)).trim();
  const lower = s.toLowerCase();
  if (lower.includes('snd') || lower.includes('sindhi')) return 'Sindhi';
  if (lower.includes('urd') || lower.includes('urdu')) return 'Urdu';
  if (lower.includes('hin') || lower.includes('hindi')) return 'Hindi';
  if (lower.includes('nep') || lower.includes('nepali')) return 'Nepali';
  if (lower.includes('pan') || lower.includes('punjabi')) return 'Punjabi';
  if (lower.includes('ben') || lower.includes('bengali')) return 'Bengali';
  if (lower.includes('tam') || lower.includes('tamil')) return 'Tamil';
  if (lower.includes('tel') || lower.includes('telugu')) return 'Telugu';
  if (lower.includes('eng') || lower.includes('english')) return 'English';
  if (lower.includes('silent')) return 'Silent';
  return s.slice(0, 20) || 'Free Stream';
}

function matchesDurationFilter(durationText: string, filter: string): boolean {
  if (filter === 'all') return true;
  const mins = (() => {
    const hMatch = durationText.match(/(\d+)\s*h/i);
    const mMatch = durationText.match(/(\d+)\s*m/i);
    if (!hMatch && !mMatch) return null;
    return (hMatch ? Number(hMatch[1]) * 60 : 0) + (mMatch ? Number(mMatch[1]) : 0);
  })();
  if (mins === null) return filter === 'all';
  if (filter === 'short') return mins < 30;
  if (filter === 'feature') return mins >= 30 && mins <= 95;
  if (filter === 'long') return mins >= 85;
  if (filter === 'epic') return mins >= 115;
  return true;
}

function buildArchiveQuery(params: {
  query: string;
  category: string;
  country: string;
  genre: string;
  audioLang: string;
}): string {
  const {query, category, country, genre, audioLang} = params;
  const cleanQuery = query.replace(/[()"']/g, ' ').trim();
  const parts: string[] = ['mediatype:movies AND format:MPEG4'];

  const catClause: Record<string, string> = {
    films: '(collection:(feature_films OR opensource_movies) OR subject:(film OR movie OR cinema OR drama OR comedy OR horror))',
    songs: '(subject:("music" OR "concert" OR "song" OR "musical" OR "qawwali" OR "jazz" OR "folk") OR title:("song" OR "music" OR "concert" OR "musical" OR "qawwali"))',
    cricket: '(title:(cricket) OR subject:(cricket))',
    upcoming: 'collection:(movie_trailers OR trailers OR opensource_movies)',
    world: '(collection:(feature_films OR opensource_movies) OR subject:(film OR movie OR cinema))',
    all: '',
  };

  if (catClause[category]) {
    parts.push(catClause[category]);
  }

  const countryClause: Record<string, string> = {
    india: '(language:(hin OR hindi OR tam OR tamil OR tel OR telugu OR ben OR bengali OR mal OR marathi) OR subject:("indian cinema" OR "hindi cinema" OR "bollywood" OR "india") OR title:("hindi" OR "bollywood" OR "indian"))',
    pakistan: '(language:(urd OR urdu OR snd OR sindhi OR pan OR punjabi) OR subject:("pakistan" OR "urdu" OR "lollywood" OR "sindhi") OR title:("urdu" OR "pakistan" OR "sindhi" OR "punjabi" OR "telefilm"))',
    nepal: '(language:(nep OR nepali) OR subject:("nepal" OR "nepali") OR title:("nepal" OR "nepali"))',
    world: 'collection:(feature_films OR classic_tv OR opensource_movies)',
    all: '',
  };

  if (countryClause[country]) {
    parts.push(countryClause[country]);
  }

  const genreClause: Record<string, string> = {
    comedy: '(subject:(comedy OR humor OR funny OR slapstick OR farce) OR title:(comedy OR funny OR laugh OR chaplin))',
    horror: '(subject:(horror OR ghost OR thriller OR vampire OR zombie OR haunted OR supernatural) OR title:(horror OR ghost OR haunted OR night OR vampire OR bhoot))',
    drama: '(subject:(drama OR tragedy OR emotional OR melodrama OR classic) OR title:(drama OR story OR life OR love))',
    action: '(subject:(action OR thriller OR adventure OR crime OR noir OR mystery) OR title:(action OR thriller OR chase OR mystery))',
    romance: '(subject:(romance OR romantic OR family OR musical OR melodrama) OR title:(love OR romance OR family OR wedding))',
    scifi: '(subject:("sci-fi" OR "science fiction" OR fantasy OR animation) OR title:(space OR planet OR fantasy OR sci-fi))',
    documentary: '(subject:(documentary OR history OR biography OR culture OR heritage) OR title:(history OR documentary OR story))',
    all: '',
  };

  if (genreClause[genre]) {
    parts.push(genreClause[genre]);
  }

  const langClause: Record<string, string> = {
    ur: '(language:(urd OR urdu) OR title:(urdu) OR subject:(urdu))',
    hi: '(language:(hin OR hindi) OR title:(hindi) OR subject:(hindi))',
    sd: '(language:(snd OR sindhi) OR title:(sindhi) OR subject:(sindhi))',
    ne: '(language:(nep OR nepali) OR title:(nepali) OR subject:(nepali))',
    en: '(language:(eng OR english))',
    pa: '(language:(pan OR punjabi) OR title:(punjabi) OR subject:(punjabi))',
    bn: '(language:(ben OR bengali) OR title:(bengali) OR subject:(bengali))',
    ta: '(language:(tam OR tamil OR tel OR telugu) OR title:(tamil OR telugu) OR subject:(tamil OR telugu))',
    all: '',
  };

  if (langClause[audioLang]) {
    parts.push(langClause[audioLang]);
  }

  if (cleanQuery) {
    parts.push(`(title:(${cleanQuery}) OR description:(${cleanQuery}) OR subject:(${cleanQuery}))`);
  }

  return parts.join(' AND ');
}

const cuesCache = new Map<string, {data: Array<{start: number; end: number; text: string}>; expiresAt: number}>();
const lineAudioCache = new Map<string, {data: {audioBase64: string; mimeType: string}; expiresAt: number}>();

function parseTimestampToSeconds(ts: string): number {
  const m = ts.trim().match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
  if (!m) return 0;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const fracRaw = m[4].padEnd(3, '0').slice(0, 3);
  return h * 3600 + min * 60 + sec + Number(fracRaw) / 1000;
}

function parseSrtToCues(raw: string): Array<{start: number; end: number; text: string}> {
  const cleaned = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = cleaned.split(/\n{2,}/);
  const cues: Array<{start: number; end: number; text: string}> = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;
    const [startRaw, endRaw] = lines[timeIdx].split('-->');
    if (!startRaw || !endRaw) continue;
    const start = parseTimestampToSeconds(startRaw);
    const end = parseTimestampToSeconds(endRaw);
    const text = lines
      .slice(timeIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text || end <= start) continue;
    cues.push({start, end, text});
  }
  return cues;
}

function srtToVtt(srt: string): string {
  const cleaned = srt.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const converted = cleaned.replace(
    /(\d{1,2}:\d{2}:\d{2})[,.](\d{1,3})/g,
    (_m, hms: string, frac: string) => `${hms}.${frac.padEnd(3, '0').slice(0, 3)}`,
  );
  return `WEBVTT\n\n${converted.trim()}\n`;
}

app.get('/api/health', (_req, res) => {
  res.json({status: 'ok'});
});

app.get('/api/catalog', (_req, res) => {
  res.json({
    heroItems: HERO_ITEMS,
    rows: CATALOG_ROWS,
    totalCurated: ALL_CURATED_ITEMS.length,
  });
});

app.get('/api/search', async (req, res) => {
  try {
    const rawQuery = String(req.query.q ?? '').trim();
    const rawCategory = String(req.query.category ?? 'all').toLowerCase();
    const category = ['all', 'films', 'world', 'songs', 'cricket', 'upcoming'].includes(rawCategory)
      ? rawCategory
      : 'all';
    const country = String(req.query.country ?? 'all').toLowerCase();
    const genre = String(req.query.genre ?? 'all').toLowerCase();
    const audioLang = String(req.query.audioLang ?? 'all').toLowerCase();
    const duration = String(req.query.duration ?? 'all').toLowerCase();
    const page = Math.max(1, Math.min(20, Number(req.query.page ?? 1) || 1));
    const rowsPerPage = 24;

    const lowerQ = rawQuery.toLowerCase();

    // Filter curated items for instant page 1 relevance
    const curatedMatches =
      page === 1
        ? ALL_CURATED_ITEMS.filter((item) => {
            const catOk =
              category === 'all' ||
              category === 'world' ||
              item.category === category;
            if (!catOk) return false;
            if (country !== 'all' && item.country !== country) {
              if (!(country === 'world' && !item.country)) return false;
            }
            if (genre !== 'all') {
              const gText = `${item.genre} ${item.description}`.toLowerCase();
              const genreMatch =
                genre === 'comedy'
                  ? /comedy|funny|slapstick|farce|humor/.test(gText)
                  : genre === 'horror'
                    ? /horror|ghost|haunted|vampire|zombie|thriller/.test(gText)
                    : genre === 'drama'
                      ? /drama|emotional|tragedy|noir|biography|history/.test(gText)
                      : genre === 'action'
                        ? /action|crime|thriller|mystery|adventure/.test(gText)
                        : genre === 'romance'
                          ? /romance|family|musical|wedding/.test(gText)
                          : genre === 'scifi'
                            ? /sci-fi|fantasy|space|animation/.test(gText)
                            : /history|documentary|heritage|folk|culture/.test(gText);
              if (!genreMatch) return false;
            }
            if (audioLang !== 'all') {
              const lText = (item.language ?? '').toLowerCase();
              const lMatch =
                (audioLang === 'ur' && lText.includes('urdu')) ||
                (audioLang === 'hi' && lText.includes('hindi')) ||
                (audioLang === 'sd' && lText.includes('sindhi')) ||
                (audioLang === 'ne' && lText.includes('nepali')) ||
                (audioLang === 'en' && lText.includes('english')) ||
                (audioLang === 'pa' && lText.includes('punjabi')) ||
                (audioLang === 'bn' && lText.includes('bengali')) ||
                (audioLang === 'ta' && /tamil|telugu/.test(lText));
              if (!lMatch) return false;
            }
            if (!matchesDurationFilter(item.duration, duration)) return false;
            if (!lowerQ) return true;
            return (
              item.title.toLowerCase().includes(lowerQ) ||
              item.genre.toLowerCase().includes(lowerQ) ||
              item.description.toLowerCase().includes(lowerQ) ||
              (item.language ?? '').toLowerCase().includes(lowerQ)
            );
          })
        : [];

    const cacheKey = `${category}::${country}::${genre}::${audioLang}::${duration}::${page}::${lowerQ}`;
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    const iaQuery = buildArchiveQuery({query: rawQuery, category, country, genre, audioLang});
    const url = new URL('https://archive.org/advancedsearch.php');
    url.searchParams.set('q', iaQuery);
    url.searchParams.append('fl[]', 'identifier');
    url.searchParams.append('fl[]', 'title');
    url.searchParams.append('fl[]', 'description');
    url.searchParams.append('fl[]', 'year');
    url.searchParams.append('fl[]', 'runtime');
    url.searchParams.append('fl[]', 'downloads');
    url.searchParams.append('fl[]', 'language');
    url.searchParams.append('sort[]', 'downloads desc');
    url.searchParams.set('rows', String(rowsPerPage));
    url.searchParams.set('page', String(page));
    url.searchParams.set('output', 'json');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const response = await fetch(url.toString(), {signal: controller.signal});
    clearTimeout(timeout);

    if (!response.ok) {
      res.json({items: curatedMatches, total: curatedMatches.length, hasMore: false, page});
      return;
    }

    const payload = (await response.json()) as {
      response?: {numFound?: number; docs?: Array<Record<string, unknown>>};
    };
    const docs = payload.response?.docs ?? [];
    const numFound = Number(payload.response?.numFound ?? docs.length);
    const seenIds = new Set(curatedMatches.map((m) => m.identifier));

    const liveItems: MediaItem[] = [];
    for (const doc of docs) {
      const identifier = String(doc.identifier ?? '').trim();
      const title = String(doc.title ?? '').trim();
      const description = stripHtml(doc.description);
      if (!identifier || !title || seenIds.has(identifier)) continue;
      if (!isSafeItem(`${identifier} ${title} ${description}`)) continue;

      const formattedDur = formatDuration(doc.runtime);
      if (duration !== 'all' && !matchesDurationFilter(formattedDur, duration)) {
        continue;
      }

      seenIds.add(identifier);

      const resolvedCategory: MediaCategory =
        category === 'cricket' || category === 'songs' || category === 'upcoming'
          ? (category as MediaCategory)
          : 'films';

      const langLabel = normalizeLanguageLabel(doc.language);
      const genreLabel =
        resolvedCategory === 'cricket'
          ? 'Cricket · Archive'
          : resolvedCategory === 'songs'
            ? 'Songs · Music'
            : resolvedCategory === 'upcoming'
              ? 'Trailer · Preview'
              : genre !== 'all'
                ? `${genre[0].toUpperCase()}${genre.slice(1)} · Film`
                : 'World Film';

      liveItems.push({
        id: `ia-${identifier}`,
        identifier,
        title: title.slice(0, 76),
        description:
          description ||
          `Stream "${title}" free from the Internet Archive public media catalog.`,
        year: doc.year ? String(doc.year).slice(0, 4) : 'Archive',
        duration: formattedDur,
        genre: genreLabel,
        category: resolvedCategory,
        rating: 'PG',
        quality: 'HD',
        image: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
        source: 'archive',
        streamKind: 'archive',
        archiveUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
        language: langLabel,
        country: ['india', 'pakistan', 'nepal', 'world'].includes(country)
          ? (country as Exclude<MediaItem['country'], undefined>)
          : undefined,
      });
    }

    const merged = [...curatedMatches, ...liveItems];
    const hasMore = page * rowsPerPage < numFound && docs.length > 0;
    const result = {items: merged, total: Math.max(merged.length, numFound), hasMore, page};
    searchCache.set(cacheKey, {data: result, expiresAt: Date.now() + 1000 * 60 * 10});
    res.json(result);
  } catch (err) {
    console.error('Search error:', err instanceof Error ? err.message : err);
    res.status(502).json({
      error: 'Unable to reach live catalog right now.',
      items: [],
      total: 0,
      hasMore: false,
      page: 1,
    });
  }
});

app.get('/api/stream/:identifier', async (req, res) => {
  try {
    const identifier = String(req.params.identifier ?? '').trim();
    if (!identifier || !/^[a-zA-Z0-9._\-]+$/.test(identifier)) {
      res.status(400).json({error: 'Invalid media identifier.'});
      return;
    }

    const curated = ALL_CURATED_ITEMS.find((i) => i.identifier === identifier);
    const cached = streamCache.get(identifier);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const metaRes = await fetch(
      `https://archive.org/metadata/${encodeURIComponent(identifier)}`,
      {signal: controller.signal},
    );
    clearTimeout(timeout);

    if (!metaRes.ok) {
      if (curated?.directStreamUrl) {
        const fallback: StreamResolution = {
          identifier,
          streamUrl: curated.directStreamUrl,
          fallbackUrls: curated.fallbackUrls ?? [],
          subtitles: [],
          title: curated.title,
          description: curated.description,
          year: curated.year,
          duration: curated.duration,
          archiveUrl: curated.archiveUrl ?? `https://archive.org/details/${identifier}`,
        };
        res.json(fallback);
        return;
      }
      res.status(404).json({error: 'Stream metadata not found.'});
      return;
    }

    const meta = (await metaRes.json()) as {
      metadata?: Record<string, unknown>;
      files?: Array<{name: string; format?: string; length?: string; size?: string}>;
    };

    const files = meta.files ?? [];
    const mp4Candidates = files.filter((f) => {
      const lower = f.name.toLowerCase();
      return lower.endsWith('.mp4') && !lower.includes('sample');
    });

    const scored = mp4Candidates
      .map((f) => {
        const lower = f.name.toLowerCase();
        const sizeBytes = Number(f.size ?? 0);
        let score = 0;
        if (f.format?.toLowerCase().includes('mpeg4')) score += 20;
        if (f.format?.toLowerCase().includes('h.264')) score += 25;
        if (lower.endsWith('.ia.mp4')) score += 15;
        if (lower.includes('512kb')) score += 5;
        if (lower.includes('1080')) score += 10;
        if (lower.includes('720')) score += 12;
        if (sizeBytes > 0 && sizeBytes < 2.2e9) score += 8;
        return {file: f, score};
      })
      .sort((a, b) => b.score - a.score);

    const urls = scored.map(
      (s) =>
        `https://archive.org/download/${encodeURIComponent(identifier)}/${s.file.name
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`,
    );

    if (curated?.directStreamUrl && !urls.includes(curated.directStreamUrl)) {
      urls.unshift(curated.directStreamUrl);
    }

    // Discover subtitle tracks (.vtt / .srt)
    const subtitles: SubtitleTrack[] = files
      .filter((f) => /\.(vtt|srt)$/i.test(f.name))
      .slice(0, 6)
      .map((f) => {
        const fileUrl = `https://archive.org/download/${encodeURIComponent(identifier)}/${f.name
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`;
        const lower = f.name.toLowerCase();
        const lang = lower.includes('.ur') || lower.includes('urdu')
          ? 'ur'
          : lower.includes('.hi') || lower.includes('hindi')
            ? 'hi'
            : lower.includes('.sd') || lower.includes('sindhi')
              ? 'sd'
              : lower.includes('.ne') || lower.includes('nepali')
                ? 'ne'
                : 'en';
        const label =
          lang === 'ur'
            ? 'Urdu'
            : lang === 'hi'
              ? 'Hindi'
              : lang === 'sd'
                ? 'Sindhi'
                : lang === 'ne'
                  ? 'Nepali'
                  : f.name.replace(/\.(vtt|srt)$/i, '').slice(0, 24);
        return {
          label,
          lang,
          url: `/api/subtitle?url=${encodeURIComponent(fileUrl)}`,
          rawUrl: fileUrl,
        };
      });

    if (urls.length === 0) {
      res.status(404).json({error: 'No playable MP4 stream found for this title.'});
      return;
    }

    const resolution: StreamResolution = {
      identifier,
      streamUrl: urls[0],
      fallbackUrls: urls.slice(1, 4),
      subtitles,
      title: curated?.title ?? String(meta.metadata?.title ?? identifier),
      description: curated?.description ?? stripHtml(meta.metadata?.description),
      year: curated?.year ?? (meta.metadata?.year ? String(meta.metadata.year) : undefined),
      duration:
        curated?.duration ?? formatDuration(scored[0]?.file.length ?? meta.metadata?.runtime),
      archiveUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
    };

    streamCache.set(identifier, {data: resolution, expiresAt: Date.now() + 1000 * 60 * 30});
    res.json(resolution);
  } catch (err) {
    console.error('Stream resolve error:', err instanceof Error ? err.message : err);
    const curated = ALL_CURATED_ITEMS.find((i) => i.identifier === req.params.identifier);
    if (curated?.directStreamUrl) {
      res.json({
        identifier: curated.identifier,
        streamUrl: curated.directStreamUrl,
        fallbackUrls: [],
        subtitles: [],
        title: curated.title,
        description: curated.description,
        year: curated.year,
        duration: curated.duration,
        archiveUrl: curated.archiveUrl ?? `https://archive.org/details/${curated.identifier}`,
      });
      return;
    }
    res.status(502).json({error: 'Failed to resolve video stream.'});
  }
});

// Safe Archive.org subtitle proxy (converts .srt -> WebVTT)
app.get('/api/subtitle', async (req, res) => {
  try {
    const rawUrl = String(req.query.url ?? '').trim();
    if (!rawUrl.startsWith('https://archive.org/download/')) {
      res.status(400).send('Invalid subtitle source');
      return;
    }
    const r = await fetch(rawUrl);
    if (!r.ok) {
      res.status(404).send('Subtitle not found');
      return;
    }
    const text = await r.text();
    const vtt = rawUrl.toLowerCase().endsWith('.vtt') ? text : srtToVtt(text);
    res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
    res.send(vtt);
  } catch {
    res.status(502).send('Unable to fetch subtitle');
  }
});

// Return parsed timestamped dialogue cues for live translated voice dubbing
app.get('/api/dialogue-cues', async (req, res) => {
  try {
    const rawUrl = String(req.query.url ?? '').trim();
    if (!rawUrl.startsWith('https://archive.org/download/')) {
      res.status(400).json({error: 'Invalid subtitle source.', cues: []});
      return;
    }
    const cached = cuesCache.get(rawUrl);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({cues: cached.data});
      return;
    }
    const r = await fetch(rawUrl);
    if (!r.ok) {
      res.status(404).json({error: 'Subtitle file not found.', cues: []});
      return;
    }
    const text = await r.text();
    const cues = parseSrtToCues(text).slice(0, 2500);
    cuesCache.set(rawUrl, {data: cues, expiresAt: Date.now() + 1000 * 60 * 60});
    res.json({cues});
  } catch (err) {
    console.error('Dialogue cues error:', err instanceof Error ? err.message : err);
    res.status(502).json({error: 'Failed to parse dialogue captions.', cues: []});
  }
});

// Translate a batch of actual actor dialogue lines into Urdu, Sindhi, Hindi, or English
app.post('/api/dub-cues', async (req, res) => {
  try {
    const lines = Array.isArray(req.body?.lines)
      ? (req.body.lines as unknown[]).map((x) => String(x ?? '').trim().slice(0, 260)).slice(0, 25)
      : [];
    const targetLang = String(req.body?.language ?? 'ur').toLowerCase();

    if (lines.length === 0) {
      res.json({translations: []});
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Translation service is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const langNames: Record<string, string> = {
      en: 'natural spoken English',
      ur: 'natural conversational Urdu (Arabic/Urdu script)',
      hi: 'natural conversational Hindi (Devanagari script)',
      sd: 'natural conversational Sindhi (Sindhi Arabic script)',
    };
    const targetName = langNames[targetLang] ?? langNames.ur;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Translate each film dialogue line below into ${targetName} as natural spoken movie dubbing. Preserve emotion, brevity, and meaning. Return a JSON array of strings with the EXACT same length (${lines.length}) and order.\n\nLines:\n${JSON.stringify(lines)}`,
      system_instruction:
        'You are a professional movie dubbing translator. Return ONLY a JSON array of translated dialogue strings matching the input count.',
      generation_config: {thinking_level: 'minimal'},
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {type: 'string'},
        },
      },
      store: false,
    });

    const raw = (interaction.output_text ?? '[]').trim();
    const parsed = JSON.parse(raw) as unknown;
    const translations = Array.isArray(parsed)
      ? lines.map((orig, i) => String(parsed[i] ?? orig))
      : lines;

    res.json({translations});
  } catch (err) {
    console.error('Dub cues error:', err instanceof Error ? err.message : err);
    res.status(502).json({error: 'Unable to translate dialogue right now.'});
  }
});

// Synthesize a single translated actor dialogue line into spoken WAV audio
app.post('/api/speak-line', async (req, res) => {
  try {
    const text = String(req.body?.text ?? '').trim().slice(0, 280);
    const targetLang = String(req.body?.language ?? 'ur').toLowerCase();
    if (!text) {
      res.status(400).json({error: 'Empty dialogue line.'});
      return;
    }

    const cacheKey = `${targetLang}::${text}`;
    const cached = lineAudioCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({error: 'Voice service not configured.'});
      return;
    }

    const bcp47Map: Record<string, string> = {
      en: 'en-US',
      ur: 'ur-PK',
      hi: 'hi-IN',
      sd: 'sd-IN',
    };

    const ttsInteraction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Natural movie dubbing actor speaking clearly at normal conversational speed',
            },
          ],
        },
      ],
      response_format: {type: 'audio'},
      generation_config: {
        speech_config: [
          {
            language: bcp47Map[targetLang] ?? 'ur-PK',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = ttsInteraction.output_audio;
    if (!audio?.data) {
      res.status(502).json({error: 'No audio returned.'});
      return;
    }
    const payload = {audioBase64: audio.data, mimeType: audio.mime_type ?? 'audio/wav'};
    lineAudioCache.set(cacheKey, {data: payload, expiresAt: Date.now() + 1000 * 60 * 30});
    res.json(payload);
  } catch (err) {
    console.error('Speak line error:', err instanceof Error ? err.message : err);
    res.status(502).json({error: 'Voice synthesis unavailable for this line.'});
  }
});

// Gemini Story Translation & Spoken Voice Narration in English, Urdu, Hindi, or Sindhi
app.post('/api/narrate', async (req, res) => {
  try {
    const title = String(req.body?.title ?? '').trim().slice(0, 120);
    const description = String(req.body?.description ?? '').trim().slice(0, 500);
    const genre = String(req.body?.genre ?? '').trim().slice(0, 60);
    const year = String(req.body?.year ?? '').trim().slice(0, 20);
    const targetLang = String(req.body?.language ?? 'en').toLowerCase();

    if (!title) {
      res.status(400).json({error: 'Missing film title.'});
      return;
    }

    const langConfig: Record<string, {name: string; bcp47: string}> = {
      en: {name: 'English', bcp47: 'en-US'},
      ur: {name: 'Urdu (natural Nastaliq/Arabic script)', bcp47: 'ur-PK'},
      hi: {name: 'Hindi (Devanagari script)', bcp47: 'hi-IN'},
      sd: {name: 'Sindhi (natural Sindhi Arabic script)', bcp47: 'sd-IN'},
    };
    const selected = langConfig[targetLang] ?? langConfig.en;

    const cacheKey = `${targetLang}::${title}::${description.slice(0, 60)}`;
    const cached = narrationCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Voice narration is not configured. Please check your API key in Settings > Secrets.',
      });
      return;
    }

    const textInteraction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Write a warm, engaging 2-3 sentence spoken movie introduction in ${selected.name} for the following film. Do not use bullet points, headings, or emojis. Output only the spoken script.\n\nTitle: ${title}\nYear: ${year}\nGenre: ${genre}\nSummary: ${description || title}`,
      system_instruction:
        'You are a friendly cinema narrator introducing world films clearly and warmly in the requested language.',
      generation_config: {thinking_level: 'minimal'},
      store: false,
    });

    const translatedText = (textInteraction.output_text ?? '').trim();
    if (!translatedText) {
      res.status(502).json({error: 'Could not generate narration text.'});
      return;
    }

    let audioBase64: string | undefined;
    let mimeType: string | undefined;

    try {
      const ttsInteraction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: translatedText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, engaging cinema narrator with clear pacing',
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [
            {
              language: selected.bcp47,
              voice: 'Kore',
            },
          ],
        },
        store: false,
      });
      if (ttsInteraction.output_audio?.data) {
        audioBase64 = ttsInteraction.output_audio.data;
        mimeType = ttsInteraction.output_audio.mime_type ?? 'audio/wav';
      }
    } catch (ttsErr) {
      console.warn('TTS unavailable, returning translated script:', ttsErr instanceof Error ? ttsErr.message : ttsErr);
    }

    const data = {translatedText, audioBase64, mimeType};
    narrationCache.set(cacheKey, {data, expiresAt: Date.now() + 1000 * 60 * 60});
    res.json(data);
  } catch (err) {
    console.error('Narration error:', err instanceof Error ? err.message : err);
    res.status(502).json({
      error: 'Unable to generate voice narration right now. Please try again.',
    });
  }
});

// ==========================================
// Auto Film Maker: Real Audio Transcription -> Urdu/Sindhi/Hindi/English Subtitles
// ==========================================
app.post('/api/auto-film/subtitles', express.json({limit: '15mb'}), async (req, res) => {
  try {
    const title = String(req.body?.title ?? 'My Film').trim().slice(0, 100) || 'My Film';
    const targetLang = String(req.body?.targetLang ?? 'ur').toLowerCase();
    const durationSec = Math.max(1, Math.min(3600, Number(req.body?.durationSec) || 15));
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' && req.body.mimeType.startsWith('audio/')
        ? req.body.mimeType
        : 'audio/wav';

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Auto subtitle service is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const langNames: Record<string, string> = {
      ur: 'natural Urdu (Arabic/Urdu script)',
      sd: 'natural Sindhi (Sindhi Arabic script)',
      hi: 'natural Hindi (Devanagari script)',
      en: 'natural English',
    };
    const targetLabel = langNames[targetLang] ?? langNames.ur;

    let transcript = '';
    if (audioBase64.length > 64) {
      try {
        const transcribeInteraction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: audioBase64,
              mime_type: mimeType,
            },
            {
              type: 'text',
              text: 'Transcribe the spoken words accurately in their original language. If there is no speech, output exactly: [NO_SPEECH]',
            },
          ],
          store: false,
        });
        transcript = (transcribeInteraction.output_text ?? '').trim();
      } catch (tErr) {
        console.warn('Transcription step failed:', tErr instanceof Error ? tErr.message : tErr);
      }
    }

    const hasSpeech =
      transcript.length > 1 &&
      !transcript.toUpperCase().includes('[NO_SPEECH]') &&
      !transcript.toLowerCase().includes('no speech detected');

    if (hasSpeech) {
      const cuePrompt = `You are a cinema subtitle editor. A short film titled "${title}" lasts ${durationSec.toFixed(1)} seconds.
Original spoken transcript:
"""
${transcript.slice(0, 4000)}
"""

Tasks:
1. Break the transcript into short, readable movie subtitle cues matching the video timeline from 0.2s to ${Math.max(1, durationSec - 0.5).toFixed(1)}s.
2. Translate every cue naturally into ${targetLabel}. Keep each cue concise (under 14 words) so it reads nicely on screen.
3. Write a 4-8 word poetic movie tagline in ${targetLabel} for the opening title card.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: cuePrompt,
        system_instruction:
          'Return valid JSON matching the requested schema. Do not invent dialogue that is not in the transcript.',
        generation_config: {thinking_level: 'minimal'},
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              tagline: {type: 'string'},
              cues: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    start: {type: 'number'},
                    end: {type: 'number'},
                    text: {type: 'string'},
                  },
                  required: ['start', 'end', 'text'],
                },
              },
            },
            required: ['tagline', 'cues'],
          },
        },
        store: false,
      });

      const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as {
        tagline?: string;
        cues?: Array<{start: number; end: number; text: string}>;
      };
      const cues = Array.isArray(parsed.cues)
        ? parsed.cues
            .map((c) => ({
              start: Math.max(0, Math.min(durationSec, Number(c.start) || 0)),
              end: Math.max(0.5, Math.min(durationSec, Number(c.end) || durationSec)),
              text: String(c.text ?? '').trim().slice(0, 180),
            }))
            .filter((c) => c.text && c.end > c.start)
        : [];

      res.json({
        hasSpeech: true,
        originalTranscript: transcript,
        tagline: String(parsed.tagline ?? '').trim().slice(0, 90),
        cues,
      });
      return;
    }

    // No speech detected — generate only a short poetic movie tagline for the intro card
    const tagInteraction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Write one short cinematic movie tagline (4 to 8 words only, no quotes, no emojis) in ${targetLabel} for a film titled "${title}".`,
      generation_config: {thinking_level: 'minimal'},
      store: false,
    });
    const tagline = (tagInteraction.output_text ?? '').trim().replace(/^["']|["']$/g, '').slice(0, 90);
    res.json({
      hasSpeech: false,
      originalTranscript: '',
      tagline,
      cues: [],
    });
  } catch (err) {
    console.error('Auto film subtitles error:', err instanceof Error ? err.message : err);
    res.status(502).json({error: 'Could not generate automatic subtitles right now.'});
  }
});

// ==========================================
// Real-Time Live Drama Broadcast Server (WebRTC Signaling + Chat)
// ==========================================
interface InternalLiveRoom extends LiveRoomInfo {
  hostWs: WebSocket;
  viewers: Map<string, WebSocket>;
  messages: LiveChatMessage[];
}

const liveRooms = new Map<string, InternalLiveRoom>();
const clientMeta = new Map<
  WebSocket,
  {clientId: string; hostingRoomId?: string; watchingRoomId?: string}
>();

function serializeRooms(): LiveRoomInfo[] {
  return Array.from(liveRooms.values())
    .map((r) => ({
      id: r.id,
      title: r.title,
      hostName: r.hostName,
      genre: r.genre,
      language: r.language,
      startedAt: r.startedAt,
      viewerCount: r.viewers.size,
    }))
    .sort((a, b) => b.startedAt - a.startedAt);
}

function sendJson(ws: WebSocket | undefined, payload: Record<string, unknown>) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

app.get('/api/live-rooms', (_req, res) => {
  res.json({rooms: serializeRooms()});
});

async function startServer() {
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({server: httpServer, path: '/ws/live'});

  const broadcastRooms = () => {
    const payload = {type: 'rooms:update', rooms: serializeRooms()};
    for (const client of wss.clients) {
      sendJson(client, payload);
    }
  };

  const cleanupRoom = (roomId: string) => {
    const room = liveRooms.get(roomId);
    if (!room) return;
    liveRooms.delete(roomId);
    for (const viewerWs of room.viewers.values()) {
      const m = clientMeta.get(viewerWs);
      if (m && m.watchingRoomId === roomId) m.watchingRoomId = undefined;
      sendJson(viewerWs, {type: 'room:ended', roomId});
    }
    broadcastRooms();
  };

  wss.on('connection', (ws) => {
    const clientId = `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    clientMeta.set(ws, {clientId});
    sendJson(ws, {type: 'init', clientId, rooms: serializeRooms()});

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const meta = clientMeta.get(ws);
      if (!meta) return;
      const type = String(msg.type ?? '');

      if (type === 'broadcaster:start') {
        if (meta.hostingRoomId) cleanupRoom(meta.hostingRoomId);
        const roomId = `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const title = String(msg.title ?? 'Live Drama').trim().slice(0, 80) || 'Live Drama';
        const hostName = String(msg.hostName ?? 'Creator').trim().slice(0, 40) || 'Creator';
        const genre = String(msg.genre ?? 'Live Drama').trim().slice(0, 40) || 'Live Drama';
        const language = String(msg.language ?? 'Urdu').trim().slice(0, 30) || 'Urdu';

        const room: InternalLiveRoom = {
          id: roomId,
          title,
          hostName,
          genre,
          language,
          startedAt: Date.now(),
          viewerCount: 0,
          hostWs: ws,
          viewers: new Map(),
          messages: [],
        };
        liveRooms.set(roomId, room);
        meta.hostingRoomId = roomId;

        sendJson(ws, {
          type: 'broadcaster:started',
          room: {
            id: room.id,
            title: room.title,
            hostName: room.hostName,
            genre: room.genre,
            language: room.language,
            startedAt: room.startedAt,
            viewerCount: 0,
          },
        });
        broadcastRooms();
        return;
      }

      if (type === 'broadcaster:end') {
        if (meta.hostingRoomId) {
          const rid = meta.hostingRoomId;
          meta.hostingRoomId = undefined;
          cleanupRoom(rid);
        }
        return;
      }

      if (type === 'viewer:join') {
        const roomId = String(msg.roomId ?? '');
        const room = liveRooms.get(roomId);
        if (!room) {
          sendJson(ws, {type: 'room:ended', roomId});
          return;
        }
        if (meta.watchingRoomId && meta.watchingRoomId !== roomId) {
          const prev = liveRooms.get(meta.watchingRoomId);
          if (prev) {
            prev.viewers.delete(meta.clientId);
            sendJson(prev.hostWs, {type: 'viewer:left', viewerId: meta.clientId});
          }
        }
        meta.watchingRoomId = roomId;
        room.viewers.set(meta.clientId, ws);

        sendJson(ws, {
          type: 'room:joined',
          room: {
            id: room.id,
            title: room.title,
            hostName: room.hostName,
            genre: room.genre,
            language: room.language,
            startedAt: room.startedAt,
            viewerCount: room.viewers.size,
          },
          messages: room.messages,
        });
        sendJson(room.hostWs, {
          type: 'viewer:joined',
          viewerId: meta.clientId,
          viewerCount: room.viewers.size,
        });
        broadcastRooms();
        return;
      }

      if (type === 'viewer:leave') {
        const roomId = meta.watchingRoomId || String(msg.roomId ?? '');
        const room = liveRooms.get(roomId);
        if (room) {
          room.viewers.delete(meta.clientId);
          sendJson(room.hostWs, {
            type: 'viewer:left',
            viewerId: meta.clientId,
            viewerCount: room.viewers.size,
          });
          broadcastRooms();
        }
        meta.watchingRoomId = undefined;
        return;
      }

      // WebRTC signaling relay (offer / answer / ice)
      if (type === 'webrtc:offer') {
        const roomId = String(msg.roomId ?? meta.hostingRoomId ?? '');
        const viewerId = String(msg.targetId ?? '');
        const room = liveRooms.get(roomId);
        const viewerWs = room?.viewers.get(viewerId);
        if (room && room.hostWs === ws && viewerWs) {
          sendJson(viewerWs, {
            type: 'webrtc:offer',
            roomId,
            fromId: meta.clientId,
            sdp: msg.sdp,
          });
        }
        return;
      }

      if (type === 'webrtc:answer') {
        const roomId = String(msg.roomId ?? meta.watchingRoomId ?? '');
        const room = liveRooms.get(roomId);
        if (room) {
          sendJson(room.hostWs, {
            type: 'webrtc:answer',
            roomId,
            fromId: meta.clientId,
            sdp: msg.sdp,
          });
        }
        return;
      }

      if (type === 'webrtc:ice') {
        const roomId = String(msg.roomId ?? meta.hostingRoomId ?? meta.watchingRoomId ?? '');
        const room = liveRooms.get(roomId);
        if (!room) return;
        if (room.hostWs === ws) {
          const targetId = String(msg.targetId ?? '');
          const viewerWs = room.viewers.get(targetId);
          sendJson(viewerWs, {
            type: 'webrtc:ice',
            roomId,
            fromId: meta.clientId,
            candidate: msg.candidate,
          });
        } else {
          sendJson(room.hostWs, {
            type: 'webrtc:ice',
            roomId,
            fromId: meta.clientId,
            candidate: msg.candidate,
          });
        }
        return;
      }

      if (type === 'chat:send') {
        const roomId = String(msg.roomId ?? meta.hostingRoomId ?? meta.watchingRoomId ?? '');
        const room = liveRooms.get(roomId);
        const text = String(msg.text ?? '').trim().slice(0, 240);
        if (!room || !text) return;
        const isHost = room.hostWs === ws;
        const sender = String(msg.sender ?? (isHost ? room.hostName : 'Viewer')).trim().slice(0, 32) || 'Viewer';
        const chatMsg: LiveChatMessage = {
          id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender,
          text,
          sentAt: Date.now(),
          isHost,
        };
        room.messages.push(chatMsg);
        if (room.messages.length > 60) room.messages.shift();

        sendJson(room.hostWs, {type: 'chat:message', roomId, message: chatMsg});
        for (const viewerWs of room.viewers.values()) {
          sendJson(viewerWs, {type: 'chat:message', roomId, message: chatMsg});
        }
      }
    });

    ws.on('close', () => {
      const meta = clientMeta.get(ws);
      clientMeta.delete(ws);
      if (!meta) return;
      if (meta.hostingRoomId) {
        cleanupRoom(meta.hostingRoomId);
      }
      if (meta.watchingRoomId) {
        const room = liveRooms.get(meta.watchingRoomId);
        if (room) {
          room.viewers.delete(meta.clientId);
          sendJson(room.hostWs, {
            type: 'viewer:left',
            viewerId: meta.clientId,
            viewerCount: room.viewers.size,
          });
          broadcastRooms();
        }
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
