export type MediaCategory = 'films' | 'songs' | 'cricket' | 'upcoming';

export type LangMode = 'en' | 'ur' | 'hi' | 'sd';

export type CountryFilter = 'all' | 'india' | 'pakistan' | 'nepal' | 'world';

export type GenreFilter =
  | 'all'
  | 'comedy'
  | 'horror'
  | 'drama'
  | 'action'
  | 'romance'
  | 'scifi'
  | 'documentary';

export type DurationFilter = 'all' | 'short' | 'feature' | 'long' | 'epic';

export type AudioLangFilter =
  | 'all'
  | 'ur'
  | 'hi'
  | 'sd'
  | 'ne'
  | 'en'
  | 'pa'
  | 'bn'
  | 'ta';

export type StreamKind = 'archive' | 'direct' | 'hls' | 'youtube' | 'tiktok' | 'embed';

export interface SubtitleTrack {
  label: string;
  lang: string;
  url: string;
  rawUrl?: string;
}

export interface DialogueCue {
  start: number;
  end: number;
  text: string;
  translated?: string;
}

export interface MediaItem {
  id: string;
  identifier: string;
  title: string;
  description: string;
  year: string;
  duration: string;
  genre: string;
  category: MediaCategory;
  rating: string;
  quality: string;
  image: string;
  backdrop?: string;
  directStreamUrl?: string;
  fallbackUrls?: string[];
  source: 'open' | 'archive' | 'link' | 'upload';
  streamKind?: StreamKind;
  embedUrl?: string;
  subtitles?: SubtitleTrack[];
  isOriginal?: boolean;
  isNew?: boolean;
  isLive?: boolean;
  isCustomLink?: boolean;
  isMyFilm?: boolean;
  archiveUrl?: string;
  language?: string;
  country?: Exclude<CountryFilter, 'all'>;
}

export interface LiveRoomInfo {
  id: string;
  title: string;
  hostName: string;
  genre: string;
  language: string;
  startedAt: number;
  viewerCount: number;
}

export interface LiveChatMessage {
  id: string;
  sender: string;
  text: string;
  sentAt: number;
  isHost?: boolean;
}

export interface CatalogRow {
  id: string;
  title: string;
  titleUr: string;
  titleHi: string;
  titleSd: string;
  category: MediaCategory | 'all';
  isTopTen?: boolean;
  items: MediaItem[];
}

export interface StreamResolution {
  identifier: string;
  streamUrl: string;
  fallbackUrls: string[];
  subtitles?: SubtitleTrack[];
  title?: string;
  description?: string;
  year?: string;
  duration?: string;
  archiveUrl: string;
}

export interface WatchProgress {
  item: MediaItem;
  currentTime: number;
  duration: number;
  updatedAt: number;
}
