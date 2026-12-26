import type {
  AudioLangFilter,
  CountryFilter,
  DurationFilter,
  GenreFilter,
  LangMode,
} from './types.ts';

export const LANG_OPTIONS: Array<{
  code: LangMode;
  nativeLabel: string;
  shortLabel: string;
  englishName: string;
  rtl: boolean;
}> = [
  {code: 'en', nativeLabel: 'English', shortLabel: 'EN', englishName: 'English', rtl: false},
  {code: 'ur', nativeLabel: 'اردو', shortLabel: 'اردو', englishName: 'Urdu', rtl: true},
  {code: 'hi', nativeLabel: 'हिन्दी', shortLabel: 'हिन्दी', englishName: 'Hindi', rtl: false},
  {code: 'sd', nativeLabel: 'سنڌي', shortLabel: 'سنڌي', englishName: 'Sindhi', rtl: true},
];

export function isRtlLang(lang: LangMode): boolean {
  return lang === 'ur' || lang === 'sd';
}

export function getLangName(lang: LangMode): string {
  return LANG_OPTIONS.find((l) => l.code === lang)?.englishName ?? 'English';
}

export const COUNTRY_OPTIONS: Array<{
  id: CountryFilter;
  labels: Record<LangMode, string>;
}> = [
  {
    id: 'all',
    labels: {en: 'All World', ur: 'پوری دنیا', hi: 'पूरी दुनिया', sd: 'سڄي دنيا'},
  },
  {
    id: 'india',
    labels: {en: 'India', ur: 'انڈیا', hi: 'भारत (India)', sd: 'انڊيا'},
  },
  {
    id: 'pakistan',
    labels: {en: 'Pakistan', ur: 'پاکستان', hi: 'पाकिस्तान', sd: 'پاڪستان'},
  },
  {
    id: 'nepal',
    labels: {en: 'Nepal', ur: 'نیپال', hi: 'नेपाल', sd: 'نيپال'},
  },
  {
    id: 'world',
    labels: {en: 'Hollywood & World', ur: 'ہالی ووڈ و عالمی', hi: 'हॉलीवुड व विश्व', sd: 'هالي ووڊ ۽ عالمي'},
  },
];

export const GENRE_OPTIONS: Array<{
  id: GenreFilter;
  labels: Record<LangMode, string>;
}> = [
  {
    id: 'all',
    labels: {en: 'All Genres', ur: 'تمام اقسام', hi: 'सभी श्रेणियाँ', sd: 'سڀئي قسم'},
  },
  {
    id: 'comedy',
    labels: {en: 'Comedy / Funny', ur: 'کامیڈی / فنی', hi: 'कॉमेडी / मजेदार', sd: 'ڪاميڊي / مزيدار'},
  },
  {
    id: 'horror',
    labels: {en: 'Horror / Ghost', ur: 'بھوتیا / ہارر', hi: 'हॉरर / भूत', sd: 'ڀوتيا / هارر'},
  },
  {
    id: 'drama',
    labels: {en: 'Emotional / Drama', ur: 'دکھ والی / ڈرامہ', hi: 'भावुक / ड्रामा', sd: 'اداس / ڊراما'},
  },
  {
    id: 'action',
    labels: {en: 'Action / Thriller', ur: 'ایکشن / تھرلر', hi: 'एक्शन / थ्रिलर', sd: 'ايڪشن / ٿرلر'},
  },
  {
    id: 'romance',
    labels: {en: 'Romance / Family', ur: 'رومانٹک / فیملی', hi: 'रोमांस / परिवार', sd: 'رومانٽڪ / فيملي'},
  },
  {
    id: 'scifi',
    labels: {en: 'Sci-Fi / Fantasy', ur: 'سائنس فکشن', hi: 'साइंस फिक्शन', sd: 'سائنس فڪشن'},
  },
  {
    id: 'documentary',
    labels: {en: 'History / Doc', ur: 'تاریخ / ڈاکومنٹری', hi: 'इतिहास / डॉक्यूमेंट्री', sd: 'تاريخ / ڊاڪيوميٽري'},
  },
];

export const AUDIO_LANG_OPTIONS: Array<{
  id: AudioLangFilter;
  labels: Record<LangMode, string>;
}> = [
  {
    id: 'all',
    labels: {en: 'Any Language', ur: 'ہر زبان', hi: 'कोई भी भाषा', sd: 'ڪا به ٻولي'},
  },
  {
    id: 'ur',
    labels: {en: 'Urdu', ur: 'اردو', hi: 'उर्दू', sd: 'اردو'},
  },
  {
    id: 'hi',
    labels: {en: 'Hindi', ur: 'ہندی', hi: 'हिन्दी', sd: 'هندي'},
  },
  {
    id: 'sd',
    labels: {en: 'Sindhi', ur: 'سندھی', hi: 'सिंधी', sd: 'سنڌي'},
  },
  {
    id: 'ne',
    labels: {en: 'Nepali', ur: 'نیپالی', hi: 'नेपाली', sd: 'نيپالي'},
  },
  {
    id: 'en',
    labels: {en: 'English', ur: 'انگلش', hi: 'अंग्रेज़ी', sd: 'انگريزي'},
  },
  {
    id: 'pa',
    labels: {en: 'Punjabi', ur: 'پنجابی', hi: 'पंजाबी', sd: 'پنجابي'},
  },
  {
    id: 'bn',
    labels: {en: 'Bengali', ur: 'بنگالی', hi: 'बंगाली', sd: 'بنگالي'},
  },
  {
    id: 'ta',
    labels: {en: 'Tamil / Telugu', ur: 'تامل / تیلگو', hi: 'तमिल / तेलुगु', sd: 'تامل / تيلگو'},
  },
];

export const DURATION_OPTIONS: Array<{
  id: DurationFilter;
  labels: Record<LangMode, string>;
}> = [
  {
    id: 'all',
    labels: {en: 'Any Length', ur: 'کوئی بھی دورانیہ', hi: 'कितनी भी लंबी', sd: 'ڪو به وقت'},
  },
  {
    id: 'short',
    labels: {en: 'Under 30m', ur: '30 منٹ سے کم', hi: '30 मिनट से कम', sd: '30 منٽ کان گهٽ'},
  },
  {
    id: 'feature',
    labels: {en: '30m – 90m', ur: '30 تا 90 منٹ', hi: '30 – 90 मिनट', sd: '30 – 90 منٽ'},
  },
  {
    id: 'long',
    labels: {en: '90m – 2h+', ur: '90 منٹ تا 2 گھنٹے', hi: '90 मिनट – 2 घंटे', sd: '90 منٽ – 2 ڪلاڪ'},
  },
  {
    id: 'epic',
    labels: {en: '2h+ Long Films', ur: '2+ گھنٹے لمبی فلمیں', hi: '2+ घंटे लंबी फिल्में', sd: '2+ ڪلاڪ ڊگهيون فلمون'},
  },
];

export interface UIStrings {
  navHome: string;
  navFilms: string;
  navWorld: string;
  navSongs: string;
  navCricket: string;
  navUpcoming: string;
  navMyList: string;
  searchPlaceholder: string;
  play: string;
  moreInfo: string;
  myList: string;
  playAnyLink: string;
  clearHistory: string;
  continueWatching: string;
  allFilms: string;
  worldCinema: string;
  songsMusic: string;
  cricketHighlights: string;
  upcomingTrailers: string;
  savedLinks: string;
  loadMore: string;
  loading: string;
  retry: string;
  noTitles: string;
  noTitlesSub: string;
  freeStream: string;
  genreLabel: string;
  languageLabel: string;
  sourceLabel: string;
  moreLikeThis: string;
  filterWorldTitle: string;
  filterReset: string;
  foundCount: string;
  listenInLang: string;
  stopVoice: string;
  generatingVoice: string;
  voiceNote: string;
  audioAndSubtitles: string;
  nativeAudioTrack: string;
  originalAudio: string;
  subtitlesLabel: string;
  off: string;
  liveBadge: string;
  linkModalTitle: string;
  linkModalSub: string;
  linkPlaceholder: string;
  linkTitlePlaceholder: string;
  saveToList: string;
  playNow: string;
  openExternal: string;
  invalidUrl: string;
  remove: string;
  footerTagline: string;
  resultsFor: string;
  streamErrorFallback: string;
  connectingStream: string;
  buffering: string;
  youtubeDetected: string;
  hlsDetected: string;
  directDetected: string;
  archiveDetected: string;
  embedDetected: string;
  tiktokDetected: string;
  liveDubTitle: string;
  liveDubOn: string;
  liveDubOff: string;
  liveDubLoading: string;
  liveDubNoSubs: string;
  liveDubHint: string;
  playerLangLabel: string;
  voiceSummaryTitle: string;
  noSavedLinksYet: string;
  autoDubHint: string;
  uploadMyFilm: string;
  myFilms: string;
  goLive: string;
  liveNow: string;
  watchLive: string;
  endLive: string;
  startBroadcast: string;
  liveStudioTitle: string;
  liveStudioSub: string;
  viewersWatching: string;
  liveChat: string;
  send: string;
  chatPlaceholder: string;
  yourNamePlaceholder: string;
  dramaTitlePlaceholder: string;
  hostNamePlaceholder: string;
  chooseVideoFile: string;
  dropVideoHint: string;
  uploadModalTitle: string;
  uploadModalSub: string;
  uploadAndPlay: string;
  saveToMyFilms: string;
  savingFilm: string;
  uploadErrorNoFile: string;
  uploadErrorSave: string;
  cameraError: string;
  camOn: string;
  camOff: string;
  micOn: string;
  micOff: string;
  recordAndSave: string;
  recording: string;
  liveEnded: string;
  connectingLive: string;
  noMyFilmsYet: string;
  descriptionOptional: string;
  savedRecordingNotice: string;
  privateLocalStorageNote: string;
  chatEmpty: string;
  hostBadge: string;
  liveReconnecting: string;
  autoFilmTitle: string;
  autoFilmSub: string;
  autoFilmButton: string;
  autoFilmReady: string;
}

export const UI_STRINGS: Record<LangMode, UIStrings> = {
  en: {
    navHome: 'Home',
    navFilms: 'Films',
    navWorld: 'World',
    navSongs: 'Songs',
    navCricket: 'Cricket',
    navUpcoming: 'Upcoming',
    navMyList: 'My List',
    searchPlaceholder: 'Search world films, comedy, horror, songs...',
    play: 'Play',
    moreInfo: 'More Info',
    myList: 'My List',
    playAnyLink: 'Play Link / YouTube',
    clearHistory: 'Clear Watch History',
    continueWatching: 'Continue Watching',
    allFilms: 'World Films Catalog',
    worldCinema: 'Explore World Cinema',
    songsMusic: 'Songs & Musicals',
    cricketHighlights: 'Cricket Highlights & Matches',
    upcomingTrailers: 'New & Upcoming Trailers',
    savedLinks: 'My Saved Links & YouTube',
    loadMore: 'Load More Films',
    loading: 'Loading...',
    retry: 'Retry',
    noTitles: 'No titles found',
    noTitlesSub: 'Try another country, genre, language, or paste a direct YouTube/live link.',
    freeStream: 'Free Stream',
    genreLabel: 'Genre: ',
    languageLabel: 'Language: ',
    sourceLabel: 'Source: ',
    moreLikeThis: 'More Like This',
    filterWorldTitle: 'World Cinema & Language',
    filterReset: 'Reset Filters',
    foundCount: 'titles available',
    listenInLang: 'Listen Story in',
    stopVoice: 'Stop Audio',
    generatingVoice: 'Preparing voice narration...',
    voiceNote: 'Plays original audio when single-track; use Listen Story for voiced summary in your language.',
    audioAndSubtitles: 'Language & Audio',
    nativeAudioTrack: 'Audio Track',
    originalAudio: 'Original Audio',
    subtitlesLabel: 'Subtitles',
    off: 'Off',
    liveBadge: 'LIVE',
    linkModalTitle: 'Play Any Live or YouTube Link',
    linkModalSub: 'Paste a YouTube film/clip, live .m3u8 stream, direct .mp4/.webm video, Archive.org, Dailymotion, or Vimeo link.',
    linkPlaceholder: 'https://youtube.com/watch?v=... or https://.../live.m3u8',
    linkTitlePlaceholder: 'Optional title (e.g. Live Cricket / Classic Movie)',
    saveToList: 'Save to My Links',
    playNow: 'Play Now',
    openExternal: 'Open Original Link',
    invalidUrl: 'Please enter a valid http:// or https:// video or live stream URL.',
    remove: 'Remove',
    footerTagline: 'Free world cinema powered by Open Cinema, Internet Archive, and universal live & YouTube playback.',
    resultsFor: 'Results for',
    streamErrorFallback: 'This stream could not play in the browser. Retry or open the original source.',
    connectingStream: 'Connecting to stream...',
    buffering: 'Buffering video...',
    youtubeDetected: 'YouTube video detected — plays inside app',
    hlsDetected: 'Live HLS (.m3u8) stream detected',
    directDetected: 'Direct video file detected',
    archiveDetected: 'Archive.org film detected',
    embedDetected: 'Embeddable video / live link detected',
    tiktokDetected: 'TikTok clip detected — plays inside app',
    liveDubTitle: 'Live Dialogue Voice Dub',
    liveDubOn: 'Stop Dialogue Dub',
    liveDubOff: 'Start Dialogue Dub',
    liveDubLoading: 'Translating dialogue...',
    liveDubNoSubs: 'This video has no caption file for live dialogue dubbing. Use Story Narration instead.',
    liveDubHint: 'Translates and speaks the actual actor lines in your language as the film plays, lowering original audio.',
    playerLangLabel: 'App & Narration Language',
    voiceSummaryTitle: 'Story Voice Narration',
    noSavedLinksYet: 'Your pasted YouTube and live links will appear here.',
    autoDubHint: 'Select a language to hear the movie story narrated and prefer matching captions/tracks.',
    uploadMyFilm: 'Upload My Drama / Film',
    myFilms: 'My Films',
    goLive: 'GO LIVE',
    liveNow: 'Live Now',
    watchLive: 'Watch Live',
    endLive: 'End Live',
    startBroadcast: 'Start Live Drama',
    liveStudioTitle: 'Go Live — Webcam Drama Studio',
    liveStudioSub: 'Broadcast live from your camera and microphone so viewers can watch and chat in real time inside the app.',
    viewersWatching: 'watching',
    liveChat: 'Live Chat',
    send: 'Send',
    chatPlaceholder: 'Write a live message...',
    yourNamePlaceholder: 'Your name',
    dramaTitlePlaceholder: 'Live drama title (e.g. Evening Comedy Show)',
    hostNamePlaceholder: 'Your stage / host name',
    chooseVideoFile: 'Choose MP4 / WebM / MOV Video',
    dropVideoHint: 'Click to browse or drop your video file here',
    uploadModalTitle: 'Upload My Drama / Film',
    uploadModalSub: 'Add your own MP4, WebM, or MOV video. It plays right in the Netflix player and stays saved in My Films.',
    uploadAndPlay: 'Save & Play Now',
    saveToMyFilms: 'Save to My Films',
    savingFilm: 'Saving to My Films...',
    uploadErrorNoFile: 'Please select a video file first.',
    uploadErrorSave: 'Could not save this video in your browser storage.',
    cameraError: 'Could not access your camera or microphone. Please allow permissions and try again.',
    camOn: 'Camera On',
    camOff: 'Camera Off',
    micOn: 'Mic On',
    micOff: 'Mic Off',
    recordAndSave: 'Save Recording to My Films',
    recording: 'Recording',
    liveEnded: 'This live broadcast has ended.',
    connectingLive: 'Connecting to live stream...',
    noMyFilmsYet: 'Upload your own MP4 dramas or films and they will appear here.',
    descriptionOptional: 'Short description (optional)',
    savedRecordingNotice: 'Live recording saved to My Films!',
    privateLocalStorageNote: 'Saved in this browser so large MP4 files play instantly with zero upload delay.',
    chatEmpty: 'Say hello to start the live chat.',
    hostBadge: 'HOST',
    liveReconnecting: 'Connecting to live server...',
    autoFilmTitle: 'Auto Film Maker',
    autoFilmSub: 'Upload any raw MP4 clip from your phone — automatically adds a movie intro, Urdu/Sindhi subtitles, soft background music, smooth transitions, and a film poster thumbnail.',
    autoFilmButton: 'Auto Edit My Film',
    autoFilmReady: 'Your film is ready in My Films!',
  },
  ur: {
    navHome: 'ہوم',
    navFilms: 'فلمیں',
    navWorld: 'دنیا بھر',
    navSongs: 'گانے',
    navCricket: 'کرکٹ',
    navUpcoming: 'آنے والی',
    navMyList: 'میری لسٹ',
    searchPlaceholder: 'انڈیا، پاکستان، نیپال، کامیڈی، بھوتیا فلم تلاش کریں',
    play: 'چلائیں',
    moreInfo: 'مزید معلومات',
    myList: 'میری لسٹ',
    playAnyLink: 'لنک / یوٹیوب چلائیں',
    clearHistory: 'دیکھنے کی ہسٹری صاف کریں',
    continueWatching: 'دیکھنا جاری رکھیں',
    allFilms: 'دنیا بھر کی تمام فلمیں',
    worldCinema: 'دنیا بھر کی فلمیں دریافت کریں',
    songsMusic: 'گانے اور میوزیکل فلمیں',
    cricketHighlights: 'کرکٹ ہائی لائٹس اور میچز',
    upcomingTrailers: 'نئی اور آنے والی جھلکیاں',
    savedLinks: 'میرے محفوظ یوٹیوب اور لائیو لنکس',
    loadMore: 'مزید فلمیں لوڈ کریں',
    loading: 'لوڈ ہو رہا ہے...',
    retry: 'دوبارہ کوشش کریں',
    noTitles: 'کوئی فلم نہیں ملی',
    noTitlesSub: 'کوئی اور ملک، قسم، زبان چنیں یا براہِ راست یوٹیوب/لائیو لنک ڈالیں۔',
    freeStream: 'مفت سٹریم',
    genreLabel: 'قسم: ',
    languageLabel: 'زبان: ',
    sourceLabel: 'ذریعہ: ',
    moreLikeThis: 'اس جیسی مزید ویڈیوز',
    filterWorldTitle: 'دنیا کی فلمیں اور زبان',
    filterReset: 'فلٹر صاف کریں',
    foundCount: 'فلمیں دستیاب',
    listenInLang: 'کہانی سنیں زبان:',
    stopVoice: 'آواز بند کریں',
    generatingVoice: 'آپ کی زبان میں آواز تیار ہو رہی ہے...',
    voiceNote: 'ملٹی آڈیو ویڈیو میں اصل آواز بدلی جا سکتی ہے۔ دیگر فلموں کی کہانی اپنی زبان میں سننے کے لیے بٹن دبائیں۔',
    audioAndSubtitles: 'زبان اور آواز',
    nativeAudioTrack: 'آڈیو ٹریک',
    originalAudio: 'اصل آواز',
    subtitlesLabel: 'سب ٹائٹلز',
    off: 'بند',
    liveBadge: 'لائیو',
    linkModalTitle: 'کوئی بھی لائیو یا یوٹیوب لنک چلائیں',
    linkModalSub: 'یوٹیوب فلم/کلپ، لائیو (.m3u8)، ڈائریکٹ ویڈیو (.mp4/.webm)، Archive.org، Dailymotion یا Vimeo لنک پیسٹ کریں۔',
    linkPlaceholder: 'https://youtube.com/watch?v=... یا https://.../live.m3u8',
    linkTitlePlaceholder: 'نام لکھیں (مثلاً: لائیو کرکٹ / کلاسک فلم)',
    saveToList: 'میرے لنکس میں محفوظ کریں',
    playNow: 'ابھی چلائیں',
    openExternal: 'اصل لنک کھولیں',
    invalidUrl: 'براہِ کرم درست http:// یا https:// ویڈیو یا لائیو لنک درج کریں۔',
    remove: 'ہٹائیں',
    footerTagline: 'اوپن سینما، انٹرنیٹ آرکائیو اور لائیو/یوٹیوب لنک پلیئر کے ذریعے مفت عالمی فلمیں۔',
    resultsFor: 'تلاش کے نتائج',
    streamErrorFallback: 'یہ سٹریم براؤزر میں چل نہیں سکی۔ دوبارہ کوشش کریں یا اصل لنک کھولیں۔',
    connectingStream: 'سٹریم سے رابطہ ہو رہا ہے...',
    buffering: 'بفرنگ ہو رہی ہے...',
    youtubeDetected: 'یوٹیوب ویڈیو مل گئی — ایپ کے اندر چلے گی',
    hlsDetected: 'لائیو HLS (.m3u8) سٹریم مل گئی',
    directDetected: 'براہِ راست ویڈیو فائل مل گئی',
    archiveDetected: 'Archive.org فلم مل گئی',
    embedDetected: 'لائیو / ویڈیو ایمبیڈ لنک مل گیا',
    tiktokDetected: 'ٹک ٹاک کلپ مل گئی — ایپ کے اندر چلے گی',
    liveDubTitle: 'لائیو ڈائیلاگ ڈبنگ (پوری فلم کے مکالمے)',
    liveDubOn: 'ڈائیلاگ ڈبنگ بند کریں',
    liveDubOff: 'ڈائیلاگ ڈبنگ شروع کریں',
    liveDubLoading: 'مکالمے ترجمہ ہو رہے ہیں...',
    liveDubNoSubs: 'اس فلم میں سب ٹائٹل فائل دستیاب نہیں اس لیے لائیو مکالمہ ڈب نہیں ہو سکتا۔ نیچے کہانی سننے کا بٹن استعمال کریں۔',
    liveDubHint: 'فلم چلتے وقت کرداروں کے اصل مکالمے آپ کی چنی ہوئی زبان میں ترجمہ کر کے آواز میں سناتا ہے اور اصل آواز ہلکی کر دیتا ہے۔',
    playerLangLabel: 'ایپ اور آواز کی زبان',
    voiceSummaryTitle: 'فلم کی کہانی سنیں',
    noSavedLinksYet: 'آپ کے پیسٹ کیے گئے یوٹیوب اور لائیو لنکس یہاں محفوظ ہوں گے۔',
    autoDubHint: 'سندھی، اردو، ہندی یا انگلش چنیں تاکہ کہانی اس زبان میں سن سکیں اور سب ٹائٹل ملیں۔',
    uploadMyFilm: 'میرا ڈرامہ / فلم اپلوڈ کریں',
    myFilms: 'میری فلمیں',
    goLive: 'GO LIVE',
    liveNow: 'ابھی لائیو',
    watchLive: 'لائیو دیکھیں',
    endLive: 'لائیو بند کریں',
    startBroadcast: 'لائیو ڈرامہ شروع کریں',
    liveStudioTitle: 'لائیو آئیں — کیمرہ ڈرامہ اسٹوڈیو',
    liveStudioSub: 'اپنے کیمرے اور مائیک سے لائیو ڈرامہ کریں، دیکھنے والے ایپ کے اندر براہِ راست دیکھیں اور چیٹ کریں۔',
    viewersWatching: 'دیکھ رہے ہیں',
    liveChat: 'لائیو چیٹ',
    send: 'بھیجیں',
    chatPlaceholder: 'لائیو پیغام لکھیں...',
    yourNamePlaceholder: 'آپ کا نام',
    dramaTitlePlaceholder: 'لائیو ڈرامے کا نام لکھیں',
    hostNamePlaceholder: 'آپ کا نام / ہوسٹ',
    chooseVideoFile: 'MP4 / WebM / MOV ویڈیو منتخب کریں',
    dropVideoHint: 'ویڈیو چننے کے لیے کلک کریں یا یہاں ڈراپ کریں',
    uploadModalTitle: 'اپنا ڈرامہ / فلم اپلوڈ کریں',
    uploadModalSub: 'اپنی MP4 یا دوسری ویڈیو شامل کریں۔ یہ پلیئر میں چلے گی اور "میری فلمیں" میں محفوظ رہے گی۔',
    uploadAndPlay: 'محفوظ کر کے چلائیں',
    saveToMyFilms: 'میری فلموں میں محفوظ کریں',
    savingFilm: 'محفوظ ہو رہی ہے...',
    uploadErrorNoFile: 'براہِ کرم پہلے کوئی ویڈیو فائل منتخب کریں۔',
    uploadErrorSave: 'یہ ویڈیو براؤزر میں محفوظ نہیں ہو سکی۔',
    cameraError: 'کیمرہ یا مائیک تک رسائی نہیں ملی۔ براہِ کرم اجازت دیں اور دوبارہ کوشش کریں۔',
    camOn: 'کیمرہ آن',
    camOff: 'کیمرہ آف',
    micOn: 'مائیک آن',
    micOff: 'مائیک آف',
    recordAndSave: 'ریکارڈنگ میری فلموں میں محفوظ کریں',
    recording: 'ریکارڈنگ جاری',
    liveEnded: 'یہ لائیو نشریات ختم ہو چکی ہے۔',
    connectingLive: 'لائیو سٹریم سے جڑ رہا ہے...',
    noMyFilmsYet: 'آپ کے اپلوڈ کردہ ڈرامے اور فلمیں یہاں نظر آئیں گی۔',
    descriptionOptional: 'مختصر تفصیل (اختیاری)',
    savedRecordingNotice: 'لائیو ریکارڈنگ میری فلموں میں محفوظ ہو گئی!',
    privateLocalStorageNote: 'بڑی MP4 فائلز بغیر انتظار کے فوری چلانے کے لیے آپ کے براؤزر میں محفوظ کی جاتی ہیں۔',
    chatEmpty: 'لائیو چیٹ شروع کرنے کے لیے سلام لکھیں۔',
    hostBadge: 'ہوسٹ',
    liveReconnecting: 'لائیو سرور سے رابطہ ہو رہا ہے...',
    autoFilmTitle: 'آٹو فلم میکر',
    autoFilmSub: 'اپنے فون کا کوئی بھی MP4 کلپ اپلوڈ کریں — خودکار فلم انٹرو، اردو/سندھی سب ٹائٹلز، ہلکی موسیقی، سموتھ ٹرانزیشن اور فلم پوسٹر خود بن جائے گا۔',
    autoFilmButton: 'خودکار فلم بنائیں',
    autoFilmReady: 'آپ کی فلم "میری فلمیں" میں تیار ہے!',
  },
  hi: {
    navHome: 'होम',
    navFilms: 'फिल्में',
    navWorld: 'विश्व',
    navSongs: 'गाने',
    navCricket: 'क्रिकेट',
    navUpcoming: 'आने वाली',
    navMyList: 'मेरी लिस्ट',
    searchPlaceholder: 'भारत, पाकिस्तान, नेपाल, कॉमेडी, हॉरर फिल्म खोजें...',
    play: 'चलाएं',
    moreInfo: 'अधिक जानकारी',
    myList: 'मेरी लिस्ट',
    playAnyLink: 'लिंक / YouTube चलाएं',
    clearHistory: 'देखने का इतिहास साफ करें',
    continueWatching: 'देखना जारी रखें',
    allFilms: 'दुनिया भर की फिल्में',
    worldCinema: 'विश्व सिनेमा एक्सप्लोर करें',
    songsMusic: 'गाने और म्यूजिकल फिल्में',
    cricketHighlights: 'क्रिकेट हाइलाइट्स और मैच',
    upcomingTrailers: 'नए और आने वाले ट्रेलर',
    savedLinks: 'मेरे सेव किए गए लिंक और YouTube',
    loadMore: 'और फिल्में लोड करें',
    loading: 'लोड हो रहा है...',
    retry: 'फिर प्रयास करें',
    noTitles: 'कोई फिल्म नहीं मिली',
    noTitlesSub: 'कोई अन्य देश, शैली या भाषा चुनें, या सीधे YouTube/लाइव लिंक डालें।',
    freeStream: 'मुफ़्त स्ट्रीम',
    genreLabel: 'शैली: ',
    languageLabel: 'भाषा: ',
    sourceLabel: 'स्रोत: ',
    moreLikeThis: 'इसके जैसी और फिल्में',
    filterWorldTitle: 'विश्व सिनेमा और भाषा',
    filterReset: 'फ़िल्टर हटाएं',
    foundCount: 'फिल्में उपलब्ध',
    listenInLang: 'कहानी सुनें भाषा:',
    stopVoice: 'आवाज़ रोकें',
    generatingVoice: 'आपकी भाषा में आवाज़ तैयार हो रही है...',
    voiceNote: 'मल्टी-ऑडियो वीडियो में मूल आवाज़ बदल सकते हैं। कहानी अपनी भाषा में सुनने के लिए बटन दबाएं।',
    audioAndSubtitles: 'भाषा और ऑडियो',
    nativeAudioTrack: 'ऑडियो ट्रैक',
    originalAudio: 'मूल आवाज़',
    subtitlesLabel: 'सबटाइटल',
    off: 'बंद',
    liveBadge: 'लाइव',
    linkModalTitle: 'कोई भी लाइव या YouTube लिंक चलाएं',
    linkModalSub: 'YouTube फिल्म/क्लिप, लाइव .m3u8 स्ट्रीम, सीधा .mp4/.webm वीडियो, Archive.org, Dailymotion या Vimeo लिंक पेस्ट करें।',
    linkPlaceholder: 'https://youtube.com/watch?v=... या https://.../live.m3u8',
    linkTitlePlaceholder: 'वैकल्पिक नाम (जैसे: लाइव क्रिकेट / फिल्म)',
    saveToList: 'मेरे लिंक में सेव करें',
    playNow: 'अभी चलाएं',
    openExternal: 'मूल लिंक खोलें',
    invalidUrl: 'कृपया सही http:// या https:// वीडियो या लाइव स्ट्रीम लिंक डालें।',
    remove: 'हटाएं',
    footerTagline: 'ओपन सिनेमा, इंटरनेट आर्काइव और लाइव/YouTube लिंक प्लेयर द्वारा मुफ़्त विश्व सिनेमा।',
    resultsFor: 'खोज परिणाम',
    streamErrorFallback: 'यह स्ट्रीम ब्राउज़र में नहीं चल सकी। फिर प्रयास करें या मूल लिंक खोलें।',
    connectingStream: 'स्ट्रीम से कनेक्ट हो रहा है...',
    buffering: 'बफरिंग हो रही है...',
    youtubeDetected: 'YouTube वीडियो मिला — ऐप के अंदर चलेगा',
    hlsDetected: 'लाइव HLS (.m3u8) स्ट्रीम मिली',
    directDetected: 'सीधी वीडियो फ़ाइल मिली',
    archiveDetected: 'Archive.org फिल्म मिली',
    embedDetected: 'लाइव / वीडियो एम्बेड लिंक मिला',
    tiktokDetected: 'TikTok क्लिप मिली — ऐप के अंदर चलेगी',
    liveDubTitle: 'लाइव डायलॉग डबिंग (पूरी फिल्म के संवाद)',
    liveDubOn: 'डायलॉग डबिंग बंद करें',
    liveDubOff: 'डायलॉग डबिंग शुरू करें',
    liveDubLoading: 'संवाद अनुवाद हो रहे हैं...',
    liveDubNoSubs: 'इस फिल्म में सबटाइटल फ़ाइल उपलब्ध नहीं है, इसलिए लाइव संवाद डब नहीं हो सकते। कहानी सुनें बटन का उपयोग करें।',
    liveDubHint: 'फिल्म चलते समय किरदारों के असली संवाद आपकी भाषा में अनुवाद करके आवाज़ में सुनाता है।',
    playerLangLabel: 'ऐप और आवाज़ की भाषा',
    voiceSummaryTitle: 'फिल्म की कहानी सुनें',
    noSavedLinksYet: 'आपके पेस्ट किए गए YouTube और लाइव लिंक यहाँ दिखेंगे।',
    autoDubHint: 'अपनी भाषा चुनकर कहानी सुनें और उपलब्ध सबटाइटल/ऑडियो पाएं।',
    uploadMyFilm: 'मेरा ड्रामा / फिल्म अपलोड करें',
    myFilms: 'मेरी फिल्में',
    goLive: 'GO LIVE',
    liveNow: 'अभी लाइव',
    watchLive: 'लाइव देखें',
    endLive: 'लाइव बंद करें',
    startBroadcast: 'लाइव ड्रामा शुरू करें',
    liveStudioTitle: 'लाइव जाएं — कैमरा ड्रामा स्टूडियो',
    liveStudioSub: 'अपने वेबकैम और माइक से लाइव ड्रामा करें, दर्शक ऐप के अंदर सीधे देख और चैट कर सकते हैं।',
    viewersWatching: 'देख रहे हैं',
    liveChat: 'लाइव चैट',
    send: 'भेजें',
    chatPlaceholder: 'लाइव संदेश लिखें...',
    yourNamePlaceholder: 'आपका नाम',
    dramaTitlePlaceholder: 'लाइव ड्रामा का नाम लिखें',
    hostNamePlaceholder: 'आपका नाम / होस्ट',
    chooseVideoFile: 'MP4 / WebM / MOV वीडियो चुनें',
    dropVideoHint: 'वीडियो चुनने के लिए क्लिक करें या यहाँ छोड़ें',
    uploadModalTitle: 'अपना ड्रामा / फिल्म अपलोड करें',
    uploadModalSub: 'अपना MP4 वीडियो जोड़ें। यह प्लेयर में चलेगा और "मेरी फिल्में" में सेव रहेगा।',
    uploadAndPlay: 'सेव करें और चलाएं',
    saveToMyFilms: 'मेरी फिल्मों में सेव करें',
    savingFilm: 'सेव हो रहा है...',
    uploadErrorNoFile: 'कृपया पहले कोई वीडियो फ़ाइल चुनें।',
    uploadErrorSave: 'यह वीडियो ब्राउज़र में सेव नहीं हो सका।',
    cameraError: 'कैमरा या माइक चालू नहीं हो सका। कृपया अनुमति दें और फिर प्रयास करें।',
    camOn: 'कैमरा चालू',
    camOff: 'कैमरा बंद',
    micOn: 'माइक चालू',
    micOff: 'माइक बंद',
    recordAndSave: 'रिकॉर्डिंग मेरी फिल्मों में सेव करें',
    recording: 'रिकॉर्डिंग चालू',
    liveEnded: 'यह लाइव प्रसारण समाप्त हो गया है।',
    connectingLive: 'लाइव स्ट्रीम से जुड़ रहे हैं...',
    noMyFilmsYet: 'आपके अपलोड किए गए ड्रामा और फिल्में यहाँ दिखेंगी।',
    descriptionOptional: 'संक्षिप्त विवरण (वैकल्पिक)',
    savedRecordingNotice: 'लाइव रिकॉर्डिंग मेरी फिल्मों में सेव हो गई!',
    privateLocalStorageNote: 'बड़ी MP4 फ़ाइलें तुरंत चलाने के लिए आपके ब्राउज़र में सुरक्षित रखी जाती हैं।',
    chatEmpty: 'लाइव चैट शुरू करने के लिए नमस्ते लिखें।',
    hostBadge: 'होस्ट',
    liveReconnecting: 'लाइव सर्वर से कनेक्ट हो रहा है...',
    autoFilmTitle: 'ऑटो फिल्म मेकर',
    autoFilmSub: 'अपने फ़ोन का कोई भी MP4 क्लिप अपलोड करें — मूवी इंट्रो, उर्दू/सिंधी/हिन्दी सबटाइटल, हल्का संगीत, ट्रांज़िशन और फिल्म पोस्टर अपने आप जुड़ जाएंगे।',
    autoFilmButton: 'ऑटो फिल्म बनाएं',
    autoFilmReady: 'आपकी फिल्म "मेरी फिल्में" में तैयार है!',
  },
  sd: {
    navHome: 'گهر',
    navFilms: 'فلمون',
    navWorld: 'دنيا ڀر',
    navSongs: 'گانا',
    navCricket: 'ڪرڪيٽ',
    navUpcoming: 'ايندڙ',
    navMyList: 'منهنجي لسٽ',
    searchPlaceholder: 'انڊيا، پاڪستان، نيپال، ڪاميڊي، ڀوتيا فلم ڳوليو',
    play: 'هلايو',
    moreInfo: 'وڌيڪ معلومات',
    myList: 'منهنجي لسٽ',
    playAnyLink: 'لنڪ / يوٽيوب هلايو',
    clearHistory: 'ڏسڻ جي هسٽري صاف ڪريو',
    continueWatching: 'ڏسڻ جاري رکو',
    allFilms: 'دنيا ڀر جون سڀ فلمون',
    worldCinema: 'دنيا ڀر جون فلمون ڏسو',
    songsMusic: 'گانا ۽ موسيقي فلمون',
    cricketHighlights: 'ڪرڪيٽ هاءِ لائيٽس ۽ ميچون',
    upcomingTrailers: 'نئون ۽ ايندڙ ٽريلر',
    savedLinks: 'منهنجا محفوظ يوٽيوب ۽ لائيو لنڪ',
    loadMore: 'وڌيڪ فلمون لوڊ ڪريو',
    loading: 'لوڊ ٿي رهيو آهي...',
    retry: 'ٻيهر ڪوشش ڪريو',
    noTitles: 'ڪا به فلم نه ملي',
    noTitlesSub: 'ٻيو ملڪ، قسم، ٻولي چونڊيو يا سڌو يوٽيوب/لائيو لنڪ وجھو.',
    freeStream: 'مفت اسٽريم',
    genreLabel: 'قسم: ',
    languageLabel: 'ٻولي: ',
    sourceLabel: 'ذريعو: ',
    moreLikeThis: 'ان جھڙيون وڌيڪ فلمون',
    filterWorldTitle: 'دنيا جون فلمون ۽ ٻولي',
    filterReset: 'فلٽر صاف ڪريو',
    foundCount: 'فلمون موجود',
    listenInLang: 'ڪهاڻي ٻڌو ٻولي:',
    stopVoice: 'آواز بند ڪريو',
    generatingVoice: 'توهان جي ٻوليءَ ۾ آواز تيار ٿي رهيو آهي...',
    voiceNote: 'ملٽي آڊيو وڊيو ۾ اصل آواز بدلائي سگھجي ٿو. ٻي فلم جي ڪهاڻي پنهنجي ٻوليءَ ۾ ٻڌڻ لاءِ بٽڻ دٻايو.',
    audioAndSubtitles: 'ٻولي ۽ آواز',
    nativeAudioTrack: 'آڊيو ٽريڪ',
    originalAudio: 'اصل آواز',
    subtitlesLabel: 'سب ٽائٽل',
    off: 'بند',
    liveBadge: 'لائيو',
    linkModalTitle: 'ڪو به لائيو يا يوٽيوب لنڪ هلايو',
    linkModalSub: 'يوٽيوب فلم/ڪلپ، لائيو (.m3u8)، سڌي وڊيو (.mp4/.webm)، Archive.org، Dailymotion يا Vimeo لنڪ پيسٽ ڪريو.',
    linkPlaceholder: 'https://youtube.com/watch?v=... يا https://.../live.m3u8',
    linkTitlePlaceholder: 'نالو لکو (مثال: لائيو ڪرڪيٽ / ڪلاسڪ فلم)',
    saveToList: 'منهنجي لنڪن ۾ محفوظ ڪريو',
    playNow: 'هاڻي هلايو',
    openExternal: 'اصل لنڪ کوليو',
    invalidUrl: 'مهرباني ڪري صحيح http:// يا https:// وڊيو يا لائيو لنڪ وجھو.',
    remove: 'هٽايو',
    footerTagline: 'اوپن سئنيما، انٽرنيٽ آرڪائيو ۽ لائيو/يوٽيوب لنڪ پليئر ذريعي مفت عالمي فلمون.',
    resultsFor: 'ڳولا جا نتيجا',
    streamErrorFallback: 'هيءَ اسٽريم برائوزر ۾ نه هلي سگھي. ٻيهر ڪوشش ڪريو يا اصل لنڪ کوليو.',
    connectingStream: 'اسٽريم سان رابطو ٿي رهيو آهي...',
    buffering: 'بفرنگ ٿي رهي آهي...',
    youtubeDetected: 'يوٽيوب وڊيو ملي وئي — ايپ اندر هلندي',
    hlsDetected: 'لائيو HLS (.m3u8) اسٽريم ملي وئي',
    directDetected: 'سڌي وڊيو فائل ملي وئي',
    archiveDetected: 'Archive.org فلم ملي وئي',
    embedDetected: 'لائيو / وڊيو ايمبيڊ لنڪ ملي وئي',
    tiktokDetected: 'ٽڪ ٽاڪ ڪلپ ملي وئي — ايپ اندر هلندي',
    liveDubTitle: 'لائيو ڊائيلاگ ڊبنگ (سڄي فلم جا مڪالما)',
    liveDubOn: 'ڊائيلاگ ڊبنگ بند ڪريو',
    liveDubOff: 'ڊائيلاگ ڊبنگ شروع ڪريو',
    liveDubLoading: 'مڪالما ترجمو ٿي رهيا آهن...',
    liveDubNoSubs: 'هن فلم ۾ سب ٽائٽل فائل ناهي، ان ڪري لائيو مڪالما ڊب نه ٿا ٿي سگهن. هيٺ ڪهاڻي ٻڌڻ جو بٽڻ استعمال ڪريو.',
    liveDubHint: 'فلم هلندي وقت ڪردارن جا اصل مڪالما توهان جي چونڊيل ٻوليءَ ۾ ترجمو ڪري آواز ۾ ٻڌائي ٿو.',
    playerLangLabel: 'ايپ ۽ آواز جي ٻولي',
    voiceSummaryTitle: 'فلم جي ڪهاڻي ٻڌو',
    noSavedLinksYet: 'توهان جا پيسٽ ڪيل يوٽيوب ۽ لائيو لنڪ هتي نظر ايندا.',
    autoDubHint: 'سنڌي، اردو، هندي يا انگريزي چونڊيو ته جيئن ڪهاڻي ان ٻوليءَ ۾ ٻڌي سگھو.',
    uploadMyFilm: 'منهنجو ڊراما / فلم اپلوڊ ڪريو',
    myFilms: 'منهنجون فلمون',
    goLive: 'GO LIVE',
    liveNow: 'هاڻي لائيو',
    watchLive: 'لائيو ڏسو',
    endLive: 'لائيو بند ڪريو',
    startBroadcast: 'لائيو ڊراما شروع ڪريو',
    liveStudioTitle: 'لائيو اچو — ڪيمرا ڊراما اسٽوڊيو',
    liveStudioSub: 'پنهنجي ڪيمرا ۽ مائڪ ذريعي لائيو ڊراما ڪريو، ڏسندڙ ايپ اندر سڌو ڏسي ۽ چيٽ ڪري سگهن ٿا.',
    viewersWatching: 'ڏسي رهيا آهن',
    liveChat: 'لائيو چيٽ',
    send: 'موڪليو',
    chatPlaceholder: 'لائيو پيغام لکو...',
    yourNamePlaceholder: 'توهان جو نالو',
    dramaTitlePlaceholder: 'لائيو ڊراما جو نالو لکو',
    hostNamePlaceholder: 'توهان جو نالو / ميزبان',
    chooseVideoFile: 'MP4 / WebM / MOV وڊيو چونڊيو',
    dropVideoHint: 'وڊيو چونڊڻ لاءِ ڪلڪ ڪريو يا هتي ڇڏيو',
    uploadModalTitle: 'پنهنجو ڊراما / فلم اپلوڊ ڪريو',
    uploadModalSub: 'پنهنجي MP4 وڊيو شامل ڪريو. اها پليئر ۾ هلندي ۽ "منهنجون فلمون" ۾ محفوظ رهندي.',
    uploadAndPlay: 'محفوظ ڪري هلايو',
    saveToMyFilms: 'منهنجين فلمن ۾ محفوظ ڪريو',
    savingFilm: 'محفوظ ٿي رهيو آهي...',
    uploadErrorNoFile: 'مهرباني ڪري پهرين ڪا وڊيو فائل چونڊيو.',
    uploadErrorSave: 'هيءَ وڊيو برائوزر ۾ محفوظ نه ٿي سگهي.',
    cameraError: 'ڪيمرا يا مائڪ تائين رسائي نه ملي. مهرباني ڪري اجازت ڏئي ٻيهر ڪوشش ڪريو.',
    camOn: 'ڪيمرا آن',
    camOff: 'ڪيمرا آف',
    micOn: 'مائڪ آن',
    micOff: 'مائڪ آف',
    recordAndSave: 'رڪارڊنگ منهنجين فلمن ۾ محفوظ ڪريو',
    recording: 'رڪارڊنگ جاري',
    liveEnded: 'هيءَ لائيو نشريات ختم ٿي وئي آهي.',
    connectingLive: 'لائيو اسٽريم سان ڳنڍجي رهيو آهي...',
    noMyFilmsYet: 'توهان جا اپلوڊ ڪيل ڊراما ۽ فلمون هتي نظر اينديون.',
    descriptionOptional: 'مختصر تفصيل (اختياري)',
    savedRecordingNotice: 'لائيو رڪارڊنگ منهنجين فلمن ۾ محفوظ ٿي وئي!',
    privateLocalStorageNote: 'وڏيون MP4 فائلون تيز هلائڻ لاءِ توهان جي برائوزر ۾ محفوظ ڪيون وڃن ٿيون.',
    chatEmpty: 'لائيو چيٽ شروع ڪرڻ لاءِ سلام لکو.',
    hostBadge: 'ميزبان',
    liveReconnecting: 'لائيو سرور سان رابطو ٿي رهيو آهي...',
    autoFilmTitle: 'آٽو فلم ميڪر',
    autoFilmSub: 'پنهنجي فون مان ڪو به MP4 ڪلپ اپلوڊ ڪريو — خودڪار فلم انٽرو، سنڌي/اردو سب ٽائٽل، هلڪي موسيقي، ٽرانزيشن ۽ فلم پوسٽر پاڻمرادو ٺهي ويندا.',
    autoFilmButton: 'آٽو فلم ٺاهيو',
    autoFilmReady: 'توهان جي فلم "منهنجون فلمون" ۾ تيار آهي!',
  },
};
