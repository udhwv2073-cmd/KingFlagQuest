'use strict';
/* ============================================================
   Guess the Flag — vanilla JS game
   Pure logic (shuffle, generateFlags, stars, seeds) is exported
   for Node tests at the bottom; browser code is guarded.
   ============================================================ */

// ---------- Safe storage (works in browser + Node tests) ----------
const memoryStorage = {};
const storage = {
  get(key) {
    try { return localStorage.getItem(key); } catch (e) { return memoryStorage[key] || null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { memoryStorage[key] = value; }
  }
};

// ---------- i18n ----------
const I18N = {
  ar: {
    title: 'لعبة تخمين الأعلام',
    subtitle: 'اسم الدولة سيظهر أعلاه، اختر العلم الصحيح من بين عدة أعلام',
    difficulty: 'الصعوبة', easy: 'سهل', medium: 'متوسط (مؤقّت)', hard: 'صعب (مؤقّت)',
    category: 'الفئة', catAll: 'العالم كله', catArab: 'الدول العربية',
    Africa: 'أفريقيا', Europe: 'أوروبا', Asia: 'آسيا', Americas: 'الأمريكتان', Oceania: 'أوقيانوسيا',
    play: 'العب الآن', dailyChallenge: 'تحدي اليوم',
    countryName: 'اسم الدولة', score: 'النتيجة', round: 'الجولة',
    restart: 'إعادة اللعب', exit: 'الخروج', hintBtn: 'تلميح',
    gameOver: 'انتهت اللعبة!', got: 'حصلت على', of: 'من',
    playAgain: 'اللعب مرة أخرى', share: 'مشاركة النتيجة', leaderboard: 'أعلى النتائج على هذا الجهاز',
    highScore: (s, t) => `أعلى نتيجة: ${s} من ${t}`,
    correct: 'صحيح! 🎯',
    wrongAnswer: (name) => `خطأ! الإجابة الصحيحة: ${name}`,
    timeUp: (name) => `انتهى الوقت! الإجابة الصحيحة: ${name}`,
    noCountries: 'خطأ: لا توجد دول متاحة',
    chooseFlag: (n) => `اختر العلم رقم ${n}`,
    hintCapital: (cap) => `العاصمة: ${cap}`,
    hintContinent: (c) => `القارة: ${c}`,
    hintUsed: 'تم استخدام التلميح في هذه الجولة',
    statsLine: (g, acc, streak) => `لعبت ${g} لعبة • دقة ${acc}% • أفضل سلسلة ${streak}`,
    dailyDone: (s, t) => `نتيجتك في تحدي اليوم: ${s}/${t} — العب مرة أخرى لتحسينها`,
    dailyNotDone: 'تحدي اليوم: نفس الأسئلة للجميع، نتيجة واحدة محفوظة كل يوم',
    copied: 'تم نسخ النتيجة! 📋',
    shareText: (s, t) => `لعبت لعبة تخمين الأعلام وحصلت على ${s}/${t} 🏳️`,
    modeDaily: 'تحدي اليوم', modeEasy: 'سهل', modeMedium: 'متوسط', modeHard: 'صعب'
  },
  en: {
    title: 'Guess the Flag',
    subtitle: 'The country name will appear above — pick the right flag',
    difficulty: 'Difficulty', easy: 'Easy', medium: 'Medium (timed)', hard: 'Hard (timed)',
    category: 'Category', catAll: 'Whole world', catArab: 'Arab countries',
    Africa: 'Africa', Europe: 'Europe', Asia: 'Asia', Americas: 'Americas', Oceania: 'Oceania',
    play: 'Play now', dailyChallenge: 'Daily challenge',
    countryName: 'Country', score: 'Score', round: 'Round',
    restart: 'Restart', exit: 'Exit', hintBtn: 'Hint',
    gameOver: 'Game over!', got: 'You scored', of: 'of',
    playAgain: 'Play again', share: 'Share result', leaderboard: 'Top scores on this device',
    highScore: (s, t) => `High score: ${s} of ${t}`,
    correct: 'Correct! 🎯',
    wrongAnswer: (name) => `Wrong! The correct answer is: ${name}`,
    timeUp: (name) => `Time up! The correct answer is: ${name}`,
    noCountries: 'Error: no countries available',
    chooseFlag: (n) => `Choose flag number ${n}`,
    hintCapital: (cap) => `Capital: ${cap}`,
    hintContinent: (c) => `Continent: ${c}`,
    hintUsed: 'Hint already used this round',
    statsLine: (g, acc, streak) => `${g} games played • ${acc}% accuracy • best streak ${streak}`,
    dailyDone: (s, t) => `Your daily challenge score: ${s}/${t} — replay to improve it`,
    dailyNotDone: 'Daily challenge: same questions for everyone, one saved score per day',
    copied: 'Result copied! 📋',
    shareText: (s, t) => `I scored ${s}/${t} in Guess the Flag 🏳️`,
    modeDaily: 'Daily', modeEasy: 'Easy', modeMedium: 'Medium', modeHard: 'Hard'
  }
};

const LANG_KEY = 'flagGameLang';
const HIGH_SCORE_KEY = 'flagGameHighScore';
const STATS_KEY = 'flagGameStatsV1';
const SCORES_KEY = 'flagGameScoresV1';
const DAILY_KEY = 'flagGameDailyV1';

let lang = storage.get(LANG_KEY) || ((typeof navigator !== 'undefined' && navigator.language || 'ar').startsWith('en') ? 'en' : 'ar');
if (!I18N[lang]) lang = 'ar';
function t(key) {
  const val = (I18N[lang] && I18N[lang][key]) || I18N.ar[key] || key;
  const args = Array.prototype.slice.call(arguments, 1);
  return typeof val === 'function' ? val.apply(null, args) : val;
}
function countryDisplayName(c) { return lang === 'en' ? c.nameEn : c.nameAr; }

// ---------- Difficulty ----------
const DIFFICULTIES = {
  easy:   { options: 4, rounds: 10, time: 0 },
  medium: { options: 4, rounds: 10, time: 15 },
  hard:   { options: 4, rounds: 12, time: 10 }
};

// ---------- Countries data ----------
// code: ISO-3166 alpha-2 (flagcdn), continent key, arab: Arab League member
const allCountries = [
  { nameAr: "مصر", nameEn: "Egypt", code: "eg", flagEmblem: "🇪🇬", capitalAr: "القاهرة", capitalEn: "Cairo", continent: "Africa", arab: true },
  { nameAr: "سوريا", nameEn: "Syria", code: "sy", flagEmblem: "🇸🇾", capitalAr: "دمشق", capitalEn: "Damascus", continent: "Asia", arab: true },
  { nameAr: "السعودية", nameEn: "Saudi Arabia", code: "sa", flagEmblem: "🇸🇦", capitalAr: "الرياض", capitalEn: "Riyadh", continent: "Asia", arab: true },
  { nameAr: "الأردن", nameEn: "Jordan", code: "jo", flagEmblem: "🇯🇴", capitalAr: "عمّان", capitalEn: "Amman", continent: "Asia", arab: true },
  { nameAr: "العراق", nameEn: "Iraq", code: "iq", flagEmblem: "🇮🇶", capitalAr: "بغداد", capitalEn: "Baghdad", continent: "Asia", arab: true },
  { nameAr: "فلسطين", nameEn: "Palestine", code: "ps", flagEmblem: "🇵🇸", capitalAr: "القدس", capitalEn: "Jerusalem", continent: "Asia", arab: true },
  { nameAr: "لبنان", nameEn: "Lebanon", code: "lb", flagEmblem: "🇱🇧", capitalAr: "بيروت", capitalEn: "Beirut", continent: "Asia", arab: true },
  { nameAr: "اليمن", nameEn: "Yemen", code: "ye", flagEmblem: "🇾🇪", capitalAr: "صنعاء", capitalEn: "Sanaa", continent: "Asia", arab: true },
  { nameAr: "السودان", nameEn: "Sudan", code: "sd", flagEmblem: "🇸🇩", capitalAr: "الخرطوم", capitalEn: "Khartoum", continent: "Africa", arab: true },
  { nameAr: "ليبيا", nameEn: "Libya", code: "ly", flagEmblem: "🇱🇾", capitalAr: "طرابلس", capitalEn: "Tripoli", continent: "Africa", arab: true },
  { nameAr: "الصومال", nameEn: "Somalia", code: "so", flagEmblem: "🇸🇴", capitalAr: "مقديشو", capitalEn: "Mogadishu", continent: "Africa", arab: true },
  { nameAr: "قطر", nameEn: "Qatar", code: "qa", flagEmblem: "🇶🇦", capitalAr: "الدوحة", capitalEn: "Doha", continent: "Asia", arab: true },
  { nameAr: "الكويت", nameEn: "Kuwait", code: "kw", flagEmblem: "🇰🇼", capitalAr: "مدينة الكويت", capitalEn: "Kuwait City", continent: "Asia", arab: true },
  { nameAr: "الإمارات", nameEn: "UAE", code: "ae", flagEmblem: "🇦🇪", capitalAr: "أبوظبي", capitalEn: "Abu Dhabi", continent: "Asia", arab: true },
  { nameAr: "البحرين", nameEn: "Bahrain", code: "bh", flagEmblem: "🇧🇭", capitalAr: "المنامة", capitalEn: "Manama", continent: "Asia", arab: true },
  { nameAr: "عمان", nameEn: "Oman", code: "om", flagEmblem: "🇴🇲", capitalAr: "مسقط", capitalEn: "Muscat", continent: "Asia", arab: true },
  { nameAr: "تونس", nameEn: "Tunisia", code: "tn", flagEmblem: "🇹🇳", capitalAr: "تونس", capitalEn: "Tunis", continent: "Africa", arab: true },
  { nameAr: "الجزائر", nameEn: "Algeria", code: "dz", flagEmblem: "🇩🇿", capitalAr: "الجزائر العاصمة", capitalEn: "Algiers", continent: "Africa", arab: true },
  { nameAr: "المغرب", nameEn: "Morocco", code: "ma", flagEmblem: "🇲🇦", capitalAr: "الرباط", capitalEn: "Rabat", continent: "Africa", arab: true },
  { nameAr: "جيبوتي", nameEn: "Djibouti", code: "dj", flagEmblem: "🇩🇯", capitalAr: "جيبوتي", capitalEn: "Djibouti", continent: "Africa", arab: true },
  { nameAr: "موريتانيا", nameEn: "Mauritania", code: "mr", flagEmblem: "🇲🇷", capitalAr: "نواكشوط", capitalEn: "Nouakchott", continent: "Africa", arab: true },
  { nameAr: "جزر القمر", nameEn: "Comoros", code: "km", flagEmblem: "🇰🇲", capitalAr: "موروني", capitalEn: "Moroni", continent: "Africa", arab: true },
  { nameAr: "نيجيريا", nameEn: "Nigeria", code: "ng", flagEmblem: "🇳🇬", capitalAr: "أبوجا", capitalEn: "Abuja", continent: "Africa" },
  { nameAr: "كينيا", nameEn: "Kenya", code: "ke", flagEmblem: "🇰🇪", capitalAr: "نيروبي", capitalEn: "Nairobi", continent: "Africa" },
  { nameAr: "إثيوبيا", nameEn: "Ethiopia", code: "et", flagEmblem: "🇪🇹", capitalAr: "أديس أبابا", capitalEn: "Addis Ababa", continent: "Africa" },
  { nameAr: "غانا", nameEn: "Ghana", code: "gh", flagEmblem: "🇬🇭", capitalAr: "أكرا", capitalEn: "Accra", continent: "Africa" },
  { nameAr: "جنوب أفريقيا", nameEn: "South Africa", code: "za", flagEmblem: "🇿🇦", capitalAr: "بريتوريا", capitalEn: "Pretoria", continent: "Africa" },
  { nameAr: "الولايات المتحدة", nameEn: "United States", code: "us", flagEmblem: "🇺🇸", capitalAr: "واشنطن", capitalEn: "Washington", continent: "Americas" },
  { nameAr: "المملكة المتحدة", nameEn: "United Kingdom", code: "gb", flagEmblem: "🇬🇧", capitalAr: "لندن", capitalEn: "London", continent: "Europe" },
  { nameAr: "فرنسا", nameEn: "France", code: "fr", flagEmblem: "🇫🇷", capitalAr: "باريس", capitalEn: "Paris", continent: "Europe" },
  { nameAr: "ألمانيا", nameEn: "Germany", code: "de", flagEmblem: "🇩🇪", capitalAr: "برلين", capitalEn: "Berlin", continent: "Europe" },
  { nameAr: "إيطاليا", nameEn: "Italy", code: "it", flagEmblem: "🇮🇹", capitalAr: "روما", capitalEn: "Rome", continent: "Europe" },
  { nameAr: "إسبانيا", nameEn: "Spain", code: "es", flagEmblem: "🇪🇸", capitalAr: "مدريد", capitalEn: "Madrid", continent: "Europe" },
  { nameAr: "هولندا", nameEn: "Netherlands", code: "nl", flagEmblem: "🇳🇱", capitalAr: "أمستردام", capitalEn: "Amsterdam", continent: "Europe" },
  { nameAr: "البرتغال", nameEn: "Portugal", code: "pt", flagEmblem: "🇵🇹", capitalAr: "لشبونة", capitalEn: "Lisbon", continent: "Europe" },
  { nameAr: "السويد", nameEn: "Sweden", code: "se", flagEmblem: "🇸🇪", capitalAr: "ستوكهولم", capitalEn: "Stockholm", continent: "Europe" },
  { nameAr: "بولندا", nameEn: "Poland", code: "pl", flagEmblem: "🇵🇱", capitalAr: "وارسو", capitalEn: "Warsaw", continent: "Europe" },
  { nameAr: "اليونان", nameEn: "Greece", code: "gr", flagEmblem: "🇬🇷", capitalAr: "أثينا", capitalEn: "Athens", continent: "Europe" },
  { nameAr: "كندا", nameEn: "Canada", code: "ca", flagEmblem: "🇨🇦", capitalAr: "أوتاوا", capitalEn: "Ottawa", continent: "Americas" },
  { nameAr: "المكسيك", nameEn: "Mexico", code: "mx", flagEmblem: "🇲🇽", capitalAr: "مكسيكو سيتي", capitalEn: "Mexico City", continent: "Americas" },
  { nameAr: "البرازيل", nameEn: "Brazil", code: "br", flagEmblem: "🇧🇷", capitalAr: "برازيليا", capitalEn: "Brasília", continent: "Americas" },
  { nameAr: "الأرجنتين", nameEn: "Argentina", code: "ar", flagEmblem: "🇦🇷", capitalAr: "بوينس آيرس", capitalEn: "Buenos Aires", continent: "Americas" },
  { nameAr: "تشيلي", nameEn: "Chile", code: "cl", flagEmblem: "🇨🇱", capitalAr: "سانتياغو", capitalEn: "Santiago", continent: "Americas" },
  { nameAr: "كولومبيا", nameEn: "Colombia", code: "co", flagEmblem: "🇨🇴", capitalAr: "بوغوتا", capitalEn: "Bogotá", continent: "Americas" },
  { nameAr: "بيرو", nameEn: "Peru", code: "pe", flagEmblem: "🇵🇪", capitalAr: "ليما", capitalEn: "Lima", continent: "Americas" },
  { nameAr: "أستراليا", nameEn: "Australia", code: "au", flagEmblem: "🇦🇺", capitalAr: "كانبرا", capitalEn: "Canberra", continent: "Oceania" },
  { nameAr: "نيوزيلندا", nameEn: "New Zealand", code: "nz", flagEmblem: "🇳🇿", capitalAr: "ويلينغتون", capitalEn: "Wellington", continent: "Oceania" },
  { nameAr: "فيجي", nameEn: "Fiji", code: "fj", flagEmblem: "🇫🇯", capitalAr: "سوفا", capitalEn: "Suva", continent: "Oceania" },
  { nameAr: "اليابان", nameEn: "Japan", code: "jp", flagEmblem: "🇯🇵", capitalAr: "طوكيو", capitalEn: "Tokyo", continent: "Asia" },
  { nameAr: "الصين", nameEn: "China", code: "cn", flagEmblem: "🇨🇳", capitalAr: "بكين", capitalEn: "Beijing", continent: "Asia" },
  { nameAr: "كوريا الجنوبية", nameEn: "South Korea", code: "kr", flagEmblem: "🇰🇷", capitalAr: "سيول", capitalEn: "Seoul", continent: "Asia" },
  { nameAr: "الهند", nameEn: "India", code: "in", flagEmblem: "🇮🇳", capitalAr: "نيودلهي", capitalEn: "New Delhi", continent: "Asia" },
  { nameAr: "إندونيسيا", nameEn: "Indonesia", code: "id", flagEmblem: "🇮🇩", capitalAr: "جاكرتا", capitalEn: "Jakarta", continent: "Asia" },
  { nameAr: "تايلاند", nameEn: "Thailand", code: "th", flagEmblem: "🇹🇭", capitalAr: "بانكوك", capitalEn: "Bangkok", continent: "Asia" },
  { nameAr: "فيتنام", nameEn: "Vietnam", code: "vn", flagEmblem: "🇻🇳", capitalAr: "هانوي", capitalEn: "Hanoi", continent: "Asia" },
  { nameAr: "الفلبين", nameEn: "Philippines", code: "ph", flagEmblem: "🇵🇭", capitalAr: "مانيلا", capitalEn: "Manila", continent: "Asia" },
  { nameAr: "باكستان", nameEn: "Pakistan", code: "pk", flagEmblem: "🇵🇰", capitalAr: "إسلام آباد", capitalEn: "Islamabad", continent: "Asia" },
  { nameAr: "بنغلاديش", nameEn: "Bangladesh", code: "bd", flagEmblem: "🇧🇩", capitalAr: "دكا", capitalEn: "Dhaka", continent: "Asia" }
];

// ---------- Pure helpers ----------
function safeBtoa(str) {
  try { return btoa(str); } catch (e) { return btoa(unescape(encodeURIComponent(str))); }
}
function flagSvgBase64(emblem) {
  return safeBtoa(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="25"><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="16">${emblem}</text></svg>`);
}
function shuffle(array, rng) {
  const random = rng || Math.random;
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = array[i]; array[i] = array[j]; array[j] = tmp;
  }
  return array;
}
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
function todayKey(date) {
  const d = date || new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}
function categoryPool(category) {
  if (!category || category === 'all') return [...allCountries];
  if (category === 'arab') return allCountries.filter(c => c.arab);
  return allCountries.filter(c => c.continent === category);
}
function starsFor(score, total) {
  if (!total) return 0;
  return Math.min(Math.max(Math.round(score * 3 / total), 0), 3);
}
// opts: { optionsCount, pool?, rng? } — wrong answers prefer the category pool, topped up from all countries
function generateFlags(correctCountry, opts) {
  const optionsCount = (opts && opts.optionsCount) || 4;
  const rng = (opts && opts.rng) || Math.random;
  const pool = ((opts && opts.pool) || allCountries).filter(c => c.flagEmblem !== correctCountry.flagEmblem);
  const fallback = allCountries.filter(c => c.flagEmblem !== correctCountry.flagEmblem && !pool.some(p => p.flagEmblem === c.flagEmblem));
  const wrong = shuffle([...pool], rng).slice(0, optionsCount - 1);
  if (wrong.length < optionsCount - 1) {
    wrong.push(...shuffle([...fallback], rng).slice(0, optionsCount - 1 - wrong.length));
  }
  const toOption = (c) => ({ flagEmblem: c.flagEmblem, code: c.code, nameAr: c.nameAr, nameEn: c.nameEn, svgBase64: flagSvgBase64(c.flagEmblem) });
  return shuffle([toOption(correctCountry), ...wrong.map(toOption)], rng);
}

// ---------- Stats / achievements / leaderboard ----------
function defaultStats() {
  return { games: 0, answered: 0, correct: 0, currentStreak: 0, bestStreak: 0, perfectGames: 0, dailyPlays: 0 };
}
function loadStats() {
  try { return Object.assign(defaultStats(), JSON.parse(storage.get(STATS_KEY) || '{}')); }
  catch (e) { return defaultStats(); }
}
const stats = loadStats();
function saveStats() { storage.set(STATS_KEY, JSON.stringify(stats)); }

const ACHIEVEMENTS = [
  { id: 'first', icon: '🏁', ar: 'أول لعبة', en: 'First game', test: () => stats.games >= 1 },
  { id: 'perfect', icon: '⭐', ar: 'لعبة كاملة', en: 'Perfect game', test: () => stats.perfectGames >= 1 },
  { id: 'streak5', icon: '🔥', ar: 'سلسلة 5', en: 'Streak of 5', test: () => stats.bestStreak >= 5 },
  { id: 'games10', icon: '🎮', ar: '10 ألعاب', en: '10 games', test: () => stats.games >= 10 },
  { id: 'daily', icon: '📅', ar: 'تحدي اليوم', en: 'Daily challenger', test: () => stats.dailyPlays >= 1 },
  { id: 'sharp', icon: '🦅', ar: 'دقة 80%', en: '80% accuracy', test: () => stats.answered >= 20 && stats.correct / stats.answered >= 0.8 }
];
function unlockedAchievements() { return ACHIEVEMENTS.filter(a => a.test()); }

function loadScores() {
  try { return JSON.parse(storage.get(SCORES_KEY) || '[]'); } catch (e) { return []; }
}
function saveScore(entry) {
  const scores = loadScores();
  scores.push(entry);
  scores.sort((a, b) => (b.score / b.total) - (a.score / a.total) || b.score - a.score);
  storage.set(SCORES_KEY, JSON.stringify(scores.slice(0, 5)));
  return scores.slice(0, 5);
}
function loadDaily() {
  try { return JSON.parse(storage.get(DAILY_KEY) || '{}'); } catch (e) { return {}; }
}
function saveDailyResult(dateKey, score, total) {
  const daily = loadDaily();
  const prev = daily[dateKey];
  daily[dateKey] = { score: prev ? Math.max(prev.score, score) : score, total };
  storage.set(DAILY_KEY, JSON.stringify(daily));
}

// ---------- Game state ----------
const gameState = {
  score: 0, currentRound: 0, totalRounds: 10,
  difficulty: 'easy', category: 'all', mode: 'normal',
  countries: [], correctFlag: null, correctCountry: null,
  answered: false, hintUsed: false, finished: false,
  roundTimeout: null, timerInterval: null, timeLeft: 0, timeLimit: 0,
  rng: Math.random,
  highScore: Number(storage.get(HIGH_SCORE_KEY)) || 0
};

// ---------- DOM helpers (browser only) ----------
function $(id) { return document.getElementById(id); }
function showScreen(id) {
  ['startScreen', 'gameScreen', 'endScreen'].forEach(sid => {
    const el = $(sid);
    if (el) el.classList.toggle('active', sid === id);
  });
}
function applyLanguage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  const langBtn = $('langBtn');
  if (langBtn) langBtn.textContent = lang === 'ar' ? 'EN' : 'عربي';
  updateHighScoreUI();
  updateStatsUI();
  renderDailyStatus();
}
function toggleLanguage() {
  lang = lang === 'ar' ? 'en' : 'ar';
  storage.set(LANG_KEY, lang);
  applyLanguage();
  if (gameState.correctCountry && !gameState.answered) {
    const el = $('countryName');
    if (el) el.textContent = countryDisplayName(gameState.correctCountry);
  }
}
function updateScoreboard() {
  const s = $('scoreValue'), r = $('roundValue'), tot = $('scoreTotal');
  if (s) s.textContent = gameState.score;
  if (tot) tot.textContent = gameState.totalRounds;
  if (r) r.textContent = Math.min(gameState.currentRound + 1, gameState.totalRounds);
}
function updateHighScoreUI() {
  const text = gameState.highScore > 0 ? t('highScore', gameState.highScore, gameState.totalRounds) : '';
  const a = $('highScoreStart'), b = $('highScoreEnd');
  if (a) a.textContent = text;
  if (b) b.textContent = text;
}
function updateStatsUI() {
  const el = $('statsLine');
  if (el) {
    el.textContent = stats.games > 0
      ? t('statsLine', stats.games, stats.answered ? Math.round(stats.correct / stats.answered * 100) : 0, stats.bestStreak)
      : '';
  }
  const unlocked = unlockedAchievements();
  const html = unlocked.map(a => `<span class="badge" title="${lang === 'en' ? a.en : a.ar}">${a.icon}</span>`).join('');
  const s = $('achievementsStart'), e = $('achievementsEnd');
  if (s) s.innerHTML = html;
  if (e) e.innerHTML = html;
}
function renderDailyStatus() {
  const el = $('dailyStatus');
  if (!el) return;
  const daily = loadDaily()[todayKey()];
  el.textContent = daily ? t('dailyDone', daily.score, daily.total) : t('dailyNotDone');
}
function modeLabel() {
  if (gameState.mode === 'daily') return t('modeDaily');
  return t('mode' + gameState.difficulty.charAt(0).toUpperCase() + gameState.difficulty.slice(1));
}

// ---------- Timer ----------
function stopTimer() {
  if (gameState.timerInterval) { clearInterval(gameState.timerInterval); gameState.timerInterval = null; }
}
function startTimer() {
  stopTimer();
  const wrap = $('timerWrap');
  gameState.timeLeft = gameState.timeLimit;
  if (!wrap) return;
  wrap.hidden = gameState.timeLimit <= 0;
  if (gameState.timeLimit <= 0) return;
  const text = $('timerText'), bar = $('timerBar');
  const render = () => {
    if (text) text.textContent = `⏱ ${Math.ceil(gameState.timeLeft)}`;
    if (bar) bar.style.width = `${Math.max(0, gameState.timeLeft / gameState.timeLimit * 100)}%`;
  };
  render();
  gameState.timerInterval = setInterval(() => {
    gameState.timeLeft -= 0.25;
    render();
    if (gameState.timeLeft <= 0) handleTimeout();
  }, 250);
}

// ---------- Flow ----------
function clearRoundTimers() {
  if (gameState.roundTimeout) { clearTimeout(gameState.roundTimeout); gameState.roundTimeout = null; }
  stopTimer();
}
function resetState() {
  clearRoundTimers();
  const diff = DIFFICULTIES[gameState.difficulty] || DIFFICULTIES.easy;
  gameState.totalRounds = diff.rounds;
  gameState.timeLimit = diff.time;
  gameState.countries = categoryPool(gameState.category);
  gameState.score = 0;
  gameState.currentRound = 0;
  gameState.correctFlag = null;
  gameState.correctCountry = null;
  gameState.answered = false;
  gameState.hintUsed = false;
  gameState.finished = false;
  updateScoreboard();
}
function initGame() {
  gameState.difficulty = ($('difficultySelect') || {}).value || 'easy';
  gameState.category = ($('categorySelect') || {}).value || 'all';
  gameState.mode = 'normal';
  resetState();
  showScreen('startScreen');
  updateHighScoreUI();
  updateStatsUI();
}
function startGame() {
  gameState.difficulty = ($('difficultySelect') || {}).value || 'easy';
  gameState.category = ($('categorySelect') || {}).value || 'all';
  gameState.mode = 'normal';
  gameState.rng = Math.random;
  resetState();
  showScreen('gameScreen');
  playRound();
}
function startDaily() {
  gameState.mode = 'daily';
  gameState.difficulty = 'easy';
  gameState.category = 'all';
  gameState.rng = seededRng(hashSeed(todayKey()));
  resetState();
  showScreen('gameScreen');
  playRound();
}
function playRound() {
  clearRoundTimers();
  if (gameState.currentRound >= gameState.totalRounds) { endGame(); return; }
  updateScoreboard();
  if (!gameState.countries.length) { showHint(t('noCountries'), 'error'); return; }

  const randomIndex = Math.floor(gameState.rng() * gameState.countries.length);
  const country = gameState.countries.splice(randomIndex, 1)[0];
  if (!country) { showHint(t('noCountries'), 'error'); return; }

  gameState.correctFlag = country.flagEmblem;
  gameState.correctCountry = country;
  gameState.answered = false;
  gameState.hintUsed = false;
  const hintBtn = $('hintBtn');
  if (hintBtn) hintBtn.disabled = false;

  const nameEl = $('countryName');
  if (nameEl) nameEl.textContent = countryDisplayName(country);

  const diff = DIFFICULTIES[gameState.difficulty] || DIFFICULTIES.easy;
  const pool = categoryPool(gameState.category);
  const options = generateFlags(country, { optionsCount: diff.options, pool, rng: gameState.rng });

  const container = $('flagsContainer');
  if (!container) return;
  container.innerHTML = '';

  options.forEach((option, index) => {
    const isCorrect = option.flagEmblem === country.flagEmblem;
    const div = document.createElement('div');
    div.className = 'flag-option';
    div.dataset.correct = isCorrect.toString();
    div.tabIndex = 0;
    div.setAttribute('role', 'button');
    // No country name in alt/aria-label: it would reveal the answer
    div.setAttribute('aria-label', t('chooseFlag', index + 1));

    const img = document.createElement('img');
    img.src = `https://flagcdn.com/w320/${option.code}.png`;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => { img.src = `data:image/svg+xml;base64,${option.svgBase64}`; });
    div.appendChild(img);

    div.addEventListener('click', () => answer(div, false));
    div.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); answer(div, false); }
    });
    container.appendChild(div);
  });

  const hintEl = $('hint');
  if (hintEl) hintEl.textContent = '';
  startTimer();
}
function useHint() {
  if (gameState.answered || !gameState.correctCountry) return;
  if (gameState.hintUsed) { showHint(t('hintUsed'), 'error'); return; }
  gameState.hintUsed = true;
  const btn = $('hintBtn');
  if (btn) btn.disabled = true;
  const c = gameState.correctCountry;
  const capital = lang === 'en' ? c.capitalEn : c.capitalAr;
  showHint(`${t('hintCapital', capital)} • ${t('hintContinent', t(c.continent))}`, 'success');
}
function recordAnswer(isCorrect) {
  stats.answered++;
  if (isCorrect) {
    stats.correct++;
    stats.currentStreak++;
    stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
  } else {
    stats.currentStreak = 0;
  }
  saveStats();
}
function revealCorrect() {
  document.querySelectorAll('.flag-option').forEach(opt => {
    opt.classList.add('answered');
    opt.tabIndex = -1;
    if (opt.dataset.correct === 'true') opt.classList.add('correct');
  });
}
function answer(option, timedOut) {
  if (!option || gameState.answered) return;
  gameState.answered = true;
  stopTimer();
  const isCorrect = option.dataset.correct === 'true';
  revealCorrect();
  if (!isCorrect) option.classList.add('wrong');
  recordAnswer(isCorrect);
  if (isCorrect) {
    gameState.score++;
    showHint(t('correct'), 'success');
  } else {
    showHint(t('wrongAnswer', countryDisplayName(gameState.correctCountry)), 'error');
  }
  updateScoreboard();
  scheduleNext();
}
function handleTimeout() {
  if (gameState.answered) return;
  gameState.answered = true;
  stopTimer();
  revealCorrect();
  recordAnswer(false);
  showHint(t('timeUp', countryDisplayName(gameState.correctCountry)), 'error');
  updateScoreboard();
  scheduleNext();
}
function scheduleNext() {
  gameState.roundTimeout = setTimeout(() => {
    gameState.currentRound++;
    playRound();
  }, 1500);
}
function showHint(message, type) {
  const hint = $('hint');
  if (hint) {
    hint.textContent = message;
    hint.style.color = type === 'success' ? '#27ae60' : '#e74c3c';
  }
}
function endGame() {
  if (gameState.finished) return;
  gameState.finished = true;
  clearRoundTimers();
  showScreen('endScreen');

  const fs = $('finalScore'), ft = $('finalTotal');
  if (fs) fs.textContent = gameState.score;
  if (ft) ft.textContent = gameState.totalRounds;

  stats.games++;
  if (gameState.score === gameState.totalRounds) stats.perfectGames++;
  if (gameState.mode === 'daily') { stats.dailyPlays++; saveDailyResult(todayKey(), gameState.score, gameState.totalRounds); }
  saveStats();

  if (gameState.score > gameState.highScore) {
    gameState.highScore = gameState.score;
    storage.set(HIGH_SCORE_KEY, String(gameState.highScore));
  }
  updateHighScoreUI();
  updateStatsUI();
  renderDailyStatus();

  // stars
  const stars = $('stars');
  if (stars) {
    stars.innerHTML = '';
    const earned = starsFor(gameState.score, gameState.totalRounds);
    for (let i = 0; i < 3; i++) {
      const star = document.createElement('div');
      star.className = 'star';
      if (i >= earned) star.style.background = '#d5d8dc';
      stars.appendChild(star);
    }
  }

  // local leaderboard (this device only — no account/backend)
  const top = saveScore({ score: gameState.score, total: gameState.totalRounds, mode: modeLabel(), date: todayKey() });
  const wrap = $('leaderboardWrap'), list = $('leaderboard');
  if (wrap && list) {
    wrap.hidden = top.length === 0;
    list.innerHTML = '';
    top.forEach(entry => {
      const li = document.createElement('li');
      li.textContent = `${entry.score}/${entry.total} — ${entry.mode} (${entry.date})`;
      list.appendChild(li);
    });
  }
  const msg = $('shareMsg');
  if (msg) msg.textContent = '';
}
function restartGame() {
  if (gameState.mode === 'daily') startDaily();
  else startGame();
}
function exitGame() {
  clearRoundTimers();
  if (typeof window !== 'undefined' && window.close) window.close();
  initGame();
}
function shareResult() {
  const text = t('shareText', gameState.score, gameState.totalRounds);
  const msg = $('shareMsg');
  const done = () => { if (msg) msg.textContent = t('copied'); };
  if (typeof navigator !== 'undefined' && navigator.share) {
    navigator.share({ title: document.title, text }).then(done).catch(() => {});
  } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard.writeText(text).then(done).catch(() => {});
  }
}

// ---------- Boot (browser only) ----------
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    applyLanguage();
    initGame();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  });
}

// ---------- Node tests ----------
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    allCountries, DIFFICULTIES, I18N,
    safeBtoa, flagSvgBase64, shuffle, hashSeed, seededRng, todayKey,
    categoryPool, starsFor, generateFlags
  };
}
