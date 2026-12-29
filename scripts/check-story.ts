// 스토리 검증: 파싱, 화자 목록, 모든 선택 경로 시뮬레이션으로 엔딩 도달 여부 확인
import { readFileSync, readdirSync } from 'fs';
import { parse, test } from '../src/engine/script';

const dir = process.cwd() + '/src/story/';
const files = readdirSync(dir).filter((f) => f.endsWith('.txt')).sort();
const prog = parse(files.map((f) => readFileSync(dir + f, 'utf8')));
const speakers = new Map<string, number>();
let lines = 0;
for (const c of prog.cmds) if (c.t === 'say') { lines++; if (c.who) speakers.set(c.who, (speakers.get(c.who) ?? 0) + 1); }
console.log(`명령 ${prog.cmds.length}개, 대사/나레이션 ${lines}줄`);
console.log('화자:', [...speakers].map(([k, v]) => `${k}(${v})`).join(' '));

// 모든 선택 조합을 DFS로 탐색
const endings = new Map<string, number>();
let paths = 0;
const fri = { total: 0, unlocked: 0 };
function run(pc: number, vars: Record<string, number>, depth: number) {
  while (pc < prog.cmds.length) {
    const c = prog.cmds[pc++];
    if (c.t === 'jump') pc = prog.labels[c.label];
    else if (c.t === 'set') vars[c.v] = c.n;
    else if (c.t === 'add') vars[c.v] = (vars[c.v] ?? 0) + c.n;
    else if (c.t === 'if') { if (test(vars[c.v] ?? 0, c.op, c.n)) pc = prog.labels[c.label]; }
    else if (c.t === 'ending') { endings.set(c.id, (endings.get(c.id) ?? 0) + 1); paths++; return; }
    else if (c.t === 'choice') {
      if (c.opts.some((o) => o.target === 'true_route')) {
        fri.total++;
        if (vars.all3 === 1) fri.unlocked++;
      }
      for (const o of c.opts) {
        if (o.cond && !test(vars[o.cond.v] ?? 0, o.cond.op, o.cond.n)) continue;
        const v = { ...vars };
        for (const e of o.effects) v[e.v] = (v[e.v] ?? 0) + e.n;
        run(o.target ? prog.labels[o.target] : pc, v, depth + 1);
      }
      return;
    }
  }
  console.log('!! 엔딩 없이 스크립트 끝에 도달', vars);
}
run(prog.labels.start, {}, 0);
console.log(`경로 ${paths}개`);
console.log(`금요일 도달 ${fri.total}개 중 우정 루트 열림 ${fri.unlocked}개`);
for (const [k, v] of endings) console.log(`  ${k}: ${v}`);
