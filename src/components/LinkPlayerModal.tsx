import {useEffect, useMemo, useState} from 'react';
import {Link2, Play, Trash2, X, ExternalLink} from 'lucide-react';
import {LANG_OPTIONS, UI_STRINGS, isRtlLang} from '../i18n.ts';
import type {LangMode, MediaItem} from '../types.ts';
import {buildMediaItemFromLink, parseUniversalLink} from '../utils/linkParser.ts';

interface LinkPlayerModalProps {
  lang: LangMode;
  savedLinks: MediaItem[];
  onClose: () => void;
  onPlayLink: (item: MediaItem, save: boolean) => void;
  onRemoveSavedLink: (id: string) => void;
}

export function LinkPlayerModal({
  lang,
  savedLinks,
  onClose,
  onPlayLink,
  onRemoveSavedLink,
}: LinkPlayerModalProps) {
  const t = UI_STRINGS[lang];
  const rtl = isRtlLang(lang);

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [selectedLangLabel, setSelectedLangLabel] = useState(
    LANG_OPTIONS.find((l) => l.code === lang)?.englishName ?? 'English',
  );
  const [saveChecked, setSaveChecked] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const preview = useMemo(() => {
    if (!urlInput.trim()) return null;
    return parseUniversalLink(urlInput, lang);
  }, [urlInput, lang]);

  const detectionLabel = useMemo(() => {
    if (!preview || !preview.ok) return null;
    switch (preview.kind) {
      case 'youtube':
        return t.youtubeDetected;
      case 'tiktok':
        return t.tiktokDetected;
      case 'hls':
        return t.hlsDetected;
      case 'direct':
        return t.directDetected;
      case 'archive':
        return t.archiveDetected;
      default:
        return t.embedDetected;
    }
  }, [preview, t]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseUniversalLink(urlInput, lang);
    if (!parsed.ok) {
      setError(t.invalidUrl);
      return;
    }
    setError(null);
    const item = buildMediaItemFromLink(parsed, titleInput, selectedLangLabel);
    onPlayLink(item, saveChecked);
    onClose();
  };

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.linkModalTitle}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-lg bg-[#181818] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.9)] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={`absolute top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#242424] text-white transition-colors hover:bg-[#333333] ${
            rtl ? 'left-4' : 'right-4'
          }`}
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5 text-[#e50914]">
          <Link2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-bold text-white sm:text-2xl">{t.linkModalTitle}</h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#b3b3b3]">
          {t.linkModalSub}{' '}
          {lang === 'ur'
            ? 'TikTok کلپ لنک بھی سپورٹڈ ہے۔'
            : lang === 'sd'
              ? 'TikTok ڪلپ لنڪ پڻ هلي ٿو.'
              : lang === 'hi'
                ? 'TikTok क्लिप लिंक भी सपोर्टेड है।'
                : 'TikTok clips are also supported.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setError(null);
              }}
              placeholder={t.linkPlaceholder}
              dir="ltr"
              autoFocus
              className="w-full rounded border border-white/20 bg-[#111111] px-4 py-3 text-sm text-white placeholder-[#777777] focus:border-[#e50914] focus:outline-none"
            />
            {detectionLabel && (
              <p className="mt-1.5 text-xs font-medium text-[#46d369]">{detectionLabel}</p>
            )}
            {error && <p className="mt-1.5 text-xs font-medium text-[#ff6b6b]">{error}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder={t.linkTitlePlaceholder}
              className="rounded border border-white/15 bg-[#111111] px-4 py-2.5 text-sm text-white placeholder-[#777777] focus:border-[#e50914] focus:outline-none sm:col-span-2"
            />
            <select
              value={selectedLangLabel}
              onChange={(e) => setSelectedLangLabel(e.target.value)}
              aria-label="Language"
              className="cursor-pointer rounded border border-white/15 bg-[#111111] px-3 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
            >
              <option value="English">English</option>
              <option value="Urdu">Urdu (اردو)</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
              <option value="Sindhi">Sindhi (سنڌي)</option>
              <option value="Nepali">Nepali</option>
              <option value="Punjabi">Punjabi</option>
              <option value="Original">Original</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#d4d4d4] sm:text-sm">
              <input
                type="checkbox"
                checked={saveChecked}
                onChange={(e) => setSaveChecked(e.target.checked)}
                className="h-4 w-4 accent-[#e50914]"
              />
              {t.saveToList}
            </label>

            <button
              type="submit"
              className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#f40612]"
            >
              <Play className="h-4 w-4 fill-white" aria-hidden="true" />
              {t.playNow}
            </button>
          </div>
        </form>

        {/* Saved Links Quick Launch */}
        <div className="mt-7 border-t border-white/10 pt-5">
          <h3 className="text-sm font-semibold text-white">{t.savedLinks}</h3>
          {savedLinks.length === 0 ? (
            <p className="mt-2 text-xs text-[#808080]">{t.noSavedLinksYet}</p>
          ) : (
            <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
              {savedLinks.map((link) => (
                <div
                  key={link.id}
                  className="flex items-center justify-between gap-3 rounded bg-[#232323] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onPlayLink(link, false);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-start"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-white text-white" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">
                        {link.title}
                      </span>
                      <span className="block truncate text-xs text-[#b3b3b3]">
                        {link.isLive ? t.liveBadge : link.streamKind?.toUpperCase() ?? 'LINK'} ·{' '}
                        {link.language ?? 'Original'}
                      </span>
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {link.archiveUrl && (
                      <a
                        href={link.archiveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={t.openExternal}
                        className="flex h-8 w-8 items-center justify-center rounded text-[#b3b3b3] hover:bg-white/10 hover:text-white"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveSavedLink(link.id)}
                      aria-label={t.remove}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#b3b3b3] hover:bg-white/10 hover:text-[#e50914]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
