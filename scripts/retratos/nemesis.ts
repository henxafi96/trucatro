/**
 * Retratos dos cinco nêmesis (`NEMESES` em `src/regras/chefes.ts`), cada um com o seu trejeito.
 * Mesma caixa de 200 × 200 dos outros retratos.
 */
import { B, C, G, K, L, P, R, T, V, goiva, vezes } from '../gravura/base';
import { cenario } from '../gravura/paisagem';

const contorno = (l = 3.5, cor: string = T) => `stroke="${cor}" stroke-width="${l}" stroke-linejoin="round" stroke-linecap="round"`;
const espelho = (s: string) => s + G('translate(200 0) scale(-1 1)', s);

const OMBROS = 'M-10,210 C6,170 46,156 100,154 C154,156 194,170 210,210Z';
const orelhas = (x: number, y: number) => espelho(P(`M${x + 2},${y} C${x - 12},${y - 6} ${x - 10},${y + 24} ${x + 4},${y + 22}Z`, B, contorno(3)));
/** Sombra de um lado do rosto, em cortes. */
const sombra = (x: number, y: number, n = 6) => vezes(n, (i) => goiva(x - i * 0.6, y + i * 5.5, -19 + i * 1.6, 8, 1.6, T));
/** Olho aberto, centrado em (x, y). */
const olho = (x: number, y: number) => P(`M${x - 9},${y} Q${x},${y - 8} ${x + 9},${y} Q${x},${y + 7} ${x - 9},${y}Z`, B, contorno(2.2)) + C(x, y, 3.4, T);
/** Barbicacho: as duas tiras que descem das têmporas até o queixo. */
const barbicacho = (x: number, y: number, queixo: number) => {
  const d = `M${x},${y} C${x - 1},${y + 40} ${x + 14},${queixo - 8} 100,${queixo} C${186 - x},${queixo - 8} ${201 - x},${y + 40} ${200 - x},${y}`;
  return L(d, T, 5) + L(d, B, 1.6) + C(100, queixo, 4.5, T);
};

export const NEMESIS: Record<string, () => string> = {
  // Homem de cartório: sem chapéu, cabelo lambido, óculos redondos, pena atrás da orelha, colete e gravata borboleta.
  escrivao: () => {
    // Prateleira de livros de registro.
    const livros = (y: number) =>
      vezes(12, (i) => {
        const h = 30 + ((i * 7) % 11);
        const x = 4 + i * 16;
        return R(x, y - h, 14, h, i % 6 === 1 ? K : T, contorno(2.4, V)) + L(`M${x + 3},${y - h + 8} h8`, B, 2);
      }) + R(0, y, 200, 8, T);
    return (
      R(0, 0, 200, 200, V) + livros(52) + livros(110) + livros(168) +
      // Camisa clara, colete e braçadeira.
      P(OMBROS, B, contorno(4)) +
      P('M46,210 C48,182 58,166 76,158 L100,200 L124,158 C142,166 152,182 154,210Z', T, contorno(3, B)) +
      espelho(vezes(4, (i) => goiva(56 + i * 5, 200 - i * 6, 18, -66, 1.8, B)) + L('M14,190 L40,200', K, 8)) +
      [188, 200].map((y) => C(100, y + 3, 3.6, B)).join('') +
      P('M87,136 L113,136 L115,162 L85,162Z', B, contorno(3)) + P('M87,142 Q100,154 113,142 L113,150 Q100,160 87,150Z', T) +
      // Pena: atrás da orelha, a pluma sobe e a ponta aparece embaixo.
      P('M132,108 C134,74 152,32 190,8 C188,22 184,26 178,30 C186,32 184,42 172,48 C180,52 172,62 162,64 C168,70 156,80 146,82 L138,110Z', B, contorno(3.4)) +
      L('M130,126 C140,82 160,40 186,14', T, 2.6) + vezes(5, (i) => goiva(146 + i * 7, 82 - i * 13, 14, -5 + i * 2, 1.6, T)) +
      orelhas(70, 88) +
      // Rosto comprido e estreito.
      P('M69,66 C70,38 130,38 131,66 L129,112 C126,136 112,150 100,151 C88,150 74,136 71,112Z', B, contorno(3.4)) +
      sombra(129, 112, 5) +
      // Cabelo lambido, repartido de lado.
      P('M66,88 C56,44 76,28 104,28 C134,28 146,48 134,88 C132,68 128,58 118,52 C104,62 88,60 82,48 C76,58 70,64 66,88Z', T, contorno(2, B)) +
      vezes(5, (i) => goiva(86 + i * 7, 46 - i * 2.4, 30, -8 + i * 13, 1.8, B)) + L('M82,48 L86,32', B, 2.4) +
      // Sobrancelhas finas, uma erguida.
      L('M73,77 Q84,71 94,77 M106,74 Q117,66 127,73', T, 3.4) +
      olho(84, 93) + olho(116, 93) +
      espelho(C(83, 93, 15.5, 'none', contorno(4.6))) + L('M98,91 Q100,88 102,91 M68,90 L62,86 M132,90 L138,86', T, 4) +
      goiva(74, 87, 10, -46, 1.8, T) + goiva(106, 87, 10, -46, 1.8, T) +
      P('M100,96 L93,120 L104,121Z', T) +
      // Boca apertada e um bigodinho de nada.
      espelho(P('M99,126 Q90,124 84,129 Q92,130 99,129Z', T)) + L('M90,137 L110,136', T, 3.2) + L('M95,143 h10', T, 2) +
      espelho(P('M100,162 L82,152 L82,174Z', K, contorno(3))) + C(100, 163, 5.5, K, contorno(2.6))
    );
  },
  // Peão da capina: enxada no ombro, chapéu de palha de aba curta com barbicacho, lenço e flores do campo.
  capinador: () => {
    const flor = (x: number, y: number, r: number, cor: string) => vezes(5, (i) => C(x + Math.cos(i * 1.257 - 1.57) * r, y + Math.sin(i * 1.257 - 1.57) * r, r * 0.72, cor, contorno(2.2))) + C(x, y, r * 0.6, cor === B ? K : B, contorno(2));
    const cabo = 'M106,222 L151,50';
    return (
      cenario(B, V, T, 19) +
      G('translate(-20 0)',
      P(OMBROS, V, contorno(4)) + espelho(vezes(6, (i) => goiva(14 + i * 8, 202 - i * 6, 24, -62 + i * 3, 2.2, T))) +
      P('M84,134 L116,134 L119,166 L81,166Z', B, contorno(3)) + P('M84,142 Q100,156 116,142 L117,152 Q100,164 83,152Z', T) +
      orelhas(64, 88) +
      // Cara cheia e moça, rindo.
      P('M63,66 L137,66 C139,92 136,116 126,132 C118,146 108,150 100,150 C92,150 82,146 74,132 C64,116 61,92 63,66Z', B, contorno(3.4)) +
      sombra(136, 104, 6) +
      espelho(P('M64,70 C66,92 68,102 74,108 L75,82Z', T)) +
      P('M63,68 H137 V86 Q100,92 63,86Z', T) +
      // Olhos apertados de riso.
      espelho(L('M73,97 Q83,87 93,97', B, 0) + L('M74,97 Q84,88 94,97', T, 4.6) + goiva(78, 112, 12, 12, 1.6, T) + goiva(77, 117, 9, 16, 1.4, T)) +
      P('M100,94 L93,116 Q101,120 107,115Z', T) +
      P('M80,126 Q100,132 120,126 Q114,145 100,145 Q86,145 80,126Z', T) + P('M84,129 Q100,134 116,129 L113,134 Q100,138 87,134Z', B) +
      barbicacho(66, 72, 160) +
      // Lenço de nó, colorado.
      P('M70,156 Q100,176 130,156 L138,172 Q100,194 62,172Z', K, contorno(3.4)) + P('M94,180 L78,210 L98,204 L102,182Z M106,180 L124,210 L104,204 L98,182Z', K, contorno(3)) + C(100, 181, 8, K, contorno(3)) +
      // Chapéu de palha: copa vincada, aba curta.
      P('M68,62 C62,30 66,18 82,18 C92,18 94,28 100,28 C106,28 108,18 118,18 C134,18 138,30 132,62Z', B, contorno(3.6)) +
      L('M100,28 V46 M80,24 Q78,36 80,46 M120,24 Q122,36 120,46', T, 2.4) +
      P('M66,48 Q100,56 134,48 L134,64 Q100,72 66,64Z', T) +
      P('M46,62 C54,74 78,66 100,66 C122,66 146,74 154,62 C162,74 138,83 100,83 C62,83 38,74 46,62Z', B, contorno(3.6)) +
      vezes(11, (i) => L(`M${60 + i * 8},${78 - Math.abs(i - 5) * 0.4} l3,-8`, T, 2)) +
      flor(72, 48, 8, K)
      ) +
      // Enxada no ombro: o cabo passa na frente e a lâmina larga fica no alto.
      L(cabo, T, 17) + L(cabo, B, 9) + L('M114,190 L146,70', T, 2) +
      // O olho no topo do cabo, o pescoço curvo e a lâmina larga, de corte reto.
      L('M151,50 C156,30 180,28 182,58', T, 13) + L('M151,50 C156,30 180,28 182,58', V, 5) +
      P('M170,52 L194,52 L199,100 L152,94Z', V, contorno(5)) +
      P('M156,89 L196,94 L195,87 L158,83Z', B) + L('M182,60 L180,78', T, 3) +
      C(151, 51, 8.5, T) + C(151, 51, 3.5, B) +
      // A mão no cabo.
      P('M102,170 C114,160 134,166 136,180 C138,196 124,204 110,200 C98,194 94,178 102,170Z', B, contorno(4)) + L('M106,178 L130,184 M104,188 L127,194', T, 2.8) +
      // Flores do campo que ele ainda não capinou.
      flor(18, 182, 9, B) + flor(38, 197, 7, K) + flor(180, 184, 9, B)
    );
  },
  // Desconfiado: um olho quase fechado e o dedo puxando a pálpebra de baixo do outro. Só vendo.
  sao_tome: () =>
    cenario(V, B, T, 23) +
    P(OMBROS, K, contorno(4)) + espelho(vezes(6, (i) => goiva(16 + i * 8, 202 - i * 6, 24, -62 + i * 3, 2.2, T))) +
    P('M72,160 L100,184 L128,160 L134,170 L104,200 L96,200 L66,170Z', B, contorno(3)) +
    orelhas(52, 86) +
    // Rosto grande, de perto, com entradas.
    P('M51,70 C52,8 148,8 149,70 L147,112 C143,146 122,166 100,167 C78,166 57,146 53,112Z', B, contorno(3.6)) +
    sombra(146, 116, 6) +
    P('M50,92 C40,52 56,30 76,22 C68,36 68,48 70,56 C62,62 58,74 56,96Z M150,92 C160,52 144,30 124,22 C132,36 132,48 130,56 C138,62 142,74 144,96Z', T) +
    P('M86,20 C92,10 112,10 118,22 C110,20 108,26 106,32 C102,22 94,24 86,20Z', T) +
    L('M80,44 Q100,38 120,42 M84,53 Q100,49 116,52', T, 2.6) +
    // Olho esquerdo: semicerrado, sob a sobrancelha baixa.
    P('M57,68 L95,82 L93,90 L58,78Z', T) + P('M61,93 Q78,89 94,95 Q78,99 61,93Z', B, contorno(2.6)) + P('M61,93 Q78,87 94,95 L94,93 Q78,81 61,91Z', T) + C(81, 95, 2.8, T) + L('M64,104 Q77,108 90,104', T, 2.2) +
    // Olho direito: sobrancelha lá em cima e a pálpebra puxada, arregalado.
    L('M105,67 Q122,48 143,62', T, 7) +
    P('M103,92 Q120,68 139,90 Q137,112 120,114 Q108,108 103,92Z', B, contorno(3.4)) +
    P('M106,96 Q120,112 137,94 Q135,111 120,112 Q110,108 106,96Z', K) +
    C(121, 89, 9, T) + C(118, 86, 2.6, B) +
    // Nariz e boca torta.
    P('M97,90 L86,128 Q96,134 106,127 L100,124Z', T) +
    L('M78,146 Q96,138 116,146 L122,152', T, 4.6) + goiva(76, 140, 12, 112, 2, T) + L('M90,156 Q100,153 110,157', T, 2.2) +
    // A mão vem de baixo: o indicador na pálpebra, os outros dedos dobrados.
    P('M112,119 C111,110 126,110 128,119 L137,152 C150,150 164,158 168,172 C176,186 178,196 184,210 L126,210 C118,196 112,180 116,164 C116,156 120,152 122,154Z', B, contorno(4)) +
    L('M123,156 Q134,152 137,152 M118,168 Q136,162 148,166 M119,182 Q138,176 156,180', T, 3) +
    P('M115,119 Q120,111 125,119 Q120,123 115,119Z', V, contorno(1.8)) + goiva(156, 176, 30, 62, 2, T),
  // Gaúcho magro e sério, de vincha, com a adaga erguida ao lado do rosto.
  adagueiro: () =>
    cenario(V, B, T, 27) +
    // Cabelo liso até os ombros.
    P('M82,22 C112,20 128,44 126,74 C126,110 134,136 144,158 L122,150 L112,160 L52,160 L42,150 L22,160 C32,136 40,110 38,74 C36,44 52,20 82,22Z', T, contorno(2.4, B)) +
    G('translate(-24 0)',
      P(OMBROS, T, contorno(4, B)) + espelho(vezes(6, (i) => goiva(18 + i * 8, 202 - i * 6, 24, -62 + i * 3, 2, B))) +
      P('M88,130 L112,130 L114,164 L86,164Z', B, contorno(3)) + P('M88,142 Q100,156 112,140 L113,152 Q100,164 87,154Z', T) +
      // Rosto fino, de queixo comprido e faces chupadas.
      P('M71,56 C72,34 128,34 129,56 L128,98 C126,112 120,116 118,130 C114,146 106,156 100,156 C94,156 86,146 82,130 C80,116 74,112 72,98Z', B, contorno(3.4)) +
      P('M128,88 C126,112 120,116 118,130 C114,146 106,154 102,155 C112,136 114,112 118,96Z', T) +
      goiva(76, 106, 26, 62, 3, T) +
      // Vincha colorada.
      P('M69,54 Q100,44 131,54 L131,68 Q100,58 69,68Z', K, contorno(3)) + vezes(5, (i) => goiva(77 + i * 11, 59 - Math.sin((i / 4) * Math.PI) * 4, 7, 40, 1.6, B)) +
      P('M71,62 C66,80 68,90 72,100 L76,70Z', T) +
      // Sobrancelhas fechadas e olhar reto.
      P('M74,77 L96,85 L96,91 L75,85Z M126,77 L104,85 L104,91 L125,85Z', T) +
      P('M76,93 Q85,89 95,94 Q85,100 76,93Z M124,93 Q115,89 105,94 Q115,100 124,93Z', B, contorno(2.2)) + C(86, 94, 3, T) + C(114, 94, 3, T) +
      P('M99,88 L93,118 L105,119Z', T) +
      // Bigode caído, de pontas compridas.
      espelho(P('M101,123 C90,118 78,124 76,140 C74,150 72,156 68,162 C80,158 84,146 86,138 C90,132 96,132 101,131Z', T)) +
      L('M92,138 L108,138', T, 3) +
      P('M74,156 Q100,176 126,156 L132,170 Q100,192 68,170Z', V, contorno(3.4)) + P('M94,180 L80,208 L98,204 L102,182Z M106,180 L122,208 L104,204 L98,182Z', V, contorno(3)) + C(100, 181, 8, V, contorno(3))
    ) +
    // A adaga grande: ponta aguda, lâmina clara, guarda em S e cabo na mão fechada.
    G('translate(-9 0)',
      P('M158,6 L177,48 L173,132 L143,132 L139,48Z', B, contorno(5.5)) +
      P('M158,14 L172,49 L169,130 L158,130Z', V) + L('M158,28 L158,130', T, 3.4) + L('M148,52 L150,100', T, 1.8) +
      P('M120,122 C118,136 128,142 138,142 L178,142 C186,142 188,148 188,156 C198,150 198,130 180,128 L138,128 C130,130 130,118 120,122Z', K, contorno(3.6)) +
      R(148, 142, 20, 48, T, contorno(3, B)) +
      P('M134,154 C142,146 172,146 180,154 C186,164 180,182 170,186 L146,186 C136,180 128,164 134,154Z', B, contorno(4)) +
      L('M137,164 Q158,158 180,164 M140,175 Q160,170 176,175', T, 3) + P('M136,156 C146,152 156,154 164,162 C154,164 144,164 136,156Z', B, contorno(3)) +
      P('M144,185 L172,185 L184,212 L138,212Z', T, contorno(3, B)) + C(158, 196, 4, K)
    ),
  // Dono de estância: cara larga, bigodão, chapéu bom, lenço de seda e a corrente do relógio no colete.
  estancieiro: () =>
    cenario(B, V, T, 31) +
    // Casaco, camisa e colete.
    P('M-10,210 C-4,160 40,142 100,140 C160,142 204,160 210,210Z', T, contorno(4)) +
    P('M46,210 L54,156 L100,170 L146,156 L154,210Z', V, contorno(3.6)) +
    espelho(P('M54,150 L76,210 L40,210 L34,178 L46,176 L36,164Z', T, contorno(2.6, B)) + vezes(5, (i) => goiva(4 + i * 6, 204 - i * 5, 22, -68 + i * 3, 2, B))) +
    // Corrente de ouro e o relógio.
    [186, 199].map((y) => C(100, y, 3.6, T)).join('') +
    L('M100,186 Q116,212 138,192', T, 8) + L('M100,186 Q116,212 138,192', B, 4.6, 'stroke-dasharray="6 3"') + C(141, 189, 8, B, contorno(3)) + L('M141,189 v-4 M141,189 h3', T, 2) +
    orelhas(52, 84) +
    // Cara redonda, de papada.
    P('M56,68 L144,68 C152,96 154,122 142,140 C132,156 116,160 100,160 C84,160 68,156 58,140 C46,122 48,96 56,68Z', B, contorno(3.6)) +
    sombra(147, 100, 7) + L('M70,148 Q100,164 130,148', T, 3) +
    P('M56,68 H144 L145,88 Q100,96 55,88Z', T) +
    // Olhos de quem faz conta, à sombra da aba.
    espelho(P('M66,86 Q80,82 94,89 L93,93 Q80,88 66,91Z', T) + P('M71,99 Q82,93 93,99 Q82,104 71,99Z', B, contorno(2.4)) + C(83, 99, 3.2, T) + goiva(72, 107, 18, 8, 1.6, T)) +
    P('M100,92 C96,108 88,116 90,122 C96,128 106,128 112,122 C112,116 104,108 100,92Z', B, contorno(3)) + P('M103,104 C106,112 112,118 110,123 C108,126 104,126 102,126Z', T) +
    // Bigodão que passa da cara.
    espelho(P('M100,124 C86,116 68,120 58,132 C50,142 40,142 32,132 C32,152 48,162 64,154 C76,148 82,140 100,139Z', T, contorno(2.4, B)) + goiva(92, 128, 34, 164, 2, B) + goiva(88, 134, 30, 160, 1.6, B) + goiva(58, 146, 22, 164, 1.6, B)) +
    barbicacho(57, 76, 160) +
    // Lenço de seda, cheio, com o passador.
    P('M66,156 C80,170 120,170 134,156 L140,170 C130,176 118,182 108,182 L122,204 C108,200 104,194 100,190 C96,194 92,200 78,204 L92,182 C82,182 70,176 60,170Z', K, contorno(3.6)) +
    goiva(72, 166, 20, 20, 2.4, B) + goiva(108, 172, 22, -22, 2.4, B) + goiva(88, 188, 14, 120, 1.8, B) +
    `<ellipse cx="100" cy="179" rx="10" ry="8" fill="${B}" stroke="${T}" stroke-width="3"/>` + C(100, 179, 3, K) +
    // Chapéu bom: copa alta vincada, fita com fivela e aba curta virada.
    P('M62,66 C56,30 62,12 80,12 C90,12 94,22 100,22 C106,22 110,12 120,12 C138,12 144,30 138,66Z', T, contorno(3, B)) +
    goiva(70, 42, 24, -78, 2.2, B) + goiva(130, 42, 24, -102, 2.2, B) + goiva(100, 24, 18, 90, 1.8, B) +
    P('M61,50 Q100,58 139,50 L139,66 Q100,74 61,66Z', B, contorno(3)) + L('M62,58 Q100,66 138,58', K, 6) + R(112, 55, 13, 12, B, contorno(3)) +
    P('M42,64 C50,70 70,66 100,66 C130,66 150,70 158,64 C166,74 144,84 100,84 C56,84 34,74 42,64Z', T, contorno(3, B)) +
    goiva(56, 76, 88, 2, 2.2, B),
};
