/** Gente e cavalo do pampa: chapéu de aba curta com barbicacho, lenço de nó, pala liso. */
import { B, C, K, L, P, T, V, goiva, vezes } from '../gravura/base';

export interface Gaucho {
  pala?: string;
  lenco?: string;
  barba?: 'curta' | 'bigode' | 'nenhuma';
  /** Fita do chapéu. */
  faixa?: string;
  olho?: string;
  /** Barba branca. */
  branca?: boolean;
  chap?: 'aba' | 'boina' | 'coroa' | 'palha' | 'nenhum';
  cano?: string;
  bravo?: boolean;
}

/** Busto numa caixa de 300 × 360. */
export const gaucho = ({ pala = T, lenco = K, barba = 'curta', faixa = V, olho = B, branca = false, chap = 'aba', cano = B, bravo = false }: Gaucho = {}) => {
  const bc = branca ? B : T,
    bl = branca ? T : B;
  let s = P('M-30,372 C-16,284 50,246 112,226 L188,226 C250,246 316,284 330,372Z', pala, `stroke="${B}" stroke-width="4"`);
  s +=
    vezes(9, (i) => goiva(96 - i * 13, 252 + i * 5, 96 - i * 2, 110 + i * 2.4, 2.6, pala == T ? B : T)) +
    vezes(9, (i) => goiva(204 + i * 13, 252 + i * 5, 96 - i * 2, 70 - i * 2.4, 2.6, pala == T ? B : T));
  s += P('M112,196 L188,196 L192,236 L108,236Z', T);
  // rosto
  s += P('M106,122 C94,118 94,152 108,154Z M194,122 C206,118 206,152 192,154Z', B, `stroke="${T}" stroke-width="4"`);
  s += P('M106,84 L194,84 L194,152 C194,186 172,210 150,210 C128,210 106,186 106,152Z', B, `stroke="${T}" stroke-width="4"`);
  s +=
    P('M194,96 L194,152 C194,180 178,202 160,208 C170,190 176,172 174,150 C172,130 176,112 180,100Z', T) +
    vezes(9, (i) => goiva(192, 112 + i * 9, -20 + i * 0.6, 8, 1.7, B));
  s += P('M106,92 h88 v16 Q170,118 150,115 Q128,118 106,108Z', T);
  // olhos fundos, sobrancelha, nariz reto
  s += bravo
    ? P('M112,114 L144,124 L144,131 L114,121Z M188,114 L156,124 L156,131 L186,121Z', T) + L('M147,122 v8 M153,122 v8', T, 2)
    : P('M114,122 Q128,114 142,121 L142,126 Q128,120 115,128Z M186,122 Q172,114 158,121 L158,126 Q172,120 185,128Z', T);
  s +=
    P('M118,133 Q129,126 140,133 Q129,139 118,133Z M182,133 Q171,126 160,133 Q171,139 182,133Z', olho, `stroke="${T}" stroke-width="2.6"`) +
    C(130, 132.5, 3.6, T) +
    C(170, 132.5, 3.6, T);
  s += L('M117,143 Q128,148 138,143', T, 2) + L('M162,143 Q172,148 183,143', T, 2);
  s += P('M150,122 L156,124 L161,156 Q160,165 150,166 Q142,165 141,160 L151,158Z', T) + vezes(2, (i) => goiva(112 + i * 3, 150 + i * 8, 14, 20, 1.8, T));
  if (barba != 'nenhuma')
    s += P(
      'M118,182 C124,168 140,166 150,171 C160,166 176,168 182,182 C172,180 160,178 150,179 C140,178 128,180 118,182Z',
      bc,
      branca ? `stroke="${T}" stroke-width="2.4"` : '',
    );
  if (barba == 'curta')
    s +=
      P(
        'M106,146 L112,150 C114,166 118,176 126,182 C136,178 142,188 150,188 C158,188 164,178 174,182 C182,176 186,166 188,150 L194,146 C198,190 174,218 150,218 C126,218 102,190 106,146Z',
        bc,
        `stroke="${T}" stroke-width="2.4"`,
      ) + vezes(17, (i) => goiva(111 + i * 4.9, 176 + 22 * Math.sin((i / 16) * Math.PI), 18 - Math.abs(i - 8) * 0.6, 90 - (i - 8) * -3.4, 1.6, bl));
  else if (barba == 'nenhuma') s += L('M134,184 Q150,190 166,184', T, 4) + L('M142,196 q8,4 16,0', T, 2.4);
  else s += L('M138,188 Q150,192 162,188', T, 3.4) + L('M143,199 q7,3 14,0', T, 2.2);
  if (barba == 'curta') s += L('M140,184 Q150,188 160,184', bl, 2.6);
  // barbicacho de couro
  s +=
    L('M107,100 C104,150 112,200 146,226 M193,100 C196,150 188,200 154,226', T, 6.5) +
    L('M107,100 C104,150 112,200 146,226 M193,100 C196,150 188,200 154,226', cano, 2.6);
  // lenço
  s +=
    P('M104,214 C124,232 176,232 196,214 L206,232 C180,254 120,254 94,232Z', lenco, `stroke="${T}" stroke-width="4"`) +
    P('M142,240 L112,312 L134,304 L144,322 L154,254Z M158,240 L188,306 L168,300 L160,316 L147,254Z', lenco, `stroke="${T}" stroke-width="4"`) +
    P('M136,230 L164,230 L168,250 L150,260 L132,250Z', lenco, `stroke="${T}" stroke-width="4"`) +
    goiva(142, 262, 42, 112, 2.2, B) +
    goiva(158, 262, 38, 66, 2.2, B) +
    goiva(110, 228, 24, 24, 2, B) +
    goiva(190, 228, -24, -24, 2, B) +
    goiva(143, 238, 14, 10, 2, B);
  if (chap == 'aba' || chap == 'palha') {
    // O de palha é o mesmo chapéu em papel, com a trama riscada.
    const copa = chap == 'aba' ? T : B,
      risco = chap == 'aba' ? B : T;
    s +=
      P('M100,86 C96,52 102,32 122,28 C136,26 142,36 152,35 C164,34 172,25 186,30 C202,38 206,60 202,86Z', copa, `stroke="${risco}" stroke-width="3"`) +
      vezes(8, (i) => goiva(110 + i * 11.6, 64 - (i % 2) * 4, -20 - (i % 3) * 4, 86 + i, 2.1, risco)) +
      P('M100,70 Q150,80 202,70 L203,84 L99,84Z', faixa, `stroke="${T}" stroke-width="3"`) +
      P('M56,94 C62,78 104,76 150,80 C196,84 226,70 244,80 C248,92 222,102 196,106 C160,112 122,112 92,108 C72,106 56,102 56,94Z', copa, `stroke="${risco}" stroke-width="3"`) +
      goiva(70, 92, 70, -2, 2.2, risco) +
      goiva(146, 90, 84, -4, 2, risco) +
      goiva(104, 101, 84, 1, 1.8, risco) +
      (chap == 'palha' ? vezes(15, (i) => L(`M${66 + i * 12},${100 - Math.abs(i - 7) * 0.6} l5,-13`, T, 2)) : '');
  }
  if (chap == 'boina')
    s +=
      P('M100,94 C70,82 84,36 146,32 C214,28 232,66 204,92 C172,82 130,84 100,94Z', T, `stroke="${B}" stroke-width="3"`) +
      vezes(8, (i) => goiva(104 + i * 13, 70 - i * 1.4, 20, -116 + i * 10, 2.2, B)) +
      L('M102,93 C132,84 172,83 202,91', faixa, 6);
  if (chap == 'coroa')
    s +=
      P('M98,92 L94,34 L118,58 L132,22 L150,54 L168,22 L182,58 L206,34 L202,92 Q150,80 98,92Z', V, `stroke="${T}" stroke-width="5"`) +
      [
        [118, 76],
        [150, 72],
        [182, 76],
      ]
        .map(([x, y]) => C(x!, y!, 5.5, K, `stroke="${T}" stroke-width="3"`))
        .join('');
  return s;
};
/** A cuia com a bomba; `olhos` acende a assombração do ícone do jogo. */
export const cuia = (olhos = true) =>
  P('M14,-70 L44,-150 L54,-146 L26,-66Z', B, `stroke="${T}" stroke-width="4"`) +
  `<ellipse cx="50" cy="-150" rx="13" ry="7" transform="rotate(-66 50 -150)" fill="${B}" stroke="${T}" stroke-width="4"/>` +
  P('M-40,-62 C-44,-36 -70,-18 -70,20 C-70,58 -36,78 0,78 C36,78 70,58 70,20 C70,-18 44,-36 40,-62Z', T, `stroke="${B}" stroke-width="5"`) +
  `<ellipse cx="0" cy="-63" rx="44" ry="15" fill="${B}" stroke="${T}" stroke-width="4"/><ellipse cx="0" cy="-65" rx="34" ry="9" fill="${V}"/>` +
  vezes(6, (i) => goiva(-24 + i * 9, -66 + (i % 2) * 4, 10, -20 + i * 9, 1.8, T)) +
  vezes(8, (i) => goiva(58 - i * 3, -6 + i * 10, -16 - i * 2.4, -24 + i * 8, 2.4, B)) +
  vezes(5, (i) => goiva(-60 + i * 3, 18 + i * 11, 13 + i * 2, 30 - i * 5, 2, B)) +
  (olhos ? P('M-44,8 L-12,20 L-16,34 L-40,28Z M44,8 L12,20 L16,34 L40,28Z', K) + C(-26, 24, 4, T) + C(26, 24, 4, T) : '');
/** Cabeça do cavalo crioulo, com a crina tosada. Caixa de 200 × 200. */
export const cavalo = () =>
  P(
    'M112,206 C120,164 118,146 106,134 C92,138 78,150 62,158 C50,164 36,158 34,146 C33,138 42,128 50,114 C60,96 64,78 76,62 L78,32 L92,50 L100,30 L106,52 C132,58 156,80 168,110 C178,134 184,166 186,206Z',
    T,
    `stroke="${B}" stroke-width="3"`,
  ) +
  // crina tosada do crioulo
  P('M104,50 C134,54 160,78 172,108 C182,134 188,166 190,206 L200,206 C200,156 192,120 178,96 C162,66 136,44 106,40Z', B, `stroke="${T}" stroke-width="3"`) +
  vezes(12, (i) => L(`M${116 + i * 6.6},${50 + i * i * 0.95 + i * 2} l8,-7`, T, 2.4)) +
  L('M51,114 L84,136 M90,62 L98,128 M84,136 L104,128', B, 6) +
  L('M100,126 C130,140 150,170 156,206', B, 5) +
  C(98, 126, 6, K) +
  C(84, 136, 6, K) +
  P('M68,90 Q78,80 88,86 Q82,97 72,96Z', B) +
  C(78, 89, 3.4, T) +
  C(47, 143, 4, B) +
  L('M44,155 L64,147', B, 3) +
  vezes(12, (i) => goiva(108 + i * 5.5, 78 + i * 10, 20, 150 - i * 6, 1.8, B)) +
  vezes(4, (i) => goiva(62 + i * 5, 116 - i * 9, 16, 115, 1.5, B));
