// Amuletos em estudo: existem só no simulador, para medir antes de o Henrique escolher quais entram no jogo.
// Importar este arquivo registra as definições em AMULETOS; eles só aparecem no Bolicho com `ofertarNovos(true)`.

import {
  AMULETOS,
  type Carta,
  type DefinicaoAmuleto,
  cartasGuardadas,
  IDS_AMULETOS,
  type IdAmuleto,
  type LeituraDaMao,
  envidoVencido,
  miuda,
  raivaDoAdversario,
  type OpcoesEnvido,
  forca,
} from '../../src/regras';

export type AmuletoEmEstudo = DefinicaoAmuleto;

const venceuVaza = (m: LeituraDaMao): Carta[] => m.vazas.filter((v) => v.vencedor === 0 && v.cartas[0]).map((v) => v.cartas[0]!);
/** Quantas vezes o adversário correu do seu truco nesta mão (0 ou 1). */
const correuDoTruco = (m: LeituraDaMao) => m.eventos.filter((e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco_nao_querido').length;
const doNaipe = (cs: readonly Carta[]) => Math.max(...cs.map((c) => cs.filter((x) => x.naipe === c.naipe).length));
const n1 = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');

/** Atalhos: devolvem o texto do efeito, ou null se não houve nada. */
type Pontuar = NonNullable<DefinicaoAmuleto['pontuar']>;
const lastro = (f: (...a: Parameters<Pontuar>) => number): Pontuar => (p, ctx, eu) => {
  const x = f(p, ctx, eu);
  p.lastro += x;
  return x ? `+${n1(x)} Lastro` : null;
};
const gana = (f: (...a: Parameters<Pontuar>) => number): Pontuar => (p, ctx, eu) => {
  const x = f(p, ctx, eu);
  p.gana += x;
  return x ? `+${n1(x)} Gana` : null;
};
const vezes = (f: (...a: Parameters<Pontuar>) => number): Pontuar => (p, ctx, eu) => {
  const x = f(p, ctx, eu);
  p.gana *= x;
  return x !== 1 ? `×${n1(x)} Gana` : null;
};

/** Soma as cartas guardadas desta mão ao estado do amuleto e devolve o total da corrida. */
const juntar = (m: LeituraDaMao, eu: { estado?: number }) => (eu.estado = (eu.estado ?? 0) + cartasGuardadas(m, 0).length);
function peDeMeia(x: number): AmuletoEmEstudo {
  return {
    nome: 'Pé-de-Meia', raridade: 'raro', preco: 9, estilos: ['truco'],
    descricao: `Cada carta guardada dá +${n1(x)} Gana permanente.`,
    pontuar: gana((_, { mao }, eu) => Math.round(juntar(mao, eu) * x * 100) / 100),
  };
}

export const NOVOS: Record<string, AmuletoEmEstudo> = {
  // ---------- Envido ----------
  prosa_fiada: {
    nome: 'Prosa Fiada', raridade: 'comum', preco: 4, estilos: ['envido'],
    descricao: 'Vencer o envido com 25 pontos ou menos dá +3 Gana.',
    pontuar: gana((_, { mao }) => { const e = envidoVencido(mao, 0); return e > 0 && e <= 25 ? 3 : 0; }),
  },
  // ---------- Flor ----------
  botao_de_flor: {
    nome: 'Botão de Flor', raridade: 'comum', preco: 4, estilos: ['flor'],
    descricao: '+15 de Lastro na mão em que faltou 1 carta para a flor (2 do mesmo naipe).',
    pontuar: lastro((_, { mao }) => (!mao.temFlorDe(0) && doNaipe(mao.cartasIniciais[0]) === 2 ? 15 : 0)),
  },
  coroa_de_flores: {
    nome: 'Coroa de Flores', raridade: 'epico', preco: 13, estilos: ['flor'],
    descricao: 'Na mão em que você tem flor, Gana ×2.',
    pontuar: vezes((_, { mao }) => (mao.temFlorDe(0) ? 2 : 1)),
  },
  // ---------- Blefe ----------
  assobio: {
    nome: 'Assobio', raridade: 'comum', preco: 4, estilos: ['truco'],
    descricao: 'O adversário correu do seu truco antes de você vencer uma vaza: +1 Gana.',
    pontuar: gana((_, { mao }) => (correuDoTruco(mao) && !venceuVaza(mao).length ? 1 : 0)),
  },
  riso_frouxo: {
    nome: 'Riso Frouxo', raridade: 'incomum', preco: 6, estilos: ['truco'],
    descricao: '+1 Gana por ponto de raiva do adversário (até +3).',
    pontuar: gana((_, { mao, anteriores }) => raivaDoAdversario([...(anteriores ?? []), mao])),
  },
  // ---------- Miudeza ----------
  sabugo: {
    nome: 'Sabugo de Milho', raridade: 'comum', preco: 3, estilos: ['miudeza'],
    descricao: 'Ganha 1 pila por mão em que um 4, 5 ou 6 seu venceu vaza.',
    pilaPorMao: (mao) => (venceuVaza(mao).some(miuda) ? 1 : 0),
  },
  escadinha: {
    nome: 'Tropa Miúda', raridade: 'raro', preco: 8, estilos: ['miudeza'],
    descricao: 'Com as 3 cartas 4, 5 ou 6, Gana ×3.',
    pontuar: vezes((_, { mao }) => (mao.cartasIniciais[0].every(miuda) ? 3 : 1)),
  },
  // ---------- 2ª leva: cartas guardadas que crescem ----------
  pe_de_meia: peDeMeia(0.2),
  // ---------- 2ª leva: envido ----------
  repente: {
    nome: 'Repente', raridade: 'incomum', preco: 6, estilos: ['envido'],
    descricao: 'Vencer um envido que o adversário cantou primeiro dá +5 Gana.',
    pontuar: gana((_, { mao }) => {
      const primeiro = mao.eventos.find((e) => e.tipo === 'cantou' && e.canto.includes('envido'));
      return envidoVencido(mao, 0) && primeiro?.tipo === 'cantou' && primeiro.jogador === 1 ? 5 : 0;
    }),
  },
  // ---------- 2ª leva: miudeza ----------
  rasteira: {
    nome: 'Rasteira', raridade: 'raro', preco: 8, estilos: ['miudeza'],
    descricao: 'Vencer uma vaza com um 4, 5 ou 6 e depois vencer a mão dá Gana ×3.',
    pontuar: vezes((_, { mao }) => (mao.vencedor === 0 && venceuVaza(mao).some(miuda) ? 3 : 1)),
  },
};
export const IDS_NOVOS = Object.keys(NOVOS) as IdAmuleto[];
Object.assign(AMULETOS, NOVOS);

// Forças alternativas dos que crescem, só para a triagem (de presente, fora do Bolicho).
export const VARIANTES: Record<string, AmuletoEmEstudo> = {
  pe_de_meia_05: peDeMeia(0.05), pe_de_meia_1: peDeMeia(0.1),
};
Object.assign(AMULETOS, VARIANTES);

const ANTIGOS = [...IDS_AMULETOS];
/** Põe (ou tira) os amuletos em estudo entre os que o Bolicho oferece neste processo. */
export function ofertarNovos(sim: boolean): void {
  IDS_AMULETOS.splice(0, IDS_AMULETOS.length, ...ANTIGOS, ...(sim ? IDS_NOVOS : []));
}

// ---------- Facilitadores de build (em estudo, nunca no Bolicho) ----------
const facilitador = (nome: string, estilo: 'envido' | 'flor' | 'miudeza' | 'parda' | 'truco' | 'manilha', descricao: string): AmuletoEmEstudo => ({
  nome, raridade: 'incomum', preco: 6, estilos: [estilo], descricao,
});
Object.assign(AMULETOS, {
  bombacha_de_gala: facilitador('Bombacha de Gala', 'envido', 'Sota, cavalo e rei valem 5 no seu envido.'),
  sete_leguas: facilitador('Sete-Léguas', 'envido', 'Seu 7 conta como qualquer naipe no envido.'),
  poncho_de_duas_caras: facilitador('Poncho de Duas Caras', 'flor', 'Na sua flor, espadas e paus são um naipe só, e copas e ouros também.'),
  balaio_de_miudas: facilitador('Balaio de Miúdas', 'miudeza', 'Seu mate puxa primeiro 4, 5 e 6.'),
  cola_de_sapateiro: facilitador('Cola de Sapateiro', 'parda', 'Sua carta empata com a que está um degrau acima.'),
  mao_no_bolso: facilitador('Mão no Bolso', 'truco', 'Quando o outro corre, as cartas já jogadas também contam como guardadas.'),
  sete_irmaos: facilitador('Sete Irmãos', 'manilha', 'Seus 7 de copas e de paus vencem os 3.'),
} satisfies Record<string, AmuletoEmEstudo>);

export function regrasNovas(ids: ReadonlySet<string>, r: OpcoesEnvido): OpcoesEnvido {
  return {
    ...r,
    ...(ids.has('bombacha_de_gala') && { figurasValem: 5 }),
    ...(ids.has('sete_leguas') && { seteCoringa: true }),
    ...(ids.has('poncho_de_duas_caras') && { coresNaFlor: true }),
  };
}

type Comparar = (a: Carta, b: Carta) => number;
/** `a` é a carta do jogador e `b` a do adversário. */
export function compararNovo(ids: ReadonlySet<string>, base: Comparar): Comparar {
  let c = base;
  if (ids.has('sete_irmaos')) {
    const antes = c;
    // Logo acima do 3 (força 10): perde só para as manilhas.
    c = (a, b) => (a.numero === 7 && (a.naipe === 'copas' || a.naipe === 'paus') ? (forca(b) <= 10 ? 1 : -1) : antes(a, b));
  }
  if (ids.has('cola_de_sapateiro')) {
    const antes = c;
    c = (a, b) => (forca(b) - forca(a) === 1 ? Math.max(0, antes(a, b)) : antes(a, b));
  }
  return c;
}
