import type {DialogueCue, LangMode} from '../types.ts';

export type MusicMood = 'emotional' | 'drama' | 'comedy' | 'horror';

export interface AutoFilmResult {
  blob: Blob;
  posterDataUrl: string;
  durationSec: number;
  durationLabel: string;
  usedFallbackOriginal?: boolean;
}

async function verifyBlobPlayable(blob: Blob): Promise<boolean> {
  if (!blob || blob.size < 4096) return false;
  return new Promise((resolve) => {
    const testUrl = URL.createObjectURL(blob);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.playsInline = true;
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(testUrl);
      resolve(ok);
    };
    const timer = window.setTimeout(() => done(false), 3500);
    v.onloadeddata = () => {
      window.clearTimeout(timer);
      done(v.videoWidth > 0);
    };
    v.onloadedmetadata = () => {
      if (v.videoWidth > 0) {
        window.clearTimeout(timer);
        done(true);
      }
    };
    v.onerror = () => {
      window.clearTimeout(timer);
      done(false);
    };
    v.src = testUrl;
  });
}

export function formatDurationLabel(secs: number): string {
  if (!Number.isFinite(secs) || secs <= 0) return 'Full';
  const total = Math.round(secs);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${Math.max(1, s)}s`;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeMonoWavBase64(samples: Float32Array, sampleRate: number): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Extract up to 120 seconds of mono 16kHz PCM WAV from an uploaded video file
 * for Gemini 3.5 Transcribe subtitle generation. Returns null if silent/no audio.
 */
export async function extractAudioWavBase64(
  file: Blob,
): Promise<{audioBase64: string; mimeType: string} | null> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const Ctx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    const ctx = new Ctx();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    await ctx.close();

    const targetRate = 12000; // compact for fast upload & clear speech transcription
    const maxSec = Math.min(decoded.duration, 150);
    const outLength = Math.floor(maxSec * targetRate);
    if (outLength < 1000) return null;

    const offline = new OfflineAudioContext(1, outLength, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const channelData = rendered.getChannelData(0);

    // Check if essentially silent
    let peak = 0;
    for (let i = 0; i < channelData.length; i += 64) {
      const v = Math.abs(channelData[i]);
      if (v > peak) peak = v;
    }
    if (peak < 0.005) return null;

    return {
      audioBase64: encodeMonoWavBase64(channelData, targetRate),
      mimeType: 'audio/wav',
    };
  } catch {
    return null;
  }
}

export async function getVideoDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.src = url;
    const finish = (sec: number) => {
      URL.revokeObjectURL(url);
      resolve(sec);
    };
    const timer = window.setTimeout(() => finish(10), 4000);
    v.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 10);
    };
    v.onerror = () => {
      window.clearTimeout(timer);
      finish(10);
    };
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLCanvasElement,
  cw: number,
  ch: number,
  zoom = 1,
) {
  const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  if (!sw || !sh) return;
  const scale = Math.max(cw / sw, ch / sh) * zoom;
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(source, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Generates a cinematic Netflix-style film poster thumbnail from the user's video clip.
 */
export async function generateFilmPoster(params: {
  file: Blob;
  title: string;
  tagline: string;
  year: string;
  genre: string;
  subtitleLang: LangMode;
}): Promise<{posterDataUrl: string; frameCanvas: HTMLCanvasElement; durationSec: number}> {
  const url = URL.createObjectURL(params.file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;

  const w = 960;
  const h = 540;
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = w;
  frameCanvas.height = h;
  const fCtx = frameCanvas.getContext('2d')!;

  const durationSec = await new Promise<number>((resolve) => {
    const timer = window.setTimeout(() => resolve(10), 5000);
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
      video.currentTime = Math.min(dur * 0.3, Math.max(0.5, dur - 0.5));
      video.onseeked = () => {
        window.clearTimeout(timer);
        resolve(dur);
      };
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      resolve(10);
    };
  });

  // Draw base video frame with cinematic contrast
  fCtx.fillStyle = '#0d0d0d';
  fCtx.fillRect(0, 0, w, h);
  if (video.videoWidth > 0) {
    fCtx.save();
    fCtx.filter = 'contrast(1.12) saturate(1.12) brightness(0.88)';
    drawCover(fCtx, video, w, h, 1.03);
    fCtx.restore();
  }
  URL.revokeObjectURL(url);

  // Build poster canvas with Netflix-style typography & grading
  const poster = document.createElement('canvas');
  poster.width = w;
  poster.height = h;
  const ctx = poster.getContext('2d')!;

  ctx.drawImage(frameCanvas, 0, 0);

  // Cinematic vignette + dark bottom gradient
  const grad = ctx.createLinearGradient(0, h * 0.25, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(0.55, 'rgba(10,10,10,0.52)');
  grad.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sideGrad = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.72);
  sideGrad.addColorStop(0, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, w, h);

  // Small top-left red N mark
  ctx.fillStyle = '#e50914';
  ctx.fillRect(36, 30, 8, 28);
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('FILM', 54, 50);

  // Title + Tagline
  const isRtl = params.subtitleLang === 'ur' || params.subtitleLang === 'sd';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  const titleFontSize = params.title.length > 26 ? 50 : 64;
  ctx.font = `700 ${titleFontSize}px "Bebas Neue", "Plus Jakarta Sans", "Noto Sans Arabic", sans-serif`;
  ctx.fillText(params.title.toUpperCase().slice(0, 42), w / 2, h - 108, w - 96);

  // Thin red cinematic accent bar
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e50914';
  ctx.fillRect(w / 2 - 48, h - 92, 96, 4);

  if (params.tagline) {
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.font = '500 22px "Noto Sans Arabic", "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(240,240,240,0.92)';
    ctx.fillText(params.tagline, w / 2, h - 58, w - 120);
  }

  ctx.direction = 'ltr';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(200,200,200,0.8)';
  ctx.fillText(`${params.year}  ·  ${params.genre}  ·  HD`, w / 2, h - 26);
  ctx.restore();

  return {
    posterDataUrl: poster.toDataURL('image/jpeg', 0.85),
    frameCanvas,
    durationSec,
  };
}

/**
 * Schedules a soft procedural ambient film score on a Web Audio destination.
 */
function startAmbientScore(
  audioCtx: AudioContext,
  dest: AudioNode,
  mood: MusicMood,
  totalDurationSec: number,
  volume: number,
) {
  const master = audioCtx.createGain();
  master.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  master.gain.linearRampToValueAtTime(volume, audioCtx.currentTime + 2.2);
  master.gain.setValueAtTime(volume, audioCtx.currentTime + Math.max(2.5, totalDurationSec - 2.5));
  master.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + totalDurationSec);

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = mood === 'horror' ? 420 : mood === 'comedy' ? 1400 : 780;

  filter.connect(master);
  master.connect(dest);

  // Soft chord progressions (frequencies in Hz)
  const progressions: Record<MusicMood, number[][]> = {
    emotional: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [196.0, 246.94, 293.66, 392.0],  // G
    ],
    drama: [
      [130.81, 155.56, 196.0, 233.08], // Cm7
      [174.61, 207.65, 261.63, 311.13], // Fm7
      [155.56, 196.0, 233.08, 293.66], // Ebmaj7
      [196.0, 233.08, 293.66, 349.23], // Gm7
    ],
    comedy: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 349.23], // F
      [196.0, 246.94, 293.66, 392.0],  // G
    ],
    horror: [
      [110.0, 116.54, 164.81],         // A minor b2 drone
      [103.83, 155.56, 207.65],        // Ab tense
      [98.0, 146.83, 155.56],          // G dissonant
      [110.0, 130.81, 164.81],         // Am
    ],
  };

  const chords = progressions[mood] ?? progressions.emotional;
  const chordLen = mood === 'horror' ? 6.0 : 4.2;
  const now = audioCtx.currentTime;
  const stopOscs: OscillatorNode[] = [];

  for (let t = 0; t < totalDurationSec; t += chordLen) {
    const chord = chords[Math.floor(t / chordLen) % chords.length];
    const startT = now + t;
    const endT = Math.min(now + totalDurationSec + 0.5, startT + chordLen + 0.8);

    chord.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = idx === 0 ? 'sine' : mood === 'comedy' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, startT);
      if (idx > 0) osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 4, startT);

      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, startT);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.28 : 0.14, startT + 0.9);
      g.gain.linearRampToValueAtTime(0.0001, endT);

      osc.connect(g);
      g.connect(filter);
      osc.start(startT);
      osc.stop(endT + 0.1);
      stopOscs.push(osc);
    });
  }

  return () => {
    stopOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
  };
}

/**
 * Renders the full auto-edited film:
 *   Intro Title Card (3.5s) -> Main Clip with Smooth Transitions, Cinema Grade & Subtitles -> End Card (2.2s)
 *   Mixed with soft synthesized ambient background music.
 */
export async function renderAutoFilm(params: {
  file: Blob;
  title: string;
  tagline: string;
  cues: DialogueCue[];
  subtitleLang: LangMode;
  musicMood: MusicMood;
  addMusic: boolean;
  addIntro: boolean;
  addTransitions: boolean;
  frameCanvas: HTMLCanvasElement;
  posterDataUrl: string;
  durationSec: number;
  onProgress: (pct: number) => void;
  signal?: AbortSignal;
}): Promise<AutoFilmResult> {
  const INTRO_SEC = params.addIntro ? 3.5 : 0;
  const OUTRO_SEC = params.addIntro ? 2.2 : 0;
  const CLIP_SEC = Math.max(1, params.durationSec);
  const TOTAL_SEC = INTRO_SEC + CLIP_SEC + OUTRO_SEC;

  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const url = URL.createObjectURL(params.file);
  const video = document.createElement('video');
  video.src = url;
  video.playsInline = true;
  video.preload = 'auto';
  video.volume = 1;

  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => resolve(), 6000);
    video.oncanplay = () => {
      window.clearTimeout(timer);
      resolve();
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Could not decode uploaded video.'));
    };
  });

  // Set up Web Audio mixer (original clip audio + soft background music)
  const Ctx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
  const audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }
  const dest = audioCtx.createMediaStreamDestination();

  try {
    const mediaSrc = audioCtx.createMediaElementSource(video);
    const clipGain = audioCtx.createGain();
    clipGain.gain.value = 0.95;
    mediaSrc.connect(clipGain);
    clipGain.connect(dest);
  } catch {
    // Silent or unsupported audio node — continue with music/video only
  }

  const stopMusic = params.addMusic
    ? startAmbientScore(audioCtx, dest, params.musicMood, TOTAL_SEC, 0.2)
    : () => {};

  const canvasStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ];
  const combinedStream = new MediaStream(combinedTracks);

  // Prefer MP4 (Safari/iOS/Chromium) or VP8 WebM (maximum cross-browser compatibility)
  const candidateTypes = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType =
    typeof MediaRecorder !== 'undefined'
      ? candidateTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
      : '';

  if (typeof MediaRecorder === 'undefined') {
    stopMusic();
    URL.revokeObjectURL(url);
    void audioCtx.close().catch(() => {});
    params.onProgress(100);
    return {
      blob: params.file,
      posterDataUrl: params.posterDataUrl,
      durationSec: CLIP_SEC,
      durationLabel: formatDurationLabel(CLIP_SEC),
      usedFallbackOriginal: true,
    };
  }

  const recorder = mimeType
    ? new MediaRecorder(combinedStream, {mimeType, videoBitsPerSecond: 2_800_000})
    : new MediaRecorder(combinedStream);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const isRtl = params.subtitleLang === 'ur' || params.subtitleLang === 'sd';
  const endText =
    params.subtitleLang === 'ur'
      ? 'اختتام'
      : params.subtitleLang === 'sd'
        ? 'اختتام'
        : params.subtitleLang === 'hi'
          ? 'समाप्त'
          : 'THE END';
  const presentsText =
    params.subtitleLang === 'ur'
      ? 'میری فلم کی پیشکش'
      : params.subtitleLang === 'sd'
        ? 'منهنجي فلم جي پيشڪش'
        : params.subtitleLang === 'hi'
          ? 'मेरी फिल्म की प्रस्तुति'
          : 'MY FILM PRESENTS';

  const startedAt = performance.now();
  let clipStarted = false;
  let rafId = 0;

  return new Promise<AutoFilmResult>((resolve, reject) => {
    const cleanup = () => {
      cancelAnimationFrame(rafId);
      stopMusic();
      video.pause();
      URL.revokeObjectURL(url);
      void audioCtx.close().catch(() => {});
    };

    recorder.onerror = () => {
      cleanup();
      params.onProgress(100);
      resolve({
        blob: params.file,
        posterDataUrl: params.posterDataUrl,
        durationSec: CLIP_SEC,
        durationLabel: formatDurationLabel(CLIP_SEC),
        usedFallbackOriginal: true,
      });
    };

    recorder.onstop = () => {
      cleanup();
      const recordedType = recorder.mimeType || mimeType || 'video/webm';
      const outBlob = new Blob(chunks, {type: recordedType});
      void verifyBlobPlayable(outBlob).then((ok) => {
        params.onProgress(100);
        if (ok) {
          resolve({
            blob: outBlob,
            posterDataUrl: params.posterDataUrl,
            durationSec: TOTAL_SEC,
            durationLabel: formatDurationLabel(TOTAL_SEC),
          });
        } else {
          // Safe fallback: preserve the user's original playable MP4 + generated poster thumbnail
          resolve({
            blob: params.file,
            posterDataUrl: params.posterDataUrl,
            durationSec: CLIP_SEC,
            durationLabel: formatDurationLabel(CLIP_SEC),
            usedFallbackOriginal: true,
          });
        }
      });
    };

    recorder.start(250);

    const drawFrame = () => {
      if (params.signal?.aborted) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }

      const elapsed = (performance.now() - startedAt) / 1000;
      const pct = Math.min(99, Math.round((elapsed / TOTAL_SEC) * 100));
      params.onProgress(pct);

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      if (elapsed < INTRO_SEC) {
        // ---- Phase 1: Movie Intro / Title Card ----
        const p = elapsed / INTRO_SEC;
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.filter = 'blur(8px) brightness(0.65)';
        drawCover(ctx, params.frameCanvas, width, height, 1.05 + p * 0.08);
        ctx.restore();

        // Dark overlay
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.fillRect(0, 0, width, height);

        const textAlpha = p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, textAlpha));
        ctx.textAlign = 'center';

        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.font = '600 22px "Noto Sans Arabic", "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#e50914';
        ctx.fillText(presentsText, width / 2, height / 2 - 74);

        ctx.font = `700 ${params.title.length > 26 ? 68 : 88}px "Bebas Neue", "Plus Jakarta Sans", "Noto Sans Arabic", sans-serif`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(params.title.toUpperCase().slice(0, 40), width / 2, height / 2 + 8, width - 120);

        // Expanding red divider
        const barW = Math.min(200, Math.max(0, p * 420));
        ctx.fillStyle = '#e50914';
        ctx.fillRect(width / 2 - barW / 2, height / 2 + 28, barW, 4);

        if (params.tagline) {
          ctx.font = '500 28px "Noto Sans Arabic", "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#e5e5e5';
          ctx.fillText(params.tagline, width / 2, height / 2 + 82, width - 160);
        }
        ctx.restore();

        // Fade transition out of intro
        if (params.addTransitions && p > 0.82) {
          ctx.fillStyle = `rgba(0,0,0,${(p - 0.82) / 0.18})`;
          ctx.fillRect(0, 0, width, height);
        }
      } else if (elapsed < INTRO_SEC + CLIP_SEC) {
        // ---- Phase 2: Main Film Clip + Subtitles ----
        if (!clipStarted) {
          clipStarted = true;
          video.currentTime = 0;
          void video.play().catch(() => {});
        }
        const clipTime = elapsed - INTRO_SEC;

        ctx.save();
        ctx.filter = 'contrast(1.06) saturate(1.08)';
        drawCover(ctx, video, width, height, 1);
        ctx.restore();

        // Subtle cinema vignette & slim letterbox bars
        const vig = ctx.createRadialGradient(width / 2, height / 2, height * 0.32, width / 2, height / 2, width * 0.68);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.38)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, 44);
        ctx.fillRect(0, height - 44, width, 44);

        // Smooth fade-in and fade-out transitions
        if (params.addTransitions) {
          if (clipTime < 0.7) {
            ctx.fillStyle = `rgba(0,0,0,${1 - clipTime / 0.7})`;
            ctx.fillRect(0, 0, width, height);
          } else if (clipTime > CLIP_SEC - 0.8) {
            ctx.fillStyle = `rgba(0,0,0,${Math.min(1, (clipTime - (CLIP_SEC - 0.8)) / 0.8)})`;
            ctx.fillRect(0, 0, width, height);
          }
        }

        // Burned-in Urdu / Sindhi / Hindi / English subtitles
        const activeCue = params.cues.find(
          (c) => clipTime >= c.start && clipTime <= c.end,
        );
        if (activeCue?.text) {
          ctx.save();
          ctx.direction = isRtl ? 'rtl' : 'ltr';
          ctx.font = '600 34px "Noto Sans Arabic", "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          const lines = wrapTextLines(ctx, activeCue.text, width - 180).slice(0, 2);
          const lineH = 46;
          const boxH = lines.length * lineH + 22;
          const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
          const boxW = Math.min(width - 100, maxLineW + 48);
          const boxY = height - 66 - boxH;

          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(width / 2 - boxW / 2, boxY, boxW, boxH);

          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(0,0,0,0.9)';
          ctx.shadowBlur = 6;
          lines.forEach((line, idx) => {
            ctx.fillText(line, width / 2, boxY + 38 + idx * lineH);
          });
          ctx.restore();
        }
      } else if (elapsed < TOTAL_SEC) {
        // ---- Phase 3: End Credits Card ----
        const p = (elapsed - INTRO_SEC - CLIP_SEC) / Math.max(0.1, OUTRO_SEC);
        const alpha = p < 0.25 ? p / 0.25 : p > 0.72 ? (1 - p) / 0.28 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.textAlign = 'center';
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.font = '700 54px "Bebas Neue", "Noto Sans Arabic", "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(endText, width / 2, height / 2 - 10);
        ctx.font = '500 22px "Plus Jakarta Sans", "Noto Sans Arabic", sans-serif';
        ctx.fillStyle = '#b3b3b3';
        ctx.fillText(params.title.slice(0, 48), width / 2, height / 2 + 34);
        ctx.restore();
      } else {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
  });
}
