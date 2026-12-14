// 📻 Radio Miha — música procedural con Web Audio API (sin archivos, sin
// dependencias, sin derechos): la biblioteca esté vacía o no, siempre hay
// algo listo para sonar con un solo ▶.
//
// Arquitectura:
//   · RADIO_STATIONS / chordAt / stepPlan / midiToFreq → lógica pura (tests)
//   · MihaRadio → motor de scheduling con lookahead (25 ms / 100 ms)

export const RADIO_STATIONS = [
  {
    id: 'lofi',
    icon: '🌙',
    name: 'Lo-fi Darling',
    desc: 'Beat suave y acordes cálidos',
    bpm: 76,
    swing: 0.18,
  },
  {
    id: 'synthwave',
    icon: '🌆',
    name: 'Synthwave Tokyo',
    desc: 'Arpegios retro neón',
    bpm: 104,
    swing: 0,
  },
  {
    id: 'chill',
    icon: '🌸',
    name: 'Chill Sakur',
    desc: 'Pads etéreos sin prisa',
    bpm: 66,
    swing: 0.1,
  },
];

export function stationById(id) {
  return RADIO_STATIONS.find((s) => s.id === id) || RADIO_STATIONS[0];
}

// Cicla entre estaciones (para ⏭/⏮ cuando no hay pistas reales)
export function cycleStation(currentId, dir = 1) {
  const ids = RADIO_STATIONS.map((s) => s.id);
  const idx = Math.max(0, ids.indexOf(currentId));
  const next = (idx + dir + ids.length) % ids.length;
  return ids[next];
}

// Progresiones de acordes por estación (notas MIDI, 1 acorde = 1 compás)
const PROGRESSIONS = {
  // Fmaj7 · Dm7 · Cmaj7 · Gm7 — cálido, clásico lo-fi
  lofi: [
    [53, 57, 60, 64],
    [50, 53, 57, 60],
    [48, 52, 55, 59],
    [43, 46, 50, 53],
  ],
  // Am · F · C · G en versión menor oscuro
  synthwave: [
    [45, 52, 57, 60],
    [41, 48, 53, 57],
    [48, 55, 60, 64],
    [43, 50, 55, 59],
  ],
  // Cmaj9 · Am7 · Fmaj7 · G6 — etéreo y abierto
  chill: [
    [48, 55, 59, 62],
    [45, 52, 55, 60],
    [41, 48, 52, 57],
    [43, 50, 54, 59],
  ],
};

export function chordAt(stationId, bar) {
  const prog = PROGRESSIONS[stationId] || PROGRESSIONS.lofi;
  const i = ((bar % prog.length) + prog.length) % prog.length;
  return prog[i];
}

// Escala pentatónica mayor relativa del acorde (para melodía consonante)
const PENTATONIC = [0, 2, 4, 7, 9];

export function melodyNote(stationId, bar, pick) {
  const chord = chordAt(stationId, bar);
  const root = chord[0];
  const degree = PENTATONIC[Math.floor(pick * PENTATONIC.length) % PENTATONIC.length];
  const octave = pick > 0.7 ? 12 : 0;
  return root + 12 + degree + octave; // una octava arriba del acorde
}

export function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

// Plan de un paso dentro del compás (8 pasos = 4 tiempos en corcheas).
// Puro y determinista → testeable sin AudioContext.
export function stepPlan(stationId, step) {
  const s = ((step % 8) + 8) % 8;
  if (stationId === 'synthwave') {
    return {
      kick: s === 0 || s === 4,
      hat: s % 2 === 1, // en los contratiempos, más mecánico
      bass: s === 0 || s === 3 || s === 4,
      pad: s === 0,
      melody: s % 2 === 0, // arpegio continuo
    };
  }
  if (stationId === 'chill') {
    return {
      kick: s === 0, // latido mínimo
      hat: s === 2 || s === 6,
      bass: s === 0,
      pad: s === 0,
      melody: s === 3 || s === 6,
    };
  }
  // lofi (por defecto)
  return {
    kick: s === 0 || s === 4 || (s === 6 && step >= 0), // backbeat + golpe fantasma
    hat: s !== 0,
    bass: s === 0 || s === 4,
    pad: s === 0,
    melody: s === 2 || s === 5 || s === 7,
  };
}

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.12;

export class MihaRadio {
  constructor(createCtx = null) {
    this.createCtx =
      createCtx ||
      (() => {
        const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Ctx) throw new Error('Web Audio no soportado');
        return new Ctx();
      });
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.timer = null;
    this.station = 'lofi';
    this.volume = 0.7;
    this.running = false;
    this.step = 0;
    this.bar = 0;
    this.nextTime = 0;
  }

  start(stationId = 'lofi', volume = this.volume) {
    this.station = stationId || this.station;
    this.volume = volume;
    if (!this.ctx) {
      this.ctx = this.createCtx();
      this.master = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      this.master.gain.value = 0;
      this.noiseBuf = this._makeNoise();
    }
    this.ctx.resume?.().catch(() => {});
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(this.volume * 0.5, this.ctx.currentTime, 0.05);

    if (this.running) return;
    this.running = true;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this._scheduler(), LOOKAHEAD_MS);
  }

  stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  setVolume(v) {
    this.volume = v;
    if (this.ctx && this.master && this.running) {
      this.master.gain.setTargetAtTime(v * 0.5, this.ctx.currentTime, 0.05);
    }
  }

  get isRunning() {
    return this.running;
  }

  dispose() {
    this.stop();
    this.ctx?.close?.().catch(() => {});
    this.ctx = null;
    this.master = null;
  }

  /* ── internals ─────────────────────────────────────────── */

  _makeNoise() {
    const len = this.ctx.sampleRate * 1;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _scheduler() {
    if (!this.running) return;
    const station = stationById(this.station);
    const spb = 60 / station.bpm; // segundos por tiempo
    const stepDur = spb / 2; // corcheas

    while (this.nextTime < this.ctx.currentTime + SCHEDULE_AHEAD_S) {
      const s = this.step % 8;
      const swing = station.swing && s % 2 === 1 ? stepDur * station.swing : 0;
      const t = this.nextTime + swing;
      const plan = stepPlan(this.station, this.step);

      if (plan.pad) this._pad(chordAt(this.station, this.bar), t, stepDur * 8);
      if (plan.bass) this._bass(chordAt(this.station, this.bar)[0] - 12, t, stepDur);
      if (plan.kick) this._kick(t);
      if (plan.hat) this._hat(t, s % 2 === 1 ? 0.05 : 0.03);
      if (plan.melody) {
        const pick = ((this.step * 37 + this.bar * 13) % 100) / 100; // pseudo-aleatorio estable
        this._pluck(melodyNote(this.station, this.bar, pick), t, stepDur * 1.5);
      }

      this.nextTime += stepDur;
      this.step += 1;
      if (this.step % 8 === 0) this.bar += 1;
    }
  }

  _env(node, t, a, d, peak) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    node.connect(g);
    g.connect(this.master);
    return g;
  }

  _kick(t) {
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.1);
    this._env(o, t, 0.004, 0.16, 0.9);
    o.start(t);
    o.stop(t + 0.2);
  }

  _hat(t, level) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    src.connect(hp);
    this._env(hp, t, 0.002, 0.045, level);
    src.start(t);
    src.stop(t + 0.08);
  }

  _bass(midi, t, dur) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midiToFreq(midi);
    this._env(o, t, 0.01, Math.min(dur * 1.6, 0.5), 0.35);
    o.start(t);
    o.stop(t + dur * 1.8);
  }

  _pad(midis, t, dur) {
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    const bus = this.ctx.createGain();
    bus.gain.value = 0.075;
    lp.connect(bus);
    bus.connect(this.master);

    midis.forEach((midi, i) => {
      [-5, 5].forEach((cents) => {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = midiToFreq(midi);
        o.detune.value = cents + i; // ligera desafinación = analógico
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(1, t + 0.45);
        g.gain.setValueAtTime(1, t + dur * 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.05);
      });
    });
  }

  _pluck(midi, t, dur) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midiToFreq(midi);
    this._env(o, t, 0.008, dur, 0.12);
    // eco suave para espacio
    const delay = this.ctx.createDelay(1);
    delay.delayTime.value = 0.26;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.3;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.35;
    o.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
