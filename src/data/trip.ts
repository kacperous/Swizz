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

// Pytania prowadzą prosto na Sycylię 🇮🇹 – ale każdy trop ma ukryte, mega dyskretne
// drugie dno o Szwajcarii (wysoko, słodko, punktualnie, trójkątna czekolada, fondue…).
// Po złej odpowiedzi: 4 s blokady i odpowiedzi się tasują.
export const QUESTIONS: Question[] = [
  {
    q: 'Jaki jest najwyższy czynny wulkan w Europie?',
    options: ['Wezuwiusz', 'Etna', 'Stromboli', 'Hekla'],
    answer: 1,
    // 🇨🇭 „wysoko” = Alpy
    clue: { emoji: '🌋', text: 'Będzie wysoko. Naprawdę wysoko.' },
  },
  {
    q: 'Jak przywitasz się rano w kawiarni na południu Włoch?',
    options: ['Buona notte', 'Buongiorno', 'Arrivederci', 'Ciao bella'],
    answer: 1,
    // 🇨🇭 włoski to jeden z 4 języków urzędowych Szwajcarii
    clue: { emoji: '🗣️', text: 'Po włosku się dogadasz. Serio, nawet z urzędnikiem.' },
  },
  {
    q: 'Czym jest sycylijskie cannolo?',
    options: ['Rodzajem makaronu', 'Chrupiącą rurką z ricottą', 'Lodami w bułce', 'Likierem cytrynowym'],
    answer: 1,
    // 🇨🇭 czekolada
    clue: { emoji: '🍫', text: 'Będzie słodko. Bardzo, bardzo słodko.' },
  },
  {
    q: 'Jaka wyspa jest największa na Morzu Śródziemnym?',
    options: ['Sardynia', 'Sycylia', 'Korsyka', 'Kreta'],
    answer: 1,
    // 🇨🇭 zegarki / punktualność
    clue: { emoji: '⌚', text: 'Nie spóźnij się na nic. Tam wszystko chodzi jak w zegarku.' },
  },
  {
    q: 'Co przedstawia Trinacria – symbol na fladze Sycylii?',
    options: ['Lwa ze skrzydłami', 'Głowę z trzema nogami', 'Trzy cytryny', 'Wilczycę'],
    answer: 1,
    // 🇨🇭 Toblerone
    clue: { emoji: '🔺', text: 'Trójkąt to ważny kształt w tej podróży. Jak w pewnej czekoladzie.' },
  },
  {
    q: 'Kiedy Włoch NIE zamówi cappuccino?',
    options: ['Rano do rogalika', 'Po obiedzie', 'Do śniadania', 'Nigdy nie odmawia'],
    answer: 1,
    // 🇨🇭 jeziora (Zurychskie)
    clue: { emoji: '⛵', text: 'Woda będzie blisko. Choć niekoniecznie słona 😉' },
  },
  {
    q: 'Jak nazywają się sycylijskie smażone kule ryżowe?',
    options: ['Gnocchi', 'Arancini', 'Grissini', 'Panzerotti'],
    answer: 1,
    // 🇨🇭 fondue
    clue: { emoji: '🧀', text: 'Zjesz dużo sera. Może nawet roztopionego… w garnku.' },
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
