import { QUESTIONS, SECRET_WORD, GIFT_CODE } from '../data/trip';

type Stage = 'intro' | 'quiz' | 'anagram' | 'italy' | 'code' | 'flight' | 'ticket';
const KEY = 'swizz-progress-v1';
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const vibrate = (p: number | number[]) => navigator.vibrate?.(p);

interface Progress { stage: Stage; q: number }
const params = new URLSearchParams(location.search);
if (params.has('reset')) localStorage.removeItem(KEY);
const saved: Progress = JSON.parse(localStorage.getItem(KEY) || 'null') ?? { stage: 'intro', q: 0 };
const state: Progress = { ...saved };
const save = () => localStorage.setItem(KEY, JSON.stringify(state));

// Litery rozdawane w losowej (ale stałej) kolejności – żeby nie czytały się po kolei.
const LETTER_ORDER = [...SECRET_WORD].map((_, i) => i)
  .sort((a, b) => ((a * 3 + 2) % SECRET_WORD.length) - ((b * 3 + 2) % SECRET_WORD.length))
  .map((i) => SECRET_WORD[i]);

/* ── gwiazdy w tle ─────────────────────── */
{
  const s = $('#stars');
  for (let i = 0; i < 70; i++) {
    const el = document.createElement('i');
    el.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;--d:${2 + Math.random() * 4}s;--dl:${-Math.random() * 5}s`;
    if (Math.random() < 0.15) el.style.width = el.style.height = '3px';
    s.appendChild(el);
  }
}

/* ── śnieg na ekranie startowym ─────── */
{
  const s = $('#snow');
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('i');
    el.textContent = Math.random() < 0.5 ? '❄' : '•';
    el.style.cssText = `left:${Math.random() * 100}%;font-size:${8 + Math.random() * 12}px;--d:${7 + Math.random() * 8}s;--dl:${-Math.random() * 15}s;--x:${-40 + Math.random() * 80}px`;
    s.appendChild(el);
  }
}

/* ── nawigacja ─────────────────────────── */
function go(stage: Stage) {
  state.stage = stage;
  save();
  if (stage === 'anagram' || stage === 'italy' || stage === 'code') { import('./flight'); fetch(`${document.body.dataset.base}/dots.json`); }
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === `s-${stage}`));
  ({ intro: () => {}, quiz: renderQuestion, anagram: renderAnagram, italy: () => confetti(1, IT_COLORS), code: () => {}, flight: startFlight, ticket: showTicket })[stage]();
}
document.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go as Stage)));

/* ── tropy ─────────────────────────────── */
function renderClues() {
  const items = QUESTIONS.slice(0, state.q).map((q) => `<li>${q.clue.emoji} ${q.clue.text}</li>`).join('');
  $('#clues-list').innerHTML = items;
  $('#clues-list-2').innerHTML = items;
  $('#clues-log').hidden = state.q === 0;
}

/* ── quiz ──────────────────────────────── */
let order: number[] = [];
const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [r[i], r[j]] = [r[j], r[i]]; } return r; };

function renderLetters() {
  $('#letters').innerHTML = LETTER_ORDER.map((l, i) => (i < state.q ? `<i class="got">${l}</i>` : '<i>?</i>')).join('');
}
function renderProgress() {
  $('#progress').innerHTML = QUESTIONS.map((_, i) => `<i class="${i < state.q ? 'done' : i === state.q ? 'now' : ''}"></i>`).join('');
}
function renderQuestion() {
  if (state.q >= QUESTIONS.length) return go('anagram');
  const q = QUESTIONS[state.q];
  renderLetters(); renderProgress(); renderClues();
  $('#clue').hidden = true;
  $('#q-card').hidden = false;
  $('#q-num').textContent = `Zagadka ${state.q + 1} z ${QUESTIONS.length}`;
  $('#q-text').textContent = q.q;
  order = shuffle(q.options.map((_, i) => i));
  drawOptions();
}
function drawOptions() {
  const q = QUESTIONS[state.q];
  const box = $('#q-options');
  box.innerHTML = '';
  order.forEach((i) => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.textContent = q.options[i];
    b.onclick = () => answer(i, b);
    box.appendChild(b);
  });
}
function answer(i: number, btn: HTMLButtonElement) {
  const q = QUESTIONS[state.q];
  const box = $('#q-options');
  if (i === q.answer) {
    btn.classList.add('right');
    box.classList.add('locked');
    vibrate(30);
    setTimeout(() => {
      box.classList.remove('locked');
      $('#q-card').hidden = true;
      $('#clue-emoji').textContent = q.clue.emoji;
      $('#clue-text').textContent = q.clue.text;
      $('#clue-letter').textContent = LETTER_ORDER[state.q];
      state.q++;
      save();
      renderLetters(); renderProgress(); renderClues();
      const c = $('#clue');
      c.hidden = false;
      c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    }, 550);
  } else {
    btn.classList.add('wrong');
    $('#q-card').classList.remove('shake'); void $('#q-card').offsetWidth; $('#q-card').classList.add('shake');
    vibrate([60, 40, 60]);
    box.classList.add('locked');
    const pen = $('#penalty');
    pen.hidden = false;
    let t = 4;
    $('#penalty-sec').textContent = String(t);
    const iv = setInterval(() => {
      t--;
      $('#penalty-sec').textContent = String(t);
      if (t <= 0) {
        clearInterval(iv);
        pen.hidden = true;
        box.classList.remove('locked');
        order = shuffle(order);
        drawOptions();
      }
    }, 1000);
  }
}
$('#clue-next').addEventListener('click', () => (state.q >= QUESTIONS.length ? go('anagram') : renderQuestion()));

/* ── anagram ───────────────────────────── */
let picked: number[] = [];
let tries = 0;
const tileLetters = [...LETTER_ORDER];
function renderAnagram() {
  renderClues();
  picked = [];
  const tiles = $('#tiles');
  tiles.innerHTML = '';
  tileLetters.forEach((l, i) => {
    const b = document.createElement('button');
    b.textContent = l;
    b.onclick = () => { if (picked.includes(i)) return; picked.push(i); vibrate(10); drawSlots(); };
    tiles.appendChild(b);
  });
  drawSlots();
}
function drawSlots() {
  const slots = $('#slots');
  slots.classList.remove('win', 'shake');
  slots.innerHTML = SECRET_WORD.split('').map((_, i) => {
    const p = picked[i];
    return `<i class="${p !== undefined ? 'fill' : ''}" data-i="${i}">${p !== undefined ? tileLetters[p] : ''}</i>`;
  }).join('');
  slots.querySelectorAll<HTMLElement>('i').forEach((el) => (el.onclick = () => { picked = picked.slice(0, +el.dataset.i!); drawSlots(); }));
  $('#tiles').querySelectorAll('button').forEach((b, i) => b.classList.toggle('used', picked.includes(i)));
  if (picked.length === SECRET_WORD.length) {
    const word = picked.map((p) => tileLetters[p]).join('');
    if (word === SECRET_WORD) {
      slots.classList.add('win');
      vibrate([30, 50, 30, 50, 80]);
      $('#ana-hint').textContent = 'Tak!! 🎉';
      setTimeout(() => go('italy'), 1400);
    } else {
      tries++;
      vibrate([80, 40, 80]);
      void slots.offsetWidth; slots.classList.add('shake');
      const w = SECRET_WORD;
      const hints = ['Nie tym razem… spróbuj jeszcze raz.', `Podpowiedź: zaczyna się na „${w[0]}”.`, `Podpowiedź: ${w[0]} _ _ _ _ ${w.at(-1)}`, `${w.slice(0, 2)} _ _ _ ${w.at(-1)} — dasz radę!`];
      $('#ana-hint').textContent = hints[Math.min(tries - 1, hints.length - 1)];
      setTimeout(() => { picked = []; drawSlots(); }, 700);
    }
  }
}

/* ── kod ───────────────────────────────── */
let pin = '';
const drawPin = () => $('#pin').querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', i < pin.length));
$('#keypad').addEventListener('click', (e) => {
  const k = (e.target as HTMLElement).closest('button')?.dataset.k;
  if (!k) return;
  vibrate(8);
  if (k === 'del') pin = pin.slice(0, -1);
  else if (pin.length < 4) pin += k;
  drawPin();
  if (pin.length === 4) {
    if (pin === GIFT_CODE) {
      $('#pin').classList.add('ok');
      $('#lock').textContent = '🔓';
      $('#lock').classList.add('open');
      vibrate([40, 60, 120]);
      setTimeout(() => go('flight'), 1100);
    } else {
      vibrate([80, 40, 80]);
      $('#pin').classList.add('shake');
      setTimeout(() => { $('#pin').classList.remove('shake'); pin = ''; drawPin(); }, 500);
    }
  }
});

/* ── lot 3D ────────────────────────────── */
let flightRunning = false;
async function startFlight() {
  if (flightRunning) return;
  flightRunning = true;
  $('#arrival').hidden = true;
  $('#hud').style.opacity = '1';
  $('#hud-dest').textContent = 'PMO';
  try {
    const { runFlight } = await import('./flight');
    await runFlight({
      canvas: $<HTMLCanvasElement>('#globe'),
      labels: $('#labels'),
      base: document.body.dataset.base || '',
      onProgress: (p, text) => { $('#hud-bar').style.width = `${p * 100}%`; if (text) $('#hud-text').textContent = text; },
      onTwist: () => { $('#hud-dest').innerHTML = '<s>PMO</s> ???'; vibrate([100, 60, 100]); },
      onReveal: () => { $('#hud-dest').textContent = 'ZRH'; vibrate([50, 50, 50, 50, 200]); },
    });
  } catch (e) {
    console.error(e);
  }
  $('#hud').style.opacity = '0';
  $('#arrival').hidden = false;
  confetti(1);
  flightRunning = false;
}

/* ── bilet ─────────────────────────────── */
let cdTimer = 0;
function showTicket() {
  $('#s-ticket').scrollTop = 0;
  const el = $('#countdown');
  const target = new Date(el.dataset.iso!).getTime();
  const tick = () => {
    let d = Math.max(0, target - Date.now()) / 1000;
    const v = { d: Math.floor(d / 86400), h: Math.floor((d % 86400) / 3600), m: Math.floor((d % 3600) / 60), s: Math.floor(d % 60) };
    el.querySelectorAll<HTMLElement>('b').forEach((b) => (b.textContent = String(v[b.dataset.u as keyof typeof v])));
  };
  tick();
  clearInterval(cdTimer);
  cdTimer = window.setInterval(tick, 1000);
  setTimeout(() => confetti(0.6), 400);
}
$('#replay').addEventListener('click', () => go('flight'));

const IT_COLORS = ['#009246', '#f1f2f1', '#ce2b37'];
async function confetti(power: number, colors = ['#e1251b', '#ffffff', '#ff4b3e', '#ffd166']) {
  const { default: c } = await import('canvas-confetti');
  c({ particleCount: 140 * power, spread: 90, origin: { y: 0.7 }, colors, disableForReducedMotion: true });
  setTimeout(() => c({ particleCount: 80 * power, angle: 60, spread: 70, origin: { x: 0, y: 0.8 }, colors }), 250);
  setTimeout(() => c({ particleCount: 80 * power, angle: 120, spread: 70, origin: { x: 1, y: 0.8 }, colors }), 400);
}

/* ── start ─────────────────────────────── */
const skip = params.get('skip') as Stage | null; // np. ?skip=flight do testów
if (skip) { state.q = QUESTIONS.length; }
const startAt: Stage = skip ?? state.stage;
go(startAt);
