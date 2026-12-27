import { type Carta } from '../regras/cartas';
import type { LeituraDaMao } from '../regras/mao';

/** O que os adversários lembram do jogador: só o que apareceu na mesa, nas últimas mãos. */
export interface Lembranca {
  maos: number;
  trucou: number;
  envidou: number;
  /** Cartas que o jogador mostrou na mesa. */
  cartas: Carta[];
}

/** Quantas mãos a fama leva em conta: quem muda de jeito muda de fama. */
export const MAOS_LEMBRADAS = 20;
/** Mãos "normais" que entram na conta no começo, para ninguém ganhar fama com duas mãos. */
const MAOS_DE_BASE = 4;

export function lembrar(maos: readonly Pick<LeituraDaMao, 'eventos'>[], janela = MAOS_LEMBRADAS): Lembranca {
  const l: Lembranca = { maos: 0, trucou: 0, envidou: 0, cartas: [] };
  const recentes = maos.slice(-janela);
  for (const m of recentes) {
    l.maos++;
    const cantou = (nome: string) => m.eventos.some((e) => e.tipo === 'cantou' && e.jogador === 0 && e.canto.includes(nome));
    if (cantou('truc') || cantou('vale')) l.trucou++;
    if (cantou('envido')) l.envidou++;
  }
  for (const m of maos) for (const e of m.eventos) if (e.tipo === 'jogou' && e.jogador === 0) l.cartas.push(e.carta);
  return l;
}

/** De 0 (normal) a 1 (truca toda mão). `normal` e `demais` são frações de mãos com truco do jogador. */
export function famaDeTrucador(l: Lembranca, normal = 0.85, demais = 0.95): number {
  const taxa = (l.trucou + normal * MAOS_DE_BASE) / (l.maos + MAOS_DE_BASE);
  return Math.min(1, Math.max(0, (taxa - normal) / (demais - normal)));
}

/** Cartas a mais que o baralho do jogador parece ter, pelo que ele já mostrou. */
export function cartasRepetidas(l: Lembranca): Carta[] {
  const n = l.cartas.length;
  if (n < 15) return [];
  const conta = new Map<string, { c: Carta; k: number }>();
  for (const c of l.cartas) {
    const chave = `${c.numero}:${c.naipe}`;
    const x = conta.get(chave);
    if (x) x.k++;
    else conta.set(chave, { c, k: 1 });
  }
  return [...conta.values()].flatMap(({ c, k }) => {
    const aMais = Math.round(((k - n / 40 - 1) * 40) / n);
    return aMais > 0 ? Array.from({ length: aMais }, () => c) : [];
  });
}

/** Fama por blefe pego: trucos do jogador que o outro pagou para ver e o jogador perdeu nas cartas. */
export function famaDePego(maos: readonly Pick<LeituraDaMao, 'eventos'>[], janela = MAOS_LEMBRADAS): number {
  let pegos = 0;
  for (const m of maos.slice(-janela)) {
    const trucou = m.eventos.some((e) => e.tipo === 'cantou' && e.jogador === 0 && (e.canto === 'truco' || e.canto === 'retruco' || e.canto === 'vale_quatro'));
    if (trucou && m.eventos.some((e) => e.tipo === 'fim' && e.vencedor === 1 && e.motivo === 'vazas')) pegos++;
  }
  return Math.min(1, Math.max(0, (pegos - 1) / 3));
}
