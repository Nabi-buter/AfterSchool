# 방과 후, 노을이 지기 전에

구관 철거를 앞둔 봄, 마지막 남은 사진부 부원이 2주 안에 부원 두 명을 모아야 하는 이야기를 다룬 웹 미연시(비주얼 노벨)입니다.

- 공략 가능 캐릭터 3명: **윤하린**(소꿉친구·육상부), **한서윤**(학생회 부회장·선도부장), **차유리**(전학생·피아노)
- 엔딩 8개: 캐릭터별 해피 엔딩 3개, 우정 엔딩 3개, 숨겨진 단체 엔딩 1개, 노멀 엔딩 1개
- 대사·나레이션 약 1,480줄, 엔딩 8개, 선택지 경로 15만여 개
- 캐릭터 설정과 필요한 표정 목록: [docs/characters.md](docs/characters.md)

## 실행

```bash
npm install
```

```bash
npm run dev
```

| 명령 | 설명 |
| --- | --- |
| `npm run build` | 타입 검사 후 `dist/`에 빌드 |
| `npm run check` | 스토리 스크립트 파싱 검사 + 모든 선택 경로를 시뮬레이션해 엔딩 도달 여부 출력 |
| `npm run balance` | 호감도 밸런스 분석: 금요일 시점 호감도 분포, 루트 진입률, 진입 호감도별 해피 엔딩 비율 |
| `npm run sprites` | `art-src/original/`의 원본 그림으로 게임용 스탠딩 이미지 재생성 (Python, Pillow, NumPy, SciPy 필요) |

`main` 또는 작업 브랜치에 푸시하면 GitHub Actions가 GitHub Pages에 배포합니다(`.github/workflows/deploy.yml`).

## 조작

클릭·Space·Enter로 진행합니다. 선택지는 숫자 키 1~4로도 고를 수 있습니다. 우클릭이나 H로 UI를 숨기고, Ctrl(누르는 동안) 또는 S로 스킵, A로 자동 진행, 휠 위·L로 대사 기록을 엽니다.
전에 고른 적 있는 선택지에는 ✓ 표시가 붙습니다. 설정에서 「선택 후 호감도 변화 표시」를 켜면 선택 직후 오른쪽 위에 ♥가 뜹니다(기본은 꺼짐).
저장 슬롯 9개와 자동 저장(챕터 시작과 선택지마다)이 있고, 엔딩 달성 기록은 타이틀의 「엔딩 목록」에서 볼 수 있습니다.

## 구조

```
src/
  main.ts              게임 설정 (등장인물 이름·색, 엔딩 목록)
  engine/script.ts     스크립트 파서
  engine/vn.ts         실행기와 UI (대사, 선택지, 저장/불러오기, 로그, 설정, 타이틀)
  engine/audio.ts      WebAudio로 합성하는 BGM과 효과음 (음원 파일 없음)
  art/assets.ts        캐릭터·배경 그림 연결 (표정 대체 규칙 EXPR_ALIAS)
  art/backgrounds.ts   SVG 임시 배경
  story/*.txt          시나리오 (파일 이름 순서대로 이어 붙임)
art-src/
  original/            캐릭터 원본 그림
  characters.json      원본에서 머리·턱·얼굴 위치, 볼 위치 (배율·구도 맞춤용)
  process.py           배경 제거 → 머리 크기 통일 → 800x1200 구도로 자르기 → 표정 변형 생성
public/characters/<id>/<표정>.webp
```

## 그림 바꾸기 / 추가하기

**캐릭터**: `public/characters/<id>/<표정>.webp`(또는 `.png`)를 넣으면 바로 쓰입니다. 캔버스는 800×1200이고 머리 꼭대기가 y≈60, 정수리~턱이 약 250px인 구도입니다.
스크립트의 표정 이름(`smile`, `sad`, `shy` …)에 맞는 파일이 없으면 `assets.ts`의 `EXPR_ALIAS` 규칙에 따라 비슷한 표정(`blush`·`shy`·`dark`)을 거쳐 `normal`로 대체됩니다.
표정별 그림을 새로 그리면 같은 이름으로 넣기만 하면 됩니다(예: `harin/sad.webp`).

원본 전신 그림에서 다시 만들 때는 `art-src/original/<id>.jpg`를 바꾸고 `characters.json`의 좌표를 맞춘 다음 `npm run sprites`를 실행합니다.

**배경**: `public/bg/<이름>.jpg`(시간대별로 다르면 `<이름>_evening.jpg` 등)를 넣으면 SVG 임시 배경 대신 쓰입니다. 시간대 전용 이미지가 없으면 CSS 필터로 색감을 입힙니다.
배경 이름: `classroom` `hallway` `track` `stairwell` `rooftop` `annex` `clubroom` `darkroom` `musicroom` `council` `riverside` `street` `gate` `myroom` `festival` `hospital`

## 시나리오 문법

```
# label_name                 라벨
@bg classroom evening        배경 (day / evening / night / rain / dark)
@bgm daily                   BGM (title daily sunset sad piano rain tension love / stop)
@sfx chime                   효과음
@show harin smile left       캐릭터 표시 (left / center / right / farleft / farright)
@hide harin                  숨기기 (all 가능)
@chapter 월요일 | 부제        챕터 카드 (자동 저장)
@choice                      선택지 — 아래 줄에 * 로 나열
* 대사 -> 이동할라벨 | harin+1 yuri-1
@if harin >= 5 label         조건 분기
@set 변수 1  /  @add 변수 1
@ending id 엔딩 제목
@name                        주인공 이름 입력
harin.shy: 대사               화자.표정: 대사  (화자 id 또는 임의 이름, yuri=??? 처럼 표시 이름 덮어쓰기 가능)
그냥 쓴 줄은 나레이션        {name} = 주인공 이름, {name:이/가} 처럼 받침에 맞춘 조사
```

## 호감도 구조

- 공통 루트(월~목)에서 세 사람 각각 최대 8까지 오릅니다. 금요일에 찾아간 사람의 호감도가 5 이상이면 그 사람의 루트로, 모자라면 노멀 루트로 갑니다.
- 세 사람 모두 4 이상이면 금요일에 숨겨진 단체 루트 선택지가 열립니다.
- 개별 루트에서 선택지 네 개로 최대 +5. 호감도 10 이상이면 해피 엔딩, 아니면 우정 엔딩입니다.
- 공통 루트에서 찍은 사진·나눈 이야기(플래그)는 이후 루트의 암실 장면, 전시, 대사에 반영됩니다.
