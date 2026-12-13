// ─────────────────────────────────────────────────────────────
//  Wszystko, co warto edytować, jest w tym pliku.
// ─────────────────────────────────────────────────────────────

export const NAME = 'Wiktoria';

/** Podpis na samym dole biletu – zmień na swój. */
export const SIGNATURE = 'Wesołych Świąt i wszystkiego najlepszego! 🎄❤️';

/** Kod z karteczki przy słodyczach (4 cyfry). 1504 = 15.04 – dzień wylotu. */
export const GIFT_CODE = '1504';
export const GIFT_HINT = 'Szukaj w słodkim prezencie 🍫';

/** Litery do ułożenia na końcu quizu (każde pytanie daje jedną).
 *  To PODPUCHA – wychodzi SYCYLIA, a prawda wychodzi dopiero w animacji lotu. */
export const SECRET_WORD = 'SYCYLIA';

/** Fałszywy cel w animacji lotu */
export const FAKE = { city: 'Palermo', code: 'PMO', lat: 38.1757, lon: 13.091 };

export interface Question {
  q: string;
  options: string[];
  /** indeks poprawnej odpowiedzi w `options` */
  answer: number;
  /** trop, który pokazuje się po dobrej odpowiedzi – nie zdradza celu wprost */
  clue: { emoji: string; text: string };
}

// Wszystko krzyczy „SYCYLIA” 🇮🇹. Szwajcaria to tylko 3 dwuznaczne dziubnięcia,
// które pasują też do Sycylii: wysoko (Etna / Alpy), słodko (cannoli / czekolada),
// po włosku się dogadasz (włoski to język urzędowy w Szwajcarii).
// Po złej odpowiedzi: 4 s blokady i odpowiedzi się tasują.
export const QUESTIONS: Question[] = [
  {
    q: 'Jaki jest najwyższy czynny wulkan w Europie?',
    options: ['Wezuwiusz', 'Etna', 'Stromboli', 'Hekla'],
    answer: 1,
    clue: { emoji: '🌋', text: 'Będzie wysoko. Bardzo wysoko.' }, // 🇨🇭 Alpy
  },
  {
    q: 'Jak przywitasz się rano w kawiarni w Palermo?',
    options: ['Buona notte', 'Buongiorno', 'Arrivederci', 'Grazie mille'],
    answer: 1,
    clue: { emoji: '🗣️', text: 'Przyda się włoski. Serio, poćwicz.' }, // 🇨🇭 język urzędowy
  },
  {
    q: 'Czym jest sycylijskie cannolo?',
    options: ['Rodzajem makaronu', 'Chrupiącą rurką z ricottą', 'Lodami w bułce', 'Likierem cytrynowym'],
    answer: 1,
    clue: { emoji: '🍰', text: 'Będzie słodko. Bardzo, bardzo słodko.' }, // 🇨🇭 czekolada
  },
  {
    q: 'Jaka wyspa jest największa na Morzu Śródziemnym?',
    options: ['Sardynia', 'Sycylia', 'Korsyka', 'Kreta'],
    answer: 1,
    clue: { emoji: '🏝️', text: 'Wyspa, słońce, morze… coraz cieplej! ☀️' },
  },
  {
    q: 'Co przedstawia Trinacria – symbol na fladze Sycylii?',
    options: ['Lwa ze skrzydłami', 'Głowę z trzema nogami', 'Trzy cytryny', 'Wilczycę'],
    answer: 1,
    clue: { emoji: '🍋', text: 'Cytryny wielkie jak pięść. Spakuj okulary przeciwsłoneczne 😎' },
  },
  {
    q: 'Kiedy prawdziwy Włoch NIE zamówi cappuccino?',
    options: ['Rano do rogalika', 'Po obiedzie', 'Do śniadania', 'Nigdy nie odmawia'],
    answer: 1,
    clue: { emoji: '☕', text: 'Espresso pijemy na stojąco, przy barze. Jak lokalsi.' },
  },
  {
    q: 'Jak nazywają się sycylijskie smażone kule ryżowe?',
    options: ['Gnocchi', 'Arancini', 'Grissini', 'Panzerotti'],
    answer: 1,
    clue: { emoji: '🍝', text: 'Arancini, granita, pasta alla Norma… dieta od maja.' },
  },
];

export interface Flight {
  no: string;
  from: { code: string; city: string; airport: string };
  to: { code: string; city: string; airport: string };
  dateLabel: string;
  dep: string; // czas lokalny
  arr: string;
  startUtc: string; // do kalendarza
  endUtc: string;
  duration: string;
  cls: string;
  operator: string;
}

export const FLIGHTS: Flight[] = [
  {
    no: 'LX 1349',
    from: { code: 'WAW', city: 'Warszawa', airport: 'Lotnisko Chopina' },
    to: { code: 'ZRH', city: 'Zurych', airport: 'Zurich Airport' },
    dateLabel: 'czw., 15 kwietnia 2027',
    dep: '14:50',
    arr: '16:50',
    startUtc: '20270415T125000Z',
    endUtc: '20270415T145000Z',
    duration: '2 h 00 min',
    cls: 'Economy Basic',
    operator: 'Helvetic Airways dla SWISS',
  },
  {
    no: 'LX 1352',
    from: { code: 'ZRH', city: 'Zurych', airport: 'Zurich Airport' },
    to: { code: 'WAW', city: 'Warszawa', airport: 'Lotnisko Chopina' },
    dateLabel: 'pon., 19 kwietnia 2027',
    dep: '17:00',
    arr: '18:55',
    startUtc: '20270419T150000Z',
    endUtc: '20270419T165500Z',
    duration: '1 h 55 min',
    cls: 'Economy Basic',
    operator: 'Helvetic Airways dla SWISS',
  },
];

export const DEPARTURE_ISO = '2027-04-15T12:50:00Z';
