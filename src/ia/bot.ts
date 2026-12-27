import type { Aleatorio, Carta } from '../regras/cartas';
import type { IdChefe } from '../regras/chefes';
import type { TipoMesa } from '../regras/corrida';
import { type Acao, type Canto, FAMA_MAXIMA, type Jogador, type Mao, chaveAcao, outro } from '../regras';
import {
  type Mundo,
  cartaNaMesa,
  chanceNaFlor,
  chanceNoEnvido,
  chanceNoTruco,
  chancePorCarta,
  forcaRelativa,
  imaginarMaos,
  jogadasDe,
} from './leitura';

/** Bot que escolhe qualquer ação válida ao acaso. Útil para testes. */
export function botAleatorio(mao: Mao, aleatorio: Aleatorio = Math.random): Acao {
  const acoes = mao.acoesValidas();
  return acoes[Math.floor(aleatorio() * acoes.length)]!;
}

/** O que o bot sabe da mesa além da mão: placar e pressa. */
export interface ContextoBot {
  /** Tentos que faltam para o bot fechar a mesa. */
  tentosFaltando?: number;
  /** Quanto o jogador já andou rumo à meta de Glória (0 a 1). */
  progressoDoJogador?: number;
  /** Raiva do bot nesta mesa (0 a `RAIVA_MAXIMA`): quanto mais correu dos seus cantos, mais aceita. */
  raiva?: number;
  /** Fama de trucador do jogador (0 a `FAMA_MAXIMA`): o bot acredita menos nos trucos dele, paga mais para ver e retruca mais. */
  fama?: number;
  /** O bot correu do último truco do jogador nesta mesa. */
  correu?: boolean;
}

/** Quanto cada nível de raiva baixa a chance que o bot exige para querer envido, flor e truco. */
export const RAIVA_POR_NIVEL = 0.08;

/** Com a fama no máximo, quanto cai a chance que o bot exige para aceitar o truco e para retrucar... */
const FAMA_ACEITA = 0.1;
const FAMA_RETRUCA = 0.06;
/** ...e quanto do que ele ainda acreditava nos seus cantos se perde. */
const FAMA_DESCONFIA = 0.5;

/** O perfil do bot contra quem tem fama de trucador. */
function comFama(p: PerfilBot, nivel: number): PerfilBot {
  if (!nivel) return p;
  const f = nivel / FAMA_MAXIMA;
  return {
    ...p,
    desconfianca: p.desconfianca + (1 - p.desconfianca) * FAMA_DESCONFIA * f,
    aceita: p.aceita - FAMA_ACEITA * f,
    retruco: p.retruco - FAMA_RETRUCA * f,
  };
}

/**
 * Personalidade de um bot. As chances são de 0 a 1 e vêm da "leitura": o bot imagina
 * várias mãos para o outro e joga cada uma de cabeça (veja `leitura.ts`).
 */
export interface PerfilBot {
  /** Quantas mãos do outro o bot imagina antes de decidir. Mais = lê melhor o jogo. */
  leitura: number;
  /** Chance de jogar uma carta no automático, sem pensar. */
  distracao: number;
  /** Chance de vencer a mão que o bot quer para cantar truco, retruco e vale quatro. */
  truco: number;
  retruco: number;
  valeQuatro: number;
  /** Chance mínima de vencer para aceitar um truco; cada nível acima pede um pouco menos (correr custa mais). */
  aceita: number;
  /** Chance de blefar o truco quando a hora é boa e o jogo é fraco. */
  blefe: number;
  /** Quanto duvida dos cantos do outro: 0 = acredita em tudo, 1 = nem liga. */
  desconfianca: number;
  /** Chance de esconder uma mão fortíssima, esperando o truco do outro para retrucar. */
  malicia: number;
  /**
   * Chance de levar o envido que o bot quer para cantar, aceitar, subir e ir de falta.
   * A falta só é cantada quando falta pouco para o bot fechar, ou no desespero; 1 = nunca.
   */
  envido: number;
  aceitaEnvido: number;
  realEnvido: number;
  faltaEnvido: number;
  /** Chance de cantar envido sem pontos, de puro blefe. */
  blefeEnvido: number;
  /** Na dúvida entre duas cartas, prefere matar a do outro para ele não levar Lastro. */
  negaVaza?: boolean;
  /** Truca e retruca sempre, com jogo ou sem (o Charlatão). */
  sempreTruca?: boolean;
  /** Nunca corre do envido e sempre sobe para real envido (o Escrivão). */
  sempreEnvida?: boolean;
  /** Depois de correr de um truco, paga o próximo com qualquer jogo (o São Tomé). */
  pagaDepoisDeCorrer?: boolean;
}

export const PERFIS = {
  /**
   * Peão: honesto e meio medroso. Só canta com jogo bom, quase nunca blefa,
   * acredita no que você canta e às vezes joga a carta sem pensar muito.
   */
  peao: {
    leitura: 6,
    distracao: 0.45,
    truco: 0.85,
    retruco: 0.92,
    valeQuatro: 0.95,
    aceita: 0.6,
    blefe: 0.04,
    desconfianca: 0.2,
    malicia: 0,
    envido: 0.8,
    aceitaEnvido: 0.6,
    realEnvido: 0.9,
    faltaEnvido: 1,
    blefeEnvido: 0.02,
  },
  /**
   * Capataz: fanfarrão. Truca à toa, aceita por orgulho, acha que todo mundo blefa
   * e sobe o envido sem medo.
   */
  capataz: {
    leitura: 10,
    distracao: 0.3,
    truco: 0.75,
    retruco: 0.8,
    valeQuatro: 0.9,
    aceita: 0.6,
    blefe: 0.2,
    desconfianca: 0.7,
    malicia: 0.05,
    envido: 0.8,
    aceitaEnvido: 0.65,
    realEnvido: 0.9,
    faltaEnvido: 0.95,
    blefeEnvido: 0.1,
  },
  /**
   * Patrão: matreiro. Lê as cartas que você já mostrou e o que você cantou, escolhe a hora
   * de blefar, esconde jogo forte para te pegar no retruco e quase não erra carta.
   */
  patrao: {
    leitura: 12,
    distracao: 0.12,
    truco: 0.72,
    retruco: 0.82,
    valeQuatro: 0.9,
    aceita: 0.65,
    blefe: 0.08,
    desconfianca: 0.4,
    malicia: 0.3,
    envido: 0.75,
    aceitaEnvido: 0.67,
    realEnvido: 0.85,
    faltaEnvido: 0.9,
    blefeEnvido: 0.05,
    negaVaza: true,
  },
} satisfies Record<string, PerfilBot>;

/** O Charlatão: truca e retruca toda mão, com jogo ou sem. Fala muito e pensa pouco. */
export const CHARLATAO: PerfilBot = {
  ...PERFIS.patrao,
  sempreTruca: true,
  negaVaza: false,
  leitura: 4,
  distracao: 0.5,
  aceita: 0.4,
  envido: 0.8,
  aceitaEnvido: 0.7,
};

/**
 * A Comadre espia as suas cartas: na maior parte das vezes sabe o que você tem, mas não abusa,
 * nunca sobe o envido e às vezes se atrapalha na hora de jogar.
 */
export const COMADRE: PerfilBot = { ...PERFIS.patrao, distracao: 0.3, realEnvido: 2, faltaEnvido: 1 };
const ESPIADA_DA_COMADRE = 0.35;

/** O Juiz de Paz confia na parda que é dele e joga mais solto. */
export const JUIZ_DE_PAZ: PerfilBot = { ...PERFIS.patrao, leitura: 8, distracao: 0.3, aceita: 0.65 };

/** O Bolicheiro cobra cada "não quero" seu, então canta um pouco mais para te fazer pagar. */
export const BOLICHEIRO: PerfilBot = { ...PERFIS.patrao, blefe: 0.14 };

/** O nêmesis joga como Patrão, com o contra-ataque dele (os outros três estão nas regras da mesa). */
export const ESCRIVAO: PerfilBot = { ...PERFIS.patrao, sempreEnvida: true };
export const SAO_TOME: PerfilBot = { ...PERFIS.patrao, pagaDepoisDeCorrer: true };

export interface OpcoesBot {
  /** Quanto espia as cartas do adversário, de 0 a 1 (a Comadre). */
  espiada?: number;
}

/** Quantas mãos todo bot imagina para pensar o envido e a flor. */
const LEITURA_ENVIDO = 80;

export type Bot = (mao: Mao, aleatorio?: Aleatorio, contexto?: ContextoBot) => Acao;

/** Cria um bot com a personalidade dada. Ele só olha as próprias cartas e o que já está na mesa. */
export function criarBot(base: PerfilBot, opcoes: OpcoesBot = {}): Bot {
  return (mao: Mao, aleatorio: Aleatorio = Math.random, contexto: ContextoBot = {}): Acao => {
    const perfil = comFama(base, contexto.fama ?? 0);
    const eu = mao.quemDecide;
    const acoes = mao.acoesValidas();
    const tem = (canto: Canto) => acoes.some((x) => chaveAcao(x) === `cantar:${canto}`);
    const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });
    const quero: Acao = { tipo: 'quero' };
    const naoQuero: Acao = { tipo: 'nao_quero' };
    const p = mao.pendente;

    // Flor não tem o que pensar: quem tem, canta.
    if (tem('flor')) return cantar('flor');

    // As mãos que o bot imagina para o outro, só quando for preciso.
    let mundos: Mundo[] | null = null;
    const imaginar = () =>
      (mundos ??= imaginarMaos(mao, eu, aleatorio, {
        quantas: perfil.leitura,
        desconfianca: perfil.desconfianca,
        espiada: opcoes.espiada,
      }));
    // O envido é barato de pensar: todo bot imagina bastante mãos para ele, e a personalidade
    // fica nos limites de cada um.
    let mundosEnvido: Mundo[] | null = null;
    const imaginarEnvido = () =>
      (mundosEnvido ??= imaginarMaos(mao, eu, aleatorio, {
        quantas: Math.max(perfil.leitura, LEITURA_ENVIDO),
        desconfianca: perfil.desconfianca,
        espiada: opcoes.espiada,
      }));
    // O jogador está quase na meta: o bot arrisca mais para fechar antes.
    const apertado = (contexto.progressoDoJogador ?? 0) >= 0.75;
    // Brabo de tanto correr, o bot aceita com jogo pior.
    const raiva = (contexto.raiva ?? 0) * RAIVA_POR_NIVEL;
    // A falta envido fecha a mesa de uma vez; o bot só vai nela no desespero ou quando falta pouco.
    const faltaPouco = (contexto.tentosFaltando ?? 12) <= 4;
    const vaiDeFalta = (chance: number) =>
      perfil.faltaEnvido < 1 && ((faltaPouco && chance >= perfil.faltaEnvido) || (apertado && chance >= perfil.faltaEnvido - 0.25));

    if (p?.tipo === 'flor') {
      const chance = chanceNaFlor(mao, eu, imaginarEnvido());
      const ultimo = p.cadeia[p.cadeia.length - 1];
      if (ultimo === 'flor') {
        if (vaiDeFalta(chance) && tem('contraflor_resto')) return cantar('contraflor_resto');
        if (chance >= perfil.realEnvido && tem('contraflor')) return cantar('contraflor');
        return quero;
      }
      if (ultimo === 'contraflor') {
        if (vaiDeFalta(chance) && tem('contraflor_resto')) return cantar('contraflor_resto');
        return chance >= perfil.aceitaEnvido - raiva ? quero : naoQuero;
      }
      return chance >= perfil.aceitaEnvido + 0.15 - raiva || (apertado && chance >= 0.4) ? quero : naoQuero;
    }

    if (p?.tipo === 'envido') {
      const chance = chanceNoEnvido(mao, eu, imaginarEnvido());
      const temFalta = p.cadeia.includes('falta_envido');
      if (perfil.sempreEnvida) return tem('real_envido') && !p.cadeia.includes('real_envido') ? cantar('real_envido') : quero;
      if (!temFalta) {
        if (vaiDeFalta(chance) && tem('falta_envido')) return cantar('falta_envido');
        if (chance >= perfil.realEnvido && tem('real_envido')) return cantar('real_envido');
        if (chance >= perfil.realEnvido && tem('envido')) return cantar('envido');
      }
      const exige = perfil.aceitaEnvido + (temFalta ? 0.15 : 0.04 * (p.cadeia.length - 1)) - raiva;
      return chance >= exige || (apertado && chance >= 0.35) ? quero : naoQuero;
    }

    if (p?.tipo === 'truco') {
      // "O envido está primeiro": com pontos bons, responde o truco com envido.
      if (tem('envido')) {
        const chanceEnvido = chanceNoEnvido(mao, eu, imaginarEnvido());
        if (chanceEnvido >= perfil.realEnvido && tem('real_envido')) return cantar('real_envido');
        if (chanceEnvido >= perfil.envido + 0.05) return cantar('envido');
      }
      const chance = chanceNoTruco(mao, eu, imaginar());
      const proximo: Canto = p.nivel === 2 ? 'retruco' : 'vale_quatro';
      if (perfil.sempreTruca && p.nivel === 2 && tem('retruco')) return cantar('retruco');
      const limite = p.nivel === 2 ? perfil.retruco : perfil.valeQuatro;
      if (chance >= limite && tem(proximo)) return cantar(proximo);
      // Quanto mais alto o canto, mais vale pagar para ver: correr do retruco já entrega 2 tentos.
      const exige = perfil.aceita - 0.05 * (p.nivel - 2) - (apertado ? 0.1 : 0) - raiva;
      return chance >= exige || (perfil.pagaDepoisDeCorrer && contexto.correu) ? quero : naoQuero;
    }

    // Vez de jogar: primeiro o envido, que só vale antes da primeira carta.
    if (tem('envido')) {
      const chance = chanceNoEnvido(mao, eu, imaginarEnvido());
      if (vaiDeFalta(chance) && tem('falta_envido')) return cantar('falta_envido');
      // Abrindo, prefere o envido simples: o real envido de saída assusta e o outro foge.
      if (chance >= Math.max(perfil.realEnvido, 0.92) && tem('real_envido')) return cantar('real_envido');
      if (chance >= perfil.envido || aleatorio() < perfil.blefeEnvido) return cantar('envido');
    }

    const cantoTruco = (['truco', 'retruco', 'vale_quatro'] as const).find(tem);
    if (cantoTruco) {
      const nivel = cantoTruco === 'truco' ? 2 : cantoTruco === 'retruco' ? 3 : 4;
      if (perfil.sempreTruca && nivel <= 3) return cantar(cantoTruco);
      const chance = chanceNoTruco(mao, eu, imaginar());
      const limite = (nivel === 2 ? perfil.truco : nivel === 3 ? perfil.retruco : perfil.valeQuatro) - (apertado ? 0.1 : 0);
      if (chance >= limite) {
        // Malícia: com a mão quase ganha, fica quieto na primeira vaza esperando o truco do outro.
        const esconde = nivel === 2 && chance >= 0.9 && mao.vazas.length === 1 && aleatorio() < perfil.malicia;
        if (!esconde) return cantar(cantoTruco);
      } else if (nivel === 2 && aleatorio() < perfil.blefe * horaDeBlefar(mao, eu)) {
        return cantar(cantoTruco);
      }
    }

    return escolherCarta(mao, eu, perfil, imaginar, aleatorio);
  };
}

/**
 * Quão boa é a hora para blefar (multiplica a chance de blefe): depois de ganhar a primeira vaza,
 * ou quando o outro acabou de mostrar carta fraca, o blefe convence mais.
 */
function horaDeBlefar(mao: Mao, eu: Jogador): number {
  let fator = 1;
  const primeira = mao.vazas[0]!;
  if (mao.vazas.length > 1 && primeira.vencedor === eu) fator *= 1.8;
  if (mao.vazas.length > 1 && primeira.vencedor === outro(eu)) fator *= 0.5;
  const dele = jogadasDe(mao, outro(eu));
  const ultima = dele[dele.length - 1];
  if (ultima && forcaRelativa(mao, ultima, outro(eu)) < 0.4) fator *= 1.5;
  return fator;
}

/** Escolhe a carta que dá mais chance de vencer a mão; no empate, guarda as fortes e joga a mais fraca. */
function escolherCarta(mao: Mao, eu: Jogador, perfil: PerfilBot, imaginar: () => Mundo[], aleatorio: Aleatorio): Acao {
  const obrigada = mao.obrigadaDe(eu);
  if (obrigada) return { tipo: 'jogar', carta: obrigada };
  if (aleatorio() < perfil.distracao) return { tipo: 'jogar', carta: cartaNoAutomatico(mao, eu) };
  const opcoes = chancePorCarta(mao, eu, imaginar());
  const melhor = Math.max(...opcoes.map((o) => o.chance));
  const boas = opcoes.filter((o) => o.chance >= melhor - 0.02);
  // O Patrão, se dá na mesma, prefere matar a carta do outro: vaza que ele leva vira Lastro para ele.
  const naMesa = cartaNaMesa(mao, eu);
  const mata = (c: Carta) => (perfil.negaVaza && naMesa && mao.compararDe(eu, c, naMesa) > 0 ? 0 : 1);
  boas.sort((a, b) => mata(a.carta) - mata(b.carta) || forcaRelativa(mao, a.carta, eu) - forcaRelativa(mao, b.carta, eu));
  return { tipo: 'jogar', carta: boas[0]!.carta };
}

/** O jeito simples de jogar: mata com a menor que vence; abrindo, a do meio na primeira e depois a maior. */
function cartaNoAutomatico(mao: Mao, eu: Jogador): Carta {
  const cartas = mao.daMaisFraca(eu, mao.cartasNaMao(eu).filter((c) => c !== mao.presaDe(eu)));
  const naMesa = cartaNaMesa(mao, eu);
  if (naMesa) return cartas.find((c) => mao.compararDe(eu, c, naMesa) > 0) ?? cartas[0]!;
  return mao.vazas.length === 1 && cartas.length === 3 ? cartas[1]! : cartas[cartas.length - 1]!;
}

export const botPeao = criarBot(PERFIS.peao);
export const botCapataz = criarBot(PERFIS.capataz);
export const botPatrao = criarBot(PERFIS.patrao);

/** Quanto o Rebenque aumenta a chance que o bot exige para aceitar o seu truco. */
export const MEDO_DO_REBENQUE = 0.12;

/**
 * Personalidade dos adversários de uma mesa: vem do tipo de mesa e, na do Patrão, do chefe.
 * `medroso` (Rebenque) faz o bot exigir mais para aceitar o truco.
 */
export function perfilDaMesa(tipo: TipoMesa, chefe: IdChefe | null, medroso = false): { perfil: PerfilBot; espiada?: number } {
  const doChefe: Partial<Record<IdChefe, PerfilBot>> = {
    charlatao: CHARLATAO,
    comadre: COMADRE,
    juiz_de_paz: JUIZ_DE_PAZ,
    bolicheiro: BOLICHEIRO,
    escrivao: ESCRIVAO,
    sao_tome: SAO_TOME,
    capinador: PERFIS.patrao,
    adagueiro: PERFIS.patrao,
    estancieiro: PERFIS.patrao,
  };
  const base = (chefe && doChefe[chefe]) || PERFIS[tipo];
  const perfil = medroso ? { ...base, aceita: base.aceita + MEDO_DO_REBENQUE } : base;
  return chefe === 'comadre' ? { perfil, espiada: ESPIADA_DA_COMADRE } : { perfil };
}

/** Bot da mesa de 1 contra 1. */
export function botDaMesa(tipo: TipoMesa, chefe: IdChefe | null, medroso = false): Bot {
  const { perfil, espiada } = perfilDaMesa(tipo, chefe, medroso);
  return criarBot(perfil, { espiada });
}
