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
  figura,
  florVencida,
  forca,
  miuda,
  raivaDoAdversario,
} from '../../src/regras';

export interface AmuletoEmEstudo extends DefinicaoAmuleto {
  /** Mates que voltam ao fim da mão (sem passar do total da mesa). */
  matesDaMao?: (mao: LeituraDaMao) => number;
}

const jogadas = (m: LeituraDaMao): Carta[] => m.vazas.filter((v) => v.cartas[0]).map((v) => v.cartas[0]!);
const venceuVaza = (m: LeituraDaMao): Carta[] => m.vazas.filter((v) => v.vencedor === 0 && v.cartas[0]).map((v) => v.cartas[0]!);
const querido = (m: LeituraDaMao) => m.cantosVencidos.some((c) => c.jogador === 0 && c.querido && c.canto.includes('envido'));
/** Quantas vezes o adversário correu do seu truco nesta mão (0 ou 1). */
const correuDoTruco = (m: LeituraDaMao) => m.eventos.filter((e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco_nao_querido').length;
/** Você cantou o truco antes de jogar a sua primeira carta. */
export function trucoNoEscuro(m: LeituraDaMao): boolean {
  const canto = m.eventos.findIndex((e) => e.tipo === 'cantou' && e.jogador === 0 && e.canto === 'truco');
  const carta = m.eventos.findIndex((e) => e.tipo === 'jogou' && e.jogador === 0);
  return canto >= 0 && (carta < 0 || canto < carta);
}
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
function surrao(x: number): AmuletoEmEstudo {
  return {
    nome: 'Surrão de Couro', raridade: 'raro', preco: 9, estilos: ['truco'],
    descricao: `Cada carta guardada dá +${n1(x)} de Lastro permanente.`,
    pontuar: lastro((_, { mao }, eu) => juntar(mao, eu) * x),
  };
}
function guampa(x: number): AmuletoEmEstudo {
  return {
    nome: 'Guampa Lavrada', raridade: 'epico', preco: 13, estilos: ['truco'],
    descricao: `Gana ×1, e cada carta guardada soma +${n1(x)} a esse multiplicador, para sempre.`,
    pontuar: vezes((_, { mao }, eu) => Math.round((1 + juntar(mao, eu) * x) * 100) / 100),
  };
}

export const NOVOS: Record<string, AmuletoEmEstudo> = {
  // ---------- Envido ----------
  prosa_fiada: {
    nome: 'Prosa Fiada', raridade: 'comum', preco: 4, estilos: ['envido'],
    descricao: 'Vencer o envido com 25 pontos ou menos dá +3 Gana.',
    pontuar: gana((_, { mao }) => { const e = envidoVencido(mao, 0); return e > 0 && e <= 25 ? 3 : 0; }),
  },
  caderneta: {
    nome: 'Caderneta de Versos', raridade: 'raro', preco: 8, estilos: ['envido'],
    descricao: 'Cada envido que você vence dá +0,8 Gana permanente.',
    pontuar: gana((_, { mao }, eu) => { eu.estado = (eu.estado ?? 0) + (envidoVencido(mao, 0) ? 1 : 0); return (eu.estado * 4) / 5; }),
  },
  cuia_cheia: {
    nome: 'Cuia Cheia', raridade: 'raro', preco: 8, estilos: ['envido'],
    descricao: 'Vencer o envido devolve 1 mate (sem passar do total da mesa).',
    matesDaMao: (mao) => (envidoVencido(mao, 0) ? 1 : 0),
  },
  trova_de_desafio: {
    nome: 'Trova de Desafio', raridade: 'epico', preco: 12, estilos: ['envido'],
    descricao: 'Vencer o envido com 27 pontos ou mais dá Gana ×3.',
    pontuar: vezes((_, { mao }) => (envidoVencido(mao, 0) >= 27 ? 3 : 1)),
  },
  // ---------- Flor ----------
  botao_de_flor: {
    nome: 'Botão de Flor', raridade: 'comum', preco: 4, estilos: ['flor'],
    descricao: '+15 de Lastro na mão em que faltou 1 carta para a flor (2 do mesmo naipe).',
    pontuar: lastro((_, { mao }) => (!mao.temFlorDe(0) && doNaipe(mao.cartasIniciais[0]) === 2 ? 15 : 0)),
  },
  ramo_de_arruda: {
    nome: 'Ramo de Arruda', raridade: 'incomum', preco: 6, estilos: ['flor'],
    descricao: 'Cada sota, cavalo ou rei na flor que você vence dá +2 Gana.',
    pontuar: gana((_, { mao }) => (florVencida(mao, 0) ? 2 * mao.cartasIniciais[0].filter(figura).length : 0)),
  },
  canteiro: {
    nome: 'Canteiro da Vó', raridade: 'raro', preco: 9, estilos: ['flor'],
    descricao: 'Cada flor que você vence dá +0,3 Gana permanente.',
    pontuar: gana((_, { mao }, eu) => { eu.estado = (eu.estado ?? 0) + (florVencida(mao, 0) ? 1 : 0); return eu.estado * 0.3; }),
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
  mascara: {
    nome: 'Máscara de Couro', raridade: 'raro', preco: 9, estilos: ['truco'],
    descricao: 'O adversário correu do seu truco e você não tinha manilha nem 3: Gana ×3.',
    pontuar: vezes((_, { mao }) => (correuDoTruco(mao) && mao.cartasIniciais[0].every((c) => forca(c) <= 9) ? 3 : 1)),
  },
  fama: {
    nome: 'Fama de Mentiroso', raridade: 'raro', preco: 9, estilos: ['truco'],
    descricao: 'Cada vez que o adversário corre do seu truco, +0,8 Gana permanente.',
    pontuar: gana((_, { mao }, eu) => { eu.estado = (eu.estado ?? 0) + correuDoTruco(mao); return (eu.estado * 4) / 5; }),
  },
  truco_no_escuro: {
    nome: 'Truco no Escuro', raridade: 'epico', preco: 13, estilos: ['truco'],
    descricao: 'Cantar truco antes de jogar a sua primeira carta e vencer a mão dá Gana ×2.',
    pontuar: vezes((_, { mao }) => (mao.vencedor === 0 && trucoNoEscuro(mao) ? 2 : 1)),
  },
  // ---------- Miudeza ----------
  sabugo: {
    nome: 'Sabugo de Milho', raridade: 'comum', preco: 3, estilos: ['miudeza'],
    descricao: 'Ganha 1 pila por mão em que um 4, 5 ou 6 seu venceu vaza.',
    pilaPorMao: (mao) => (venceuVaza(mao).some(miuda) ? 1 : 0),
  },
  piquete: {
    nome: 'Piquete', raridade: 'incomum', preco: 6, estilos: ['miudeza'],
    descricao: '+5 Gana quando você tem dois ou mais 4, 5 e 6 na mão.',
    pontuar: gana((_, { mao }) => (mao.cartasIniciais[0].filter(miuda).length >= 2 ? 5 : 0)),
  },
  formigueiro: {
    nome: 'Formigueiro', raridade: 'raro', preco: 8, estilos: ['miudeza'],
    descricao: 'Cada 4, 5 ou 6 que você joga dá +0,5 Gana permanente.',
    pontuar: gana((_, { mao }, eu) => { eu.estado = (eu.estado ?? 0) + jogadas(mao).filter(miuda).length; return eu.estado / 2; }),
  },
  escadinha: {
    nome: 'Tropa Miúda', raridade: 'raro', preco: 8, estilos: ['miudeza'],
    descricao: 'Com as 3 cartas 4, 5 ou 6, Gana ×3.',
    pontuar: vezes((_, { mao }) => (mao.cartasIniciais[0].every(miuda) ? 3 : 1)),
  },
  funda: {
    nome: 'Funda de Couro', raridade: 'epico', preco: 13, estilos: ['miudeza'],
    descricao: 'Cada 4, 5 ou 6 na sua mão dá Gana ×1,5, jogado ou não.',
    pontuar: vezes((_, { mao }) => 1.5 ** mao.cartasIniciais[0].filter(miuda).length),
  },
  // ---------- 2ª leva: cartas guardadas que crescem ----------
  pe_de_meia: peDeMeia(0.2),
  surrao: surrao(3),
  guampa: guampa(0.02),
  // ---------- 2ª leva: envido ----------
  repente: {
    nome: 'Repente', raridade: 'incomum', preco: 6, estilos: ['envido'],
    descricao: 'Vencer um envido que o adversário cantou primeiro dá +5 Gana.',
    pontuar: gana((_, { mao }) => {
      const primeiro = mao.eventos.find((e) => e.tipo === 'cantou' && e.canto.includes('envido'));
      return envidoVencido(mao, 0) && primeiro?.tipo === 'cantou' && primeiro.jogador === 1 ? 5 : 0;
    }),
  },
  laco_de_tentos: {
    nome: 'Laço de Tentos', raridade: 'raro', preco: 8, estilos: ['envido'],
    descricao: 'Cada envido que você vence dá +6 de Lastro permanente.',
    pontuar: lastro((_, { mao }, eu) => { eu.estado = (eu.estado ?? 0) + (envidoVencido(mao, 0) ? 1 : 0); return eu.estado * 6; }),
  },
  // ---------- 2ª leva: flor ----------
  flor_grauda: {
    nome: 'Flor Graúda', raridade: 'incomum', preco: 6, estilos: ['flor'],
    descricao: 'Vencer a flor com 30 pontos ou mais dá +8 Gana.',
    pontuar: gana((_, { mao }) => (florVencida(mao, 0) >= 30 ? 8 : 0)),
  },
  flor_prensada: {
    nome: 'Flor Prensada', raridade: 'raro', preco: 9, estilos: ['flor'],
    descricao: 'Cada flor que você vence dá +10 de Lastro permanente.',
    pontuar: lastro((_, { mao }, eu) => { eu.estado = (eu.estado ?? 0) + (florVencida(mao, 0) ? 1 : 0); return eu.estado * 10; }),
  },
  // ---------- 2ª leva: miudeza ----------
  rasteira: {
    nome: 'Rasteira', raridade: 'raro', preco: 8, estilos: ['miudeza'],
    descricao: 'Vencer uma vaza com um 4, 5 ou 6 e depois vencer a mão dá Gana ×3.',
    pontuar: vezes((_, { mao }) => (mao.vencedor === 0 && venceuVaza(mao).some(miuda) ? 3 : 1)),
  },
  cria_guaxa: {
    nome: 'Cria Guaxa', raridade: 'incomum', preco: 6, estilos: ['miudeza'],
    descricao: 'Cada 4, 5 ou 6 guardado (na mão quando o outro corre) dá +20 de Lastro e +2 Gana.',
    pontuar: (p, { mao }) => {
      const n = cartasGuardadas(mao, 0).filter(miuda).length;
      p.lastro += 20 * n;
      p.gana += 2 * n;
      return n ? `+${20 * n} Lastro, +${2 * n} Gana` : null;
    },
  },
};
export const IDS_NOVOS = Object.keys(NOVOS) as IdAmuleto[];
Object.assign(AMULETOS, NOVOS);

/** O primeiro canto de envido da mão saiu depois da primeira vaza (só a Sanfona deixa). */
export function envidoTardio(m: LeituraDaMao): boolean {
  let cartas = 0;
  for (const e of m.eventos) {
    if (e.tipo === 'jogou') cartas++;
    else if (e.tipo === 'cantou' && e.canto.includes('envido')) return cartas >= 2;
  }
  return false;
}

// Sanfona Encantada com prêmio: variantes em teste, só de presente (não entram em `ofertarNovos`).
const premiada = (x: number): AmuletoEmEstudo => ({
  nome: `Sanfona Encantada (envido tardio ×${n1(x)})`, raridade: 'epico', preco: 12, estilos: ['envido'], envidoQualquerVaza: true,
  descricao: `Você pode cantar envido em qualquer vaza. Envido vencido depois da primeira vaza dá Gana ×${n1(x)}.`,
  pontuar: vezes((_, { mao }) => (envidoVencido(mao, 0) && envidoTardio(mao) ? x : 1)),
});
/** `sanfona_premiada` é o ponto de partida (×1,5). */
export const SANFONAS: Record<string, AmuletoEmEstudo> = { sanfona_premiada: premiada(1.5), sanfona_x2: premiada(2), sanfona_x3: premiada(3), sanfona_x4: premiada(4), sanfona_x5: premiada(5) };
Object.assign(AMULETOS, SANFONAS);

// Forças alternativas dos que crescem, só para a triagem (de presente, fora do Bolicho).
export const VARIANTES: Record<string, AmuletoEmEstudo> = {
  pe_de_meia_05: peDeMeia(0.05), pe_de_meia_1: peDeMeia(0.1), surrao_1: surrao(1), surrao_2: surrao(2), guampa_005: guampa(0.005), guampa_01: guampa(0.01),
};
Object.assign(AMULETOS, VARIANTES);

const ANTIGOS = [...IDS_AMULETOS];
/** Põe (ou tira) os amuletos em estudo entre os que o Bolicho oferece neste processo. */
export function ofertarNovos(sim: boolean): void {
  IDS_AMULETOS.splice(0, IDS_AMULETOS.length, ...ANTIGOS, ...(sim ? IDS_NOVOS : []));
}
export const novo = (id: IdAmuleto) => NOVOS[id] as AmuletoEmEstudo | undefined;
