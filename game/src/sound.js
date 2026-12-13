// Tiny WebAudio chimes, synthesized live — no audio files to load.
let context = null;
let enabled = true;

export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function tone(freq, at, length, type = 'sine', gain = 0.08) {
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, context.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + at + length);
  osc.connect(amp).connect(context.destination);
  osc.start(context.currentTime + at);
  osc.stop(context.currentTime + at + length + 0.02);
}

export function playSound(name) {
  if (!enabled) return;
  try {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') context.resume();
  } catch { return; }
  if (name === 'step') tone(190, 0, 0.05, 'triangle', 0.015);
  if (name === 'gem') { tone(880, 0, 0.12); tone(1320, 0.07, 0.16); }
  if (name === 'key') { tone(660, 0, 0.14); tone(990, 0.1, 0.2); tone(1320, 0.2, 0.26); }
  if (name === 'hurt') tone(140, 0, 0.3, 'sawtooth', 0.07);
  if (name === 'locked') tone(220, 0, 0.16, 'square', 0.04);
  if (name === 'win') [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.38));
}
