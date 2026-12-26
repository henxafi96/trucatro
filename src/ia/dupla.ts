import type { Aleatorio, Carta } from '../regras/cartas';
import { compararCartas, criarBaralho, mesmaCarta } from '../regras/cartas';
import type { IdChefe } from '../regras/chefes';
import type { TipoMesa } from '../regras/corrida';
import { pontosEnvido, pontosFlor, temFlor } from '../regras/envido';
import { type Acao, type Canto, type Jogador, chaveAcao, outro, vencedorPorVazas } from '../regras/mao';
import { type Assento, type AssentoJogador, type MaoDupla, type PorAssento, equipeDe, parceirosDe, proximoAssento, rodaDesde } from '../regras/mao-dupla';
import { resolverMaoDupla } from '../regras/resolver';
import { type ContextoBot, type PerfilBot, RAIVA_POR_NIVEL, perfilDaMesa } from './bot';

/**
 * Bot do truco em duplas. Pensa como o de 1 contra 1 (`bot.ts`): imagina as cartas que não vê e
 * joga cada mão imaginada de cabeça, agora com quatro na roda e contando com o parceiro.
 */

/** Uma distribuição possível das cartas que ainda estão nas mãos. */
interface MundoDupla {
  maos: PorAssento<Carta[]>;
  iniciais: PorAssento<Carta[]>;
  peso: number;
}

export interface OpcoesBotDupla {
  /** Chance, por mão, de a dupla se entender nos sinais: cada um sabe as cartas do parceiro. */
  entrosamento?: number;
  /** Quanto espia as cartas dos outros dois (a Comadre), de 0 a 1. */
  espiada?: number;
}

const BARALHO = criarBaralho();
const LEITURA_ENVIDO = 60;

const jogadasDe = (mao: MaoDupla, a: Assento) => mao.vazas.map((v) => v.cartas[a]).filter((c): c is Carta => c !== null);

/** Força de 0 a 1 pela ordem das cartas. */
const FORCA = new Map(
  BARALHO.map((c) => [
    `${c.numero}${c.naipe}`,
    BARALHO.reduce((s, x) => s + (compararCartas(c, x) > 0 ? 1 : compararCartas(c, x) === 0 ? 0.5 : 0), 0) / BARALHO.length,
  ]),
);
const forcaDe = (c: Carta) => FORCA.get(`${c.numero}${c.naipe}`)!;
function forcaDaMao(cartas: readonly Carta[]): number {
  const f = cartas.map(forcaDe).sort((a, b) => b - a);
  return 0.55 * (f[0] ?? 0) + 0.3 * (f[1] ?? 0) + 0.15 * (f[2] ?? 0);
}

/** O que os cantos de uma equipe contam sobre as cartas dela. */
function sinaisDa(mao: MaoDupla, e: Jogador) {
  const s = { trucou: 0, quisTruco: false, cantouEnvido: false, fugiu: false, quisEnvido: false, flor: null as Assento | null, venceuEnvido: null as Jogador | null };
  let ultimo = '';
  for (const ev of mao.eventos) {
    if (ev.tipo === 'cantou') {
      ultimo = ev.canto.includes('flor') ? 'flor' : ev.canto.includes('envido') ? 'envido' : 'truco';
      if (ev.jogador !== e) continue;
      if (ev.canto === 'flor') s.flor = ev.assento!;
      else if (ultimo === 'envido') s.cantouEnvido = true;
      else if (ultimo === 'truco') s.trucou = Math.max(s.trucou, ev.canto === 'truco' ? 2 : ev.canto === 'retruco' ? 3 : 4);
    } else if (ev.tipo === 'quis' && ev.jogador === e) {
      if (ultimo === 'truco') s.quisTruco = true;
      if (ultimo === 'envido') s.quisEnvido = true;
    } else if (ev.tipo === 'nao_quis' && ev.jogador === e && ultimo === 'envido') s.fugiu = true;
    else if (ev.tipo === 'pontos' && ev.motivo === 'envido') s.venceuEnvido = ev.jogador;
  }
  return s;
}

function imaginar(mao: MaoDupla, eu: Assento, conhece: readonly Assento[], quantas: number, desconfianca: number, rnd: Aleatorio): MundoDupla[] {
  const { assentos } = mao;
  const porLugar = (f: () => Carta[]) => assentos.map(f) as PorAssento<Carta[]>;
  const jogadas = assentos.map((a) => jogadasDe(mao, a));
  const vistas = [...conhece.flatMap((a) => mao.cartasIniciais[a]), ...jogadas.flat()];
  const pool = BARALHO.filter((c) => !vistas.some((v) => mesmaCarta(v, c)));
  const ocultos = assentos.filter((a) => !conhece.includes(a));
  const rivais = outro(equipeDe(eu));
  const s = sinaisDa(mao, rivais);
  const lugaresRivais = assentos.filter((a) => equipeDe(a) === rivais);
  const d = desconfianca;

  const montar = (): MundoDupla => {
    const m: MundoDupla = { maos: porLugar(() => []), iniciais: porLugar(() => []), peso: 1 };
    for (const a of conhece) {
      m.maos[a] = [...mao.cartasNaMao(a)];
      m.iniciais[a] = [...mao.cartasIniciais[a]];
    }
    let k = 0;
    for (const a of ocultos) {
      for (let n = mao.cartasNaMao(a).length; n > 0; n--, k++) {
        const j = k + Math.floor(rnd() * (pool.length - k));
        [pool[k], pool[j]] = [pool[j]!, pool[k]!];
        m.maos[a].push(pool[k]!);
      }
      m.iniciais[a] = [...jogadas[a]!, ...m.maos[a]];
    }
    return m;
  };
  const pesar = (m: MundoDupla): number => {
    if (s.flor !== null && !temFlor(m.iniciais[s.flor], mao.regrasEnvido[s.flor])) return 0;
    const pontos = assentos.map((a) => pontosEnvido(m.iniciais[a], mao.regrasEnvido[a]));
    const maior = Math.max(...lugaresRivais.map((a) => pontos[a]!));
    if (s.venceuEnvido !== null) {
      const deles = Math.max(...assentos.filter((a) => equipeDe(a) !== rivais).map((a) => pontos[a]!));
      if (maior !== deles && maior > deles !== (s.venceuEnvido === rivais)) return 0;
    }
    let peso = 1;
    const forca = Math.max(...lugaresRivais.map((a) => forcaDaMao(m.iniciais[a])));
    if (s.trucou >= 2 && forca < 0.66 + 0.05 * (s.trucou - 2)) peso *= d;
    if (s.quisTruco && forca < 0.58) peso *= 0.3 + 0.7 * d;
    if (s.cantouEnvido && maior < 27) peso *= d;
    if (s.fugiu && maior >= 29) peso *= 0.2 + 0.5 * d;
    if (s.quisEnvido && maior < 27) peso *= 0.3 + 0.7 * d;
    return peso;
  };
  const mundos: MundoDupla[] = [];
  for (let t = 0; t < quantas * 25 && mundos.length < quantas; t++) {
    const m = montar();
    m.peso = pesar(m);
    if (m.peso > 0) mundos.push(m);
  }
  while (mundos.length < Math.max(1, quantas / 4)) mundos.push(montar());
  return mundos;
}

function media(mundos: readonly MundoDupla[], f: (m: MundoDupla) => number): number {
  let soma = 0;
  let total = 0;
  for (const m of mundos) {
    soma += m.peso * f(m);
    total += m.peso;
  }
  return total > 0 ? soma / total : 0.5;
}

/** Chance de a equipe `e` ter o maior envido (ou flor) da roda. */
function chanceDePontos(mao: MaoDupla, e: Jogador, mundos: readonly MundoDupla[], flor: boolean): number {
  const roda = rodaDesde(mao.mao, mao.n);
  return media(mundos, (m) => {
    let melhor = -1;
    let dono: Jogador = 0;
    for (const a of roda) {
      const o = mao.regrasEnvido[a];
      const p = flor ? (temFlor(m.iniciais[a], o) ? pontosFlor(m.iniciais[a], o) : 0) : pontosEnvido(m.iniciais[a], o);
      if (p > melhor) {
        melhor = p;
        dono = equipeDe(a);
      }
    }
    return dono === e ? 1 : 0;
  });
}

export type BotDupla = (mao: MaoDupla, lugar: Assento, aleatorio?: Aleatorio, contexto?: ContextoBot) => Acao;

/** Cria um bot de dupla. Os cantos e respostas seguem os mesmos limites da personalidade em 1 contra 1. */
export function criarBotDupla(perfil: PerfilBot, opcoes: OpcoesBotDupla = {}): BotDupla {
  /** Se a dupla se entendeu nesta mão: sorteado uma vez por mão. */
  const entendidos = new WeakMap<MaoDupla, boolean>();
  return (mao, eu, rnd = Math.random, ctx = {}) => {
    const e = equipeDe(eu);
    const acoes = mao.acoesValidas(eu);
    const tem = (canto: Canto) => acoes.some((x) => chaveAcao(x) === `cantar:${canto}`);
    const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });
    const responder = (sim: boolean): Acao => (sim ? { tipo: 'quero' } : { tipo: 'nao_quero' });
    if (tem('flor')) return cantar('flor');

    if (!entendidos.has(mao)) entendidos.set(mao, rnd() < (opcoes.entrosamento ?? 1));
    const conhece: Assento[] = entendidos.get(mao) ? [eu, ...parceirosDe(eu, mao.n)] : [eu];
    const verdade: MundoDupla = {
      maos: mao.assentos.map((a) => [...mao.cartasNaMao(a)]) as MundoDupla['maos'],
      iniciais: mao.assentos.map((a) => [...mao.cartasIniciais[a]]) as MundoDupla['iniciais'],
      peso: 0,
    };
    const sonhar = (n: number) => {
      const mundos = imaginar(mao, eu, conhece, n, perfil.desconfianca, rnd);
      const espiada = opcoes.espiada ?? 0;
      if (espiada > 0) mundos.push({ ...verdade, peso: (mundos.reduce((s, m) => s + m.peso, 0) * espiada) / (1 - espiada) });
      return mundos;
    };
    let mundosTruco: MundoDupla[] | null = null;
    const noTruco = () => (mundosTruco ??= sonhar(perfil.leitura));
    const daEquipe = (v: number) => (e === 0 ? v : 1 - v);
    let chanceTruco: number | null = null;
    const chanceNoTruco = () => (chanceTruco ??= daEquipe(media(noTruco(), (m) => resolverMaoDupla(mao, m.maos))));
    const chanceNoEnvido = () => chanceDePontos(mao, e, sonhar(LEITURA_ENVIDO), false);

    const apertado = (ctx.progressoDoJogador ?? 0) >= 0.75;
    const raiva = (ctx.raiva ?? 0) * RAIVA_POR_NIVEL;
    const faltaPouco = (ctx.tentosFaltando ?? 12) <= 4;
    const vaiDeFalta = (chance: number) =>
      perfil.faltaEnvido < 1 && ((faltaPouco && chance >= perfil.faltaEnvido) || (apertado && chance >= perfil.faltaEnvido - 0.25));
    const p = mao.pendente;

    if (p?.tipo === 'flor') {
      const chance = chanceDePontos(mao, e, sonhar(LEITURA_ENVIDO), true);
      const ultimo = p.cadeia[p.cadeia.length - 1];
      if (ultimo !== 'contraflor_resto' && vaiDeFalta(chance)) return cantar('contraflor_resto');
      if (ultimo === 'flor') return chance >= perfil.realEnvido ? cantar('contraflor') : responder(true);
      return responder(chance >= perfil.aceitaEnvido + (ultimo === 'contraflor' ? 0 : 0.15) - raiva || (apertado && chance >= 0.4));
    }
    if (p?.tipo === 'envido') {
      const chance = chanceNoEnvido();
      const temFalta = p.cadeia.includes('falta_envido');
      if (vaiDeFalta(chance) && tem('falta_envido')) return cantar('falta_envido');
      if (chance >= perfil.realEnvido && tem('real_envido')) return cantar('real_envido');
      const exige = perfil.aceitaEnvido + (temFalta ? 0.15 : 0.04 * (p.cadeia.length - 1)) - raiva;
      return responder(chance >= exige || (apertado && chance >= 0.35));
    }
    if (p?.tipo === 'truco') {
      if (tem('envido')) {
        const chance = chanceNoEnvido();
        if (chance >= perfil.realEnvido) return cantar('real_envido');
        if (chance >= perfil.envido + 0.05) return cantar('envido');
      }
      const proximo: Canto = p.nivel === 2 ? 'retruco' : 'vale_quatro';
      if (perfil.sempreTruca && p.nivel === 2 && tem('retruco')) return cantar('retruco');
      const chance = chanceNoTruco();
      if (chance >= (p.nivel === 2 ? perfil.retruco : perfil.valeQuatro) && tem(proximo)) return cantar(proximo);
      return responder(chance >= perfil.aceita + 0.06 * (p.nivel - 2) - (apertado ? 0.1 : 0) - raiva);
    }

    if (tem('envido')) {
      const chance = chanceNoEnvido();
      if (vaiDeFalta(chance)) return cantar('falta_envido');
      if (chance >= Math.max(perfil.realEnvido, 0.92)) return cantar('real_envido');
      if (chance >= perfil.envido || rnd() < perfil.blefeEnvido) return cantar('envido');
    }
    const canto = (['truco', 'retruco', 'vale_quatro'] as const).find(tem);
    if (canto) {
      const nivel = canto === 'truco' ? 2 : canto === 'retruco' ? 3 : 4;
      if (perfil.sempreTruca && nivel <= 3) return cantar(canto);
      const chance = chanceNoTruco();
      const limite = (nivel === 2 ? perfil.truco : nivel === 3 ? perfil.retruco : perfil.valeQuatro) - (apertado ? 0.1 : 0);
      if (chance >= limite) {
        const esconde = nivel === 2 && chance >= 0.9 && mao.vazas.length === 1 && rnd() < perfil.malicia;
        if (!esconde) return cantar(canto);
      } else if (nivel === 2 && rnd() < perfil.blefe * horaDeBlefar(mao, e) * 0.5) return cantar(canto);
    }

    // Carta: a que dá mais chance; no empate, a mais fraca.
    const minhas = [...mao.cartasNaMao(eu)];
    const soltas = minhas.filter((c) => c !== mao.presaDe(eu));
    if (soltas.length === 1) return { tipo: 'jogar', carta: soltas[0]! };
    if (rnd() < perfil.distracao) return { tipo: 'jogar', carta: cartaNoAutomatico(mao, eu) };
    const notas = soltas.map((c) => ({ c, v: daEquipe(media(noTruco(), (m) => resolverMaoDupla(mao, m.maos.map((x, a) => (a === eu ? minhas : x)), c))) }));
    const melhor = Math.max(...notas.map((x) => x.v));
    const boas = notas.filter((x) => x.v >= melhor - 0.02).map((x) => x.c);
    return { tipo: 'jogar', carta: boas.sort((a, b) => compararDoLugar(mao, eu, a, b))[0]! };
  };
}

/** Compara duas cartas do mesmo lugar, com os amuletos do jogador (os adversários usam os do jogador 0). */
const compararDoLugar = (mao: MaoDupla, a: Assento, x: Carta, y: Carta) => mao.comparar(equipeDe(a) === 0 ? (a as AssentoJogador) : 0, x, y) || compararCartas(x, y);

/** O bot trucaria duas vezes mais em dupla, porque são dois a blefar: por isso o blefe vale metade para cada um. */
function horaDeBlefar(mao: MaoDupla, e: Jogador): number {
  const v = mao.vazas[0]!.vencedor;
  return v === undefined || v === null ? 1 : v === e ? 1.8 : 0.5;
}

/** Sem pensar: se o parceiro já está levando, joga a menor; senão mata com a menor que vence. */
function cartaNoAutomatico(mao: MaoDupla, eu: Assento): Carta {
  const minhas = mao.cartasNaMao(eu).filter((c) => c !== mao.presaDe(eu)).sort((a, b) => compararDoLugar(mao, eu, a, b));
  const mesa = mao.assentos.map((a) => ({ a, c: mao.vazaAtual.cartas[a] })).filter((x): x is { a: Assento; c: Carta } => !!x.c);
  if (!mesa.length) return mao.vazas.length === 1 && minhas.length === 3 ? minhas[1]! : minhas[minhas.length - 1]!;
  const maior = mesa.sort((x, y) => compararDoLugar(mao, eu, y.c, x.c))[0]!;
  if (equipeDe(maior.a) === equipeDe(eu)) return minhas[0]!;
  return minhas.find((c) => compararDoLugar(mao, eu, c, maior.c) > 0) ?? minhas[0]!;
}

/** Quanto cada tipo de adversário se entende com o parceiro dele. */
export const ENTROSAMENTO: Record<TipoMesa, number> = { peao: 0.3, capataz: 0.6, patrao: 0.9 };

/** Os dois adversários da mesa, com a personalidade do tipo de mesa ou do chefe. */
export function botDaMesaDupla(tipo: TipoMesa, chefe: IdChefe | null, medroso = false): BotDupla {
  const { perfil, espiada } = perfilDaMesa(tipo, chefe, medroso);
  return criarBotDupla(perfil, { entrosamento: ENTROSAMENTO[tipo], espiada });
}
