/*
 * 배경: SVG로 그린 임시 배경. public/bg/<이름>.jpg (또는 .png/.webp) 가 있으면 그것을 대신 쓴다.
 * 1280x720 기준.
 */

export type Time = 'day' | 'evening' | 'night' | 'rain' | 'dark';

const SKY: Record<Time, [string, string, string]> = {
  day: ['#7fb6e8', '#b9dcf5', '#eaf5fb'],
  evening: ['#5a5a9c', '#f08a6a', '#ffd59a'],
  night: ['#0d1431', '#1d2b5a', '#3b4a7c'],
  rain: ['#7d8794', '#a2abb6', '#c3c9d0'],
  dark: ['#0a0a12', '#151520', '#1f1f2a'],
};

function sky(id: string, t: Time): string {
  const [a, b, c] = SKY[t];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".65" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
}

function clouds(t: Time, y = 120): string {
  if (t === 'night' || t === 'dark') {
    return Array.from({ length: 40 }, (_, i) => {
      const x = (i * 337) % 1280;
      const yy = (i * 151) % 300;
      return `<circle cx="${x}" cy="${yy}" r="${(i % 3) * 0.6 + 0.8}" fill="#fff" opacity="${0.4 + (i % 4) * 0.15}"/>`;
    }).join('') + `<circle cx="1020" cy="110" r="34" fill="#fff8dc" opacity=".9"/><circle cx="1020" cy="110" r="60" fill="#fff8dc" opacity=".12"/>`;
  }
  const col = t === 'evening' ? '#ffc6a8' : t === 'rain' ? '#9099a5' : '#ffffff';
  const op = t === 'rain' ? 0.9 : 0.75;
  const cl = (x: number, yy: number, s: number) =>
    `<g opacity="${op}" transform="translate(${x} ${yy}) scale(${s})"><ellipse cx="0" cy="0" rx="90" ry="26" fill="${col}"/><ellipse cx="-40" cy="-14" rx="50" ry="30" fill="${col}"/><ellipse cx="30" cy="-22" rx="60" ry="36" fill="${col}"/></g>`;
  return cl(200, y, 1.2) + cl(640, y - 40, 0.9) + cl(1050, y + 20, 1.4) + (t === 'rain' ? cl(420, y + 30, 2) + cl(900, y - 20, 2.2) : '');
}

function windowFrame(x: number, y: number, w: number, h: number, skyId: string, t: Time, frame = '#e9e2d6'): string {
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${skyId})"/>
    <g><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">${clouds(t)}
      <path d="M 0 560 L 120 520 L 200 540 L 330 500 L 470 530 L 600 490 L 760 520 L 900 480 L 1060 515 L 1280 470 L 1280 720 L 0 720 Z" fill="${t === 'night' ? '#141a33' : t === 'evening' ? '#6b4f6e' : '#8ea6b8'}" opacity=".7"/>
    </svg></g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${frame}" stroke-width="10"/>
    <line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="${frame}" stroke-width="8"/>
    <line x1="${x}" y1="${y + h * 0.38}" x2="${x + w}" y2="${y + h * 0.38}" stroke="${frame}" stroke-width="6"/>
  </g>`;
}

function light(t: Time): string {
  if (t === 'evening')
    return `<rect width="1280" height="720" fill="url(#sunbeam)" opacity=".55"/>`;
  if (t === 'day') return `<rect width="1280" height="720" fill="url(#sunbeam)" opacity=".25"/>`;
  return '';
}

const COMMON_DEFS = (t: Time) => `
  <linearGradient id="sunbeam" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${t === 'evening' ? '#ffb070' : '#fff6d8'}" stop-opacity=".8"/>
    <stop offset=".5" stop-color="${t === 'evening' ? '#ff9a6a' : '#fff6d8'}" stop-opacity=".15"/>
    <stop offset="1" stop-color="#000" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b08a62"/><stop offset="1" stop-color="#7a5a3c"/></linearGradient>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ede2"/><stop offset="1" stop-color="#ddd3c3"/></linearGradient>
  <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>`;

function desk(x: number, y: number, s = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-70" y="-8" width="140" height="16" rx="3" fill="#c9a375" stroke="#7a5a3c" stroke-width="2"/>
    <rect x="-62" y="8" width="8" height="90" fill="#6d6f78"/><rect x="54" y="8" width="8" height="90" fill="#6d6f78"/>
    <rect x="-60" y="10" width="120" height="30" fill="#8b8f99" opacity=".6"/>
  </g>`;
}

const SCENES: Record<string, (t: Time) => string> = {
  black: () => `<rect width="1280" height="720" fill="#07070b"/>`,
  white: () => `<rect width="1280" height="720" fill="#fbf8f2"/>`,

  classroom: (t) => `
    <rect width="1280" height="720" fill="url(#wall)"/>
    ${windowFrame(60, 70, 300, 360, 'sky', t)}${windowFrame(400, 70, 300, 360, 'sky', t)}${windowFrame(740, 70, 300, 360, 'sky', t)}
    <rect x="1080" y="60" width="200" height="420" fill="#6b8a6a" stroke="#4e5a46" stroke-width="10"/>
    <rect x="0" y="430" width="1280" height="30" fill="#cfc2ac"/>
    <rect x="0" y="460" width="1280" height="260" fill="url(#floor)"/>
    ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => desk(150 + c * 250 + (r % 2) * 30, 500 + r * 70, 0.8 + r * 0.15)).join('')).join('')}
    <path d="M 60 430 L 360 430 L 300 720 L -40 720 Z M 400 430 L 700 430 L 700 720 L 360 720 Z" fill="${t === 'evening' ? '#ffb27a' : '#fffbe8'}" opacity="${t === 'evening' ? 0.25 : 0.12}"/>`,

  hallway: (t) => `
    <rect width="1280" height="720" fill="url(#wall)"/>
    <path d="M 0 0 L 520 250 L 760 250 L 1280 0 Z" fill="#ece5d8"/>
    <path d="M 0 720 L 520 420 L 760 420 L 1280 720 Z" fill="#c6b69c"/>
    <path d="M 0 720 L 520 420 L 760 420 L 1280 720" fill="none" stroke="#a89880" stroke-width="2"/>
    <rect x="520" y="250" width="240" height="170" fill="url(#sky)"/>
    ${[0, 1, 2].map((i) => `<path d="M ${30 + i * 160} ${40 + i * 70} L ${150 + i * 120} ${95 + i * 52} L ${150 + i * 120} ${300 + i * 30} L ${30 + i * 160} ${300 + i * 45} Z" fill="url(#sky)" stroke="#e6dfd2" stroke-width="8"/>`).join('')}
    ${[0, 1, 2].map((i) => `<path d="M ${1250 - i * 160} ${40 + i * 70} L ${1130 - i * 120} ${95 + i * 52} L ${1130 - i * 120} ${420 - i * 10} L ${1250 - i * 160} ${470 + i * 10} Z" fill="#9b8a72" stroke="#7a6a54" stroke-width="4"/>`).join('')}
    <path d="M 0 0 L 520 250 M 1280 0 L 760 250" stroke="#d8cfbf" stroke-width="3"/>`,

  stairwell: (t) => `
    <rect width="1280" height="720" fill="#e3dccf"/>
    ${Array.from({ length: 9 }, (_, i) => `<rect x="${200 + i * 60}" y="${620 - i * 52}" width="${900 - i * 60}" height="52" fill="${i % 2 ? '#bfb4a2' : '#cfc5b3'}" stroke="#a39882" stroke-width="2"/>`).join('')}
    <rect x="80" y="80" width="220" height="300" fill="url(#sky)" stroke="#d2c9b8" stroke-width="10"/>
    <path d="M 260 640 L 760 170" stroke="#7d7a86" stroke-width="10"/>
    ${Array.from({ length: 10 }, (_, i) => `<line x1="${290 + i * 50}" y1="${612 - i * 47}" x2="${290 + i * 50}" y2="${680 - i * 47}" stroke="#7d7a86" stroke-width="5"/>`).join('')}`,

  rooftop: (t) => `
    <rect width="1280" height="720" fill="url(#sky)"/>${clouds(t, 160)}
    <path d="M 0 520 L 200 500 L 380 515 L 560 490 L 820 505 L 1000 480 L 1280 500 L 1280 560 L 0 560 Z" fill="${t === 'evening' ? '#7d5a72' : t === 'night' ? '#1a2142' : '#9db4c4'}"/>
    <rect x="0" y="540" width="1280" height="180" fill="#a7a39a"/>
    <rect x="0" y="540" width="1280" height="12" fill="#8d897f"/>
    ${Array.from({ length: 33 }, (_, i) => `<line x1="${i * 40}" y1="300" x2="${i * 40}" y2="560" stroke="#5f6a6a" stroke-width="3"/>`).join('')}
    <path d="M 0 300 L 1280 300" stroke="#5f6a6a" stroke-width="6"/>
    <g stroke="#5f6a6a" stroke-width="1.2" opacity=".55">${Array.from({ length: 64 }, (_, i) => `<line x1="${i * 20 - 300}" y1="300" x2="${i * 20 - 40}" y2="560"/><line x1="${i * 20}" y1="300" x2="${i * 20 - 260}" y2="560"/>`).join('')}</g>`,

  track: (t) => `
    <rect width="1280" height="720" fill="url(#sky)"/>${clouds(t, 90)}
    <path d="M 0 250 L 1280 230 L 1280 330 L 0 350 Z" fill="#8a8f9c"/>
    ${Array.from({ length: 6 }, (_, r) => `<path d="M 0 ${262 + r * 15} L 1280 ${242 + r * 15}" stroke="#6d7280" stroke-width="3"/>`).join('')}
    ${Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 37) % 1280}" cy="${270 + ((i * 53) % 70)}" r="5" fill="hsl(${(i * 47) % 360} 45% 60%)" opacity=".8"/>`).join('')}
    <path d="M 0 350 L 1280 330 L 1280 720 L 0 720 Z" fill="#c0573f"/>
    ${Array.from({ length: 8 }, (_, i) => `<path d="M 0 ${380 + i * 48 + i * i * 3} L 1280 ${358 + i * 50 + i * i * 3}" stroke="#f4ece4" stroke-width="${2 + i * 0.6}" opacity=".9"/>`).join('')}
    <path d="M 900 340 L 1000 720" stroke="#f4ece4" stroke-width="6"/>
    <rect x="1040" y="150" width="200" height="90" fill="#2a2d36" stroke="#555" stroke-width="4"/><text x="1140" y="205" text-anchor="middle" font-size="30" fill="#ffd36a" font-weight="700">400M</text>`,

  annex: (t) => `
    <rect width="1280" height="720" fill="url(#sky)"/>${clouds(t, 110)}
    <rect x="160" y="170" width="960" height="430" fill="#c9b9a0" stroke="#8a7860" stroke-width="4"/>
    <path d="M 140 170 L 1140 170 L 1100 130 L 180 130 Z" fill="#7d6b56"/>
    ${[0, 1].map((r) => Array.from({ length: 8 }, (_, c) => `<rect x="${200 + c * 115}" y="${210 + r * 170}" width="80" height="110" fill="${t === 'night' ? '#2b3150' : '#5f7184'}" stroke="#efe6d6" stroke-width="6" opacity=".95"/>`).join('')).join('')}
    <path d="M 160 170 L 400 600 M 900 170 L 1120 420" stroke="#6e8a4f" stroke-width="3" opacity=".5"/>
    ${Array.from({ length: 30 }, (_, i) => `<circle cx="${160 + ((i * 97) % 960)}" cy="${180 + ((i * 53) % 420)}" r="${10 + (i % 4) * 5}" fill="#6e8f52" opacity=".35"/>`).join('')}
    <rect x="590" y="470" width="100" height="130" fill="#4c3e30"/>
    <rect x="0" y="600" width="1280" height="120" fill="#8f9a78"/>
    <path d="M 0 600 L 1280 600" stroke="#6f7a5a" stroke-width="4"/>
    <rect x="980" y="520" width="190" height="90" fill="#f4efe4" stroke="#b33" stroke-width="4"/><text x="1075" y="560" font-size="22" text-anchor="middle" fill="#b33" font-weight="700">철거 예정</text><text x="1075" y="590" font-size="16" text-anchor="middle" fill="#555">5월 넷째 주</text>`,

  clubroom: (t) => `
    <rect width="1280" height="720" fill="#e6dccb"/>
    ${windowFrame(820, 80, 380, 330, 'sky', t, '#d8ceb9')}
    <rect x="60" y="90" width="660" height="320" fill="#b89b78" stroke="#7a6248" stroke-width="6"/>
    ${Array.from({ length: 14 }, (_, i) => {
      const x = 90 + (i % 7) * 90;
      const y = 115 + Math.floor(i / 7) * 145;
      const hue = (i * 47) % 360;
      return `<g transform="rotate(${((i * 7) % 9) - 4} ${x + 35} ${y + 50})"><rect x="${x}" y="${y}" width="72" height="100" fill="#fff"/><rect x="${x + 6}" y="${y + 6}" width="60" height="72" fill="hsl(${hue} 30% 60%)"/><circle cx="${x + 36}" cy="${y + 2}" r="5" fill="#c33"/></g>`;
    }).join('')}
    <rect x="0" y="430" width="1280" height="290" fill="url(#floor)"/>
    <rect x="180" y="470" width="620" height="40" fill="#9a7a58" stroke="#5f4a34" stroke-width="3"/>
    <rect x="200" y="510" width="16" height="160" fill="#5f4a34"/><rect x="764" y="510" width="16" height="160" fill="#5f4a34"/>
    <rect x="300" y="430" width="110" height="40" fill="#333" rx="6"/><circle cx="355" cy="450" r="16" fill="#555" stroke="#222" stroke-width="3"/>
    <rect x="980" y="430" width="220" height="250" fill="#7d6a58" stroke="#4f4234" stroke-width="4"/>
    ${[0, 1, 2].map((i) => `<rect x="995" y="${445 + i * 78}" width="190" height="66" fill="#6b5a4a"/>`).join('')}`,

  darkroom: () => `
    <rect width="1280" height="720" fill="#1a0606"/>
    <circle cx="640" cy="80" r="40" fill="#ff2a2a"/><circle cx="640" cy="80" r="260" fill="#ff1a1a" opacity=".18"/>
    <rect x="0" y="430" width="1280" height="290" fill="#2a0c0c"/>
    ${[0, 1, 2].map((i) => `<rect x="${300 + i * 240}" y="450" width="200" height="60" rx="6" fill="#3a1212" stroke="#5a1c1c" stroke-width="3"/>`).join('')}
    <line x1="100" y1="200" x2="1180" y2="200" stroke="#4a1818" stroke-width="3"/>
    ${Array.from({ length: 7 }, (_, i) => `<rect x="${170 + i * 150}" y="205" width="80" height="110" fill="#3d1414" stroke="#6a2626" stroke-width="2"/><rect x="${200 + i * 150}" y="198" width="20" height="12" fill="#7a2c2c"/>`).join('')}`,

  musicroom: (t) => `
    <rect width="1280" height="720" fill="#e9e0d0"/>
    ${windowFrame(70, 70, 360, 380, 'sky', t)}${windowFrame(470, 70, 360, 380, 'sky', t)}
    <path d="M 60 60 C 120 200, 40 330, 70 460 L 20 460 L 20 50 Z" fill="#9a3b3b" opacity=".85"/>
    <path d="M 840 60 C 780 200, 860 330, 830 460 L 880 460 L 880 50 Z" fill="#9a3b3b" opacity=".85"/>
    <rect x="0" y="450" width="1280" height="270" fill="url(#floor)"/>
    <g transform="translate(900 250)">
      <rect x="0" y="0" width="330" height="300" rx="8" fill="#2a1f1c" stroke="#120d0c" stroke-width="4"/>
      <rect x="10" y="190" width="310" height="22" fill="#f5f0e6"/>
      ${Array.from({ length: 15 }, (_, i) => `<line x1="${10 + i * 20.6}" y1="190" x2="${10 + i * 20.6}" y2="212" stroke="#999" stroke-width="1"/>`).join('')}
      ${Array.from({ length: 10 }, (_, i) => `<rect x="${22 + i * 30}" y="190" width="11" height="13" fill="#111"/>`).join('')}
      <rect x="80" y="40" width="170" height="70" fill="#f8f4ea" opacity=".9"/>
      <rect x="20" y="300" width="20" height="60" fill="#120d0c"/><rect x="290" y="300" width="20" height="60" fill="#120d0c"/>
    </g>
    <rect x="980" y="560" width="160" height="30" fill="#3a2b25"/>
    <rect x="900" y="100" width="300" height="120" fill="#4b5e48" stroke="#5f4a34" stroke-width="6"/>
    ${[0, 1, 2, 3, 4].map((i) => `<line x1="915" y1="${125 + i * 18}" x2="1185" y2="${125 + i * 18}" stroke="#e8e8e8" stroke-width="1.4" opacity=".6"/>`).join('')}`,

  council: (t) => `
    <rect width="1280" height="720" fill="#efe9de"/>
    ${windowFrame(60, 70, 420, 360, 'sky', t)}
    <rect x="540" y="80" width="680" height="330" fill="#7a5c3e" stroke="#4f3a26" stroke-width="6"/>
    ${Array.from({ length: 4 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${560 + c * 72}" y="${96 + r * 78}" width="${20 + ((c * 7 + r) % 4) * 8}" height="64" fill="hsl(${(c * 40 + r * 70) % 360} 25% 45%)"/><rect x="${592 + c * 72}" y="${100 + r * 78}" width="22" height="60" fill="hsl(${(c * 90 + r * 30) % 360} 20% 55%)"/>`).join('')).join('')}
    <rect x="0" y="430" width="1280" height="290" fill="#a8977f"/>
    <rect x="160" y="480" width="960" height="60" fill="#5e4632" stroke="#3a2a1c" stroke-width="4"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${260 + i * 200}" y="455" width="110" height="30" fill="#f8f6f0" transform="rotate(${i * 3 - 4} ${315 + i * 200} 470)"/>`).join('')}
    <rect x="200" y="540" width="20" height="180" fill="#3a2a1c"/><rect x="1060" y="540" width="20" height="180" fill="#3a2a1c"/>`,

  riverside: (t) => `
    <rect width="1280" height="720" fill="url(#sky)"/>${clouds(t, 130)}
    <path d="M 0 380 L 1280 360 L 1280 420 L 0 440 Z" fill="${t === 'evening' ? '#6a5276' : t === 'night' ? '#1b2346' : '#7f9bb0'}"/>
    <path d="M 0 440 L 1280 420 L 1280 560 L 0 600 Z" fill="${t === 'evening' ? '#f4a07a' : t === 'night' ? '#26335f' : '#89b7d6'}"/>
    <path d="M 0 470 L 1280 450" stroke="#fff" stroke-width="2" opacity=".35"/><path d="M 100 520 L 900 500" stroke="#fff" stroke-width="2" opacity=".3"/>
    <g fill="none" stroke="${t === 'night' ? '#3a4366' : '#6c6f7a'}" stroke-width="12"><path d="M 760 360 L 1280 330"/>${[0, 1, 2, 3].map((i) => `<path d="M ${800 + i * 130} 357 L ${800 + i * 130} 440"/>`).join('')}</g>
    <path d="M 0 600 L 1280 560 L 1280 720 L 0 720 Z" fill="${t === 'evening' ? '#7d8a4e' : t === 'night' ? '#1f2c22' : '#8fb070'}"/>
    <path d="M 0 640 L 1280 600 L 1280 640 L 0 690 Z" fill="${t === 'night' ? '#3d3a35' : '#c9b99a'}"/>
    ${Array.from({ length: 50 }, (_, i) => `<path d="M ${i * 27} ${700 - (i % 5) * 4} l 4 -24 l 4 24" fill="${t === 'night' ? '#1a2a1c' : '#6a8a4a'}"/>`).join('')}`,

  street: (t) => `
    <rect width="1280" height="720" fill="url(#sky)"/>${clouds(t, 90)}
    ${[0, 1, 2, 3, 4].map((i) => {
      const x = i * 280 - 40;
      const h = 220 + ((i * 53) % 90);
      return `<rect x="${x}" y="${520 - h}" width="250" height="${h}" fill="hsl(${(i * 37) % 360} 15% ${t === 'night' ? 22 : 72}%)" stroke="#5a5a64" stroke-width="2"/>
        <path d="M ${x - 10} ${520 - h} L ${x + 125} ${470 - h} L ${x + 260} ${520 - h} Z" fill="hsl(${(i * 61) % 360} 25% ${t === 'night' ? 18 : 45}%)"/>
        ${[0, 1].map((w) => `<rect x="${x + 40 + w * 110}" y="${560 - h}" width="60" height="70" fill="${t === 'night' ? '#ffd98a' : '#9ab0c0'}" opacity="${t === 'night' ? 0.9 : 0.8}"/>`).join('')}`;
    }).join('')}
    <rect x="0" y="520" width="1280" height="200" fill="${t === 'night' ? '#2a2c36' : '#8e8c88'}"/>
    <rect x="0" y="520" width="1280" height="16" fill="#b5b0a6"/>
    <line x1="0" y1="640" x2="1280" y2="640" stroke="#eee" stroke-width="4" stroke-dasharray="40 30" opacity=".6"/>
    <rect x="1040" y="230" width="10" height="290" fill="#55565e"/><path d="M 1045 235 L 1000 230" stroke="#55565e" stroke-width="8"/>
    ${t === 'night' ? '<circle cx="995" cy="236" r="70" fill="#ffe7a8" opacity=".25"/><circle cx="995" cy="236" r="12" fill="#fff4cc"/>' : ''}
    <path d="M 0 200 C 300 230, 700 180, 1280 220" stroke="#333" stroke-width="2" fill="none" opacity=".6"/>`,

  gate: (t) => `
    <rect width="1280" height="720" fill="url(#sky)"/>${clouds(t, 100)}
    <rect x="300" y="180" width="680" height="300" fill="#ddd3c2" stroke="#9a8e7a" stroke-width="3"/>
    ${Array.from({ length: 3 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${330 + c * 72}" y="${205 + r * 85}" width="50" height="60" fill="#7d93a8" stroke="#f2ede4" stroke-width="4"/>`).join('')).join('')}
    <rect x="590" y="140" width="100" height="60" fill="#ddd3c2" stroke="#9a8e7a" stroke-width="3"/><circle cx="640" cy="170" r="20" fill="#fff" stroke="#777" stroke-width="3"/>
    <rect x="0" y="480" width="1280" height="240" fill="#b7ab95"/>
    <rect x="120" y="300" width="60" height="300" fill="#8a7e70"/><rect x="1100" y="300" width="60" height="300" fill="#8a7e70"/>
    <rect x="186" y="380" width="120" height="44" fill="#4b4b4b"/><text x="246" y="410" text-anchor="middle" fill="#e8d9a0" font-size="22" font-weight="700">서하고</text>
    ${[80, 1200].map((x) => `<rect x="${x - 10}" y="300" width="20" height="300" fill="#5a4636"/>${Array.from({ length: 14 }, (_, i) => `<circle cx="${x + Math.cos(i) * 110}" cy="${220 + Math.sin(i * 1.7) * 90}" r="${50 + (i % 3) * 14}" fill="#f6c6d4" opacity=".85"/>`).join('')}`).join('')}`,

  myroom: (t) => `
    <rect width="1280" height="720" fill="#dfe0e8"/>
    ${windowFrame(760, 90, 380, 300, 'sky', t, '#f1f1f4')}
    <path d="M 730 80 C 780 200, 720 300, 750 410 L 700 410 L 700 70 Z" fill="#7b95b8"/>
    <rect x="0" y="470" width="1280" height="250" fill="#b9a690"/>
    <rect x="80" y="420" width="560" height="190" rx="10" fill="#f4f1ea" stroke="#a59c8e" stroke-width="3"/>
    <rect x="80" y="380" width="160" height="70" rx="18" fill="#fff"/>
    <rect x="260" y="440" width="380" height="80" fill="#7b95b8" opacity=".8"/>
    <rect x="900" y="430" width="300" height="30" fill="#8a6a4c"/><rect x="920" y="460" width="14" height="200" fill="#6a4f38"/><rect x="1166" y="460" width="14" height="200" fill="#6a4f38"/>
    <rect x="980" y="400" width="80" height="34" rx="6" fill="#333"/><circle cx="1020" cy="417" r="12" fill="#555"/>
    <rect x="100" y="100" width="260" height="190" fill="#c7b9a5" stroke="#8a7a64" stroke-width="4"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${118 + (i % 2) * 120}" y="${115 + Math.floor(i / 2) * 85}" width="100" height="72" fill="hsl(${i * 80} 25% 60%)" stroke="#fff" stroke-width="5"/>`).join('')}
    ${t === 'night' ? '<rect width="1280" height="720" fill="#0b1030" opacity=".35"/><circle cx="1020" cy="300" r="140" fill="#ffd9a0" opacity=".12"/>' : ''}`,

  yuriroom: (t) => `
    <rect width="1280" height="720" fill="#e9e7ea"/>
    ${windowFrame(820, 80, 360, 320, 'sky', t, '#fafafa')}
    <rect x="0" y="460" width="1280" height="260" fill="#cbbfae"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${60 + (i % 3) * 170}" y="${380 - Math.floor(i / 3) * 110}" width="150" height="${110}" fill="#c9a87a" stroke="#8a6c48" stroke-width="3"/><line x1="${60 + (i % 3) * 170}" y1="${435 - Math.floor(i / 3) * 110}" x2="${210 + (i % 3) * 170}" y2="${435 - Math.floor(i / 3) * 110}" stroke="#b08e60" stroke-width="6"/>`).join('')}
    <rect x="620" y="420" width="140" height="160" fill="#2a2a30"/><rect x="630" y="430" width="120" height="16" fill="#eee"/>
    <rect x="900" y="480" width="280" height="140" rx="8" fill="#fff" stroke="#bbb" stroke-width="3"/>`,

  festival: (t) => `
    <rect width="1280" height="720" fill="url(#wall)"/>
    ${windowFrame(60, 70, 300, 300, 'sky', t)}
    ${Array.from({ length: 16 }, (_, i) => `<path d="M ${i * 80} 30 L ${i * 80 + 40} 80 L ${i * 80 + 80} 30" fill="hsl(${(i * 53) % 360} 70% 70%)"/>`).join('')}
    <path d="M 0 30 C 320 60, 960 60, 1280 30" stroke="#888" stroke-width="2" fill="none"/>
    <rect x="420" y="120" width="800" height="300" fill="#f7f2e8" stroke="#bba98e" stroke-width="4"/>
    ${Array.from({ length: 10 }, (_, i) => `<rect x="${450 + (i % 5) * 152}" y="${140 + Math.floor(i / 5) * 140}" width="120" height="${110}" fill="#fff" stroke="#333" stroke-width="2"/><rect x="${458 + (i % 5) * 152}" y="${148 + Math.floor(i / 5) * 140}" width="104" height="80" fill="hsl(${(i * 67) % 360} 30% 62%)"/>`).join('')}
    <text x="820" y="410" font-size="24" text-anchor="middle" fill="#6a5a44" font-weight="700">사진부 전시 — 구관 마지막 날</text>
    <rect x="0" y="440" width="1280" height="280" fill="url(#floor)"/>`,

  cafe: (t) => `
    <rect width="1280" height="720" fill="#efe2cf"/>
    ${windowFrame(80, 80, 520, 340, 'sky', t, '#6b4a32')}
    ${[0, 1, 2].map((i) => `<path d="M ${760 + i * 160} 0 L ${760 + i * 160} 140" stroke="#333" stroke-width="2"/><path d="M ${730 + i * 160} 140 L ${790 + i * 160} 140 L ${775 + i * 160} 110 L ${745 + i * 160} 110 Z" fill="#d9a45a"/><circle cx="${760 + i * 160}" cy="150" r="30" fill="#ffd98a" opacity=".3"/>`).join('')}
    <rect x="0" y="440" width="1280" height="280" fill="#8a6446"/>
    <rect x="700" y="260" width="500" height="200" fill="#6b4a32"/>
    ${Array.from({ length: 8 }, (_, i) => `<rect x="${720 + i * 60}" y="${290 - (i % 3) * 8}" width="40" height="${60 + (i % 3) * 8}" fill="hsl(${i * 45} 30% 55%)"/>`).join('')}
    <ellipse cx="400" cy="560" rx="220" ry="40" fill="#5a3c26"/>`,

  hospital: (t) => `
    <rect width="1280" height="720" fill="#eef3f4"/>
    ${windowFrame(760, 80, 420, 320, 'sky', t, '#ffffff')}
    <rect x="0" y="460" width="1280" height="260" fill="#cfd9da"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${60 + i * 130}" y="420" width="110" height="70" rx="10" fill="#6f9fb0"/><rect x="${70 + i * 130}" y="490" width="10" height="60" fill="#888"/>`).join('')}
    <rect x="80" y="120" width="420" height="140" fill="#fff" stroke="#bcd" stroke-width="3"/><text x="290" y="200" text-anchor="middle" font-size="30" fill="#5a8a9a" font-weight="700">재활의학과</text>`,
};

export function renderBackground(name: string, time: Time): string {
  const scene = SCENES[name] ?? SCENES.black;
  return `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>${sky('sky', time)}${COMMON_DEFS(time)}</defs>
    ${scene(time)}
    ${light(time)}
    <rect width="1280" height="720" fill="url(#vig)"/>
  </svg>`;
}

export const BG_NAMES = Object.keys(SCENES);
