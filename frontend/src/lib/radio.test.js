import { describe, it, expect } from 'vitest';
import {
  RADIO_STATIONS,
  stationById,
  cycleStation,
  chordAt,
  melodyNote,
  midiToFreq,
  stepPlan,
  MihaRadio,
} from './radio';

describe('RADIO_STATIONS', () => {
  it('tiene 3 estaciones con ids únicos y campos completos', () => {
    expect(RADIO_STATIONS).toHaveLength(3);
    expect(new Set(RADIO_STATIONS.map((s) => s.id)).size).toBe(3);
    for (const s of RADIO_STATIONS) {
      expect(s.id).toBeTruthy();
      expect(s.name).toBeTruthy();
      expect(s.icon).toBeTruthy();
      expect(s.bpm).toBeGreaterThan(40);
      expect(s.bpm).toBeLessThan(180);
    }
  });

  it('stationById cae a la primera con id desconocido', () => {
    expect(stationById('lofi').id).toBe('lofi');
    expect(stationById('inexistente').id).toBe('lofi');
  });

  it('cycleStation avanza y retrocede con vuelta circular', () => {
    expect(cycleStation('lofi', 1)).toBe('synthwave');
    expect(cycleStation('chill', 1)).toBe('lofi');
    expect(cycleStation('lofi', -1)).toBe('chill');
    expect(cycleStation('desconocida', 1)).toBe('synthwave');
  });
});

describe('midiToFreq', () => {
  it('A4 (69) = 440 Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
  });

  it('C4 (60) ≈ 261.63 Hz', () => {
    expect(midiToFreq(60)).toBeCloseTo(261.63, 1);
  });
});

describe('chordAt', () => {
  it('cicla la progresión por compases', () => {
    const b0 = chordAt('lofi', 0);
    const b1 = chordAt('lofi', 1);
    const b4 = chordAt('lofi', 4);
    expect(b0).toHaveLength(4);
    expect(b1).not.toEqual(b0);
    expect(b4).toEqual(b0, 'vuelve al inicio tras 4 compases');
  });

  it('acepta estación desconocida (fallback lofi)', () => {
    expect(chordAt('xxx', 0)).toEqual(chordAt('lofi', 0));
  });
});

describe('melodyNote', () => {
  it('devuelve notas MIDI consonantes dentro de un rango útil', () => {
    for (let bar = 0; bar < 8; bar++) {
      for (const pick of [0, 0.33, 0.66, 0.99]) {
        const n = melodyNote('lofi', bar, pick);
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(55);
        expect(n).toBeLessThanOrEqual(91);
      }
    }
  });
});

describe('stepPlan (8 pasos por compás)', () => {
  it('lofi: kick en 0 y 4, pad solo al inicio del compás', () => {
    expect(stepPlan('lofi', 0).kick).toBe(true);
    expect(stepPlan('lofi', 4).kick).toBe(true);
    expect(stepPlan('lofi', 0).pad).toBe(true);
    expect(stepPlan('lofi', 4).pad).toBe(false);
  });

  it('synthwave: hat solo en contratiempos', () => {
    expect(stepPlan('synthwave', 1).hat).toBe(true);
    expect(stepPlan('synthwave', 2).hat).toBe(false);
    expect(stepPlan('synthwave', 0).hat).toBe(false);
  });

  it('chill: patrón minimalista', () => {
    expect(stepPlan('chill', 0).kick).toBe(true);
    expect(stepPlan('chill', 1).kick).toBe(false);
    expect(stepPlan('chill', 4).kick).toBe(false);
  });

  it('es determinista y normaliza pasos negativos', () => {
    expect(stepPlan('lofi', -1)).toEqual(stepPlan('lofi', 7));
    expect(stepPlan('lofi', 9)).toEqual(stepPlan('lofi', 1));
  });
});

describe('MihaRadio (estado, sin AudioContext real)', () => {
  it('start/stop cambian el estado sin lanzar en entornos sin Web Audio', () => {
    // createContext falso: suficiente para el control de estado
    const fakeCtx = {
      currentTime: 0,
      sampleRate: 44100,
      resume: async () => {},
      createGain: () => ({ gain: { value: 0, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {}, exponentialRampToValueAtTime() {} }, connect: (n) => n }),
      createDynamicsCompressor: () => ({ threshold: { value: 0 }, ratio: { value: 0 }, connect: (n) => n }),
      createBuffer: () => ({ getChannelData: () => new Float32Array(10) }),
      destination: {},
    };
    const radio = new MihaRadio(() => fakeCtx);
    expect(radio.isRunning).toBe(false);
    radio.start('chill', 0.5);
    expect(radio.isRunning).toBe(true);
    expect(radio.station).toBe('chill');
    radio.setVolume(0.2);
    expect(radio.volume).toBe(0.2);
    radio.stop();
    expect(radio.isRunning).toBe(false);
    radio.dispose();
  });
});
