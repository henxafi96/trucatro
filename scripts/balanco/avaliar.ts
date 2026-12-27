// Contas do jogador virtual: quanto vale um amuleto, uma benzedura, uma mão ou uma carta do baralho.
// Tudo é medido em Glória relativa: 0,10 quer dizer "10% a mais de Glória por mão".

import {
  type AmuletoNaCorrida,
  type Benzedura,
  type Carta,
  type ContextoPontuacao,
  Corrida,
  type IdAmuleto,
  type NiveisBenzedura,
  type OpcoesEnvido,
  type ResumoGloria,
  aleatorioComSemente,
  aplicarAmuletos,
  calcularGloria,
  cartasGuardadas,
  comparadorComAmuletos,
  criarBaralho,
  ehManilha,
  embaralhar,
  envidoVencido,
  florVencida,
  figura,
  forca,
  miuda,
  pontosEnvido,
  regrasEnvidoDosAmuletos,
  temFlor,
} from '../../src/regras';
import { PERFIS, criarBot } from '../../src/ia/bot';

/** Uma mão já jogada, com o contexto dela, para recalcular a Glória com outros amuletos. */
export type MaoVista = ContextoPontuacao;

/**
 * Ganho estimado (Glória relativa) dos amuletos que não mexem na conta da mão e por isso não dá
 * para medir recalculando mãos. Vêm do próprio simulador (experimento "amuletos").
 */
export const GANHO_FIXO: Partial<Record<IdAmuleto, number>> = {
  chaleira_chiando: 0.18, saldo_de_fronteira: 0, ferradura_torta: 0, radio_de_pilha: 0.12, poncho_velho: 0.12,
  boleadeira: 0.03, relogio_de_bolso: 0.17, laco_trancado: 0.05, pelego: 0.04, guaiaca: 0.03, rebenque: 0.02,
  carretilha: 0.01, bolsa_de_couro: 0.01, viola_de_dez_cordas: 0.15, candeeiro: 0.15, coxonilho: 0.01, cabresto: 0.03,
  polaina: 0.07, sino_de_capela: 0.04, mala_de_garupa: 0.04, gaveta_do_bolicheiro: 0.1, terco_da_vo: 0.02, bruaca: 0.1,
  rede_de_pesca: 0.01, sanfona_encantada: 0.05, lobisomem_manso: 0.03, corte_real: 0.12, pito_do_saci: 0.15,
  vela_do_negrinho: 0.1, mae_do_ouro: 0.5, troca_de_baralhos: -1, pala_invisivel: 0.15, porteira_aberta: 0.2,
  muda_de_flor: 0.3, peonada: 0.12, arca_do_tropeiro: 0.3, cuia_cheia: 0.12, ['sabugo' as IdAmuleto]: 0.03, chapeu_de_aba_larga: 0.1, espelho_da_teiniagua: 0.02, benzedeira_de_mao_cheia: 0.2,
};

/** Mãos comuns, jogadas sem amuletos, para o começo da corrida (quando ainda há poucas mãos vistas). */
let maosPadrao: MaoVista[] | null = null;
function padrao(): MaoVista[] {
  if (maosPadrao) return maosPadrao;
  maosPadrao = [];
  const rnd = aleatorioComSemente(77);
  const bot = criarBot({ ...PERFIS.patrao, leitura: 8 });
  while (maosPadrao.length < 60) {
    const mesa = new Corrida(rnd).iniciarMesa();
    (mesa as { metaGloria: number }).metaGloria = 1e9;
    while (!mesa.resultado) {
      const m = mesa.novaMao();
      while (!m.terminada) m.aplicar(bot(m, rnd));
      const ctx = {
        mao: m, indiceMao: mesa.historico.length, matesRestantes: 1, matesPorMesa: 3,
        tentosAdversario: mesa.tentosAdversario, anteriores: mesa.historico.map((h) => h.mao),
      };
      mesa.encerrarMao();
      maosPadrao.push(ctx);
    }
  }
  return maosPadrao;
}

const MAOS_NA_CONTA = 60;
export function amostra(vistas: readonly MaoVista[]): MaoVista[] {
  const recentes = vistas.slice(-MAOS_NA_CONTA);
  return recentes.length >= MAOS_NA_CONTA ? recentes : [...recentes, ...padrao().slice(0, MAOS_NA_CONTA - recentes.length)];
}

/** O estado que um amuleto que cresce deve ter, em média, no resto da corrida. */
function estadoProjetado(a: AmuletoNaCorrida, mesasFaltando: number, vistas: readonly MaoVista[]): number | undefined {
  const maos = (mesasFaltando * 5) / 2;
  const e = a.estado ?? 0;
  const media = (f: (v: MaoVista) => number) => vistas.reduce((s, v) => s + f(v), 0) / Math.max(1, vistas.length);
  switch (a.id) {
    case 'cavalo_crioulo': return e + maos * media((v) => v.mao.vazas.filter((x) => x.vencedor === 0).length);
    case 'carreta_de_boi': return e + maos * 2 * media((v) => (v.mao.vencedor === 0 ? 1 : 0));
    case 'salamanca_do_jarau': return e + maos;
    case 'galo_de_briga':
      return e + maos * media((v) => (v.mao.cantosVencidos.some((c) => c.jogador === 0 && (c.canto === 'vale_quatro' || c.canto === 'retruco')) ? 1 : 0));
    case 'faixa_de_campeao': return e + (0.5 * 0.6 * mesasFaltando) / 2;
    case 'fieira_de_dentes': return e + (1.25 * mesasFaltando) / 3 / 2;
    case 'pago_prometido': return e + (0.5 * 1.5 * mesasFaltando) / 2;
    // Amuletos em estudo (novos.ts).
    case 'caderneta_de_versos': return e + maos * media((v) => Number(envidoVencido(v.mao, 0) > 0));
    case 'canteiro_da_vo': return e + maos * media((v) => Number(florVencida(v.mao, 0) > 0));
    case 'conversa_mole': return e + maos * media((v) => Number(v.mao.cantosVencidos.some((c) => c.jogador === 0 && c.corrido && c.canto === 'truco')));
    case 'formigueiro': return e + maos * media((v) => v.mao.vazas.filter((x) => x.cartas[0] && miuda(x.cartas[0])).length);
    case 'laco_de_tentos': return e + maos * media((v) => Number(envidoVencido(v.mao, 0) > 0));
    case 'flor_prensada': return e + maos * media((v) => Number(florVencida(v.mao, 0) > 0));
    case 'pe_de_meia' as IdAmuleto:
    case 'surrao_de_couro':
    case 'guampa_lavrada': return e + maos * media((v) => cartasGuardadas(v.mao, 0).length);
    default: return a.estado;
  }
}

export interface Situacao {
  amuletos: readonly AmuletoNaCorrida[];
  niveis: NiveisBenzedura;
  baralho: readonly Carta[];
  pila: number;
  mesasFaltando: number;
  /** A corrida usa a conta nova da Glória: o juiz julga pela mesma conta. */
  contaNova?: boolean;
  /** Conta em teste (conta nova ou Dois montes): sem o Pagou para ver. */
  contaEmTeste?: boolean;
}

/** A Glória base de cada mão já vista, para não refazer a conta a cada amuleto avaliado. */
const basesVistas = new WeakMap<object, { niveis: string; base: ResumoGloria }>();
function baseDe(v: MaoVista, niveis: NiveisBenzedura, emTeste = false): ResumoGloria {
  const chave = JSON.stringify(niveis) + emTeste;
  const guardada = basesVistas.get(v);
  if (guardada?.niveis === chave) return guardada.base;
  const { passos: _passos, efeitos: _efeitos, ...base } = calcularGloria(v.mao, 0, niveis, !emTeste);
  basesVistas.set(v, { niveis: chave, base });
  return base;
}

function gloriaDe(v: MaoVista, s: Situacao, amuletos: readonly AmuletoNaCorrida[]): number {
  const base = baseDe(v, s.niveis, s.contaEmTeste);
  return aplicarAmuletos(base, { ...v, amuletos: amuletos.map((a) => ({ ...a })), pila: s.pila, baralho: s.baralho, contaNova: s.contaNova }).gloria;
}

const projetar = (s: Situacao, vistas: readonly MaoVista[]) =>
  s.amuletos.map((a) => ({ ...a, estado: estadoProjetado(a, s.mesasFaltando, vistas) }));

/** Força da situação: log da Glória média por mão, mais o ganho fixo dos amuletos que mudam regras. */
export function forcaDaSituacao(s: Situacao, vistas: readonly MaoVista[]): number {
  const am = projetar(s, vistas);
  const media = vistas.reduce((t, v) => t + gloriaDe(v, s, am), 0) / vistas.length;
  return Math.log(Math.max(1, media)) + s.amuletos.reduce((t, a) => t + (GANHO_FIXO[a.id] ?? 0), 0);
}

/** Quanto vale vencer a mão, o envido e a flor com os amuletos de agora (em Glória relativa). */
export interface Pesos {
  mao: number;
  envido: number;
  flor: number;
  gana: number;
  lastro: number;
}

export function medirPesos(s: Situacao, vistas: readonly MaoVista[]): Pesos {
  const am = projetar(s, vistas);
  const g = vistas.map((v) => gloriaDe(v, s, am));
  const media = (idx: number[]) => (idx.length ? idx.reduce((t, i) => t + g[i]!, 0) / idx.length : 0);
  const todos = vistas.map((_, i) => i);
  const M = Math.max(1, media(todos));
  const dif = (f: (v: MaoVista) => boolean, padraoSemDados: number) => {
    const sim = todos.filter((i) => f(vistas[i]!));
    const nao = todos.filter((i) => !f(vistas[i]!));
    if (sim.length < 3 || nao.length < 3) return padraoSemDados;
    return Math.min(4, Math.max(0.1, (media(sim) - media(nao)) / M));
  };
  let gana = 0;
  let base = 0;
  for (const v of vistas) {
    const r = aplicarAmuletos(baseDe(v, s.niveis, s.contaEmTeste), { ...v, amuletos: am.map((a) => ({ ...a })), pila: s.pila, baralho: s.baralho, contaNova: s.contaNova });
    gana += r.gana;
    base += r.lastro + 20 * r.tentos;
  }
  return {
    mao: dif((v) => v.mao.vencedor === 0, 1.2),
    envido: dif((v) => envidoVencido(v.mao, 0) > 0, 0.6),
    flor: Math.max(1, dif((v) => florVencida(v.mao, 0) > 0, 1.2)),
    gana: gana / vistas.length,
    lastro: base / vistas.length,
  };
}

const PADRAO = criarBaralho();
const NAIPES4 = ['espadas', 'paus', 'copas', 'ouros'] as const;

/** Chance de os pontos de envido vencerem uma mão qualquer do baralho padrão. */
const CHANCE_ENVIDO: number[] = (() => {
  const rnd = aleatorioComSemente(5);
  const conta = new Array<number>(45).fill(0);
  const N = 4000;
  for (let i = 0; i < N; i++) conta[pontosEnvido(embaralhar(PADRAO, rnd).slice(0, 3))]!++;
  let soma = 0;
  return conta.map((n) => {
    const r = (soma + n / 2) / N;
    soma += n;
    return r;
  });
})();

/** Envido e flor de cada trinca de cartas, por conjunto de regras: a conta mais repetida do simulador. */
const cantos = new Map<string, Map<number, number>>();
const MARCAS_COD = ['ferro', 'ouro', 'benta', 'pedra', 'coringa', 'vidro'];
const codigo = (c: Carta) => (NAIPES4.indexOf(c.naipe) * 13 + c.numero) * 7 + (c.marca ? MARCAS_COD.indexOf(c.marca) + 1 : 0);

/** Pontos de envido da mão, ou -1 se ela tem flor. */
function cantoDaMao(cartas: readonly Carta[], regras: OpcoesEnvido, tabela: Map<number, number>): number {
  const k = (codigo(cartas[0]!) * 400 + codigo(cartas[1]!)) * 400 + codigo(cartas[2]!);
  let v = tabela.get(k);
  if (v === undefined) tabela.set(k, (v = temFlor(cartas, regras) ? -1 : pontosEnvido(cartas, regras)));
  return v;
}

/** Julga mãos e cartas do baralho para a situação de agora. */
export class Juiz {
  private readonly cache = new Map<string, number>();
  private readonly comparar: (a: Carta, b: Carta) => number;
  private readonly regras: OpcoesEnvido;
  private readonly tem: (id: IdAmuleto) => boolean;
  private readonly tabela: Map<number, number>;

  constructor(
    readonly pesos: Pesos,
    amuletos: readonly AmuletoNaCorrida[],
    private readonly gosto: (mao: readonly Carta[]) => number = () => 0,
    comparar?: (a: Carta, b: Carta) => number,
  ) {
    this.comparar = comparar ?? comparadorComAmuletos(amuletos);
    this.regras = regrasEnvidoDosAmuletos(amuletos);
    const ids = new Set(amuletos.map((a) => a.id));
    this.tem = (id) => ids.has(id);
    const chave = JSON.stringify(this.regras);
    this.tabela = cantos.get(chave) ?? new Map();
    cantos.set(chave, this.tabela);
  }

  /** Fração do baralho padrão que a carta vence. */
  forca(c: Carta): number {
    const k = `${c.numero}${c.naipe}${c.marca ?? ''}`;
    let f = this.cache.get(k);
    if (f === undefined) {
      f = PADRAO.reduce((s, x) => s + (this.comparar(c, x) > 0 ? 1 : this.comparar(c, x) === 0 ? 0.5 : 0), 0) / 40;
      this.cache.set(k, f);
    }
    return f;
  }

  /** Valor de uma mão de 3 cartas em Glória relativa. */
  mao(cartas: readonly Carta[]): number {
    const p = this.pesos;
    const fs = cartas.map((c) => this.forca(c)).sort((a, b) => b - a);
    const chance = Math.min(0.97, Math.max(0.05, 0.5 * fs[0]! + 0.55 * fs[1]! + 0.12 * fs[2]! - 0.12));
    const canto = cantoDaMao(cartas, this.regras, this.tabela);
    let v = p.mao * chance;
    if (canto < 0) v += p.flor;
    else v += p.envido * CHANCE_ENVIDO[Math.min(44, canto)]!;
    for (const c of cartas) {
      const vence = this.forca(c) * 0.75;
      let g = 0; // Gana a mais
      let l = 0; // Lastro a mais
      let x = 0; // multiplicador a mais
      if (c.marca === 'benta') g += 2;
      if (c.marca === 'ferro') l += this.tem('ferradura_nova') ? 40 : 20;
      if (c.marca === 'vidro') x += 0.8;
      if (c.marca === 'ouro') g += 0.4;
      if (c.marca && this.tem('ferraria_completa')) x += 0.3;
      if (c.marca && this.tem('prego_torto')) l += 10;
      if (ehManilha(c) && this.tem('pente_de_chifre')) g += 1;
      if (ehManilha(c) && this.tem('pedra_de_amolar')) l += 17;
      if (forca(c) === 14 && this.tem('garrucha')) x += 2;
      if (miuda(c) && this.tem('taba')) {
        l += 25;
        g += 1;
      }
      if (miuda(c) && this.tem('formigueiro')) g += 0.5;
      if (figura(c) && (this.tem('corte_pequena') || this.tem('pala_de_la'))) l += 9;
      if (c.naipe === 'paus' && this.tem('fumo_de_corda')) l += 10;
      if (c.naipe === 'espadas' && this.tem('arreio_de_prata')) l += 10;
      if (c.naipe === 'ouros' && this.tem('medalhinha')) l += 10;
      if (c.naipe === 'copas' && this.tem('rosario_de_copas')) l += 8;
      v += vence * (g / p.gana + l / p.lastro + x);
    }
    if (this.tem('facao_de_prata') && cartas.every((c) => forca(c) <= 7)) v += chance;
    if (this.tem('bandeira_farroupilha') && cartas.every((c) => c.naipe === cartas[0]!.naipe)) v += 2 * chance;
    if (canto < 0 && this.tem('coroa_de_flores' as IdAmuleto)) v += chance;
    if (canto < 0 && this.tem('ramo_de_arruda')) v += (2 * cartas.filter(figura).length) / p.gana;
    // Funda, Piquete e Tropa Miúda ficam fora daqui de propósito: correndo atrás das miúdas por causa deles,
    // o jogador virtual perdia mais mãos (e corridas) do que sem o amuleto. Ele fica só com o gosto da build.
    return v + this.gosto(cartas);
  }

  /** Quanto cada carta soma, em média, com duas cartas quaisquer do baralho. Pares comuns para comparar. */
  cartas(quais: readonly Carta[], baralho: readonly Carta[], rnd: () => number, amostras = 60): number[] {
    const pares = Array.from({ length: amostras }, () => {
      const a = Math.floor(rnd() * baralho.length);
      let b = Math.floor(rnd() * (baralho.length - 1));
      if (b >= a) b++;
      return [baralho[a]!, baralho[b]!] as const;
    });
    return quais.map((c) => pares.reduce((s, [a, b]) => s + this.mao([c, a, b]), 0) / amostras);
  }
}

export function naipePrincipal(baralho: readonly Carta[]): Carta['naipe'] {
  return [...NAIPES4].sort((a, b) => baralho.filter((c) => c.naipe === b).length - baralho.filter((c) => c.naipe === a).length)[0]!;
}

export function subirNivel(n: NiveisBenzedura, alvo: Benzedura, passo: number): NiveisBenzedura {
  return { ...n, [alvo]: (n[alvo] ?? 1) + passo };
}
