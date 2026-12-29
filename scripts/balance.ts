// 호감도 밸런스 분석: 금요일 시점 분포, 루트 진입률, 루트별 해피/우정 비율
import { readFileSync, readdirSync } from 'fs';
import { parse, test } from '../src/engine/script';

const dir = process.cwd() + '/src/story/';
const prog = parse(readdirSync(dir).filter((f) => f.endsWith('.txt')).sort().map((f) => readFileSync(dir + f, 'utf8')));
const H = ['harin', 'seoyun', 'yuri'];
const fridayPc = prog.cmds.findIndex((c) => c.t === 'choice' && c.opts.some((o) => o.target === 'fri_harin'));

type Vars = Record<string, number>;
// 1) 공통 루트: 금요일 선택지 직전까지 모든 경로의 변수
const fri: Vars[] = [];
function common(pc: number, v: Vars) {
  while (pc < prog.cmds.length) {
    if (pc === fridayPc) { fri.push(v); return; }
    const c = prog.cmds[pc++];
    if (c.t === 'jump') pc = prog.labels[c.label];
    else if (c.t === 'set') v[c.v] = c.n;
    else if (c.t === 'add') v[c.v] = (v[c.v] ?? 0) + c.n;
    else if (c.t === 'if') { if (test(v[c.v] ?? 0, c.op, c.n)) pc = prog.labels[c.label]; }
    else if (c.t === 'choice') {
      for (const o of c.opts) {
        if (o.cond && !test(v[o.cond.v] ?? 0, o.cond.op, o.cond.n)) continue;
        const n = { ...v };
        for (const e of o.effects) n[e.v] = (n[e.v] ?? 0) + e.n;
        common(o.target ? prog.labels[o.target] : pc, n);
      }
      return;
    }
  }
}
common(prog.labels.start, {});
console.log(`공통 루트 경로 ${fri.length}개`);
for (const h of H) {
  const hist = new Map<number, number>();
  for (const v of fri) hist.set(v[h] ?? 0, (hist.get(v[h] ?? 0) ?? 0) + 1);
  const keys = [...hist.keys()].sort((a, b) => a - b);
  const pct = (n: number) => ((n / fri.length) * 100).toFixed(1);
  const enter = fri.filter((v) => (v[h] ?? 0) >= 5).length;
  console.log(`${h.padEnd(7)} 최대 ${keys.at(-1)}  루트 진입 가능(≥5) ${pct(enter)}%  분포 ${keys.map((k) => `${k}:${pct(hist.get(k)!)}%`).join(' ')}`);
}
const all3 = fri.filter((v) => H.every((h) => (v[h] ?? 0) >= 4)).length;
console.log(`우정 루트 열림 ${((all3 / fri.length) * 100).toFixed(1)}%`);
const none = fri.filter((v) => H.every((h) => (v[h] ?? 0) < 5)).length;
console.log(`어느 루트도 못 들어감 ${((none / fri.length) * 100).toFixed(1)}%`);

// 2) 개별 루트: 진입 호감도별 해피 엔딩 비율
function ends(pc: number, v: Vars, out: Map<string, number>) {
  while (pc < prog.cmds.length) {
    const c = prog.cmds[pc++];
    if (c.t === 'jump') pc = prog.labels[c.label];
    else if (c.t === 'set') v[c.v] = c.n;
    else if (c.t === 'add') v[c.v] = (v[c.v] ?? 0) + c.n;
    else if (c.t === 'if') { if (test(v[c.v] ?? 0, c.op, c.n)) pc = prog.labels[c.label]; }
    else if (c.t === 'ending') { out.set(c.id, (out.get(c.id) ?? 0) + 1); return; }
    else if (c.t === 'choice') {
      for (const o of c.opts) {
        if (o.cond && !test(v[o.cond.v] ?? 0, o.cond.op, o.cond.n)) continue;
        const n = { ...v };
        for (const e of o.effects) n[e.v] = (n[e.v] ?? 0) + e.n;
        ends(o.target ? prog.labels[o.target] : pc, n, out);
      }
      return;
    }
  }
}
for (const h of H) {
  const row: string[] = [];
  for (let a = 5; a <= 9; a++) {
    const out = new Map<string, number>();
    ends(prog.labels[`${h}_route`], { [h]: a }, out);
    const tot = [...out.values()].reduce((x, y) => x + y, 0);
    row.push(`${a}→${(((out.get(h) ?? 0) / tot) * 100).toFixed(0)}%`);
  }
  console.log(`${h.padEnd(7)} 진입 호감도별 해피 엔딩 비율  ${row.join('  ')}`);
}
