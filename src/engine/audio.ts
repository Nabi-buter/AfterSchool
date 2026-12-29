/* WebAudio로 즉석 합성하는 BGM / 효과음. 외부 음원 파일 없이 동작한다. */

type Bar = { chord: number[]; mel?: (number | null)[] };
interface Track {
  bpm: number;
  beats: number; // 마디당 박
  sub: number; // 박당 아르페지오 음 수
  bars: Bar[];
  arp: number[]; // 코드 음 인덱스 패턴
  voice: 'piano' | 'pad' | 'bell';
  bass?: boolean;
  gain: number;
  rain?: boolean;
}

// 미디 번호 표기 도우미
const N: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const m = (s: string) => {
  const r = /^([A-G][#b]?)(\d)$/.exec(s)!;
  return 12 * (Number(r[2]) + 1) + N[r[1]];
};
const ch = (s: string) => s.split(' ').map(m);
const mel = (s: string) => s.split(' ').map((x) => (x === '-' ? null : m(x)));

const TRACKS: Record<string, Track> = {
  title: {
    bpm: 76, beats: 4, sub: 2, voice: 'piano', bass: true, gain: 0.5, arp: [0, 1, 2, 3, 2, 1, 2, 3],
    bars: [
      { chord: ch('F3 A3 C4 E4'), mel: mel('A5 - G5 - E5 - - -') },
      { chord: ch('E3 G3 B3 D4'), mel: mel('D5 - E5 - G5 - - -') },
      { chord: ch('D3 F3 A3 C4'), mel: mel('F5 - E5 - C5 - - -') },
      { chord: ch('C3 E3 G3 B3'), mel: mel('D5 - - - C5 - - -') },
      { chord: ch('Bb2 D3 F3 A3'), mel: mel('D5 - F5 - A5 - - -') },
      { chord: ch('A2 C3 E3 G3'), mel: mel('G5 - E5 - C5 - - -') },
      { chord: ch('D3 F3 A3 C4'), mel: mel('F5 - E5 - D5 - C5 -') },
      { chord: ch('G2 B2 D3 F3'), mel: mel('D5 - - - - - - -') },
    ],
  },
  daily: {
    bpm: 104, beats: 4, sub: 2, voice: 'piano', bass: true, gain: 0.45, arp: [0, 2, 1, 2, 3, 2, 1, 2],
    bars: [
      { chord: ch('C3 E3 G3 C4'), mel: mel('E5 - G5 E5 D5 - C5 -') },
      { chord: ch('G2 B2 D3 G3'), mel: mel('D5 - - B4 C5 D5 - -') },
      { chord: ch('A2 C3 E3 A3'), mel: mel('C5 - E5 - A5 - G5 -') },
      { chord: ch('F2 A2 C3 F3'), mel: mel('F5 E5 D5 - C5 - - -') },
      { chord: ch('C3 E3 G3 C4'), mel: mel('E5 - G5 E5 D5 - C5 -') },
      { chord: ch('G2 B2 D3 G3'), mel: mel('D5 - - B4 C5 D5 E5 -') },
      { chord: ch('F2 A2 C3 F3'), mel: mel('F5 - A5 - G5 - E5 -') },
      { chord: ch('G2 B2 D3 F3'), mel: mel('D5 - - - G4 - - -') },
    ],
  },
  sunset: {
    bpm: 70, beats: 4, sub: 2, voice: 'piano', bass: true, gain: 0.5, arp: [0, 1, 2, 3, 4, 3, 2, 1],
    bars: [
      { chord: ch('Db3 F3 Ab3 C4 Eb4'), mel: mel('F5 - - Eb5 C5 - - -') },
      { chord: ch('C3 E3 G3 Bb3 D4'), mel: mel('E5 - - G5 E5 - - -') },
      { chord: ch('F3 Ab3 C4 Eb4 G4'), mel: mel('Ab5 - G5 - F5 - Eb5 -') },
      { chord: ch('Bb2 Db3 F3 Ab3 C4'), mel: mel('F5 - - - - - - -') },
      { chord: ch('Eb3 G3 Bb3 Db4 F4'), mel: mel('G5 - Ab5 - Bb5 - G5 -') },
      { chord: ch('Ab2 C3 Eb3 G3 Bb3'), mel: mel('C6 - - Bb5 Ab5 - - -') },
      { chord: ch('Db3 F3 Ab3 C4 Eb4'), mel: mel('F5 - Eb5 - C5 - Bb4 -') },
      { chord: ch('C3 E3 G3 Bb3 D4'), mel: mel('C5 - - - - - - -') },
    ],
  },
  sad: {
    bpm: 60, beats: 4, sub: 2, voice: 'pad', bass: true, gain: 0.5, arp: [0, 2, 1, 3, 2, 1, 2, 0],
    bars: [
      { chord: ch('A2 C3 E3 A3'), mel: mel('E5 - - - C5 - - -') },
      { chord: ch('F2 A2 C3 F3'), mel: mel('A4 - - - - - C5 -') },
      { chord: ch('C3 E3 G3 C4'), mel: mel('G4 - - - E4 - - -') },
      { chord: ch('G2 B2 D3 G3'), mel: mel('D5 - - - B4 - - -') },
      { chord: ch('D3 F3 A3 C4'), mel: mel('F5 - E5 - D5 - - -') },
      { chord: ch('A2 C3 E3 A3'), mel: mel('C5 - - - - - - -') },
      { chord: ch('F2 A2 C3 E3'), mel: mel('A4 - B4 - C5 - - -') },
      { chord: ch('E2 G#2 B2 E3'), mel: mel('B4 - - - - - - -') },
    ],
  },
  piano: {
    // 유리의 '제목 없는 곡' — 3/4 왈츠
    bpm: 84, beats: 3, sub: 2, voice: 'piano', bass: true, gain: 0.55, arp: [0, 2, 3, 2, 1, 2],
    bars: [
      { chord: ch('D3 A3 D4 F4'), mel: mel('A5 - - G5 F5 -') },
      { chord: ch('Bb2 F3 Bb3 D4'), mel: mel('D5 - - - F5 -') },
      { chord: ch('G2 D3 G3 Bb3'), mel: mel('G5 - A5 - Bb5 -') },
      { chord: ch('A2 E3 A3 C#4'), mel: mel('A5 - - - - -') },
      { chord: ch('D3 A3 D4 F4'), mel: mel('F5 - E5 - D5 -') },
      { chord: ch('C3 G3 C4 E4'), mel: mel('E5 - - G5 C5 -') },
      { chord: ch('Bb2 F3 Bb3 D4'), mel: mel('D5 - C5 - Bb4 -') },
      { chord: ch('A2 E3 A3 C#4'), mel: mel('A4 - - - - -') },
    ],
  },
  rain: {
    bpm: 56, beats: 4, sub: 1, voice: 'bell', bass: false, gain: 0.35, rain: true, arp: [0, 2, 1, 3],
    bars: [
      { chord: ch('E3 G3 B3 D4'), mel: mel('- - - - B4 - - -') },
      { chord: ch('C3 E3 G3 B3'), mel: mel('- - - - G4 - - -') },
      { chord: ch('A2 C3 E3 G3'), mel: mel('- - - - E5 - - -') },
      { chord: ch('B2 D3 F#3 A3'), mel: mel('- - - - F#4 - - -') },
    ],
  },
  tension: {
    bpm: 66, beats: 4, sub: 1, voice: 'pad', bass: true, gain: 0.45, arp: [0, 1, 0, 2],
    bars: [
      { chord: ch('D2 A2 D3 F3') }, { chord: ch('D2 A2 C3 F3') }, { chord: ch('Bb1 F2 Bb2 D3') }, { chord: ch('A1 E2 A2 C#3') },
    ],
  },
  love: {
    bpm: 66, beats: 4, sub: 2, voice: 'piano', bass: true, gain: 0.5, arp: [0, 1, 2, 3, 4, 3, 2, 1],
    bars: [
      { chord: ch('D3 F#3 A3 C#4 E4'), mel: mel('F#5 - - E5 F#5 - A5 -') },
      { chord: ch('B2 D3 F#3 A3 C#4'), mel: mel('C#6 - B5 - A5 - - -') },
      { chord: ch('G2 B2 D3 F#3 A3'), mel: mel('B5 - A5 - F#5 - E5 -') },
      { chord: ch('A2 C#3 E3 G3 B3'), mel: mel('E5 - - - - - - -') },
      { chord: ch('D3 F#3 A3 C#4 E4'), mel: mel('F#5 - - E5 F#5 - A5 -') },
      { chord: ch('F#2 A#2 C#3 E3 A3'), mel: mel('C#6 - - D6 C#6 - A#5 -') },
      { chord: ch('G2 B2 D3 F#3 A3'), mel: mel('B5 - D6 - C#6 - A5 -') },
      { chord: ch('A2 C#3 E3 G3 B3'), mel: mel('A5 - - - - - - -') },
    ],
  },
};

const freq = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

class AudioEngine {
  ctx?: AudioContext;
  master?: GainNode;
  bgmBus?: GainNode;
  sfxBus?: GainNode;
  reverb?: ConvolverNode;
  current = '';
  private timer = 0;
  private trackGain?: GainNode;
  private rainNode?: AudioBufferSourceNode;
  private step = 0;
  private nextTime = 0;
  bgmVol = 0.6;
  sfxVol = 0.7;

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.bgmBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.bgmBus.gain.value = this.bgmVol;
    this.sfxBus.gain.value = this.sfxVol;
    // 리버브
    const len = ctx.sampleRate * 2.4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = buf;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    this.reverb.connect(wet).connect(this.master);
    this.bgmBus.connect(this.master);
    this.bgmBus.connect(this.reverb);
    this.sfxBus.connect(this.master);
    if (this.current) {
      const name = this.current;
      this.current = '';
      this.playBgm(name);
    }
  }

  setVolumes(bgm: number, sfx: number) {
    this.bgmVol = bgm;
    this.sfxVol = sfx;
    if (this.bgmBus) this.bgmBus.gain.value = bgm;
    if (this.sfxBus) this.sfxBus.gain.value = sfx;
  }

  playBgm(name: string) {
    if (name === this.current) return;
    this.stopBgm();
    this.current = name === 'stop' ? '' : name;
    const ctx = this.ctx;
    if (!ctx || !this.current) return;
    const tr = TRACKS[name];
    if (!tr) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(tr.gain, ctx.currentTime + 1.5);
    g.connect(this.bgmBus!);
    this.trackGain = g;
    if (tr.rain) this.startRain(g);
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    const tick = () => {
      const stepDur = 60 / tr.bpm / tr.sub;
      const stepsPerBar = tr.beats * tr.sub;
      while (this.nextTime < ctx.currentTime + 0.3) {
        const barI = Math.floor(this.step / stepsPerBar) % tr.bars.length;
        const s = this.step % stepsPerBar;
        const bar = tr.bars[barI];
        const t = this.nextTime;
        // 아르페지오
        const idx = tr.arp[s % tr.arp.length];
        const note = bar.chord[idx % bar.chord.length] + 12;
        this.note(g, tr.voice, note, t, stepDur * 3, 0.16);
        if (tr.bass && s === 0) this.note(g, 'pad', bar.chord[0] - 12, t, stepDur * stepsPerBar, 0.22);
        if (tr.voice === 'pad' && s === 0) bar.chord.forEach((n) => this.note(g, 'pad', n + 12, t, stepDur * stepsPerBar, 0.06));
        // 멜로디 (8분음표 단위)
        if (bar.mel) {
          const L = bar.mel.length;
          const mi = Math.floor((s * L) / stepsPerBar);
          const prev = s === 0 ? -1 : Math.floor(((s - 1) * L) / stepsPerBar);
          const n = bar.mel[mi];
          if (mi !== prev && n !== null && n !== undefined) this.note(g, tr.voice === 'pad' ? 'bell' : 'piano', n, t, stepDur * 4, 0.2);
        }
        this.nextTime += stepDur;
        this.step++;
      }
    };
    tick();
    this.timer = window.setInterval(tick, 80);
  }

  stopBgm() {
    window.clearInterval(this.timer);
    const ctx = this.ctx;
    if (ctx && this.trackGain) {
      const g = this.trackGain;
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
      const rn = this.rainNode;
      setTimeout(() => {
        g.disconnect();
        rn?.stop();
      }, 1400);
    }
    this.trackGain = undefined;
    this.rainNode = undefined;
    this.current = '';
  }

  private startRain(dest: AudioNode) {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.6 + (Math.random() * 2 - 1) * 0.4;
      d[i] = last;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1400;
    f.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(f).connect(g).connect(dest);
    src.start();
    this.rainNode = src;
  }

  private note(dest: AudioNode, voice: Track['voice'], n: number, t: number, dur: number, vel: number) {
    const ctx = this.ctx!;
    const f = freq(n);
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = voice === 'pad' ? 900 : 2600;
    g.connect(lp).connect(dest);
    const oscs: OscillatorNode[] = [];
    const add = (type: OscillatorType, mult: number, gain: number, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      o.detune.value = detune;
      const og = ctx.createGain();
      og.gain.value = gain;
      o.connect(og).connect(g);
      oscs.push(o);
    };
    let release = dur;
    if (voice === 'piano') {
      add('triangle', 1, 0.7);
      add('sine', 2, 0.25);
      add('sine', 3, 0.06);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.008);
      g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(1.6, dur));
      release = Math.max(1.6, dur);
    } else if (voice === 'bell') {
      add('sine', 1, 0.7);
      add('sine', 2.76, 0.15);
      add('sine', 5.4, 0.05);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 2.4);
      release = 2.4;
    } else {
      add('sawtooth', 1, 0.25, -6);
      add('sawtooth', 1, 0.25, 6);
      add('sine', 0.5, 0.4);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.4);
      g.gain.setValueAtTime(vel, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.6);
      release = dur + 0.6;
    }
    oscs.forEach((o) => {
      o.start(t);
      o.stop(t + release + 0.05);
    });
  }

  sfx(name: string) {
    this.ensure();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    const bus = this.sfxBus!;
    const tone = (n: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.3) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq(n);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
      o.connect(g).connect(bus);
      g.connect(this.reverb!);
      o.start(at);
      o.stop(at + dur + 0.05);
    };
    const noise = (at: number, dur: number, fq: number, vol = 0.4, type: BiquadFilterType = 'highpass') => {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = ctx.createBufferSource();
      s.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = fq;
      const g = ctx.createGain();
      g.gain.value = vol;
      s.connect(f).connect(g).connect(bus);
      s.start(at);
    };
    switch (name) {
      case 'chime': {
        const seq = ['E5', 'C5', 'D5', 'G4', '-', 'G4', 'D5', 'E5', 'C5'];
        seq.forEach((s, i) => s !== '-' && tone(m(s), t + i * 0.55, 2.2, 'sine', 0.22));
        break;
      }
      case 'click':
        tone(m('A5'), t, 0.08, 'triangle', 0.08);
        break;
      case 'select':
        tone(m('E5'), t, 0.25, 'triangle', 0.15);
        tone(m('B5'), t + 0.07, 0.35, 'triangle', 0.12);
        break;
      case 'shutter':
        noise(t, 0.05, 2000, 0.5);
        noise(t + 0.09, 0.06, 1500, 0.4);
        tone(m('C4'), t, 0.04, 'square', 0.06);
        break;
      case 'door':
        noise(t, 0.35, 300, 0.6, 'lowpass');
        tone(m('C2'), t, 0.3, 'sine', 0.3);
        break;
      case 'phone':
        [0, 0.18, 0.7, 0.88].forEach((d) => tone(m('A2'), t + d, 0.14, 'square', 0.05));
        break;
      case 'message':
        tone(m('C6'), t, 0.2, 'sine', 0.15);
        tone(m('G6'), t + 0.1, 0.3, 'sine', 0.12);
        break;
      case 'heart':
        tone(m('C2'), t, 0.2, 'sine', 0.5);
        tone(m('C2'), t + 0.22, 0.25, 'sine', 0.4);
        break;
      case 'meow':
        {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(700, t);
          o.frequency.linearRampToValueAtTime(1000, t + 0.12);
          o.frequency.linearRampToValueAtTime(600, t + 0.4);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.12, t + 0.05);
          g.gain.linearRampToValueAtTime(0, t + 0.42);
          o.connect(g).connect(bus);
          o.start(t);
          o.stop(t + 0.5);
        }
        break;
      case 'run':
        [0, 0.22, 0.44, 0.66].forEach((d) => noise(t + d, 0.06, 400, 0.4, 'lowpass'));
        break;
      case 'piano':
        ['D4', 'F4', 'A4', 'D5'].forEach((s, i) => tone(m(s), t + i * 0.03, 1.8, 'triangle', 0.12));
        break;
      case 'discord':
        ['C4', 'C#4', 'F#4', 'G4'].forEach((s) => tone(m(s), t, 1.6, 'triangle', 0.13));
        break;
    }
  }
}

export const audio = new AudioEngine();
