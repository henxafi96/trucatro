import { type Carta, compararCartas, forca, lastro } from './cartas';
import type { OpcoesEnvido } from './envido';
import {
  GANA_POR_CANTO,
  GLORIA_POR_TENTO,
  type PassoPontuacao,
  type ResumoGloria,
  cartasGuardadas,
  envidoVencido,
  florVencida,
} from './gloria';
import type { Canto, Mao, MotivoPontos } from './mao';
import type { ContextoPontuacao } from './mesa';

export type Raridade = 'comum' | 'incomum' | 'raro';

/**
 * Estilo de jogo a que o amuleto pertence. O Bolicho prefere oferecer amuletos
 * do mesmo estilo dos que você já tem, para as peças de uma build aparecerem juntas.
 */
export type Estilo = 'envido' | 'flor' | 'truco' | 'naipe' | 'miudeza';

/** Um amuleto que o jogador carrega. Dados simples, para poder salvar a corrida. */
export interface AmuletoNaCorrida {
  id: IdAmuleto;
  /** Estado acumulado (ex.: Gana ganha pelo Galo de Briga). */
  estado?: number;
}

/** Pontuação em construção: amuletos mexem em lastro e gana, da esquerda para a direita. */
export interface PontuacaoEmAndamento {
  lastro: number;
  gana: number;
  /** O que cada amuleto fez, para mostrar na tela. */
  efeitos: { amuleto: string; texto: string }[];
}

export interface ContextoAmuleto extends ContextoPontuacao {
  amuletos: readonly AmuletoNaCorrida[];
}

export interface DefinicaoAmuleto {
  nome: string;
  descricao: string;
  raridade: Raridade;
  preco: number;
  /** Mexe na pontuação da mão. Devolve um texto curto se fez algo. */
  pontuar?: (p: PontuacaoEmAndamento, ctx: ContextoAmuleto, eu: AmuletoNaCorrida) => string | null;
  matesExtras?: number;
  /** Muda a força das cartas no truco (para os dois jogadores). */
  forca?: (c: Carta, base: number) => number;
  /** Mostra uma carta do adversário no começo de cada mão. */
  revelaCarta?: boolean;
  /** Ajusta os tentos que o adversário leva da mão. */
  tentosAdversario?: (mao: Mao, tentos: number) => number;
  /** Regras de envido e flor que o amuleto dá ao jogador. */
  envido?: OpcoesEnvido;
  /** O adversário não pode subir o truco (retruco e vale quatro). */
  adversarioNaoSobe?: boolean;
  /** Pila ganho ao fim de cada mão. */
  pilaPorMao?: (mao: Mao) => number;
  /** O adversário fica mais medroso para aceitar o seu truco. */
  adversarioMedroso?: boolean;
  estilos?: Estilo[];
}

const TRUCOS: Canto[] = ['truco', 'retruco', 'vale_quatro'];
const ENVIDOS: Canto[] = ['envido', 'real_envido', 'falta_envido'];
const MOTIVOS_TRUCO: MotivoPontos[] = ['truco', 'truco_nao_querido', 'baralho'];
const NAO_QUERO: MotivoPontos[] = ['truco_nao_querido', 'envido_nao_querido', 'contraflor_nao_querida'];

/** Cartas do jogador que venceram vazas nesta mão. */
function cartasVencedoras(mao: Mao): Carta[] {
  return mao.vazas.filter((v) => v.vencedor === 0 && v.cartas[0]).map((v) => v.cartas[0]!);
}

/** Cartas que o jogador jogou nesta mão, vencendo a vaza ou não. */
function cartasJogadas(mao: Mao): Carta[] {
  return mao.vazas.filter((v) => v.cartas[0]).map((v) => v.cartas[0]!);
}

const miuda = (c: Carta) => c.numero >= 4 && c.numero <= 6;

function cantosDoJogador(mao: Mao): Canto[] {
  return mao.cantosVencidos.filter((c) => c.jogador === 0).map((c) => c.canto);
}

export type IdAmuleto =
  | 'cuia_do_vo'
  | 'bomba_de_prata'
  | 'espora_gasta'
  | 'cusco_fiel'
  | 'pala_de_la'
  | 'chaleira_chiando'
  | 'fumo_de_corda'
  | 'saldo_de_fronteira'
  | 'ferradura_torta'
  | 'radio_de_pilha'
  | 'tropilha'
  | 'faca_de_ponta'
  | 'galo_de_briga'
  | 'chapeu_de_aba_larga'
  | 'poncho_velho'
  | 'erva_nova'
  | 'garrucha'
  | 'boleadeira'
  | 'relogio_de_bolso'
  | 'laco_trancado'
  | 'gaita_ponteada'
  | 'gaita_de_oito_baixos'
  | 'pelego'
  | 'lenco_colorado'
  | 'rosario_de_copas'
  | 'guaiaca'
  | 'cara_de_pau'
  | 'rebenque'
  | 'taba'
  | 'chiripa';

export const AMULETOS: Record<IdAmuleto, DefinicaoAmuleto> = {
  cuia_do_vo: {
    nome: 'Cuia do Vô',
    descricao: '+1 Gana em toda mão em que você ganhou o envido.',
    raridade: 'comum',
    preco: 4,
    estilos: ['envido'],
    pontuar: (p, { mao }) => {
      if (!cantosDoJogador(mao).some((c) => ENVIDOS.includes(c))) return null;
      p.gana += 1;
      return '+1 Gana';
    },
  },
  bomba_de_prata: {
    nome: 'Bomba de Prata',
    descricao: '+2 Gana se você venceu a mão sendo pé (sem ser mão).',
    raridade: 'comum',
    preco: 4,
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0 || mao.mao !== 1) return null;
      p.gana += 2;
      return '+2 Gana';
    },
  },
  espora_gasta: {
    nome: 'Espora Gasta',
    descricao: 'Cada truco querido que você vence dá +20 de Lastro.',
    raridade: 'comum',
    preco: 4,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      const n = cantosDoJogador(mao).filter((c) => TRUCOS.includes(c)).length;
      if (!n) return null;
      p.lastro += 20 * n;
      return `+${20 * n} Lastro`;
    },
  },
  cusco_fiel: {
    nome: 'Cusco Fiel',
    descricao: 'Se perder a primeira vaza e ainda vencer a mão, +3 Gana.',
    raridade: 'comum',
    preco: 5,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0 || mao.vazas[0]?.vencedor !== 1) return null;
      p.gana += 3;
      return '+3 Gana';
    },
  },
  pala_de_la: {
    nome: 'Pala de Lã',
    descricao: 'Sota, cavalo e rei dão +8 de Lastro ao vencer vaza.',
    raridade: 'comum',
    preco: 5,
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).filter((c) => c.numero >= 10).length;
      if (!n) return null;
      p.lastro += 8 * n;
      return `+${8 * n} Lastro`;
    },
  },
  chaleira_chiando: {
    nome: 'Chaleira Chiando',
    descricao: '+1 mate por mesa.',
    raridade: 'comum',
    preco: 5,
    matesExtras: 1,
  },
  fumo_de_corda: {
    nome: 'Fumo de Corda',
    descricao: '+10 de Lastro por carta de paus que venceu vaza.',
    raridade: 'comum',
    preco: 4,
    estilos: ['naipe'],
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).filter((c) => c.naipe === 'paus').length;
      if (!n) return null;
      p.lastro += 10 * n;
      return `+${10 * n} Lastro`;
    },
  },
  saldo_de_fronteira: {
    nome: 'Saldo de Fronteira',
    descricao: 'Ganha 1 pila a cada flor cantada, por qualquer um.',
    raridade: 'comum',
    preco: 3,
    estilos: ['flor'],
    pilaPorMao: (mao) => mao.eventos.filter((e) => e.tipo === 'cantou' && e.canto === 'flor').length,
  },
  ferradura_torta: {
    nome: 'Ferradura Torta',
    descricao: 'Os 4 empatam com os 3 no truco (vale para os dois lados).',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    forca: (c, base) => (c.numero === 4 ? 10 : base),
  },
  radio_de_pilha: {
    nome: 'Rádio de Pilha',
    descricao: 'Mostra uma carta do adversário no começo de cada mão.',
    raridade: 'incomum',
    preco: 7,
    revelaCarta: true,
  },
  tropilha: {
    nome: 'Tropilha',
    descricao: '+1 Gana para cada amuleto Comum que você tem.',
    raridade: 'incomum',
    preco: 6,
    pontuar: (p, { amuletos }) => {
      const n = amuletos.filter((a) => AMULETOS[a.id].raridade === 'comum').length;
      if (!n) return null;
      p.gana += n;
      return `+${n} Gana`;
    },
  },
  faca_de_ponta: {
    nome: 'Faca de Ponta',
    descricao: 'Na primeira mão de cada mesa, Gana ×2.',
    raridade: 'incomum',
    preco: 7,
    pontuar: (p, { indiceMao }) => {
      if (indiceMao !== 0) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
  galo_de_briga: {
    nome: 'Galo de Briga',
    descricao: 'Cada vale quatro que você vence dá +1 Gana permanente a este amuleto.',
    raridade: 'raro',
    preco: 9,
    estilos: ['truco'],
    pontuar: (p, { mao }, eu) => {
      const novos = cantosDoJogador(mao).filter((c) => c === 'vale_quatro').length;
      eu.estado = (eu.estado ?? 0) + novos;
      if (!eu.estado) return null;
      p.gana += eu.estado;
      return `+${eu.estado} Gana`;
    },
  },
  chapeu_de_aba_larga: {
    nome: 'Chapéu de Aba Larga',
    descricao: 'Se o adversário diz "não quero" ao seu truco, a Gana conta como se o canto fosse querido e vencido.',
    raridade: 'raro',
    preco: 9,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      const recusa = mao.eventos.find(
        (e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco_nao_querido',
      );
      if (!recusa || recusa.tipo !== 'pontos') return null;
      const canto = TRUCOS[recusa.pontos - 1]!;
      p.gana += GANA_POR_CANTO[canto];
      return `+${GANA_POR_CANTO[canto]} Gana`;
    },
  },
  poncho_velho: {
    nome: 'Poncho Velho',
    descricao: 'Os tentos que o adversário ganha com o seu "não quero" caem pela metade.',
    raridade: 'raro',
    preco: 8,
    estilos: ['truco'],
    tentosAdversario: (mao, tentos) => {
      let desconto = 0;
      for (const e of mao.eventos) {
        if (e.tipo === 'pontos' && e.jogador === 1 && NAO_QUERO.includes(e.motivo)) {
          desconto += Math.ceil(e.pontos / 2);
        }
      }
      return tentos - desconto;
    },
  },
  erva_nova: {
    nome: 'Erva Nova',
    descricao: 'Gana ×1,5 enquanto você tiver 3 mates ou mais sobrando.',
    raridade: 'raro',
    preco: 9,
    pontuar: (p, { matesRestantes }) => {
      if (matesRestantes < 3) return null;
      p.gana *= 1.5;
      return '×1,5 Gana';
    },
  },
  garrucha: {
    nome: 'Garrucha',
    descricao: 'Gana ×3 quando você vence a mão e o espadão venceu uma vaza.',
    raridade: 'raro',
    preco: 10,
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0) return null;
      if (!cartasVencedoras(mao).some((c) => c.numero === 1 && c.naipe === 'espadas')) return null;
      p.gana *= 3;
      return '×3 Gana';
    },
  },
  boleadeira: {
    nome: 'Boleadeira',
    descricao: 'O adversário nunca pode subir o truco: nem retruco, nem vale quatro.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    adversarioNaoSobe: true,
  },
  relogio_de_bolso: {
    nome: 'Relógio de Bolso',
    descricao: 'No seu envido, espadas e paus contam como o mesmo naipe, e copas e ouros também.',
    raridade: 'comum',
    preco: 5,
    estilos: ['envido'],
    envido: { naipesVizinhos: true },
  },
  laco_trancado: {
    nome: 'Laço Trançado',
    descricao: 'Para a sua flor, um ás conta como qualquer naipe.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['flor'],
    envido: { asNaFlor: true },
  },
  gaita_ponteada: {
    nome: 'Gaita Ponteada',
    descricao: 'Ao vencer o envido, +3 de Lastro por ponto de envido.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['envido'],
    pontuar: (p, { mao }) => {
      const pontos = envidoVencido(mao, 0);
      if (!pontos) return null;
      p.lastro += 3 * pontos;
      return `+${3 * pontos} Lastro`;
    },
  },
  gaita_de_oito_baixos: {
    nome: 'Gaita de Oito Baixos',
    descricao: 'Gana ×2 se você venceu o envido com 30 pontos ou mais.',
    raridade: 'raro',
    preco: 9,
    estilos: ['envido'],
    pontuar: (p, { mao }) => {
      if (envidoVencido(mao, 0) < 30) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
  pelego: {
    nome: 'Pelego',
    descricao: 'Se você venceu o envido, o truco dá no máximo 1 tento ao adversário nessa mão.',
    raridade: 'comum',
    preco: 5,
    estilos: ['envido'],
    tentosAdversario: (mao, tentos) => {
      if (!envidoVencido(mao, 0)) return tentos;
      let truco = 0;
      for (const e of mao.eventos) {
        if (e.tipo === 'pontos' && e.jogador === 1 && MOTIVOS_TRUCO.includes(e.motivo)) truco += e.pontos;
      }
      return tentos - Math.max(0, truco - 1);
    },
  },
  lenco_colorado: {
    nome: 'Lenço Colorado',
    descricao: 'Gana ×2 quando você vence a flor.',
    raridade: 'incomum',
    preco: 7,
    estilos: ['flor'],
    pontuar: (p, { mao }) => {
      if (!florVencida(mao, 0)) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
  rosario_de_copas: {
    nome: 'Rosário de Copas',
    descricao: 'Cada carta de copas que você jogou dá +8 de Lastro, vencendo a vaza ou não.',
    raridade: 'comum',
    preco: 5,
    estilos: ['naipe', 'flor'],
    pontuar: (p, { mao }) => {
      const n = cartasJogadas(mao).filter((c) => c.naipe === 'copas').length;
      if (!n) return null;
      p.lastro += 8 * n;
      return `+${8 * n} Lastro`;
    },
  },
  guaiaca: {
    nome: 'Guaiaca',
    descricao: 'Cada carta de ouros que você jogou dá 1 pila no fim da mesa.',
    raridade: 'comum',
    preco: 4,
    estilos: ['naipe', 'flor'],
    pilaPorMao: (mao) => cartasJogadas(mao).filter((c) => c.naipe === 'ouros').length,
  },
  cara_de_pau: {
    nome: 'Cara de Pau',
    descricao: 'Quando o adversário corre (não quer o seu truco ou vai ao baralho), cada carta que sobrou na sua mão dá +20 de Lastro e +1 Gana.',
    raridade: 'raro',
    preco: 8,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      const n = cartasGuardadas(mao, 0).length;
      if (!n) return null;
      p.lastro += 20 * n;
      p.gana += n;
      return `+${20 * n} Lastro, +${n} Gana`;
    },
  },
  rebenque: {
    nome: 'Rebenque',
    descricao: 'O adversário fica mais medroso: aceita menos os seus trucos.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    adversarioMedroso: true,
  },
  taba: {
    nome: 'Taba',
    descricao: '4, 5 e 6 que vencem vaza dão 30 de Lastro (em vez de 4 a 6).',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      const extra = cartasVencedoras(mao)
        .filter(miuda)
        .reduce((s, c) => s + 30 - lastro(c), 0);
      if (!extra) return null;
      p.lastro += extra;
      return `+${extra} Lastro`;
    },
  },
  chiripa: {
    nome: 'Chiripá',
    descricao: 'Perder a primeira vaza com um 4, 5 ou 6 dá +2 Gana.',
    raridade: 'comum',
    preco: 4,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      const v = mao.vazas[0];
      const c = v?.cartas[0];
      if (!v || !c || v.vencedor !== 1 || !miuda(c)) return null;
      p.gana += 2;
      return '+2 Gana';
    },
  },
};
export const IDS_AMULETOS = Object.keys(AMULETOS) as IdAmuleto[];
export const MAX_AMULETOS = 5;

export function definicao(id: IdAmuleto): DefinicaoAmuleto {
  return AMULETOS[id];
}

/** Aplica os amuletos, da esquerda para a direita, sobre a Glória base da mão. */
export function aplicarAmuletos(
  base: ResumoGloria,
  ctx: ContextoAmuleto,
): ResumoGloria & { efeitos: PontuacaoEmAndamento['efeitos']; passos: PassoPontuacao[] } {
  const p: PontuacaoEmAndamento = { lastro: base.lastro, gana: base.gana, efeitos: [...(base.efeitos ?? [])] };
  const passos: PassoPontuacao[] = [...(base.passos ?? [])];
  for (const a of ctx.amuletos) {
    const def = definicao(a.id);
    const texto = def.pontuar?.(p, ctx, a);
    if (!texto) continue;
    p.efeitos.push({ amuleto: def.nome, texto });
    passos.push({
      origem: 'amuleto',
      nome: def.nome,
      idAmuleto: a.id,
      texto,
      lastro: p.lastro,
      gana: Math.round(p.gana * 100) / 100,
      tentos: base.tentos,
    });
  }
  const gana = Math.round(p.gana * 100) / 100;
  return {
    ...base,
    lastro: p.lastro,
    gana,
    gloria: Math.floor((p.lastro + GLORIA_POR_TENTO * base.tentos) * gana),
    efeitos: p.efeitos,
    passos,
  };
}

/** Força das cartas levando em conta amuletos que mudam a hierarquia. */
export function forcaComAmuletos(amuletos: readonly AmuletoNaCorrida[]): (c: Carta) => number {
  const mods = amuletos.map((a) => definicao(a.id).forca).filter((f) => !!f);
  if (mods.length === 0) return forca;
  return (c: Carta) => mods.reduce((v, m) => m!(c, v), forca(c));
}

/** Comparação de cartas levando em conta amuletos que mudam a força (e a marca Pedra). */
export function comparadorComAmuletos(amuletos: readonly AmuletoNaCorrida[]) {
  const f = forcaComAmuletos(amuletos);
  return (a: Carta, b: Carta) => compararCartas(a, b, f);
}

/** Regras de envido do jogador somando os amuletos. */
export function regrasEnvidoDosAmuletos(amuletos: readonly AmuletoNaCorrida[]): OpcoesEnvido {
  const r: OpcoesEnvido = {};
  for (const a of amuletos) Object.assign(r, definicao(a.id).envido ?? {});
  return r;
}
