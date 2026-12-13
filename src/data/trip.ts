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

// Pytania celowo nie mówią „dokąd” – każde zawęża tylko trochę.
// Po złej odpowiedzi: 4 s blokady i odpowiedzi się tasują.
export const QUESTIONS: Question[] = [
  {
    q: 'Który szczyt ma kształt tak charakterystyczny, że trafił na opakowanie słynnej trójkątnej czekolady?',
    options: ['Mont Blanc', 'Matterhorn', 'Giewont', 'Kilimandżaro'],
    answer: 1,
    clue: { emoji: '🏔️', text: 'Będzie wysoko. Ta góra ma też drugie imię: Monte Cervino 🤌' },
  },
  {
    q: '„Grüezi!” – ktoś właśnie się z Tobą przywitał. W jakim języku (mniej więcej)?',
    options: ['Niderlandzkim', 'Niemieckim', 'Duńskim', 'Islandzkim'],
    answer: 1,
    clue: { emoji: '🗣️', text: 'Po niemiecku mówi się w kilku krajach… nawet w kawałku pewnego „buta” 👢' },
  },
  {
    q: 'Inżynier wrócił ze spaceru z psem, cały w rzepach – i tak powstał wynalazek. Jaki?',
    options: ['Zamek błyskawiczny', 'Rzep na buty', 'Długopis', 'Smycz zwijana'],
    answer: 1,
    clue: { emoji: '🐕', text: 'Ten wynalazca mieszkał w krainie gór, jezior i świetnego jedzenia.' },
  },
  {
    q: 'Euro tam nie zadziała (no, prawie). Czym zapłacisz za gorącą czekoladę?',
    options: ['Koroną', 'Frankiem', 'Forintem', 'Funtem'],
    answer: 1,
    clue: { emoji: '💰', text: 'Hmm… a może to trop fałszywy? Nie każdy trop mówi prawdę 😏' },
  },
  {
    q: 'Co jest prawdą o fladze kraju, który chodzi mi po głowie?',
    options: ['Ma trzy pasy', 'Jest kwadratowa', 'Ma gwiazdę', 'Ma orła'],
    answer: 1,
    clue: { emoji: '🟥', text: 'Kwadratowe flagi mają tylko dwa kraje. Jeden z nich leży… w samym środku Rzymu 🤔' },
  },
  {
    q: 'Podchwytliwe: co jest stolicą kraju, o którym mówią wszystkie tropy?',
    options: ['Genewa', 'Berno', 'Bazylea', 'Wiedeń'],
    answer: 1,
    clue: { emoji: '🏙️', text: 'Ale stolice są nudne. Ty polecisz tam, gdzie najładniej 😉' },
  },
  {
    q: 'Który ser słynie z wielkich dziur?',
    options: ['Mozzarella', 'Ementaler', 'Parmezan', 'Gorgonzola'],
    answer: 1,
    clue: { emoji: '🧀', text: 'Ser to ser. Na pizzę też się nada 🍕' },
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
