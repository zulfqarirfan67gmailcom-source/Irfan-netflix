import {useEffect, useRef, useState, type FormEvent} from 'react';
import {
  Camera,
  CameraOff,
  Circle,
  Loader2,
  Mic,
  MicOff,
  Radio,
  Send,
  Square,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {UI_STRINGS} from '../i18n.ts';
import type {LangMode, LiveChatMessage, LiveRoomInfo} from '../types.ts';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{urls: 'stun:stun.l.google.com:19302'}],
};

interface LiveDramaModalProps {
  mode: 'broadcast' | 'watch';
  initialRoom: LiveRoomInfo | null;
  lang: LangMode;
  wsConnected: boolean;
  sendSignal: (payload: Record<string, unknown>) => boolean;
  subscribeSignal: (handler: (msg: Record<string, unknown>) => void) => () => void;
  onClose: () => void;
  onSaveRecording?: (
    blob: Blob,
    title: string,
    genre: string,
    language: string,
  ) => Promise<void>;
}

const GENRE_CHOICES = ['Live Drama', 'Comedy', 'Horror', 'Music', 'Talk Show', 'Short Film'];
const LANG_CHOICES = ['Urdu', 'Sindhi', 'Hindi', 'Nepali', 'English', 'Punjabi'];

export function LiveDramaModal({
  mode,
  initialRoom,
  lang,
  wsConnected,
  sendSignal,
  subscribeSignal,
  onClose,
  onSaveRecording,
}: LiveDramaModalProps) {
  const t = UI_STRINGS[lang];

  const videoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const viewerPcRef = useRef<RTCPeerConnection | null>(null);
  const activeRoomIdRef = useRef<string | null>(initialRoom?.id ?? null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Broadcaster setup
  const [title, setTitle] = useState(initialRoom?.title || '');
  const [hostName, setHostName] = useState('');
  const [genre, setGenre] = useState(initialRoom?.genre || 'Live Drama');
  const [language, setLanguage] = useState(() => {
    if (lang === 'sd') return 'Sindhi';
    if (lang === 'hi') return 'Hindi';
    if (lang === 'en') return 'English';
    return 'Urdu';
  });

  // Shared live state
  const [room, setRoom] = useState<LiveRoomInfo | null>(initialRoom);
  const [isLive, setIsLive] = useState(false);
  const [viewerCount, setViewerCount] = useState(initialRoom?.viewerCount ?? 0);
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [viewerName, setViewerName] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [streamReady, setStreamReady] = useState(false);
  const [roomEnded, setRoomEnded] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages]);

  // Escape key closes modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Broadcaster: open webcam preview immediately
  useEffect(() => {
    if (mode !== 'broadcast') return;
    let cancelled = false;

    navigator.mediaDevices
      ?.getUserMedia({video: {width: {ideal: 1280}, height: {ideal: 720}}, audio: true})
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        localStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraError(null);
        setStreamReady(true);
      })
      .catch((err) => {
        console.warn('Camera error:', err);
        if (!cancelled) setCameraError(t.cameraError);
      });

    return () => {
      cancelled = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      peerMapRef.current.forEach((pc) => pc.close());
      peerMapRef.current.clear();
      localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
      if (activeRoomIdRef.current) {
        sendSignal({type: 'broadcaster:end'});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Viewer: join live room once mounted & WS connected
  useEffect(() => {
    if (mode !== 'watch' || !initialRoom?.id || !wsConnected) return;
    activeRoomIdRef.current = initialRoom.id;
    sendSignal({type: 'viewer:join', roomId: initialRoom.id});

    return () => {
      if (viewerPcRef.current) {
        viewerPcRef.current.close();
        viewerPcRef.current = null;
      }
      sendSignal({type: 'viewer:leave', roomId: initialRoom.id});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialRoom?.id, wsConnected]);

  // Subscribe to WebSocket signaling & chat messages
  useEffect(() => {
    const createBroadcasterPc = async (viewerId: string, roomId: string) => {
      const existing = peerMapRef.current.get(viewerId);
      if (existing) existing.close();

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peerMapRef.current.set(viewerId, pc);

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal({
            type: 'webrtc:ice',
            roomId,
            targetId: viewerId,
            candidate: ev.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          pc.close();
          if (peerMapRef.current.get(viewerId) === pc) {
            peerMapRef.current.delete(viewerId);
          }
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal({
        type: 'webrtc:offer',
        roomId,
        targetId: viewerId,
        sdp: pc.localDescription,
      });
    };

    const unsubscribe = subscribeSignal((msg) => {
      const type = String(msg.type ?? '');

      if (type === 'broadcaster:started' && mode === 'broadcast') {
        const startedRoom = msg.room as LiveRoomInfo;
        setRoom(startedRoom);
        activeRoomIdRef.current = startedRoom.id;
        setIsLive(true);
        setViewerCount(startedRoom.viewerCount ?? 0);
        return;
      }

      if (type === 'viewer:joined' && mode === 'broadcast') {
        const viewerId = String(msg.viewerId ?? '');
        if (typeof msg.viewerCount === 'number') setViewerCount(msg.viewerCount);
        if (viewerId && activeRoomIdRef.current) {
          void createBroadcasterPc(viewerId, activeRoomIdRef.current);
        }
        return;
      }

      if (type === 'viewer:left' && mode === 'broadcast') {
        const viewerId = String(msg.viewerId ?? '');
        if (typeof msg.viewerCount === 'number') setViewerCount(msg.viewerCount);
        const pc = peerMapRef.current.get(viewerId);
        if (pc) {
          pc.close();
          peerMapRef.current.delete(viewerId);
        }
        return;
      }

      if (type === 'webrtc:answer' && mode === 'broadcast') {
        const viewerId = String(msg.fromId ?? '');
        const pc = peerMapRef.current.get(viewerId);
        const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
        if (pc && sdp) {
          void pc.setRemoteDescription(new RTCSessionDescription(sdp));
        }
        return;
      }

      if (type === 'webrtc:ice') {
        const candidate = msg.candidate as RTCIceCandidateInit | undefined;
        if (!candidate) return;
        if (mode === 'broadcast') {
          const viewerId = String(msg.fromId ?? '');
          const pc = peerMapRef.current.get(viewerId);
          if (pc) void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          const pc = viewerPcRef.current;
          if (pc) void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
        return;
      }

      if (type === 'room:joined' && mode === 'watch') {
        const joinedRoom = msg.room as LiveRoomInfo;
        setRoom(joinedRoom);
        setViewerCount(joinedRoom.viewerCount ?? 1);
        setIsLive(true);
        if (Array.isArray(msg.messages)) {
          setMessages(msg.messages as LiveChatMessage[]);
        }
        return;
      }

      if (type === 'webrtc:offer' && mode === 'watch') {
        const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
        const roomId = String(msg.roomId ?? activeRoomIdRef.current ?? '');
        if (!sdp || !roomId) return;

        if (viewerPcRef.current) viewerPcRef.current.close();
        const pc = new RTCPeerConnection(RTC_CONFIG);
        viewerPcRef.current = pc;

        pc.ontrack = (ev) => {
          const remoteStream = ev.streams[0];
          if (videoRef.current && remoteStream) {
            videoRef.current.srcObject = remoteStream;
            setStreamReady(true);
          }
        };

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            sendSignal({type: 'webrtc:ice', roomId, candidate: ev.candidate});
          }
        };

        void (async () => {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({type: 'webrtc:answer', roomId, sdp: pc.localDescription});
        })();
        return;
      }

      if (type === 'rooms:update' && Array.isArray(msg.rooms)) {
        const currentId = activeRoomIdRef.current;
        if (currentId) {
          const match = (msg.rooms as LiveRoomInfo[]).find((r) => r.id === currentId);
          if (match) {
            setViewerCount(match.viewerCount);
            setRoom(match);
          }
        }
        return;
      }

      if (type === 'room:ended' && mode === 'watch') {
        const endedId = String(msg.roomId ?? '');
        if (!activeRoomIdRef.current || endedId === activeRoomIdRef.current) {
          setRoomEnded(true);
          setIsLive(false);
          if (viewerPcRef.current) {
            viewerPcRef.current.close();
            viewerPcRef.current = null;
          }
        }
        return;
      }

      if (type === 'chat:message') {
        const msgRoomId = String(msg.roomId ?? '');
        if (msgRoomId === activeRoomIdRef.current && msg.message) {
          const chatMsg = msg.message as LiveChatMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === chatMsg.id) ? prev : [...prev.slice(-59), chatMsg],
          );
        }
      }
    });

    return unsubscribe;
  }, [mode, sendSignal, subscribeSignal]);

  const handleStartBroadcast = () => {
    if (!localStreamRef.current || !wsConnected) return;
    sendSignal({
      type: 'broadcaster:start',
      title: title.trim() || 'Live Drama',
      hostName: hostName.trim() || 'Creator',
      genre,
      language,
    });
  };

  const handleToggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micEnabled;
    stream.getAudioTracks().forEach((tr) => {
      tr.enabled = next;
    });
    setMicEnabled(next);
  };

  const handleToggleCam = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camEnabled;
    stream.getVideoTracks().forEach((tr) => {
      tr.enabled = next;
    });
    setCamEnabled(next);
  };

  const handleToggleRecord = () => {
    const stream = localStreamRef.current;
    if (!stream || !onSaveRecording) return;

    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, {mimeType})
        : new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const chunks = recordedChunksRef.current;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, {type: recorder.mimeType || 'video/webm'});
          void onSaveRecording(
            blob,
            `${title.trim() || 'Live Drama'} (Live)`,
            genre,
            language,
          ).then(() => setSavedNotice(true));
        }
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      setSavedNotice(false);
      setIsRecording(true);
    } catch (err) {
      console.warn('Recording unavailable:', err);
    }
  };

  const handleEndLive = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      setIsRecording(false);
    }
    if (activeRoomIdRef.current) {
      sendSignal({type: 'broadcaster:end'});
      activeRoomIdRef.current = null;
    }
    peerMapRef.current.forEach((pc) => pc.close());
    peerMapRef.current.clear();
    setIsLive(false);
    onClose();
  };

  const handleClose = () => {
    if (mode === 'broadcast' && isLive) {
      handleEndLive();
      return;
    }
    onClose();
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    const roomId = activeRoomIdRef.current;
    if (!trimmed || !roomId) return;
    const sender =
      mode === 'broadcast'
        ? hostName.trim() || room?.hostName || 'Host'
        : viewerName.trim() || 'Viewer';
    sendSignal({type: 'chat:send', roomId, sender, text: trimmed});
    setChatText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'broadcast' ? t.liveStudioTitle : room?.title ?? t.liveNow}
    >
      <div className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg bg-[#141414] shadow-2xl ring-1 ring-white/15">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#1a1a1a] px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {isLive ? (
              <span className="flex shrink-0 items-center gap-1.5 rounded bg-[#e50914] px-2.5 py-1 text-xs font-bold text-white">
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                {t.liveBadge}
              </span>
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#e50914]/20 text-[#e50914]">
                <Radio className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-white sm:text-base">
                {mode === 'broadcast'
                  ? isLive
                    ? room?.title || title || 'Live Drama'
                    : t.liveStudioTitle
                  : room?.title || t.liveNow}
              </h2>
              <p className="truncate text-xs text-[#b3b3b3]">
                {mode === 'broadcast'
                  ? isLive
                    ? `${room?.hostName ?? hostName} · ${genre} · ${language}`
                    : t.liveStudioSub
                  : `${room?.hostName ?? ''} · ${room?.genre ?? ''} · ${room?.language ?? ''}`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {isLive && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-white tabular-nums">
                <Users className="h-4 w-4 text-[#e50914]" />
                {viewerCount} {t.viewersWatching}
              </span>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#2a2a2a] text-white transition-colors hover:bg-[#3d3d3d]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Content: Video Stage + Live Chat/Setup */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1fr_340px] lg:overflow-hidden">
          {/* Left: Video Stage */}
          <div className="relative flex flex-col bg-black">
            <div className="relative aspect-video w-full flex-1 bg-black lg:aspect-auto lg:min-h-[420px]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={mode === 'broadcast' || viewerMuted}
                className={`h-full w-full object-contain ${
                  mode === 'broadcast' ? '-scale-x-100' : ''
                }`}
              />

              {mode === 'broadcast' && cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#121212] p-6 text-center">
                  <CameraOff className="mb-3 h-10 w-10 text-[#e50914]" />
                  <p className="max-w-sm text-sm text-[#e5e5e5]">{cameraError}</p>
                </div>
              )}

              {mode === 'broadcast' && !cameraError && !streamReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white">
                  <Loader2 className="mb-2 h-8 w-8 animate-spin text-[#e50914]" />
                  <p className="text-xs text-[#d4d4d4]">Opening webcam...</p>
                </div>
              )}

              {mode === 'watch' && roomEnded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#121212] p-6 text-center">
                  <Radio className="mb-3 h-10 w-10 text-[#888]" />
                  <p className="text-base font-semibold text-white">{t.liveEnded}</p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-4 cursor-pointer rounded bg-[#e50914] px-5 py-2 text-sm font-semibold text-white hover:bg-[#f40612]"
                  >
                    Back to Home
                  </button>
                </div>
              )}

              {mode === 'watch' && !roomEnded && !streamReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 text-white">
                  <Loader2 className="mb-2 h-8 w-8 animate-spin text-[#e50914]" />
                  <p className="text-sm text-[#e5e5e5]">
                    {wsConnected ? t.connectingLive : t.liveReconnecting}
                  </p>
                </div>
              )}

              {savedNotice && (
                <div className="absolute top-3 start-3 rounded bg-black/80 px-3 py-1.5 text-xs font-medium text-[#46d369]">
                  {t.savedRecordingNotice}
                </div>
              )}
            </div>

            {/* Bottom Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#181818] px-4 py-3">
              {mode === 'broadcast' ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleMic}
                      className={`flex cursor-pointer items-center gap-1.5 rounded px-3 py-2 text-xs font-semibold transition-colors ${
                        micEnabled
                          ? 'bg-[#2a2a2a] text-white hover:bg-[#3a3a3a]'
                          : 'bg-[#e50914] text-white'
                      }`}
                    >
                      {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                      {micEnabled ? t.micOn : t.micOff}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleCam}
                      className={`flex cursor-pointer items-center gap-1.5 rounded px-3 py-2 text-xs font-semibold transition-colors ${
                        camEnabled
                          ? 'bg-[#2a2a2a] text-white hover:bg-[#3a3a3a]'
                          : 'bg-[#e50914] text-white'
                      }`}
                    >
                      {camEnabled ? (
                        <Camera className="h-4 w-4" />
                      ) : (
                        <CameraOff className="h-4 w-4" />
                      )}
                      {camEnabled ? t.camOn : t.camOff}
                    </button>
                    {isLive && onSaveRecording && (
                      <button
                        type="button"
                        onClick={handleToggleRecord}
                        className={`flex cursor-pointer items-center gap-1.5 rounded px-3 py-2 text-xs font-semibold transition-colors ${
                          isRecording
                            ? 'bg-[#e50914] text-white'
                            : 'bg-[#2a2a2a] text-white hover:bg-[#3a3a3a]'
                        }`}
                      >
                        {isRecording ? (
                          <Square className="h-3.5 w-3.5 fill-white" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 fill-[#e50914] text-[#e50914]" />
                        )}
                        {isRecording ? t.recording : t.recordAndSave}
                      </button>
                    )}
                  </div>

                  {isLive && (
                    <button
                      type="button"
                      onClick={handleEndLive}
                      className="cursor-pointer rounded bg-[#e50914] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#f40612] sm:text-sm"
                    >
                      {t.endLive}
                    </button>
                  )}
                </>
              ) : (
                <div className="flex w-full items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setViewerMuted((v) => !v)}
                    className="flex cursor-pointer items-center gap-1.5 rounded bg-[#2a2a2a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3a3a3a]"
                  >
                    {viewerMuted ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                    {viewerMuted ? 'Unmute' : 'Mute'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded bg-[#2a2a2a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a3a3a]"
                  >
                    Leave
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Setup Form OR Live Chat */}
          <div className="flex min-h-[280px] flex-col border-t border-white/10 bg-[#181818] lg:border-s lg:border-t-0">
            {mode === 'broadcast' && !isLive ? (
              <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="live-title"
                      className="mb-1 block text-xs font-medium text-[#d4d4d4]"
                    >
                      Title
                    </label>
                    <input
                      id="live-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={t.dramaTitlePlaceholder}
                      className="w-full rounded border border-white/15 bg-[#252525] px-3 py-2 text-sm text-white placeholder-[#888] focus:border-[#e50914] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="live-host"
                      className="mb-1 block text-xs font-medium text-[#d4d4d4]"
                    >
                      Host
                    </label>
                    <input
                      id="live-host"
                      type="text"
                      value={hostName}
                      onChange={(e) => setHostName(e.target.value)}
                      placeholder={t.hostNamePlaceholder}
                      className="w-full rounded border border-white/15 bg-[#252525] px-3 py-2 text-sm text-white placeholder-[#888] focus:border-[#e50914] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      aria-label="Live genre"
                      className="cursor-pointer rounded border border-white/15 bg-[#252525] px-2.5 py-2 text-xs text-white focus:border-[#e50914] focus:outline-none"
                    >
                      {GENRE_CHOICES.map((g) => (
                        <option key={g} value={g} className="bg-[#181818]">
                          {g}
                        </option>
                      ))}
                    </select>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      aria-label="Live language"
                      className="cursor-pointer rounded border border-white/15 bg-[#252525] px-2.5 py-2 text-xs text-white focus:border-[#e50914] focus:outline-none"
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
                  {!wsConnected && (
                    <p className="mb-2 text-xs text-[#ffb74d]">{t.liveReconnecting}</p>
                  )}
                  <button
                    type="button"
                    disabled={!streamReady || !wsConnected}
                    onClick={handleStartBroadcast}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-[#e50914] py-3 text-sm font-bold text-white transition-colors hover:bg-[#f40612] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Radio className="h-4 w-4" />
                    {t.startBroadcast}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="border-b border-white/10 px-4 py-2.5 text-xs font-semibold text-white">
                  {t.liveChat}
                </div>
                <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3 text-xs sm:text-[13px]">
                  {messages.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#888]">{t.chatEmpty}</p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className="leading-snug">
                        <span
                          className={`me-1.5 font-bold ${
                            m.isHost ? 'text-[#e50914]' : 'text-[#46d369]'
                          }`}
                        >
                          {m.sender}
                          {m.isHost ? ` (${t.hostBadge})` : ''}:
                        </span>
                        <span className="text-[#f1f1f1]">{m.text}</span>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="space-y-2 border-t border-white/10 bg-[#151515] p-3"
                >
                  {mode === 'watch' && (
                    <input
                      type="text"
                      value={viewerName}
                      onChange={(e) => setViewerName(e.target.value)}
                      placeholder={t.yourNamePlaceholder}
                      maxLength={32}
                      className="w-full rounded border border-white/10 bg-[#252525] px-2.5 py-1.5 text-xs text-white placeholder-[#888] focus:border-[#e50914] focus:outline-none"
                    />
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder={t.chatPlaceholder}
                      maxLength={240}
                      disabled={roomEnded}
                      className="flex-1 rounded border border-white/15 bg-[#252525] px-3 py-2 text-xs text-white placeholder-[#888] focus:border-[#e50914] focus:outline-none disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={roomEnded || !chatText.trim()}
                      aria-label={t.send}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded bg-[#e50914] text-white transition-colors hover:bg-[#f40612] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
