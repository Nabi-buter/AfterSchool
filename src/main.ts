import './styles/main.css';
import { VN } from './engine/vn';
import { preloadCharacters } from './art/assets';

// 파일 이름 순서대로 이어 붙인다 (00_common.txt, 10_harin.txt ...)
const ordered = Object.entries(import.meta.glob('./story/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, v]) => v);

preloadCharacters(['harin', 'seoyun', 'yuri', 'teacher']);

const vn = new VN(document.getElementById('app')!, {
  sources: ordered,
  title: '방과 후, 노을이 지기 전에',
  subtitle: 'BEFORE THE SUNSET FADES',
  defaultName: '도하',
  speakers: {
    me: { name: '', color: '#cfe3ff' },
    harin: { name: '하린', color: '#ffd77a', sprite: 'harin' },
    seoyun: { name: '서윤', color: '#ff9fc0', sprite: 'seoyun' },
    yuri: { name: '유리', color: '#e6c7a8', sprite: 'yuri' },
    teacher: { name: '오은숙 선생님', color: '#c9d2e0', sprite: 'teacher' },
    minjae: { name: '민재', color: '#a8e6c0' },
    taeo: { name: '태오 선배', color: '#d6c8ff' },
  },
  endings: [
    { id: 'harin', title: '다시, 출발선', hint: '하린 — 멈춰 선 자리에서' },
    { id: 'seoyun', title: '규칙 밖의 한 장', hint: '서윤 — 하고 싶은 일' },
    { id: 'yuri', title: '끝까지 치는 곡', hint: '유리 — 이 도시에 남는 이유' },
    { id: 'harin_friend', title: '나란히 걷는 길', hint: '하린 — 조금 모자랐던 마음' },
    { id: 'seoyun_friend', title: '부회장님의 서명', hint: '서윤 — 조금 모자랐던 마음' },
    { id: 'yuri_friend', title: '편지 한 장', hint: '유리 — 조금 모자랐던 마음' },
    { id: 'together', title: '방과 후의 사진부', hint: '세 사람 모두와 가까워졌을 때, 비 오는 금요일에' },
    { id: 'normal', title: '남겨진 오후', hint: '누구의 손도 잡지 않았을 때' },
  ],
});
vn.toTitle();
