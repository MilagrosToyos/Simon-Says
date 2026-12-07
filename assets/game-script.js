const COLORS = ['red', 'green', 'blue', 'yellow'];

// Notas de un acorde de Do mayor, una por color (en Hz)
const TONES = { red: 329.63, green: 261.63, blue: 392.0, yellow: 523.25 };
const ERROR_TONE = 110;

const START_LENGTH = 2; // largo de la secuencia en el nivel 1
const LIGHT_ON_MS = 650; // cuánto queda prendido cada color al mostrar la secuencia
const LIGHT_OFF_MS = 350; // pausa entre colores
const PRESS_MS = 250; // destello cuando el jugador toca un color

const board = document.querySelector('#board');
const pads = new Map([...board.querySelectorAll('.pad')].map((pad) => [pad.dataset.color, pad]));
const levelLabel = document.querySelector('#level');
const message = document.querySelector('#message');
const actionButton = document.querySelector('#action');

let level = 1;
let sequence = [];
let step = 0;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

// --- Sonido (Web Audio, sin archivos) ---

let audio;

function unlockAudio() {
  // Los navegadores sólo dejan arrancar el audio a partir de un click del usuario
  audio ??= new AudioContext();
  audio.resume();
}

function playTone(frequency, ms, type = 'sine') {
  if (!audio) return;

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime;
  const end = start + ms / 1000;

  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

// --- Interfaz ---

function setPadsEnabled(enabled) {
  for (const pad of pads.values()) pad.disabled = !enabled;
}

function say(text) {
  message.textContent = text;
}

async function flash(color, ms, tone = TONES[color]) {
  const pad = pads.get(color);
  pad.classList.add('is-lit');
  playTone(tone, ms, tone === ERROR_TONE ? 'sawtooth' : 'sine');
  await wait(ms);
  pad.classList.remove('is-lit');
}

// --- Juego ---

async function playLevel() {
  actionButton.classList.add('is-hidden');
  setPadsEnabled(false);
  levelLabel.textContent = level;

  // Como el clásico: en cada nivel se repite la secuencia acertada con un color más (al azar).
  // Si no hay ninguna guardada (al empezar o después de perder) se arma una nueva al azar.
  if (sequence.length === 0) {
    sequence = Array.from({ length: START_LENGTH }, randomColor);
  } else {
    sequence.push(randomColor());
  }
  step = 0;

  say('Mirá la secuencia…');
  await wait(LIGHT_OFF_MS);
  for (const color of sequence) {
    await flash(color, LIGHT_ON_MS);
    await wait(LIGHT_OFF_MS);
  }

  say('Tu turno');
  setPadsEnabled(true);
}

function handlePress(color) {
  if (color !== sequence[step]) {
    flash(color, PRESS_MS * 2, ERROR_TONE);
    finishLevel(false);
    return;
  }

  flash(color, PRESS_MS);
  step++;

  if (step < sequence.length) {
    say('Correcto, podés continuar…');
  } else {
    finishLevel(true);
  }
}

function finishLevel(won) {
  setPadsEnabled(false);
  level = won ? level + 1 : 1;
  if (!won) sequence = []; // sólo se guarda la secuencia si fue correcta

  say(won ? '¡Ganaste!' : 'Perdiste');
  actionButton.textContent = won ? 'Siguiente nivel' : 'Reiniciar';
  actionButton.classList.remove('is-hidden');
  actionButton.focus();
}

board.addEventListener('click', (event) => {
  const pad = event.target.closest('.pad');
  if (pad && !pad.disabled) handlePress(pad.dataset.color);
});

actionButton.addEventListener('click', () => {
  unlockAudio();
  playLevel();
});
