import type {MediaItem} from '../types.ts';

const DB_NAME = 'netflix_free_my_films_v1';
const STORE_NAME = 'films';
const DB_VERSION = 1;

export interface StoredFilmRecord {
  id: string;
  title: string;
  description: string;
  genre: string;
  language: string;
  year: string;
  duration: string;
  thumbnail: string;
  mimeType: string;
  fileSize: number;
  createdAt: number;
  isAutoFilm?: boolean;
  blob: Blob;
  originalBlob?: Blob;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function formatDurationSeconds(secs: number): string {
  if (!Number.isFinite(secs) || secs <= 0) return 'Full';
  const total = Math.round(secs);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${Math.max(1, s)}s`;
}

export async function extractVideoMeta(
  blob: Blob,
): Promise<{duration: string; thumbnail: string}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    let done = false;
    const finish = (duration: string, thumbnail: string) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve({duration, thumbnail});
    };

    const timer = window.setTimeout(() => {
      finish('Full', '');
    }, 5000);

    video.onloadedmetadata = () => {
      const dur = formatDurationSeconds(video.duration);
      const target = Math.min(1.5, Math.max(0.1, (video.duration || 2) * 0.15));
      try {
        video.currentTime = target;
      } catch {
        window.clearTimeout(timer);
        finish(dur, '');
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      const dur = formatDurationSeconds(video.duration);
      try {
        const canvas = document.createElement('canvas');
        const w = 480;
        const h = Math.round((video.videoHeight / Math.max(1, video.videoWidth)) * w) || 270;
        canvas.width = w;
        canvas.height = Math.min(480, Math.max(200, h));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          finish(dur, canvas.toDataURL('image/jpeg', 0.78));
          return;
        }
      } catch {
        // ignore thumbnail errors
      }
      finish(dur, '');
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finish('Full', '');
    };
  });
}

export async function saveUploadedFilm(params: {
  file: Blob;
  originalFile?: Blob;
  title: string;
  description: string;
  genre: string;
  language: string;
  customThumbnail?: string;
  customDuration?: string;
  isAutoFilm?: boolean;
}): Promise<MediaItem> {
  const safeBlob = params.file && params.file.size > 1024 ? params.file : params.originalFile;
  if (!safeBlob || safeBlob.size === 0) {
    throw new Error('Selected video file is empty or unreadable.');
  }

  const extracted =
    params.customThumbnail && params.customDuration
      ? {duration: params.customDuration, thumbnail: params.customThumbnail}
      : await extractVideoMeta(safeBlob);
  const duration = params.customDuration || extracted.duration;
  const thumbnail = params.customThumbnail || extracted.thumbnail;

  const id = `myfilm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: StoredFilmRecord = {
    id,
    title: params.title.trim() || 'My Drama',
    description:
      params.description.trim() ||
      'Uploaded video stored privately in your My Films library.',
    genre: params.genre || 'Drama · My Film',
    language: params.language || 'Urdu',
    year: String(new Date().getFullYear()),
    duration,
    thumbnail,
    mimeType: safeBlob.type || 'video/mp4',
    fileSize: safeBlob.size,
    createdAt: Date.now(),
    isAutoFilm: Boolean(params.isAutoFilm),
    blob: safeBlob,
    originalBlob:
      params.originalFile && params.originalFile !== safeBlob && params.originalFile.size > 1024
        ? params.originalFile
        : undefined,
  };

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();

  const objectUrl = URL.createObjectURL(record.blob);
  const fallbackUrls = record.originalBlob ? [URL.createObjectURL(record.originalBlob)] : undefined;
  return recordToMediaItem(record, objectUrl, fallbackUrls);
}

/**
 * Returns fresh Object URLs from IndexedDB for a saved My Film item.
 * Guarantees playback even after page reloads (when old blob: URLs in localStorage expire).
 */
export async function getMyFilmPlayableUrls(id: string): Promise<string[]> {
  try {
    const db = await openDb();
    const record = await new Promise<StoredFilmRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredFilmRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (!record) return [];
    const urls: string[] = [];
    if (record.blob && record.blob.size > 0) {
      urls.push(URL.createObjectURL(record.blob));
    }
    if (record.originalBlob && record.originalBlob.size > 0) {
      urls.push(URL.createObjectURL(record.originalBlob));
    }
    return urls;
  } catch {
    return [];
  }
}

export async function loadAllMyFilms(): Promise<MediaItem[]> {
  try {
    const db = await openDb();
    const records = await new Promise<StoredFilmRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredFilmRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    return records
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((rec) => rec.blob && rec.blob.size > 0)
      .map((rec) =>
        recordToMediaItem(
          rec,
          URL.createObjectURL(rec.blob),
          rec.originalBlob && rec.originalBlob.size > 0
            ? [URL.createObjectURL(rec.originalBlob)]
            : undefined,
        ),
      );
  } catch {
    return [];
  }
}

export async function deleteMyFilm(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function recordToMediaItem(
  rec: StoredFilmRecord,
  objectUrl: string,
  fallbackUrls?: string[],
): MediaItem {
  return {
    id: rec.id,
    identifier: rec.id,
    title: rec.title,
    description: rec.description,
    year: rec.year,
    duration: rec.duration,
    genre: rec.genre,
    category: 'films',
    rating: 'HD',
    quality: 'HD',
    image: rec.thumbnail,
    backdrop: rec.thumbnail,
    directStreamUrl: objectUrl,
    fallbackUrls,
    source: 'upload',
    streamKind: 'direct',
    isMyFilm: true,
    isOriginal: true,
    isNew: Boolean(rec.isAutoFilm),
    language: rec.language,
  };
}
