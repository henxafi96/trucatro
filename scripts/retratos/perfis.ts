/**
 * Retratos só para o jogador escolher no versus: mulheres do pago e bichos do pampa.
 * Mesma caixa de 200 × 200 dos outros retratos.
 */
import { B, C, G, K, L, P, R, T, V, goiva, vezes } from '../gravura/base';
import { cenario } from '../gravura/paisagem';

const contorno = (l = 3.5) => `stroke="${T}" stroke-width="${l}" stroke-linejoin="round"`;
/** O mesmo desenho dos dois lados, espelhado no meio do quadro. */
const espelho = (s: string) => s + G('translate(200 0) scale(-1 1)', s);

// ---------------------------------------------------------------- mulheres

function rostoDeMulher(o: { oculos?: boolean; rugas?: boolean; sorriso?: boolean } = {}): string {
  return (
    P('M85,134 L115,134 L120,168 Q100,180 80,168Z', B, contorno(3)) +
    P('M87,146 Q100,158 114,144 L115,152 Q100,164 87,154Z', T) +
    P('M66,84 C64,56 136,56 134,84 L133,110 C130,134 114,150 100,152 C86,150 70,134 67,110Z', B, contorno(3)) +
    vezes(5, (i) => goiva(132, 106 + i * 5, -15 + i * 2, 4, 1.4, T)) +
    // Sobrancelha, olho com pestana e nariz.
    espelho(P('M74,90 Q84,81 95,88 L95,91 Q84,86 75,93Z', T) + P('M74,101 Q84,92 95,101 Q84,108 74,101Z', B, contorno(2.4)) + C(85, 100.5, 4, T) + L('M75,99 l-5,-4', T, 2.6)) +
    P('M99,99 L93,118 L104,118Z', T) +
    (o.sorriso
      ? P('M82,127 Q100,133 118,127 Q112,144 100,144 Q88,144 82,127Z', T) + P('M86,129 Q100,134 114,129 L111,133 Q100,137 89,133Z', B)
      : P('M86,131 Q94,126 100,129 Q106,126 114,131 Q100,143 86,131Z', K, contorno(2)) + L('M87,131 Q100,134 113,131', T, 1.8)) +
    (o.rugas ? espelho(goiva(80, 112, 10, 62, 1.8, T) + goiva(72, 106, 8, 30, 1.4, T) + goiva(83, 74, 14, 4, 1.4, T)) : '') +
    (o.oculos ? espelho(C(84.5, 100, 14, 'none', contorno(3.6)) + L('M71,98 L64,95', T, 3.6)) + L('M98.5,99 h3', T, 3.6) : '')
  );
}

/** Ombros de vestido ou blusa. */
const ombros = (cor: string, corte: string) =>
  P('M-6,206 C6,170 48,160 82,156 Q100,172 118,156 C152,160 194,170 206,206Z', cor, contorno(4)) + espelho(vezes(6, (i) => goiva(18 + i * 9, 200 - i * 5, 24, -62 + i * 3, 2, corte)));

const brincos = (cor: string) => espelho(C(64, 122, 5.5, cor, contorno(2.4)));

const flor = (x: number, y: number, r: number, cor: string) => vezes(6, (i) => C(x + Math.cos(i * 1.047) * r, y + Math.sin(i * 1.047) * r, r * 0.68, cor, contorno(2.2))) + C(x, y, r * 0.55, B, contorno(2));

const lencoNoPescoco = (cor: string) =>
  P('M72,154 Q100,176 128,154 L134,166 Q100,192 66,166Z', cor, contorno(3.4)) + P('M96,174 L80,204 L98,198 L102,176Z M104,174 L122,204 L104,198 L100,176Z', cor, contorno(3)) + C(100, 175, 7.5, cor, contorno(3)) + goiva(78, 164, 14, 30, 1.8, B) + goiva(108, 172, 14, -28, 1.8, B);

const chapeuCampeiro = (faixa: string) =>
  P('M64,72 C58,30 82,26 100,34 C118,26 142,30 136,72Z', T) + P('M62,60 Q100,68 138,60 L138,72 Q100,80 62,72Z', faixa) + vezes(5, (i) => goiva(76 + i * 11, 54, -14, 90, 1.8, B)) +
  P('M42,78 C60,68 140,68 158,78 C152,94 122,92 100,92 C78,92 48,94 42,78Z', T) + goiva(58, 82, 84, 0, 1.8, B);

const tranca = (x: number, y: number, n: number) => vezes(n, (i) => P(`M${x - 11},${y + i * 15} q11,-9 22,0 q-1,13 -11,18 q-10,-5 -11,-18Z`, T, `stroke="${B}" stroke-width="2"`));

const MULHERES: Record<string, () => string> = {
  // Vestido de renda, cabelo comprido e flor.
  prenda: () =>
    cenario(V, B, T, 6) +
    P('M100,28 C146,26 154,70 150,110 C150,136 160,150 166,170 L34,170 C40,150 50,136 50,110 C46,70 54,26 100,28Z', T) +
    espelho(vezes(4, (i) => goiva(46 + i * 6, 156 - i * 4, 54, -82 + i * 2, 2, B))) +
    ombros(K, T) +
    rostoDeMulher() +
    P('M64,100 C56,54 80,40 104,42 C132,40 146,64 136,100 C132,82 120,70 98,58 C88,72 72,80 64,100Z', T) +
    goiva(104, 50, 34, 38, 2, B) + goiva(96, 52, 26, 142, 2, B) + goiva(112, 48, 26, 32, 1.6, B) +
    espelho(vezes(5, (i) => C(58 + i * 10, 160 + i * 3.4, 7, B, contorno(2.2)))) + C(100, 176, 7, K, contorno(2.4)) +
    brincos(B) + flor(140, 72, 9, K),
  // Da lida: chapéu de aba curta, barbicacho e duas tranças.
  tropeira: () =>
    cenario(B, V, T, 11) +
    ombros(V, T) +
    rostoDeMulher() +
    P('M62,76 L70,76 L68,122 L58,130Z M138,76 L130,76 L132,122 L142,130Z', T) +
    tranca(56, 122, 5) + tranca(144, 122, 5) +
    L('M66,88 C68,132 86,152 100,156 C114,152 132,132 134,88', T, 2.6) +
    lencoNoPescoco(K) + chapeuCampeiro(K),
  // Boina e cabelo crespo solto.
  campeira: () =>
    cenario(V, B, T, 14) +
    [[52, 92, 20], [46, 118, 21], [54, 142, 19], [148, 92, 20], [154, 118, 21], [146, 142, 19], [66, 70, 20], [134, 70, 20]].map(([x, y, r]) => C(x!, y!, r!, T)).join('') +
    espelho(vezes(9, (i) => L(`M${36 + (i % 3) * 11},${90 + Math.floor(i / 3) * 22} q5,-7 9,0 q-2,6 -6,3`, B, 1.9))) +
    ombros(T, B) + rostoDeMulher({ sorriso: true }) +
    P('M66,96 C66,78 80,70 100,72 C120,70 134,78 134,96 C126,86 116,82 100,82 C84,82 74,86 66,96Z', T) + P('M62,74 C82,56 118,56 140,72 L136,90 C120,78 80,78 64,92Z', T) +
    P('M50,68 C44,34 92,18 128,28 C160,36 160,62 146,72 C120,62 82,62 58,76Z', K, contorno(4)) + vezes(5, (i) => goiva(72 + i * 14, 40 + (i % 2) * 5, 18, 70 + i * 10, 2, T)) + L('M58,75 C82,62 120,62 146,72', T, 7) + C(104, 24, 4.5, T) +
    lencoNoPescoco(B) + brincos(K),
  // Coque grisalho, óculos e xale: sabe reza para tudo.
  benzedeira: () =>
    cenario(B, V, T, 8) +
    C(100, 30, 19, V, contorno(4)) + vezes(4, (i) => goiva(88 + i * 6, 24 + (i % 2) * 8, 14, 20 + i * 20, 1.8, T)) +
    P('M58,108 C46,58 70,38 100,38 C130,38 154,58 142,108Z', V, contorno(4)) +
    rostoDeMulher({ oculos: true, rugas: true }) +
    P('M64,98 C58,58 78,48 100,48 C122,48 142,58 136,98 C130,78 118,68 100,62 C82,68 70,78 64,98Z', V) + L('M64,98 C70,78 82,68 100,62 C118,68 130,78 136,98', T, 3) +
    espelho(vezes(5, (i) => goiva(95 - i * 5, 45 + i * 4, 30 - i * 2, 152 - i * 9, 2, i % 2 ? B : T))) +
    P('M-10,206 C8,166 52,156 80,154 L100,186 L120,154 C148,156 192,166 210,206Z', T) + P('M70,156 L100,200 L130,156 L142,162 L104,212 L96,212 L58,162Z', K, contorno(3)) +
    espelho(vezes(7, (i) => goiva(4 + i * 9, 198 - i * 4, 18, -58 + i * 2, 2, B))) + C(100, 190, 5, B, contorno(2)),
  // Lenço amarrado na testa e mangas arregaçadas.
  lavadeira: () =>
    cenario(V, B, T, 17) +
    ombros(B, T) + rostoDeMulher({ sorriso: true }) +
    P('M64,102 C62,90 64,80 70,74 L78,80 C72,86 70,94 70,104Z M136,102 C138,90 136,80 130,74 L122,80 C128,86 130,94 130,104Z', T) +
    P('M58,86 C50,46 72,28 100,28 C128,28 150,46 142,86 C126,68 74,68 58,86Z', K, contorno(4)) +
    [[72, 58], [88, 42], [100, 60], [114, 42], [128, 58]].map(([x, y]) => C(x!, y!, 4.6, B)).join('') +
    P('M140,78 C152,70 166,72 172,84 C160,86 150,88 142,86Z M140,84 C150,90 158,100 158,114 C148,108 142,98 138,88Z', K, contorno(3)) + C(141, 83, 6, K, contorno(3)) +
    brincos(B) +
    P('M66,206 L70,178 Q100,190 130,178 L134,206Z', K, contorno(3)) + L('M72,180 L76,158 M128,180 L124,158', K, 7),
  // Coque, gola alta e camafeu.
  professora: () =>
    cenario(B, V, T, 2) +
    C(138, 46, 20, T) + goiva(128, 42, 20, 20, 2, B) + goiva(130, 52, 18, 10, 2, B) +
    P('M60,100 C48,54 74,34 102,34 C134,34 152,58 140,100Z', T) +
    ombros(T, B) + rostoDeMulher({ oculos: true }) +
    P('M64,98 C58,56 82,46 102,46 C126,46 142,60 136,98 C132,78 126,70 112,62 C98,74 76,76 64,98Z', T) + vezes(4, (i) => goiva(112 - i * 9, 56 + i * 2, 28 - i * 3, 158 - i * 5, 1.9, B)) + goiva(118, 56, 18, 48, 1.8, B) +
    P('M80,152 Q100,166 120,152 L126,172 Q100,186 74,172Z', B, contorno(3)) + vezes(5, (i) => goiva(84 + i * 8, 164 + (i === 2 ? 3 : i % 2), 9, 90, 1.6, T)) + C(100, 184, 8, K, `stroke="${B}" stroke-width="3"`) + brincos(B),
};

// ---------------------------------------------------------------- bichos

const BICHOS: Record<string, () => string> = {
  // Crioulo colorado de frente aberta, com o buçal.
  cavalo: () =>
    cenario(V, B, T, 9) +
    P('M112,40 C150,44 196,84 212,140 L212,210 L92,210 C108,180 112,156 104,132Z', K, contorno(4)) +
    vezes(8, (i) => goiva(126 + i * 9, 200 - i * 7, 40, -108 + i * 5, 2.4, T)) +
    P('M104,16 C140,18 184,48 214,112 L196,104 L198,122 L178,102 L178,118 L160,92 L156,106 L142,76 L134,84 L122,52Z', T) + vezes(6, (i) => goiva(126 + i * 13, 34 + i * 11, 22, 58 + i * 2, 2, B)) +
    P('M96,40 L100,8 L118,34Z', K, contorno(4)) +
    P('M98,34 C84,42 72,62 60,86 C48,106 32,122 24,138 C16,154 24,170 42,170 C56,172 66,164 74,154 C92,150 112,142 122,124 C132,102 132,60 118,34Z', K, contorno(4)) +
    P('M92,46 C80,62 70,80 60,98 C50,114 38,126 32,138 L44,140 C54,126 70,108 78,92 C86,76 92,60 96,48Z', B) +
    P('M106,18 C92,22 80,38 78,60 L90,48 L88,66 L104,44Z', T) +
    P('M86,72 Q96,62 106,74 Q96,82 86,72Z', T) + C(96, 71, 2.6, B) +
    P('M28,146 Q34,140 38,148 Q32,154 28,146Z', T) + L('M34,162 Q48,162 58,154', T, 3) +
    vezes(5, (i) => goiva(116 - i * 6, 112 + i * 6, 16, 150, 2, T)) +
    L('M54,96 C64,112 76,128 80,150 M72,122 L122,62', T, 8) + L('M54,96 C64,112 76,128 80,150 M72,122 L122,62', B, 3.4) + C(72, 122, 6, B, contorno(3)),
  // Ovelheiro de orelha caída e lenço no pescoço.
  cusco: () =>
    cenario(B, V, T, 12) +
    P('M22,210 C26,170 54,150 72,140 L128,140 C146,150 174,170 178,210Z', T) + espelho(vezes(5, (i) => goiva(40 + i * 8, 200 - i * 5, 26, -74 + i * 4, 2.2, B))) +
    P('M82,170 L118,170 L126,210 L74,210Z', B) +
    P('M58,66 C60,36 80,28 100,28 C120,28 140,36 142,66 C148,96 138,120 124,140 C114,154 86,154 76,140 C62,120 52,96 58,66Z', T) +
    P('M96,30 L104,30 C104,58 110,76 122,96 C132,118 122,148 100,150 C78,148 68,118 78,96 C90,76 96,58 96,30Z', B, contorno(2)) +
    espelho(P('M66,40 C46,26 26,38 24,64 C24,82 30,98 40,104 C50,96 54,76 68,62Z', T, `stroke="${B}" stroke-width="2.6"`) + vezes(3, (i) => goiva(38 + i * 6, 54 + i * 2, 30 - i * 5, 98, 2, B)) + C(78, 80, 7.5, B) + C(79, 80, 4.6, T) + C(77.5, 78.5, 1.4, B) + goiva(72, 64, 14, -16, 3, K) + goiva(70, 102, 14, 66, 2, B)) +
    P('M86,104 Q100,96 114,104 Q112,118 100,120 Q88,118 86,104Z', T) + goiva(92, 105, 10, -8, 1.8, B) +
    P('M91,130 L109,130 C112,152 108,160 100,160 C92,160 88,152 91,130Z', K, contorno(3)) + L('M100,118 V128 M100,128 Q90,138 80,130 M100,128 Q110,138 120,130 M100,136 V150', T, 3) +
    P('M58,158 Q100,186 142,158 L146,172 Q100,204 54,172Z', K, contorno(3.6)) + P('M94,184 L82,210 L102,208 L104,186Z', K, contorno(3)) + C(100, 183, 8, K, contorno(3)),
  // A sentinela do campo, com o penacho fino e o peito preto.
  quero_quero: () =>
    cenario(V, B, T, 4) +
    P('M96,86 C140,84 186,116 214,170 L214,210 L64,210 C56,180 60,120 96,86Z', B, contorno(4)) +
    P('M126,108 C164,112 196,140 214,176 L214,206 C180,204 146,176 126,108Z', V, contorno(4)) + vezes(6, (i) => goiva(142 + i * 9, 130 + i * 9, 34, 42 + i * 2, 2.6, T)) +
    P('M58,72 L112,76 C126,100 128,130 116,152 C104,176 76,180 62,166 C54,140 66,110 58,72Z', T) + vezes(5, (i) => goiva(76 + i * 7, 116 + i * 4, 32, 96 - i * 4, 2, V)) +
    P('M118,50 C140,40 160,34 188,38 C164,42 146,52 124,64Z M114,46 C130,30 148,20 170,18 C150,28 136,42 122,58Z', T) +
    P('M50,66 C52,42 72,30 92,32 C116,34 128,54 122,76 C116,96 88,100 72,94 C58,90 50,80 50,66Z', V, contorno(4)) +
    P('M52,58 C58,44 70,36 82,34 C76,48 72,60 74,76 C74,86 70,92 66,92 C54,84 49,72 52,58Z', T) +
    P('M54,58 L54,78 L36,76 C28,74 20,70 14,70 C24,62 40,58 54,58Z', K, contorno(3.4)) + P('M32,64 L14,70 L32,75Z', T) +
    C(92, 60, 11, B, contorno(2.6)) + C(92, 60, 8, K, contorno(2)) + C(92, 60, 3.8, T) + goiva(98, 80, 18, -24, 2, B) + goiva(102, 42, 12, 50, 2, B),
  // De perfil, focinho quadrado, sem pressa nenhuma.
  capivara: () =>
    cenario(V, B, T, 15) +
    P('M112,58 C160,52 204,90 214,140 L214,210 L74,210 C80,176 84,152 92,136Z', B, contorno(4)) +
    P('M112,52 C96,44 78,50 64,58 L30,70 C16,76 14,92 16,112 C18,132 28,142 46,144 C74,150 104,148 120,130 C136,110 134,66 112,52Z', B, contorno(4)) +
    vezes(30, (i) => goiva(110 + ((i * 37) % 88), 98 + ((i * 53) % 96), 16, 54 + ((i * 13) % 24), 2.4, T)) +
    vezes(10, (i) => goiva(56 + ((i * 29) % 58), 72 + ((i * 17) % 54), 11, 14 + ((i * 11) % 24), 2, T)) +
    P('M104,54 C100,34 116,26 124,36 C130,46 124,60 116,66Z', T, `stroke="${B}" stroke-width="2.4"`) + C(116, 46, 4, K) +
    P('M66,74 Q76,64 88,74 Q76,82 66,74Z', T) + C(75, 72.5, 2.3, B) + L('M62,68 Q76,58 92,70', T, 3) +
    P('M18,86 C24,76 34,76 38,86 C36,96 24,98 18,94Z', T) + L('M24,96 L26,116 Q44,128 66,118', T, 3.6) + P('M27,116 L36,120 L34,130 L27,128Z', B, contorno(2.2)) +
    vezes(3, (i) => goiva(42, 98 + i * 6, 22, 6 + i * 10, 1.5, T)),
  // Pampa de cara branca, dos campos da fronteira.
  touro: () =>
    cenario(V, B, T, 7) +
    P('M-10,210 C-2,140 40,108 100,106 C160,108 202,140 210,210Z', K, contorno(4)) + espelho(vezes(7, (i) => goiva(14 + i * 7, 196 - i * 9, 30, -66 + i * 4, 2.6, T))) +
    P('M76,150 L124,150 L140,210 L60,210Z', B, contorno(3)) + vezes(5, (i) => goiva(76 + i * 12, 176 + (i % 2) * 6, 22, 90, 2.2, T)) +
    espelho(P('M68,56 C46,60 26,50 20,24 C10,48 22,78 64,80Z', B, contorno(4)) + P('M20,24 C16,36 18,46 24,54 L32,46 C26,40 22,32 20,24Z', T) + P('M66,82 C46,74 24,80 14,94 C28,108 52,108 68,98Z', K, contorno(4)) + goiva(28, 94, 28, -4, 3, T)) +
    P('M62,62 C70,44 130,44 138,62 C144,88 138,108 130,132 C126,158 118,172 100,172 C82,172 74,158 70,132 C62,108 56,88 62,62Z', B, contorno(4)) +
    P('M62,64 C66,34 134,34 138,64 C128,60 124,72 116,64 C110,74 104,64 100,76 C94,64 90,74 84,64 C76,72 72,60 62,64Z', K, contorno(3)) + vezes(5, (i) => goiva(76 + i * 12, 46 + (i % 2) * 4, 13, 80 + i * 6, 2.2, T)) +
    espelho(P('M70,92 Q80,82 90,94 Q80,102 70,92Z', T) + C(80, 91, 2.4, B) + goiva(74, 82, 18, 10, 3, T) + goiva(80, 112, 18, 80, 2, T)) +
    P('M72,142 C74,128 126,128 128,142 C130,162 118,172 100,172 C82,172 70,162 72,142Z', V, contorno(3.6)) + espelho(P('M80,144 Q88,138 93,148 Q86,154 80,144Z', T)) + L('M92,152 C84,176 116,176 108,152', T, 8) + L('M92,152 C84,176 116,176 108,152', B, 3.4),
  // Bola de lã de cara preta.
  ovelha: () => {
    const la = (cx: number, cy: number, rx: number, ry: number, n: number, r: number) => vezes(n, (i) => C(cx + Math.cos((i / n) * 6.283) * rx, cy + Math.sin((i / n) * 6.283) * ry, r, B, contorno(4))) + `<ellipse cx="${cx}" cy="${cy}" rx="${rx + 3}" ry="${ry + 3}" fill="${B}"/>`;
    return (
      cenario(V, B, T, 10) +
      la(100, 182, 84, 50, 18, 17) +
      vezes(16, (i) => L(`M${20 + ((i * 47) % 156)},${160 + ((i * 19) % 40)} q6,-8 11,0 q-2,7 -7,4`, T, 2.4)) +
      espelho(P('M66,82 C44,74 24,84 16,100 C34,114 56,108 70,96Z', T, `stroke="${B}" stroke-width="2.6"`) + P('M54,90 C42,88 34,92 28,99 C40,104 50,100 56,96Z', K)) +
      P('M66,66 L134,66 C138,100 128,130 118,146 C110,156 90,156 82,146 C72,130 62,100 66,66Z', T) +
      la(100, 50, 32, 16, 11, 14) + vezes(6, (i) => L(`M${70 + i * 10},${46 + (i % 2) * 12} q5,-7 9,0 q-2,6 -6,3`, T, 2.2)) +
      espelho(P('M74,94 Q83,84 93,95 Q83,104 74,94Z', B) + C(84, 94.5, 4, T) + goiva(80, 116, 20, 74, 2, B)) +
      P('M88,134 Q100,128 112,134 L102,143 L98,143Z', K) + L('M100,143 V149 M100,149 Q92,154 87,148 M100,149 Q108,154 113,148', B, 2.4)
    );
  },
  // O sorro do campo, de orelha em pé.
  graxaim: () =>
    cenario(B, V, T, 13) +
    P('M18,210 C24,166 56,146 76,136 L124,136 C144,146 176,166 182,210Z', V, contorno(4)) + espelho(vezes(6, (i) => goiva(34 + i * 8, 200 - i * 6, 28, -70 + i * 3, 2.4, T))) +
    P('M72,146 L128,146 L112,206 L100,196 L88,206Z', B, contorno(3)) + vezes(4, (i) => goiva(84 + i * 10, 158 + (i % 2) * 8, 20, 88, 2, T)) +
    espelho(P('M58,80 L46,10 C64,18 84,34 92,54Z', V, contorno(4)) + P('M62,64 L56,28 C66,34 76,44 80,54Z', T)) +
    P('M54,72 C66,46 134,46 146,72 C158,96 150,106 138,112 L112,146 Q100,156 88,146 L62,112 C50,106 42,96 54,72Z', V, contorno(4)) +
    P('M46,92 C58,96 74,96 86,110 L100,120 L114,110 C126,96 142,96 154,92 C152,104 146,110 138,112 L112,146 Q100,156 88,146 L62,112 C54,110 48,104 46,92Z', B, contorno(2.4)) +
    P('M94,52 L106,52 L108,92 L100,110 L92,92Z', T) + espelho(P('M66,84 Q80,78 92,94 Q76,98 66,84Z', T) + C(80, 88.5, 3.4, K) + vezes(3, (i) => goiva(66 + i * 8, 62 - i * 2, 16, 62 + i * 6, 2, T)) + goiva(60, 104, 16, 34, 2, T)) +
    P('M88,130 Q100,122 112,130 Q110,142 100,143 Q90,142 88,130Z', T) + goiva(94, 131, 8, -6, 1.6, B) + L('M100,142 V149', T, 3),
  // Buraqueira em cima do moirão.
  coruja: () =>
    cenario(V, B, T, 16) +
    P('M62,178 L138,174 L142,212 L58,212Z', T) + vezes(5, (i) => goiva(70 + i * 14, 184, 24, 90, 2, B)) +
    P('M50,92 C38,130 50,176 82,186 L118,186 C150,176 162,130 150,92Z', T, `stroke="${B}" stroke-width="2.6"`) +
    P('M74,112 L126,112 C132,146 120,178 100,184 C80,178 68,146 74,112Z', B) + vezes(12, (i) => P(`M${80 + (i % 4) * 11 + (Math.floor(i / 4) % 2) * 4},${128 + Math.floor(i / 4) * 14} q4,7 8,0Z`, T)) +
    espelho(vezes(7, (i) => C(56 + (i % 3) * 7, 112 + i * 9, 3, B))) +
    P('M42,72 C40,34 70,20 100,22 C130,20 160,34 158,72 C158,104 132,118 100,116 C68,118 42,104 42,72Z', T, `stroke="${B}" stroke-width="2.6"`) +
    vezes(9, (i) => C(66 + i * 8.5, 36 + (i % 2) * 7, 2.6, B)) +
    espelho(C(76, 74, 25, B) + vezes(10, (i) => goiva(76 + Math.cos(i * 0.628) * 18, 74 + Math.sin(i * 0.628) * 18, 6, i * 36, 1.6, T)) + C(76, 74, 14.5, K, contorno(3)) + C(76, 74, 7.5, T) + C(72.5, 70.5, 2.6, B) + P('M46,54 C62,42 84,48 98,64 L96,70 C80,58 62,54 48,62Z', B, contorno(2.4))) +
    P('M92,78 L108,78 L100,100Z', B, contorno(3)) + espelho(L('M84,184 v10 M92,186 v10', B, 4)),
};

export const PERFIS: Record<string, () => string> = { ...MULHERES, ...BICHOS };
