import {useEffect, useRef, useState, type DragEvent} from 'react';
import {Film, Loader2, Play, Save, Upload, X} from 'lucide-react';
import {UI_STRINGS} from '../i18n.ts';
import type {LangMode, MediaItem} from '../types.ts';
import {saveUploadedFilm} from '../utils/myFilmsDb.ts';

interface UploadFilmModalProps {
  lang: LangMode;
  onClose: () => void;
  onUploaded: (item: MediaItem, playNow: boolean) => void;
}

const GENRE_CHOICES = ['Drama', 'Comedy', 'Horror', 'Action', 'Romance', 'Family'];
const LANG_CHOICES = ['Urdu', 'Sindhi', 'Hindi', 'Nepali', 'English', 'Punjabi'];

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadFilmModal({lang, onClose, onUploaded}: UploadFilmModalProps) {
  const t = UI_STRINGS[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Drama');
  const [filmLanguage, setFilmLanguage] = useState(() => {
    if (lang === 'sd') return 'Sindhi';
    if (lang === 'hi') return 'Hindi';
    if (lang === 'en') return 'English';
    return 'Urdu';
  });
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (next: File | null | undefined) => {
    if (!next) return;
    if (!next.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|mkv)$/i.test(next.name)) {
      setError(t.uploadErrorNoFile);
      return;
    }
    setError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
    if (!title.trim()) {
      setTitle(next.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    handleSelectFile(dropped);
  };

  const handleSave = async (playNow: boolean) => {
    if (!file) {
      setError(t.uploadErrorNoFile);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const savedItem = await saveUploadedFilm({
        file,
        title: title.trim() || file.name.replace(/\.[^.]+$/, ''),
        description: description.trim(),
        genre: `${genre} · My Film`,
        language: filmLanguage,
      });
      onUploaded(savedItem, playNow);
      onClose();
    } catch (err) {
      console.error('Upload save failed:', err);
      setError(t.uploadErrorSave);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.uploadModalTitle}
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-[#181818] p-6 shadow-2xl ring-1 ring-white/10 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Close"
          className="absolute top-4 end-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#2a2a2a] text-white transition-colors hover:bg-[#3a3a3a] disabled:opacity-50"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 pe-10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#e50914] text-white">
            <Upload className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">{t.uploadModalTitle}</h2>
            <p className="mt-0.5 text-xs text-[#b3b3b3] sm:text-sm">{t.uploadModalSub}</p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/*"
          onChange={(e) => handleSelectFile(e.target.files?.[0])}
          className="hidden"
        />

        {/* Video File Dropzone / Preview */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`mt-6 overflow-hidden rounded-lg border-2 border-dashed transition-colors ${
            dragging
              ? 'border-[#e50914] bg-[#e50914]/10'
              : 'border-white/20 bg-[#121212] hover:border-white/40'
          }`}
        >
          {file && previewUrl ? (
            <div className="relative">
              <video
                src={previewUrl}
                controls
                playsInline
                className="max-h-60 w-full bg-black object-contain"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#202020] px-4 py-2.5 text-xs text-[#e5e5e5]">
                <span className="flex min-w-0 items-center gap-2 truncate">
                  <Film className="h-4 w-4 shrink-0 text-[#e50914]" />
                  <span className="truncate font-medium">{file.name}</span>
                  <span className="shrink-0 text-[#b3b3b3] tabular-nums">
                    ({formatSize(file.size)})
                  </span>
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="cursor-pointer font-semibold text-white underline hover:text-[#e50914]"
                >
                  {t.chooseVideoFile}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full cursor-pointer flex-col items-center justify-center px-6 py-10 text-center"
            >
              <Upload className="mb-3 h-9 w-9 text-[#e50914]" />
              <span className="text-sm font-semibold text-white sm:text-base">
                {t.chooseVideoFile}
              </span>
              <span className="mt-1 text-xs text-[#b3b3b3]">{t.dropVideoHint}</span>
            </button>
          )}
        </div>

        {/* Metadata Inputs */}
        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="upload-title" className="mb-1.5 block text-xs font-medium text-[#d4d4d4]">
              Title
            </label>
            <input
              id="upload-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. My Short Drama — Episode 1"
              className="w-full rounded border border-white/15 bg-[#262626] px-3.5 py-2.5 text-sm text-white placeholder-[#888] focus:border-[#e50914] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="upload-genre" className="mb-1.5 block text-xs font-medium text-[#d4d4d4]">
                {t.genreLabel.replace(/:\s*$/, '')}
              </label>
              <select
                id="upload-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full cursor-pointer rounded border border-white/15 bg-[#262626] px-3 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
              >
                {GENRE_CHOICES.map((g) => (
                  <option key={g} value={g} className="bg-[#181818]">
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="upload-lang" className="mb-1.5 block text-xs font-medium text-[#d4d4d4]">
                {t.languageLabel.replace(/:\s*$/, '')}
              </label>
              <select
                id="upload-lang"
                value={filmLanguage}
                onChange={(e) => setFilmLanguage(e.target.value)}
                className="w-full cursor-pointer rounded border border-white/15 bg-[#262626] px-3 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
              >
                {LANG_CHOICES.map((l) => (
                  <option key={l} value={l} className="bg-[#181818]">
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="upload-desc" className="mb-1.5 block text-xs font-medium text-[#d4d4d4]">
              {t.descriptionOptional}
            </label>
            <textarea
              id="upload-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.descriptionOptional}
              className="w-full resize-none rounded border border-white/15 bg-[#262626] px-3.5 py-2.5 text-sm text-white placeholder-[#888] focus:border-[#e50914] focus:outline-none"
            />
          </div>
        </div>

        <p className="mt-3 text-xs text-[#999999]">{t.privateLocalStorageNote}</p>

        {error && (
          <p className="mt-3 rounded bg-[#e50914]/15 px-3 py-2 text-xs text-[#ff8b8b]">{error}</p>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={saving || !file}
            onClick={() => void handleSave(false)}
            className="flex cursor-pointer items-center gap-2 rounded bg-[#2d2d2d] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3d3d3d] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? t.savingFilm : t.saveToMyFilms}
          </button>

          <button
            type="button"
            disabled={saving || !file}
            onClick={() => void handleSave(true)}
            className="flex cursor-pointer items-center gap-2 rounded bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#f40612] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-white" />}
            {saving ? t.savingFilm : t.uploadAndPlay}
          </button>
        </div>
      </div>
    </div>
  );
}
