/**
 * Retratos dos adversários: o Peão, o Capataz, os 10 Patrões e as Assombrações.
 * Gente sai de dia, com o campo atrás; assombração, em fundo de noite.
 * Os que só servem de perfil no versus estão em `perfis.ts`.
 */
import { loboFrente, porco, teiniagua } from '../gravura/assombracoes';
import { B, C, G, K, L, P, R, T, V, folha, goiva, vezes } from '../gravura/base';
import { type Gaucho, gaucho } from '../gravura/gaucho';
import { cenario, coxilha, vento } from '../gravura/paisagem';
import { NEMESIS } from './nemesis';
import { PERFIS } from './perfis';
import { type Pessoa, comadre, pessoa } from './pessoas';

const busto = (g: Gaucho) => G('translate(8 14) scale(.615)', gaucho(g));

/** Relho no ombro do Capataz. */
const RELHO = L('M168,206 L182,112', T, 12) + L('M168,206 L182,112', B, 3.4) + L('M182,112 C200,86 170,74 166,96 C164,112 184,116 192,98', T, 5.5);
/** Laço enrolado do Domador. */
const LACO = [23, 14]
  .map((r) => `<ellipse cx="160" cy="170" rx="${r + 6}" ry="${r}" fill="none" stroke="${T}" stroke-width="10"/><ellipse cx="160" cy="170" rx="${r + 6}" ry="${r}" fill="none" stroke="${B}" stroke-width="5" stroke-dasharray="7 3"/>`)
  .join('');

const DO_CAMPO: Record<string, () => string> = {
  peao: () => cenario(V, B, T, 5) + busto({ barba: 'nenhuma', lenco: B, faixa: K }),
  capataz: () => cenario(B, V, T, 7) + busto({ barba: 'bigode', bravo: true, faixa: K }) + RELHO,
  tropeiro: () => cenario(V, B, T, 3) + busto({}),
  castelhano: () => cenario(B, V, T, 7) + busto({ chap: 'boina', barba: 'bigode', faixa: K }),
  domador: () => cenario(V, B, T, 9) + busto({ barba: 'bigode', pala: K, lenco: B, faixa: B, bravo: true }) + LACO,
  posteiro: () => cenario(B, V, T, 4) + busto({ chap: 'palha', branca: true, faixa: K, cano: T }),
};

const DA_VILA: Record<string, Pessoa | null> = {
  delegado: { chapeu: 'quepe', rosto: 'bigode', roupa: 'farda', cor: K, bravo: true },
  bolicheiro: { chapeu: 'careca', rosto: 'bigode', roupa: 'avental', cor: K, sorriso: true },
  comadre: null,
  juiz_de_paz: { chapeu: 'grisalho', rosto: 'bigode_branco', roupa: 'terno', cor: K, oculos: true },
  charlatao: { chapeu: 'coco', rosto: 'bigode_enrolado', roupa: 'terno', cor: K, sorriso: true },
  agiota: { chapeu: 'cartola', rosto: 'bigode_fino', roupa: 'terno', cor: K, monoculo: true },
};

/** Noite com lua, atrás das assombrações. */
const noite = (seed: number, lua?: [number, number, number]) =>
  R(0, 0, 200, 200, T) + (lua ? C(lua[0], lua[1], lua[2], B) + vento(lua[0] - lua[2], lua[1] - lua[2] * 0.6, lua[2] * 1.6, lua[2] * 1.3, 6, T, seed + 3, 36, 2.2) : '') + vento(0, 8, 200, 130, 15, V, seed, 56, 1.8);

const COBRA = 'M-10,150 C30,184 70,170 74,146 C78,118 112,112 132,128 C158,148 190,132 180,102 C172,78 140,84 118,78';

const ASSOMBRACOES: Record<string, () => string> = {
  boitata: () =>
    noite(8, [160, 40, 22]) +
    coxilha(-10, 210, 156, 8, 40, 20, 210, V, T, 9, 18).s +
    L(COBRA, T, 36, 'stroke-linecap="round"') +
    L(COBRA, K, 27, 'stroke-linecap="round"') +
    L(COBRA, B, 9, 'stroke-dasharray="3 10"') +
    P('M132,54 C120,26 72,20 52,42 L24,62 C18,72 26,82 40,82 L56,84 C76,106 126,106 134,82Z', K, `stroke="${T}" stroke-width="5"`) +
    P('M24,68 C40,76 60,76 76,70 L70,82 L40,82 C28,82 20,76 24,68Z', T) +
    P('M34,72 L38,82 L42,73Z M50,74 L55,83 L59,73Z', B) +
    C(86, 52, 17, T) + C(84, 52, 12, V) + C(82, 52, 5, T) +
    vezes(5, (i) => goiva(98 + i * 6, 34 + i * 6, 20, 30 + i * 8, 2.4, B)),
  // Metade princesa, metade lagartixa, com o carbúnculo aceso na testa.
  teiniagua: () => noite(12) + G('translate(-366 -276) scale(.815)', teiniagua()),
  // Contra a lua cheia, de lenço no pescoço.
  lobisomem: () => R(0, 0, 200, 200, T) + C(100, 84, 82, B) + vezes(9, (i) => goiva(i % 2 ? 176 : 22, 34 + i * 13, i % 2 ? -44 : 46, 0, 2.4, T)) + G('translate(100 322) scale(.98)', loboFrente()),
  // Pescoço de mula com fogo no lugar da cabeça.
  mula_sem_cabeca: () =>
    noite(5) +
    P('M96,120 C60,104 70,72 58,50 C76,58 78,44 74,26 C94,36 96,20 92,-4 C116,12 116,30 112,44 C124,38 126,26 124,16 C148,40 140,58 136,70 C146,66 148,58 148,50 C162,80 146,110 124,122Z', K, `stroke="${T}" stroke-width="4"`) +
    P('M100,120 C80,104 88,84 82,70 C94,74 96,60 96,46 C112,58 108,72 108,80 C116,76 118,70 118,62 C130,84 126,106 116,120Z', B) +
    P('M18,206 C22,176 48,170 66,150 C78,136 82,124 84,112 C96,120 118,120 134,110 C138,136 150,160 178,176 C188,184 192,196 194,206Z', T, `stroke="${B}" stroke-width="3"`) +
    P('M134,110 C138,136 150,160 178,176 L184,166 C166,152 156,132 150,104Z', B, `stroke="${T}" stroke-width="3"`) +
    vezes(8, (i) => goiva(142 + i * 5, 116 + i * 7, 16, 20 - i * 2, 2, T)) +
    vezes(12, (i) => goiva(88 + i * 3.6, 130 + i * 5.4, 26, 116 - i * 3, 2, B)) +
    L('M82,126 C100,136 122,134 138,124 M80,140 C102,152 126,150 146,138', V, 5) + C(110, 146, 7, K, `stroke="${B}" stroke-width="3"`),
  // O vestido e o véu brancos, o rosto na sombra do véu.
  noiva_da_serra: () =>
    noite(21, [44, 44, 26]) +
    P('M100,10 C146,8 160,50 160,88 C162,126 176,160 206,206 L-6,206 C24,160 38,126 40,88 C40,50 54,12 100,10Z', B) +
    P('M100,30 C134,30 142,60 141,92 C140,130 150,160 160,206 L40,206 C50,160 60,130 59,92 C58,60 66,30 100,30Z', T) +
    vezes(6, (i) => goiva(66 + i * 2, 74 + i * 14, 48, 92 + i, 1.8, V) + goiva(134 - i * 2, 74 + i * 14, 48, 88 - i, 1.8, V)) +
    vezes(7, (i) => goiva(48 - i * 4, 84 + i * 15, 48, 104 + i * 2, 2.2, T) + goiva(152 + i * 4, 84 + i * 15, 48, 76 - i * 2, 2.2, T)) +
    P('M90,124 L110,124 L113,156 L87,156Z', V) +
    P('M54,206 C58,172 78,158 90,152 Q100,164 110,152 C122,158 142,172 146,206Z', B, `stroke="${T}" stroke-width="3"`) +
    vezes(6, (i) => goiva(70 + i * 12, 178 + (i % 2) * 5, 22, 92 - i, 2, T)) +
    P('M100,52 C124,52 130,72 129,94 C128,118 112,136 100,138 C88,136 72,118 71,94 C70,72 76,52 100,52Z', B, `stroke="${T}" stroke-width="3"`) +
    P('M129,94 C128,118 112,136 100,138 C112,126 118,110 116,84 Q124,80 129,94Z', V) +
    // Olhos fundos, sem pupila, e o choro.
    P('M77,86 Q88,78 97,90 Q88,104 78,96Z M123,86 Q112,78 103,90 Q112,104 122,96Z', T) +
    C(88, 92, 2.6, B) + C(112, 92, 2.6, B) +
    L('M84,100 L82,116 M116,100 L118,114', T, 2) +
    L('M100,96 L97,110 L102,111', T, 2.4) +
    P('M91,121 Q96,117 100,120 Q104,117 109,121 Q100,128 91,121Z', K) +
    // Grinalda de flor do campo.
    vezes(7, (i) => {
      const a = Math.PI * (1.14 + i * 0.12);
      const x = 100 + Math.cos(a) * 45;
      const y = 66 + Math.sin(a) * 38;
      return C(x, y, 8, B, `stroke="${T}" stroke-width="2.6"`) + C(x, y, 2.4, T);
    }),
  // O tropeiro de sempre, só que feito de cerração e com os olhos em brasa.
  fantasma_tropeiro: () =>
    noite(33) +
    busto({ olho: 'brasa', lenco: 'pano', faixa: T }).replaceAll(B, V).replaceAll('pano', V).replaceAll('brasa', K) +
    vento(-10, 158, 220, 44, 20, T, 6, 90, 6) +
    vento(-10, 150, 220, 50, 12, V, 9, 90, 3),
  // O tocador do baile: morto pálido de cabeça tombada, com a corda no lugar do lenço. (Caveira de chapéu lembra México.)
  baile_dos_enforcados: () =>
    noite(41, [160, 46, 24]) +
    P('M-4,206 C8,164 58,152 84,146 L116,146 C142,152 192,164 204,206Z', T, `stroke="${B}" stroke-width="3"`) +
    vezes(5, (i) => goiva(44 - i * 9, 166 + i * 5, 36, 100 + i * 3, 2, B) + goiva(156 + i * 9, 166 + i * 5, 36, 80 - i * 3, 2, B)) +
    G('rotate(13 100 140)',
      // Cabelo escorrido, rosto encovado e bigode caído.
      P('M100,26 C136,24 148,52 145,84 C144,104 150,118 146,134 L130,122 L70,122 L54,134 C50,118 56,104 55,84 C52,52 64,28 100,26Z', T, `stroke="${B}" stroke-width="3"`) +
      P('M84,118 h32 l4,38 h-40Z', V, `stroke="${T}" stroke-width="3"`) +
      P('M100,42 C126,42 133,62 131,84 C130,110 114,134 100,135 C86,134 70,110 69,84 C67,62 74,42 100,42Z', B, `stroke="${T}" stroke-width="3.5"`) +
      P('M69,62 C72,42 88,34 104,36 C96,46 86,52 80,68 C77,78 74,86 70,92Z M131,62 C130,46 118,36 104,36 C108,46 118,50 122,66 C125,76 127,84 130,90Z', T) +
      P('M75,78 C79,69 92,71 94,80 C93,91 80,93 75,78Z M125,78 C121,69 108,71 106,80 C107,91 120,93 125,78Z', T) +
      C(85, 81, 3.2, K) + C(115, 81, 3.2, K) +
      L('M80,94 l-2,12 M120,94 l2,12', V, 3) +
      L('M101,84 L97,102 L105,103', T, 3) +
      P('M100,107 C92,105 84,109 78,124 C88,118 94,115 100,114 C106,115 112,118 122,124 C116,109 108,105 100,107Z', T) +
      L('M92,122 Q100,118 108,122', T, 2.6) +
      vezes(4, (i) => goiva(130, 88 + i * 7, -14, 14, 2, T))) +
    // Corda do pescoço, com o nó e a ponta cortada.
    L('M70,152 Q100,172 130,152', T, 15) + L('M70,152 Q100,172 130,152', B, 9) + vezes(9, (i) => L(`M${72 + i * 7},${151 + 9 * Math.sin((i / 8) * Math.PI)} l5,8`, T, 2)) +
    P('M90,160 h20 l-2,28 h-16Z', B, `stroke="${T}" stroke-width="3"`) + vezes(4, (i) => L(`M91,${168 + i * 6} l18,-3`, T, 2.4)) + L('M96,188 L92,206 M102,188 L103,206 M106,188 L112,204', B, 3),
  // Sai da lagoa até os ombros, com o cabelo virando água.
  mae_dagua: () => {
    const agua = (y: number, cor: string, corte: string) =>
      P(`M-10,206 V${y} ${vezes(6, () => 'q10,-12 20,0 t20,0 ')}V206Z`, cor, `stroke="${T}" stroke-width="3"`) + vezes(8, (i) => goiva(6 + ((i * 67) % 170), y + 12 + ((i * 11) % 22), 34, 0, 2.2, corte));
    return (
      noite(17, [150, 42, 30]) +
      P('M100,16 C140,14 150,48 148,80 C146,112 170,130 178,170 L186,206 L14,206 L22,170 C30,130 54,112 52,80 C50,48 60,18 100,16Z', V, `stroke="${B}" stroke-width="3"`) +
      vezes(9, (i) => goiva(60 - i * 3, 50 + i * 14, 54, 106 + i, 2.6, T) + goiva(140 + i * 3, 50 + i * 14, 54, 74 - i, 2.6, T)) +
      vezes(5, (i) => goiva(100 + (i - 2) * 8, 24, 24, 90 - (i - 2) * 24, 2.2, T)) +
      P('M88,122 L112,122 L116,150 C140,154 154,166 158,196 L42,196 C46,166 60,154 84,150Z', B, `stroke="${T}" stroke-width="3"`) +
      P('M100,44 C126,46 130,68 129,90 C127,114 112,132 100,134 C88,132 73,114 71,90 C70,68 74,46 100,44Z', B, `stroke="${T}" stroke-width="3.5"`) +
      P('M129,90 C127,114 112,132 100,134 C112,120 118,104 115,80 Q124,74 129,90Z', V) +
      P('M75,78 Q86,69 96,76 L96,80 Q86,75 76,82Z M125,78 Q114,69 104,76 L104,80 Q114,75 124,82Z', T) +
      P('M75,90 Q86,81 96,90 Q86,97 75,90Z M125,90 Q114,81 104,90 Q114,97 125,90Z', V, `stroke="${T}" stroke-width="3"`) +
      L('M86,85 v10 M114,85 v10', T, 3) +
      L('M100,92 L97,107 L103,108', T, 2.6) +
      P('M90,118 Q96,113 100,116 Q104,113 111,118 Q100,127 90,118Z', K) +
      // Aguapé no cabelo.
      G('translate(134 52)', vezes(6, (i) => `<ellipse cx="0" cy="-11" rx="6" ry="11" transform="rotate(${i * 60})" fill="${K}" stroke="${T}" stroke-width="2.4"/>`) + C(0, 0, 5, B, `stroke="${T}" stroke-width="2"`)) +
      agua(166, V, T) +
      agua(184, T, V)
    );
  },
  // Metade mulher, metade porca, com os leitões na volta.
  porca_dos_sete_leitoes: () =>
    noite(27, [38, 42, 24]) +
    // Vestido de gente, com o decote rasgado.
    P('M14,206 C20,170 52,154 78,148 L122,148 C148,154 180,170 186,206Z', K, `stroke="${B}" stroke-width="3"`) +
    vezes(6, (i) => goiva(58 - i * 7, 168 + i * 4, 40, 98 + i * 3, 2.4, T) + goiva(142 + i * 7, 168 + i * 4, 40, 82 - i * 3, 2.4, T)) +
    // Cabelo comprido de gente.
    P('M100,26 C136,24 146,52 146,84 C148,116 158,136 168,160 L148,152 L146,172 L130,150 L70,150 L54,172 L52,152 L32,160 C42,136 52,116 54,84 C54,52 64,28 100,26Z', T, `stroke="${B}" stroke-width="3"`) +
    vezes(6, (i) => goiva(58 - i, 82 + i * 11, 34, 100 + i * 2, 2, V) + goiva(142 + i, 82 + i * 11, 34, 80 - i * 2, 2, V)) +
    // Orelhas caídas.
    P('M74,58 C58,36 38,38 26,52 C38,56 42,66 46,82 C56,84 68,76 74,58Z M126,58 C142,36 162,38 174,52 C162,56 158,66 154,82 C144,84 132,76 126,58Z', B, `stroke="${T}" stroke-width="4"`) +
    P('M68,60 C58,48 48,48 40,54 C48,58 50,66 52,74 C60,74 64,68 68,60Z M132,60 C142,48 152,48 160,54 C152,58 150,66 148,74 C140,74 136,68 132,60Z', K) +
    // Cabeça e focinho.
    P('M100,44 C128,44 140,64 140,90 C140,122 124,146 100,148 C76,146 60,122 60,90 C60,64 72,44 100,44Z', B, `stroke="${T}" stroke-width="4"`) +
    vezes(5, (i) => goiva(136 - i, 92 + i * 8, -18, 10, 2, T)) + vezes(3, (i) => goiva(90 + i * 7, 52, 14, 86 + i * 4, 1.8, T)) +
    P('M68,74 L94,82 L93,88 L69,81Z M132,74 L106,82 L107,88 L131,81Z', T) +
    P('M72,90 Q82,84 92,92 Q82,98 72,90Z M128,90 Q118,84 108,92 Q118,98 128,90Z', K, `stroke="${T}" stroke-width="3"`) +
    `<ellipse cx="100" cy="114" rx="23" ry="17" fill="${V}" stroke="${T}" stroke-width="4"/><ellipse cx="91" cy="114" rx="4.4" ry="7" fill="${T}"/><ellipse cx="109" cy="114" rx="4.4" ry="7" fill="${T}"/>` +
    L('M80,135 Q100,143 120,135', T, 3.6) +
    P('M80,136 L77,124 L87,138Z M120,136 L123,124 L113,138Z', B, `stroke="${T}" stroke-width="2.4"`) +
    [[40, 190, 0.5], [160, 190, -0.5]].map(([x, y, s]) => G(`translate(${x} ${y}) scale(${s} ${Math.abs(s!)})`, G('scale(1.12)', porco(T)) + porco(B) + C(-46, -30, 3.4, T))).join(''),
};

export const IDS_RETRATO = [...Object.keys(DO_CAMPO), ...Object.keys(DA_VILA), ...Object.keys(NEMESIS), ...Object.keys(ASSOMBRACOES), ...Object.keys(PERFIS)];

export function svgRetrato(id: string): string {
  const visagem = ASSOMBRACOES[id];
  const p = DA_VILA[id];
  const arte = (visagem ?? DO_CAMPO[id] ?? NEMESIS[id] ?? PERFIS[id])?.() ?? cenario(V, B, T, id.length) + (p ? pessoa(p) : comadre(K));
  const quadro = `<clipPath id="quadro"><rect x="0" y="0" width="200" height="200"/></clipPath><g clip-path="url(#quadro)">${arte}</g>` + L('M4,4 h192 v192 h-192Z', visagem ? B : T, 7);
  return folha('0 0 200 200', quadro, { falhas: true, fundo: R(4, 4, 192, 192, V) });
}
