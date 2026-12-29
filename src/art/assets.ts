/*
 * 그림 리소스 연결부.
 *  - 캐릭터:  public/characters/<id>/<표정>.webp|png
 *            표정 파일이 없으면 비슷한 표정(EXPR_ALIAS) → normal 순서로 대신 쓴다.
 *  - 배경:    public/bg/<이름>.jpg|png|webp       (없으면 임시 SVG, 시간대 색감은 CSS 필터로 입힘)
 */
import { renderBackground, type Time } from './backgrounds';

const BASE = import.meta.env.BASE_URL;
const probes = new Map<string, Promise<boolean>>();

function exists(url: string): Promise<boolean> {
  let p = probes.get(url);
  if (!p) {
    p = new Promise((res) => {
      const img = new Image();
      img.onload = () => res(true);
      img.onerror = () => res(false);
      img.src = url;
    });
    probes.set(url, p);
  }
  return p;
}

async function firstExisting(urls: string[]): Promise<string | null> {
  for (const u of urls) if (await exists(u)) return u;
  return null;
}

/** 스크립트의 표정 이름 → 실제 그림 파일 후보 */
const EXPR_ALIAS: Record<string, string[]> = {
  smile: ['normal'],
  happy: ['blush'],
  laugh: ['blush'],
  blush: ['shy'],
  shy: ['blush'],
  gentle: ['blush'],
  tearsmile: ['blush'],
  sad: ['dark'],
  cry: ['dark'],
  worried: ['dark'],
  serious: ['dark'],
  think: ['dark'],
  pout: ['shy', 'blush'],
  angry: ['normal'],
};

export async function spriteHTML(id: string, expr: string): Promise<string> {
  const names = [expr, ...(EXPR_ALIAS[expr] ?? []), 'normal'];
  const urls = names.flatMap((n) => [`${BASE}characters/${id}/${n}.webp`, `${BASE}characters/${id}/${n}.png`]);
  const url = await firstExisting(urls);
  return url ? `<img class="sprite-img" src="${url}" alt="" draggable="false">` : '';
}

export async function backgroundHTML(name: string, time: Time): Promise<{ html: string; image: boolean }> {
  const urls = [`${BASE}bg/${name}_${time}.jpg`, `${BASE}bg/${name}_${time}.png`, `${BASE}bg/${name}.jpg`, `${BASE}bg/${name}.png`, `${BASE}bg/${name}.webp`];
  const url = await firstExisting(urls);
  if (url) return { html: `<img class="bg-img" src="${url}" alt="">`, image: !url.includes(`_${time}.`) };
  return { html: renderBackground(name, time), image: false };
}

/** 캐릭터 그림 미리 불러오기 */
export function preloadCharacters(ids: string[]) {
  for (const id of ids) for (const n of ['normal', 'blush', 'shy', 'dark']) void exists(`${BASE}characters/${id}/${n}.webp`);
}
