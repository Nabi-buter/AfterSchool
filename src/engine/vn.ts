import { parse, test, type Cmd, type Program, type ChoiceOpt } from './script';
import { audio } from './audio';
import { spriteHTML, backgroundHTML } from '../art/assets';
import type { Time } from '../art/backgrounds';

// ───────────────────────── 설정 / 저장 ─────────────────────────
export interface Config {
  textSpeed: number; // 글자당 ms
  autoDelay: number; // ms
  bgm: number;
  sfx: number;
  skipUnread: boolean;
  showAffection: boolean; // 선택 후 호감도 변화 표시
}
const DEFAULT_CFG: Config = { textSpeed: 32, autoDelay: 1400, bgm: 0.6, sfx: 0.7, skipUnread: false, showAffection: false };

interface SpriteState { id: string; expr: string; pos: string }
export interface GameState {
  pc: number;
  vars: Record<string, number>;
  name: string;
  bg: { name: string; time: string };
  bgm: string;
  chars: SpriteState[];
  chapter: string;
}
interface SaveData { state: GameState; date: number; text: string; chapter: string; bg: { name: string; time: string } }
interface Global { endings: string[]; seen: number[]; chosen?: string[] }

const LS = {
  cfg: 'as_cfg',
  global: 'as_global',
  slot: (n: number | 'auto') => `as_save_${n}`,
};

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 저장 공간 부족 등은 무시 */
  }
}

// ───────────────────────── 등장인물 ─────────────────────────
export interface Speaker { name: string; color: string; sprite?: string }
export interface EndingInfo { id: string; title: string; hint: string }

export interface VNOptions {
  sources: string[];
  speakers: Record<string, Speaker>;
  endings: EndingInfo[];
  defaultName: string;
  title: string;
  subtitle: string;
}

const POS: Record<string, number> = { farleft: 16, left: 28, center: 50, right: 72, farright: 84 };
const TINT: Record<string, string> = {
  day: 'none',
  evening: 'sepia(.25) saturate(1.2) hue-rotate(-12deg) brightness(.95)',
  night: 'brightness(.55) saturate(.8) hue-rotate(15deg)',
  rain: 'saturate(.55) brightness(.85)',
  dark: 'brightness(.35)',
};
const CHAR_TINT: Record<string, string> = {
  day: 'none',
  evening: 'sepia(.18) saturate(1.1) brightness(.97)',
  night: 'brightness(.78) saturate(.85) hue-rotate(8deg)',
  rain: 'saturate(.8) brightness(.92)',
  dark: 'brightness(.6)',
};

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const h = (html: string) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class VN {
  prog: Program;
  opt: VNOptions;
  cfg: Config = load(LS.cfg, DEFAULT_CFG);
  global: Global = load(LS.global, { endings: [], seen: [] });
  seen = new Set<number>();
  st!: GameState;
  gen = 0; // 실행 세대 (불러오기/타이틀 시 증가해 이전 루프 중단)
  log: { who: string; text: string; color: string }[] = [];
  auto = false;
  skip = false;
  ctrl = false;
  uiHidden = false;
  inGame = false;
  modalOpen = 0;
  private advanceResolve: (() => void) | null = null;
  private typing: { finish: () => void } | null = null;
  private lastText = '';

  // DOM
  root: HTMLElement;
  stage!: HTMLElement;

  constructor(root: HTMLElement, opt: VNOptions) {
    this.root = root;
    this.opt = opt;
    this.prog = parse(opt.sources);
    this.global.seen.forEach((n) => this.seen.add(n));
    audio.setVolumes(this.cfg.bgm, this.cfg.sfx);
    this.build();
    this.bindInput();
    this.fit();
    window.addEventListener('resize', () => this.fit());
  }

  // ───────────────────────── DOM 구성 ─────────────────────────
  private build() {
    this.root.innerHTML = `
    <div id="stage">
      <div class="bg-layer"></div>
      <div class="chars"></div>
      <div class="weather"></div>
      <div class="flash"></div>
      <div class="textbox hidden">
        <div class="namebox"></div>
        <div class="text"></div>
        <div class="next">▼</div>
      </div>
      <div class="quick hidden">
        <button data-q="log">로그</button><button data-q="auto">자동</button><button data-q="skip">스킵</button>
        <button data-q="save">저장</button><button data-q="load">불러오기</button><button data-q="config">설정</button>
        <button data-q="hide">숨기기</button><button data-q="title">타이틀</button>
      </div>
      <div class="choices"></div>
      <div class="chapter-card"><div class="ch-title"></div><div class="ch-sub"></div></div>
      <div class="modal-root"></div>
      <div class="toast"></div>
    </div>`;
    this.stage = $('#stage', this.root);
    $('.quick', this.stage).addEventListener('click', (e) => {
      e.stopPropagation();
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      audio.sfx('click');
      const q = b.dataset.q;
      if (q === 'log') this.openLog();
      if (q === 'auto') this.setAuto(!this.auto);
      if (q === 'skip') this.setSkip(!this.skip);
      if (q === 'save') this.openSaveLoad('save');
      if (q === 'load') this.openSaveLoad('load');
      if (q === 'config') this.openConfig();
      if (q === 'hide') this.toggleUI(true);
      if (q === 'title') this.confirm('타이틀 화면으로 돌아갈까요?\n저장하지 않은 진행은 사라집니다.').then((ok) => ok && this.toTitle());
    });
  }

  fit() {
    const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    this.stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  }

  private bindInput() {
    this.stage.addEventListener('click', (e) => {
      audio.ensure();
      if (this.modalOpen || !this.inGame) return;
      if ((e.target as HTMLElement).closest('.choices button, .quick')) return;
      if (this.uiHidden) return this.toggleUI(false);
      if (this.skip) this.setSkip(false);
      this.advance();
    });
    this.stage.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.modalOpen || !this.inGame) return;
      this.toggleUI(!this.uiHidden);
    });
    this.stage.addEventListener('wheel', (e) => {
      if (this.modalOpen || !this.inGame) return;
      if (e.deltaY < 0) this.openLog();
      else this.advance();
    });
    window.addEventListener('keydown', (e) => {
      audio.ensure();
      if (e.key === 'Escape') {
        const top = this.stage.querySelector('.modal-root > .modal:last-child') as HTMLElement | null;
        if (top) top.dispatchEvent(new CustomEvent('close'));
        return;
      }
      if (this.modalOpen || !this.inGame) return;
      if (/^[1-9]$/.test(e.key)) {
        const btn = this.stage.querySelectorAll<HTMLButtonElement>('.choices button')[Number(e.key) - 1];
        if (btn) btn.click();
        return;
      }
      if (e.key === 'Control') {
        this.ctrl = true;
        this.kickSkip();
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (this.uiHidden) return this.toggleUI(false);
        this.advance();
      }
      if (e.key === 'h' || e.key === 'H') this.toggleUI(!this.uiHidden);
      if (e.key === 'a' || e.key === 'A') this.setAuto(!this.auto);
      if (e.key === 's' || e.key === 'S') this.setSkip(!this.skip);
      if (e.key === 'l' || e.key === 'L' || e.key === 'ArrowUp') this.openLog();
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Control') this.ctrl = false;
    });
    window.addEventListener('blur', () => (this.ctrl = false));
  }

  private toggleUI(hide: boolean) {
    this.uiHidden = hide;
    this.stage.classList.toggle('ui-hidden', hide);
  }

  private setAuto(on: boolean) {
    this.auto = on;
    if (on) this.skip = false;
    this.syncQuick();
    if (on && !this.typing) this.advance();
  }
  private setSkip(on: boolean) {
    this.skip = on;
    if (on) this.auto = false;
    this.syncQuick();
    if (on) this.kickSkip();
  }
  private kickSkip() {
    if (this.typing) this.typing.finish();
    else if (this.advanceResolve) this.advance();
  }
  private syncQuick() {
    $('[data-q=auto]', this.stage).classList.toggle('on', this.auto);
    $('[data-q=skip]', this.stage).classList.toggle('on', this.skip);
  }

  private advance() {
    if (this.typing) {
      this.typing.finish();
      return;
    }
    const r = this.advanceResolve;
    this.advanceResolve = null;
    r?.();
  }

  toast(msg: string) {
    const t = $('.toast', this.stage);
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout((t as unknown as { _t: number })._t);
    (t as unknown as { _t: number })._t = window.setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ───────────────────────── 게임 흐름 ─────────────────────────
  newGame(label = 'start') {
    this.st = {
      pc: this.prog.labels[label] ?? 0,
      vars: {},
      name: this.opt.defaultName,
      bg: { name: 'black', time: 'day' },
      bgm: '',
      chars: [],
      chapter: '',
    };
    this.log = [];
    void this.begin();
  }

  async loadState(s: GameState) {
    this.st = JSON.parse(JSON.stringify(s));
    this.log = [];
    await this.begin();
  }

  private async begin() {
    const g = ++this.gen;
    this.inGame = true;
    this.auto = this.skip = false;
    this.syncQuick();
    this.closeAllModals();
    this.stage.querySelector('.title-screen')?.remove();
    $('.choices', this.stage).innerHTML = '';
    $('.textbox', this.stage).classList.remove('hidden');
    $('.quick', this.stage).classList.remove('hidden');
    this.setText('', '');
    await this.applyVisuals(true);
    if (this.st.bgm) audio.playBgm(this.st.bgm);
    else audio.stopBgm();
    void this.loop(g);
  }

  private async applyVisuals(instant: boolean) {
    await this.setBg(this.st.bg.name, this.st.bg.time, instant);
    $('.chars', this.stage).innerHTML = '';
    for (const c of this.st.chars) await this.renderSprite(c, instant);
  }

  private alive(g: number) {
    return g === this.gen;
  }

  private async loop(g: number) {
    const { cmds, labels } = this.prog;
    while (this.alive(g)) {
      if (this.st.pc >= cmds.length) {
        this.toTitle();
        return;
      }
      const pc = this.st.pc;
      const c = cmds[pc];
      this.st.pc++;
      try {
        await this.exec(c, pc, g, labels);
      } catch (err) {
        console.error(err);
      }
    }
  }

  private async exec(c: Cmd, pc: number, g: number, labels: Record<string, number>) {
    const fast = this.isSkipping(pc);
    switch (c.t) {
      case 'say': {
        await this.say(c, pc, g);
        break;
      }
      case 'bg':
        this.st.bg = { name: c.name, time: c.time };
        await this.setBg(c.name, c.time, fast);
        break;
      case 'bgm':
        this.st.bgm = c.name === 'stop' ? '' : c.name;
        if (c.name === 'stop') audio.stopBgm();
        else audio.playBgm(c.name);
        break;
      case 'sfx':
        if (!fast) audio.sfx(c.name);
        break;
      case 'show': {
        const existing = this.st.chars.find((x) => x.id === c.id);
        const pos = c.pos ?? existing?.pos ?? 'center';
        if (existing) {
          const moved = existing.pos !== pos;
          existing.expr = c.expr;
          existing.pos = pos;
          await this.renderSprite(existing, fast, moved);
        } else {
          const s = { id: c.id, expr: c.expr, pos };
          this.st.chars.push(s);
          await this.renderSprite(s, fast);
          if (!fast) await sleep(180);
        }
        break;
      }
      case 'hide': {
        const ids = c.id === 'all' ? this.st.chars.map((x) => x.id) : [c.id];
        this.st.chars = this.st.chars.filter((x) => !ids.includes(x.id));
        for (const id of ids) {
          const el = this.stage.querySelector(`.sprite[data-id="${id}"]`) as HTMLElement | null;
          if (!el) continue;
          el.classList.add('leaving');
          setTimeout(() => el.remove(), fast ? 0 : 400);
        }
        if (!fast && ids.length) await sleep(250);
        break;
      }
      case 'chapter':
        this.st.chapter = c.title;
        this.autosave();
        await this.chapterCard(c.title, c.sub, fast);
        break;
      case 'jump':
        this.st.pc = labels[c.label];
        break;
      case 'set':
        this.st.vars[c.v] = c.n;
        break;
      case 'add':
        this.st.vars[c.v] = (this.st.vars[c.v] ?? 0) + c.n;
        break;
      case 'if':
        if (test(this.st.vars[c.v] ?? 0, c.op, c.n)) this.st.pc = labels[c.label];
        break;
      case 'choice': {
        this.autosave(pc);
        this.skip = false;
        this.auto = false;
        this.syncQuick();
        const opt = await this.choose(c.opts, g, pc);
        if (!this.alive(g) || !opt) return;
        for (const e of opt.effects) this.st.vars[e.v] = (this.st.vars[e.v] ?? 0) + e.n;
        if (this.cfg.showAffection) this.affectionPop(opt.effects);
        this.log.push({ who: '▷', text: opt.text, color: '#9fd0ff' });
        if (opt.target) this.st.pc = labels[opt.target];
        break;
      }
      case 'ending':
        await this.ending(c.id, c.title, g);
        break;
      case 'name': {
        const n = await this.askName();
        if (!this.alive(g)) return;
        this.st.name = n;
        break;
      }
      case 'wait':
        if (!fast) await sleep(c.ms);
        break;
      case 'fx':
        if (fast) break;
        if (c.kind === 'shake') {
          this.stage.classList.remove('shake');
          void this.stage.offsetWidth;
          this.stage.classList.add('shake');
        } else {
          const f = $('.flash', this.stage);
          f.classList.remove('go');
          void f.offsetWidth;
          f.classList.add('go');
        }
        break;
      case 'title':
        this.toTitle();
        break;
    }
  }

  private isSkipping(pc: number) {
    return (this.skip || this.ctrl) && (this.cfg.skipUnread || this.seen.has(pc));
  }

  // ───────────────────────── 대사 ─────────────────────────
  private resolveSpeaker(who?: string): { name: string; color: string; sprite?: string } | null {
    if (!who) return null;
    let id = who;
    let display: string | undefined;
    const eq = who.indexOf('=');
    if (eq >= 0) {
      id = who.slice(0, eq);
      display = who.slice(eq + 1);
    }
    const sp = this.opt.speakers[id];
    if (!sp) return { name: who, color: '#e8e2d6' };
    const name = id === 'me' ? this.st.name : sp.name;
    return { name: display ?? name, color: sp.color, sprite: sp.sprite };
  }

  /** {name}, 그리고 받침에 맞춘 조사 {name:이/가} {name:은/는} {name:을/를} {name:아/야} {name:과/와} */
  private fmt(s: string) {
    const n = this.st.name;
    const last = n.charCodeAt(n.length - 1);
    const hasBatchim = last >= 0xac00 && last <= 0xd7a3 ? (last - 0xac00) % 28 !== 0 : false;
    return s.replace(/\{name(?::([^/}]+)\/([^}]+))?\}/g, (_, a?: string, b?: string) => (a ? n + (hasBatchim ? a : b) : n));
  }

  private async say(c: Extract<Cmd, { t: 'say' }>, pc: number, g: number) {
    const sp = this.resolveSpeaker(c.who);
    // 표정 변경
    if (sp?.sprite && c.expr) {
      const s = this.st.chars.find((x) => x.id === sp.sprite);
      if (s && s.expr !== c.expr) {
        s.expr = c.expr;
        await this.renderSprite(s, false);
      }
    }
    // 말하는 사람 강조
    const speaking = sp?.sprite && this.st.chars.some((x) => x.id === sp.sprite) ? sp.sprite : null;
    this.stage.querySelectorAll<HTMLElement>('.sprite').forEach((el) => {
      el.classList.toggle('dim', !!speaking && el.dataset.id !== speaking);
    });

    const text = this.fmt(c.text);
    const isDialogue = !!sp;
    const shown = isDialogue ? `“${text}”` : text;
    this.log.push({ who: sp?.name ?? '', text: shown, color: sp?.color ?? '' });
    if (this.log.length > 300) this.log.shift();
    this.lastText = text;

    const skipping = this.isSkipping(pc);
    this.setText(sp?.name ?? '', '', sp?.color);
    $('.textbox', this.stage).classList.toggle('narration', !isDialogue);
    await this.typeText(shown, skipping);
    if (!this.alive(g)) return;
    this.markSeen(pc);

    // 대기
    await new Promise<void>((resolve) => {
      this.advanceResolve = resolve;
      if (this.isSkipping(pc) || ((this.skip || this.ctrl) && this.seen.has(pc))) {
        setTimeout(() => this.advanceResolve === resolve && this.advance(), 40);
      } else if (this.skip || this.ctrl) {
        // 읽지 않은 문장에서 스킵 멈춤
        if (this.skip) {
          this.skip = false;
          this.syncQuick();
          this.toast('읽지 않은 문장에서 스킵을 멈췄습니다');
        }
      } else if (this.auto) {
        const wait = this.cfg.autoDelay + text.length * 45;
        setTimeout(() => this.auto && this.advanceResolve === resolve && this.advance(), wait);
      }
    });
    if (!this.alive(g)) return;
    if (!this.skip && !this.ctrl) audio.sfx('click');
  }

  private markSeen(pc: number) {
    if (!this.seen.has(pc)) {
      this.seen.add(pc);
      this.global.seen = [...this.seen];
      this.saveGlobalSoon();
    }
  }
  private globalTimer = 0;
  private saveGlobalSoon() {
    clearTimeout(this.globalTimer);
    this.globalTimer = window.setTimeout(() => store(LS.global, this.global), 800);
  }

  private setText(name: string, text: string, color?: string) {
    const nb = $('.namebox', this.stage);
    nb.textContent = name;
    nb.style.display = name ? '' : 'none';
    nb.style.setProperty('--c', color ?? '#e8e2d6');
    $('.text', this.stage).textContent = text;
  }

  private typeText(text: string, instant: boolean): Promise<void> {
    const el = $('.text', this.stage);
    const next = $('.next', this.stage);
    next.classList.remove('show');
    if (instant || this.cfg.textSpeed <= 0) {
      el.textContent = text;
      next.classList.add('show');
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let i = 0;
      const chars = [...text];
      el.innerHTML = '';
      const done = () => {
        clearInterval(timer);
        this.typing = null;
        el.textContent = text;
        next.classList.add('show');
        resolve();
      };
      const timer = window.setInterval(() => {
        if (this.ctrl || this.skip) return done();
        i++;
        el.textContent = chars.slice(0, i).join('');
        if (i >= chars.length) done();
      }, this.cfg.textSpeed);
      this.typing = { finish: done };
    });
  }

  // ───────────────────────── 선택지 ─────────────────────────
  private choose(opts: ChoiceOpt[], g: number, pc: number): Promise<ChoiceOpt | null> {
    const box = $('.choices', this.stage);
    const avail = opts.filter((o) => !o.cond || test(this.st.vars[o.cond.v] ?? 0, o.cond.op, o.cond.n));
    return new Promise((resolve) => {
      box.innerHTML = '';
      const chosen = (this.global.chosen ??= []);
      avail.forEach((o, i) => {
        const key = `${pc}:${o.text}`;
        const picked = chosen.includes(key);
        const b = h(`<button style="--i:${i}" class="${picked ? 'picked' : ''}" ${picked ? 'title="전에 고른 선택지"' : ''}>${esc(this.fmt(o.text))}</button>`);
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          audio.sfx('select');
          box.innerHTML = '';
          if (!picked) {
            chosen.push(key);
            store(LS.global, this.global);
          }
          resolve(this.alive(g) ? o : null);
        });
        box.appendChild(b);
      });
    });
  }

  private affectionPop(effects: { v: string; n: number }[]) {
    const ups = effects.filter((e) => e.n > 0 && this.opt.speakers[e.v]?.sprite);
    if (!ups.length) return;
    audio.sfx('heart');
    ups.forEach((e, i) => {
      const sp = this.opt.speakers[e.v];
      const el = h(`<div class="heart-pop" style="--c:${sp.color};--i:${i}">♥ ${esc(sp.name)}${e.n > 1 ? ' ♥' : ''}</div>`);
      this.stage.appendChild(el);
      setTimeout(() => el.remove(), 2200);
    });
  }

  // ───────────────────────── 배경 / 스프라이트 ─────────────────────────
  private async setBg(name: string, time: string, instant: boolean) {
    const layer = $('.bg-layer', this.stage);
    const { html, image } = await backgroundHTML(name, time as Time);
    const el = h(`<div class="bg">${html}</div>`);
    el.style.filter = image ? TINT[time] ?? 'none' : 'none';
    if (!instant) el.classList.add('fade-in');
    layer.appendChild(el);
    const olds = [...layer.children].slice(0, -1);
    setTimeout(() => olds.forEach((o) => o.remove()), instant ? 0 : 900);
    // 날씨
    const w = $('.weather', this.stage);
    w.className = `weather ${time === 'rain' ? 'rain' : ''} ${name === 'gate' && time !== 'night' ? 'petals' : ''}`;
    // 캐릭터 색감
    $('.chars', this.stage).style.filter = CHAR_TINT[time] ?? 'none';
    if (!instant) await sleep(500);
  }

  private async renderSprite(s: SpriteState, instant: boolean, moved = false) {
    const chars = $('.chars', this.stage);
    let el = chars.querySelector(`.sprite[data-id="${s.id}"]`) as HTMLElement | null;
    const html = await spriteHTML(s.id, s.expr);
    const x = POS[s.pos] ?? 50;
    if (!el) {
      el = h(`<div class="sprite" data-id="${s.id}"><div class="sprite-inner">${html}</div></div>`);
      el.style.left = `${x}%`;
      if (!instant) el.classList.add('entering');
      chars.appendChild(el);
      if (!instant) {
        void el.offsetWidth;
        requestAnimationFrame(() => el!.classList.remove('entering'));
      }
      return;
    }
    el.classList.remove('leaving');
    if (moved) el.style.left = `${x}%`;
    const inner = h(`<div class="sprite-inner">${html}</div>`);
    const olds = [...el.querySelectorAll('.sprite-inner')];
    if (instant) {
      olds.forEach((o) => o.remove());
      el.appendChild(inner);
    } else {
      inner.classList.add('xfade');
      el.appendChild(inner);
      setTimeout(() => olds.forEach((o) => o.remove()), 220);
    }
  }

  private async chapterCard(title: string, sub: string, fast: boolean) {
    if (fast) return;
    const card = $('.chapter-card', this.stage);
    $('.ch-title', card).textContent = title;
    $('.ch-sub', card).textContent = sub;
    card.classList.add('show');
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, 2600);
      const skip = () => {
        clearTimeout(t);
        resolve();
      };
      card.addEventListener('click', skip, { once: true });
    });
    card.classList.remove('show');
    await sleep(500);
  }

  // ───────────────────────── 엔딩 ─────────────────────────
  private async ending(id: string, title: string, g: number) {
    const isNew = !this.global.endings.includes(id);
    if (isNew) {
      this.global.endings.push(id);
      store(LS.global, this.global);
    }
    this.inGame = false;
    $('.textbox', this.stage).classList.add('hidden');
    $('.quick', this.stage).classList.add('hidden');
    const info = this.opt.endings.find((e) => e.id === id);
    const idx = this.opt.endings.findIndex((e) => e.id === id) + 1;
    const scr = h(`<div class="ending-screen">
      <div class="end-label">ENDING ${String(idx).padStart(2, '0')}${isNew ? ' <span class="end-new">NEW</span>' : ''}</div>
      <div class="end-title">${esc(title || info?.title || '')}</div>
      <div class="end-sub">${this.global.endings.length} / ${this.opt.endings.length} 엔딩 달성</div>
      <div class="end-hint">화면을 누르면 타이틀로 돌아갑니다</div>
    </div>`);
    this.stage.appendChild(scr);
    requestAnimationFrame(() => scr.classList.add('show'));
    await sleep(1800);
    await new Promise<void>((r) => scr.addEventListener('click', () => r(), { once: true }));
    if (!this.alive(g)) return;
    scr.remove();
    this.toTitle();
  }

  // ───────────────────────── 타이틀 ─────────────────────────
  toTitle() {
    this.gen++;
    this.inGame = false;
    this.typing = null;
    this.advanceResolve = null;
    this.closeAllModals();
    this.stage.querySelector('.ending-screen')?.remove();
    $('.textbox', this.stage).classList.add('hidden');
    $('.quick', this.stage).classList.add('hidden');
    $('.choices', this.stage).innerHTML = '';
    $('.chars', this.stage).innerHTML = '';
    this.toggleUI(false);
    void this.setBg('gate', 'evening', true);
    audio.playBgm('title');
    this.stage.querySelector('.title-screen')?.remove();
    const hasSave = this.latestSave() !== null;
    const B = import.meta.env.BASE_URL;
    const scr = h(`<div class="title-screen">
      <div class="title-chars">
        <img src="${B}characters/seoyun/normal.webp" style="left:790px;height:900px;bottom:-280px;animation-delay:.3s" alt="">
        <img src="${B}characters/yuri/normal.webp" style="left:440px;height:900px;bottom:-270px" alt="">
        <img src="${B}characters/harin/normal.webp" style="left:600px;bottom:-330px;animation-delay:.15s" alt="">
      </div>
      <div class="logo">
        <div class="logo-sub">AFTER SCHOOL</div>
        <div class="logo-main">${esc(this.opt.title)}</div>
        <div class="logo-en">${esc(this.opt.subtitle)}</div>
      </div>
      <div class="menu">
        <button data-m="new">처음부터</button>
        <button data-m="continue" ${hasSave ? '' : 'disabled'}>이어하기</button>
        <button data-m="load">불러오기</button>
        <button data-m="gallery">엔딩 목록</button>
        <button data-m="config">설정</button>
      </div>
      <div class="title-foot">클릭 / Space 진행 · 우클릭 / H 숨기기 · Ctrl 스킵 · 휠 위로 로그</div>
    </div>`);
    scr.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.ensure();
      audio.playBgm('title');
      const b = (e.target as HTMLElement).closest('button');
      if (!b || b.hasAttribute('disabled')) return;
      audio.sfx('select');
      const m = b.dataset.m;
      if (m === 'new') {
        scr.classList.add('out');
        setTimeout(() => this.newGame(), 600);
      }
      if (m === 'continue') {
        const s = this.latestSave();
        if (s) void this.loadState(s.state);
      }
      if (m === 'load') this.openSaveLoad('load');
      if (m === 'gallery') this.openGallery();
      if (m === 'config') this.openConfig();
    });
    this.stage.appendChild(scr);
  }

  // ───────────────────────── 저장 ─────────────────────────
  private snapshot(pc?: number): SaveData {
    const state: GameState = JSON.parse(JSON.stringify(this.st));
    if (pc !== undefined) state.pc = pc;
    else state.pc = Math.max(0, this.st.pc - 1); // 현재 보고 있는 대사부터 다시
    return { state, date: Date.now(), text: this.lastText.slice(0, 60), chapter: this.st.chapter, bg: this.st.bg };
  }
  private autosave(pc?: number) {
    if (!this.inGame) return;
    store(LS.slot('auto'), this.snapshot(pc ?? this.st.pc - 1));
  }
  private readSlot(n: number | 'auto'): SaveData | null {
    try {
      const v = localStorage.getItem(LS.slot(n));
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  }
  latestSave(): SaveData | null {
    let best: SaveData | null = null;
    for (const n of ['auto', 1, 2, 3, 4, 5, 6, 7, 8, 9] as const) {
      const s = this.readSlot(n);
      if (s && (!best || s.date > best.date)) best = s;
    }
    return best;
  }

  // ───────────────────────── 모달 ─────────────────────────
  private modal(cls: string, inner: string, onClose?: () => void): HTMLElement {
    const m = h(`<div class="modal ${cls}"><div class="panel">${inner}</div></div>`);
    const close = () => {
      m.remove();
      this.modalOpen--;
      onClose?.();
    };
    m.addEventListener('close', close);
    m.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === m || (e.target as HTMLElement).closest('[data-close]')) {
        audio.sfx('click');
        close();
      }
    });
    m.addEventListener('wheel', (e) => e.stopPropagation());
    this.modalOpen++;
    $('.modal-root', this.stage).appendChild(m);
    return m;
  }
  private closeAllModals() {
    $('.modal-root', this.stage).innerHTML = '';
    this.modalOpen = 0;
  }

  confirm(msg: string): Promise<boolean> {
    return new Promise((res) => {
      let answered = false;
      const m = this.modal(
        'confirm',
        `<p>${esc(msg).replace(/\n/g, '<br>')}</p><div class="row"><button data-yes>예</button><button data-close>아니요</button></div>`,
        () => !answered && res(false),
      );
      $('[data-yes]', m).addEventListener('click', (e) => {
        e.stopPropagation();
        answered = true;
        m.dispatchEvent(new CustomEvent('close'));
        res(true);
      });
    });
  }

  private askName(): Promise<string> {
    return new Promise((res) => {
      const m = h(`<div class="modal name-input"><div class="panel"><h2>주인공의 이름</h2><p class="dim-text">성을 뺀 이름을 적어 주세요. (최대 6자)</p>
         <input maxlength="6" value="${esc(this.opt.defaultName)}" spellcheck="false"><div class="row"><button data-ok>결정</button></div></div></div>`);
      m.addEventListener('click', (e) => e.stopPropagation());
      this.modalOpen++;
      $('.modal-root', this.stage).appendChild(m);
      const input = $('input', m) as unknown as HTMLInputElement;
      setTimeout(() => input.focus(), 50);
      const ok = () => {
        const v = input.value.trim().replace(/[<>{}]/g, '') || this.opt.defaultName;
        m.remove();
        this.modalOpen--;
        res(v);
      };
      $('[data-ok]', m).addEventListener('click', (e) => {
        e.stopPropagation();
        audio.sfx('select');
        ok();
      });
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') ok();
      });
    });
  }

  openLog() {
    if (!this.inGame) return;
    const items = this.log
      .slice(-120)
      .map((l) => `<div class="log-item">${l.who ? `<div class="log-who" style="color:${l.color || '#e8e2d6'}">${esc(l.who)}</div>` : ''}<div class="log-text">${esc(l.text)}</div></div>`)
      .join('');
    const m = this.modal('log', `<h2>대사 기록</h2><div class="log-list">${items || '<p class="dim-text">아직 기록이 없습니다.</p>'}</div><button class="close-btn" data-close>닫기</button>`);
    const list = $('.log-list', m);
    requestAnimationFrame(() => (list.scrollTop = list.scrollHeight));
  }

  openSaveLoad(mode: 'save' | 'load') {
    const render = () => {
      const slots: (number | 'auto')[] = mode === 'load' ? ['auto', 1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
      return slots
        .map((n) => {
          const s = this.readSlot(n);
          const label = n === 'auto' ? '자동 저장' : `슬롯 ${n}`;
          if (!s) return `<button class="slot empty" data-slot="${n}" ${mode === 'load' ? 'disabled' : ''}><div class="slot-n">${label}</div><div class="slot-t">— 비어 있음 —</div></button>`;
          const d = new Date(s.date);
          const ds = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          return `<button class="slot" data-slot="${n}"><div class="slot-n">${label}<span>${ds}</span></div><div class="slot-c">${esc(s.chapter || '')}</div><div class="slot-t">${esc(s.text)}</div></button>`;
        })
        .join('');
    };
    const m = this.modal('saveload', `<h2>${mode === 'save' ? '저장하기' : '불러오기'}</h2><div class="slots">${render()}</div><button class="close-btn" data-close>닫기</button>`);
    $('.slots', m).addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest('.slot') as HTMLElement | null;
      if (!b || b.hasAttribute('disabled')) return;
      e.stopPropagation();
      const raw = b.dataset.slot!;
      const n = raw === 'auto' ? 'auto' : Number(raw);
      if (mode === 'save') {
        if (this.readSlot(n) && !(await this.confirm('이 슬롯에 덮어쓸까요?'))) return;
        store(LS.slot(n), this.snapshot());
        audio.sfx('shutter');
        $('.slots', m).innerHTML = render();
        this.toast('저장했습니다');
      } else {
        const s = this.readSlot(n);
        if (!s) return;
        if (this.inGame && !(await this.confirm('이 기록을 불러올까요?'))) return;
        audio.sfx('select');
        await this.loadState(s.state);
      }
    });
  }

  openConfig() {
    const c = this.cfg;
    const m = this.modal(
      'config',
      `<h2>설정</h2>
      <label>글자 속도 <input type="range" min="0" max="80" step="4" data-k="textSpeed" value="${80 - c.textSpeed}"></label>
      <label>자동 진행 대기 <input type="range" min="400" max="4000" step="200" data-k="autoDelay" value="${c.autoDelay}"></label>
      <label>배경음 <input type="range" min="0" max="1" step="0.05" data-k="bgm" value="${c.bgm}"></label>
      <label>효과음 <input type="range" min="0" max="1" step="0.05" data-k="sfx" value="${c.sfx}"></label>
      <label class="check"><input type="checkbox" data-k="skipUnread" ${c.skipUnread ? 'checked' : ''}> 읽지 않은 문장도 스킵</label>
      <label class="check"><input type="checkbox" data-k="showAffection" ${c.showAffection ? 'checked' : ''}> 선택 후 호감도 변화 표시</label>
      <label class="check"><input type="checkbox" data-k="fullscreen" ${document.fullscreenElement ? 'checked' : ''}> 전체 화면</label>
      <button class="close-btn" data-close>닫기</button>`,
      () => store(LS.cfg, this.cfg),
    );
    m.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const k = inp.dataset.k!;
        if (k === 'fullscreen') {
          if (inp.checked) void document.documentElement.requestFullscreen?.().catch(() => {});
          else if (document.fullscreenElement) void document.exitFullscreen();
          return;
        }
        if (k === 'skipUnread') c.skipUnread = inp.checked;
        else if (k === 'showAffection') c.showAffection = inp.checked;
        else if (k === 'textSpeed') c.textSpeed = 80 - Number(inp.value);
        else (c as unknown as Record<string, number>)[k] = Number(inp.value);
        audio.setVolumes(c.bgm, c.sfx);
      });
    });
  }

  openGallery() {
    const items = this.opt.endings
      .map((e, i) => {
        const got = this.global.endings.includes(e.id);
        return `<div class="end-item ${got ? 'got' : ''}"><div class="end-no">ENDING ${String(i + 1).padStart(2, '0')}</div><div class="end-name">${got ? esc(e.title) : '？？？'}</div><div class="end-h">${esc(e.hint)}</div></div>`;
      })
      .join('');
    this.modal('gallery', `<h2>엔딩 목록 <span class="dim-text">${this.global.endings.length} / ${this.opt.endings.length}</span></h2><div class="end-list">${items}</div><button class="close-btn" data-close>닫기</button>`);
  }
}
