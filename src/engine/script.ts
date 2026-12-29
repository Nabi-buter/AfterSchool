/*
 * 스크립트 DSL 파서
 *
 *  # label                     라벨
 *  // 주석
 *  @bg 이름 [day|evening|night|rain|dark]
 *  @bgm 이름 | stop
 *  @sfx 이름
 *  @show id 표정 [left|center|right|farleft|farright]
 *  @hide id | all
 *  @chapter 제목 | 부제
 *  @jump label
 *  @set var 값        @add var n
 *  @if var >= n label   (>=, <=, >, <, ==, !=)
 *  @choice                (다음 줄부터 '* 텍스트 -> label | harin+1 yuri-1')
 *  @ending id 제목
 *  @name                  (이름 입력)
 *  @wait ms   @shake   @flash   @title
 *  화자.표정: 대사        (화자: harin, seoyun, yuri, me, 또는 임의 이름)
 *  그 외 텍스트            나레이션
 */

export interface ChoiceOpt {
  text: string;
  target?: string;
  effects: { v: string; n: number }[];
  cond?: { v: string; op: string; n: number };
}

export type Cmd =
  | { t: 'say'; who?: string; expr?: string; text: string }
  | { t: 'bg'; name: string; time: string }
  | { t: 'bgm'; name: string }
  | { t: 'sfx'; name: string }
  | { t: 'show'; id: string; expr: string; pos?: string }
  | { t: 'hide'; id: string }
  | { t: 'chapter'; title: string; sub: string }
  | { t: 'jump'; label: string }
  | { t: 'set'; v: string; n: number }
  | { t: 'add'; v: string; n: number }
  | { t: 'if'; v: string; op: string; n: number; label: string }
  | { t: 'choice'; opts: ChoiceOpt[] }
  | { t: 'ending'; id: string; title: string }
  | { t: 'name' }
  | { t: 'wait'; ms: number }
  | { t: 'fx'; kind: 'shake' | 'flash' }
  | { t: 'title' };

export interface Program {
  cmds: Cmd[];
  labels: Record<string, number>;
}

const COND = /^(\w+)\s*(>=|<=|==|!=|>|<)\s*(-?\d+)$/;

export function parse(sources: string[]): Program {
  const cmds: Cmd[] = [];
  const labels: Record<string, number> = {};
  for (const src of sources) {
    const lines = src.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const line = raw.trim();
      if (!line || line.startsWith('//')) continue;
      const where = `line ${i + 1}: ${line}`;
      if (line.startsWith('# ')) {
        const name = line.slice(2).trim();
        if (labels[name] !== undefined) throw new Error(`중복 라벨 ${name}`);
        labels[name] = cmds.length;
        continue;
      }
      if (line.startsWith('@')) {
        const [cmd, ...args] = line.slice(1).split(/\s+/);
        const rest = line.slice(1 + cmd.length).trim();
        switch (cmd) {
          case 'bg': cmds.push({ t: 'bg', name: args[0], time: args[1] ?? 'day' }); break;
          case 'bgm': cmds.push({ t: 'bgm', name: args[0] }); break;
          case 'sfx': cmds.push({ t: 'sfx', name: args[0] }); break;
          case 'show': cmds.push({ t: 'show', id: args[0], expr: args[1] ?? 'normal', pos: args[2] }); break;
          case 'hide': cmds.push({ t: 'hide', id: args[0] ?? 'all' }); break;
          case 'chapter': {
            const [title, sub] = rest.split('|').map((s) => s.trim());
            cmds.push({ t: 'chapter', title, sub: sub ?? '' });
            break;
          }
          case 'jump': cmds.push({ t: 'jump', label: args[0] }); break;
          case 'set': cmds.push({ t: 'set', v: args[0], n: Number(args[1]) }); break;
          case 'add': cmds.push({ t: 'add', v: args[0], n: Number(args[1]) }); break;
          case 'if': {
            const label = args[args.length - 1];
            const m = COND.exec(args.slice(0, -1).join(' '));
            if (!m) throw new Error(`잘못된 @if (${where})`);
            cmds.push({ t: 'if', v: m[1], op: m[2], n: Number(m[3]), label });
            break;
          }
          case 'choice': {
            const opts: ChoiceOpt[] = [];
            while (i + 1 < lines.length && lines[i + 1].trim().startsWith('*')) {
              i++;
              opts.push(parseOpt(lines[i].trim().slice(1).trim()));
            }
            if (!opts.length) throw new Error(`빈 선택지 (${where})`);
            cmds.push({ t: 'choice', opts });
            break;
          }
          case 'ending': cmds.push({ t: 'ending', id: args[0], title: args.slice(1).join(' ') }); break;
          case 'name': cmds.push({ t: 'name' }); break;
          case 'wait': cmds.push({ t: 'wait', ms: Number(args[0] ?? 600) }); break;
          case 'shake': cmds.push({ t: 'fx', kind: 'shake' }); break;
          case 'flash': cmds.push({ t: 'fx', kind: 'flash' }); break;
          case 'title': cmds.push({ t: 'title' }); break;
          default: throw new Error(`알 수 없는 명령 @${cmd} (${where})`);
        }
        continue;
      }
      // 대사
      const m = /^([^:：.,!"“…(]{1,12}?)(?:\.(\w+))?\s*[:：]\s?(.*)$/.exec(line);
      if (m && !line.startsWith('(') && !line.startsWith('"') && !line.startsWith('“')) {
        cmds.push({ t: 'say', who: m[1], expr: m[2], text: m[3] });
      } else {
        cmds.push({ t: 'say', text: line });
      }
    }
  }
  // 라벨 검증
  for (const c of cmds) {
    const check = (l?: string) => {
      if (l && labels[l] === undefined) throw new Error(`없는 라벨: ${l}`);
    };
    if (c.t === 'jump' || c.t === 'if') check(c.label);
    if (c.t === 'choice') c.opts.forEach((o) => check(o.target));
  }
  return { cmds, labels };
}

function parseOpt(s: string): ChoiceOpt {
  let text = s;
  let target: string | undefined;
  const effects: { v: string; n: number }[] = [];
  let cond: ChoiceOpt['cond'];
  const bar = text.indexOf('|');
  if (bar >= 0) {
    for (const e of text.slice(bar + 1).trim().split(/\s+/)) {
      const m = /^(\w+)([+-]\d+)$/.exec(e);
      const c = /^\?(\w+)(>=|<=|==|!=|>|<)(-?\d+)$/.exec(e);
      if (m) effects.push({ v: m[1], n: Number(m[2]) });
      else if (c) cond = { v: c[1], op: c[2], n: Number(c[3]) };
    }
    text = text.slice(0, bar).trim();
  }
  const arrow = text.indexOf('->');
  if (arrow >= 0) {
    target = text.slice(arrow + 2).trim();
    text = text.slice(0, arrow).trim();
  }
  return { text, target, effects, cond };
}

export function test(a: number, op: string, b: number): boolean {
  switch (op) {
    case '>=': return a >= b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '<': return a < b;
    case '==': return a === b;
    case '!=': return a !== b;
  }
  return false;
}
