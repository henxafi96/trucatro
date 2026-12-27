// Jogador virtual: joga uma corrida inteira (mesa, mates, causos, Bolicho) contra os adversários
// de verdade do jogo. Só usa o que uma pessoa veria na tela.

import {
  AMULETOS,
  type AmuletoNaCorrida,
  type Benzedura,
  CAUSOS,
  type Carta,
  Corrida,
  type Estilo,
  type IdAmuleto,
  type IdBaralho,
  type IdBenfeitoria,
  type IdCauso,
  type IdChefe,
  type Mao,
  type Marca,
  type Mesa,
  type OpcoesCorrida,
  TOTAL_PAGOS,
  aleatorioComSemente,
  carta,
  cartasGuardadas,
  conferirTrilha,
  ehManilha,
  forca,
  miuda,
  naipeNaFrente,
  progressoNovo,
  envidoTardio,
  noTopoDoNaipe,
  subirUmDegrau,
} from '../../src/regras';
import { type Bot, PERFIS, type PerfilBot, botDaMesa, criarBot } from '../../src/ia/bot';
import { VARIANTES, ofertarNovos , compararNovo, regrasNovas } from './novos';
import { GANHO_FIXO, Juiz, type MaoVista, type Situacao, amostra, forcaDaSituacao, medirPesos, naipePrincipal, subirNivel } from './avaliar';

export type EstiloDeJogo = 'livre' | 'espadao' | 'envido' | 'flor' | 'blefe' | 'miudeza' | 'figuras' | 'parda' | 'marcas' | 'enxuto';
export const ESTILOS_DE_JOGO: readonly EstiloDeJogo[] = ['livre', 'espadao', 'envido', 'flor', 'blefe', 'miudeza', 'figuras', 'parda', 'marcas', 'enxuto'];

/** Que amuletos cada estilo procura. */
const PROCURA: Record<EstiloDeJogo, readonly Estilo[]> = {
  livre: [],
  espadao: ['manilha'],
  envido: ['envido'],
  flor: ['flor', 'naipe'],
  blefe: ['truco'],
  miudeza: ['miudeza'],
  figuras: ['figuras'],
  parda: ['parda'],
  marcas: ['marca'],
  enxuto: [],
};
/** Amuletos que pagam por ter poucas cartas. */
const DO_ENXUTO: readonly IdAmuleto[] = ['prata_da_casa', 'rancho_de_barro'];

/** Preço de tirar carta em teste: começa em `base`, sobe `sobe` por uso até `teto` e, a cada Patrão vencido, esquece `alivio` usos. */
export interface PrecoTirar {
  base: number;
  sobe: number;
  teto?: number;
  alivio?: number;
}

/**
 * Com a Sanfona, quando o jogador virtual segura o envido para depois da primeira vaza:
 * nunca (canta na hora), só sendo pé (o outro já jogou, não pode cantar antes) ou sempre.
 */
export type Espera = 'nunca' | 'pe' | 'sempre';

/** Contagem das mãos jogadas com a Sanfona ativa. */
export interface UsoDaSanfona {
  maos: number;
  /** Mãos em que o jogador cantou o envido antes / depois da primeira vaza, e quantos desses venceu. */
  antes: number;
  antesVenceu: number;
  depois: number;
  depoisVenceu: number;
  /** Mãos em que ele segurou um envido que cantaria na hora, e no que deu. */
  adiou: number;
  adiouCantou: number;
  /** Perdidas: o outro cantou envido primeiro, saiu flor, ou a mão acabou sem ele ter a janela. */
  outroCantou: number;
  flor: number;
  semJanela: number;
  /** Teve a janela depois e, vendo as cartas, não quis. */
  desistiu: number;
}

export interface OpcoesJogador {
  /** Padrão: com a Sanfona, sempre segura o envido (o jeito que mais rende o prêmio dela). */
  espera?: Espera;
  semente: number;
  estilo?: EstiloDeJogo;
  perfil?: Partial<PerfilBot>;
  /** Amuletos dados de graça no começo, sem ocupar vaga (experimento "amuletos"). */
  presente?: IdAmuleto[];
  /** O Bolicho oferece também os amuletos em estudo (`novos.ts`). */
  novos?: boolean;
  /** Para depois deste pago (triagem rápida: o fim da corrida não conta). */
  ate?: number;
  /** Troca os amuletos que vêm com o baralho de saída; ocupam vaga, como na corrida (experimento "florido"). */
  deSaida?: AmuletoNaCorrida[];
  /** Pila a mais (ou a menos) no começo da corrida. */
  pilaDeSaida?: number;
  /** Cartas que saem do baralho de saída, como '1-paus' (uma cópia por vez). */
  semCartas?: string[];
  /** Pula Peões e Capatazes: nunca, só Peão, só Capataz ou os dois. */
  pula?: 'nunca' | 'peao' | 'capataz' | 'ambos';
  /** Não compra nada no Bolicho. */
  semCompras?: boolean;
  /** Multiplica as metas de Glória (experimento "metas"): um fator por pago. */
  metas?: readonly number[];
  /** Joga como quem está aprendendo: erra carta, canta pouco e compra meio no palpite. */
  casual?: boolean;
  /** Baralho de saída (padrão: o normal). */
  baralho?: IdBaralho;
  /** Geada, amuletos trancados e estreias (experimentos "geadas" e "trilha"). */
  corrida?: OpcoesCorrida;
  /** Quanto o jogador se apega aos amuletos do estilo (padrão 0,2; baixo = só desempata). */
  apego?: number;
  /** Preço de tirar carta em teste (experimento "enxuto"); sem ele, vale o do jogo. */
  tirar?: PrecoTirar;
  /** Quanto o estilo enxuto valoriza cada carta tirada. */
  vontadeDeTirar?: number;
  /** O adversário não liga para a fama de trucador (experimento "fama"). */
  semFama?: boolean;
  /** Canta truco em toda mão em que puder, antes de jogar (build de cartas guardadas). */
  trucaSempre?: boolean;
  /** Não compra, vende nem troca amuleto: joga a corrida com os de saída (`deSaida`). */
  travado?: boolean;
  /** Sem o nêmesis no pago 6 (experimento "nemesis"). */
  semNemesis?: boolean;
}

export interface MesaJogada {
  /** Contagens dos facilitadores em estudo (ver onde é preenchido). */
  cond?: number[];
  pago: number;
  mesa: number;
  chefe: IdChefe | null;
  meta: number;
  gloria: number;
  maos: number;
  tentos: number;
  maior: number;
  venceu: boolean;
  /** Mãos em que o jogador cantou truco, mãos em que o outro correu do truco e cartas guardadas. */
  trucou: number;
  correu: number;
  guardadas: number;
  /** Glória de cada mão em que o outro correu do seu truco. */
  corridas: number[];
  /** Pila depois de receber o prêmio. */
  pila: number;
}

export interface CorridaJogada {
  semente: number;
  estilo: EstiloDeJogo;
  venceu: boolean;
  mesas: MesaJogada[];
  amuletos: { id: IdAmuleto; acabamento?: string; estado?: number }[];
  comprados: IdAmuleto[];
  baralho: { cartas: number; manilhas: number; espadoes: number; marcadas: number; maiorNaipe: number };
  benfeitorias: IdBenfeitoria[];
  causos: Partial<Record<IdCauso, number>>;
  niveis: Partial<Record<Benzedura, number>>;
  gasto: number;
  sobra: number;
  /** Passos da trilha que a corrida cumpriria para quem está começando. */
  passos: string[];
  /** Quantos 4, 5 e 6 o baralho tem no fim. */
  miudas: number;
  /** De todas as mãos jogadas: quantas tiveram flor, e quantas o jogador venceu. */
  maos: number;
  flores: number;
  maosVencidas: number;
  sanfona?: UsoDaSanfona;
  /** Cada carta tirada no Bolicho: em que pago, por quanto e com quantas o baralho ficou. */
  tiradas: { pago: number; preco: number; cartas: number }[];
}

/** O perfil de truco do jogador virtual, calibrado por `calibrar.ts` para vencer o máximo de mesas. */
export const PERFIL_JOGADOR: PerfilBot = {
  leitura: 10, distracao: 0, truco: 0.6, retruco: 0.75, valeQuatro: 0.85, aceita: 0.42, blefe: 0.15, desconfianca: 0.5,
  malicia: 0, envido: 0.42, aceitaEnvido: 0.55, realEnvido: 0.85, faltaEnvido: 0.98, blefeEnvido: 0.25,
};

const GANHO_BENFEITORIA: Record<IdBenfeitoria, number> = {
  prateleira_nova: 0.1, prateleira_cheia: 0.08, poco_dagua: 0.14, acude: 0.12, livro_caixa: 0.06, cofre_de_ferro: 0.05,
  mascate_amigo: 0.08, compadre_mascate: 0.08, capela: 0.06, igreja_matriz: 0.25, forja_propria: 0.06, ferreiro_da_casa: 0.05,
  sesmaria: 0.08, sesmaria_grande: 0.06, mangueira: 0.35, mangueira_de_pedra: 0.35,
};

/** Quanto vale ter cada causo (Glória relativa por uso, já descontada a dúvida de achar boa carta). */
const GANHO_CAUSO: Record<IdCauso, number> = {
  ferreiro: 0.06, payador: 0.04, lavadeira: 0.03, gaiteiro: 0.06, ferrador: 0.05, garimpeiro: 0.04, padre: 0.06, pedreiro: 0.04,
  vidraceiro: 0.06, mascarado: 0.04, compadre: 0.05, casamenteira: 0.04, aparte: 0.04, boiada: 0.04, guasqueiro: 0.04,
  benzedeira: 0.07, contrabandista: 0.05, tropeiro: 0.05, contador: 0.05, andarilho: 0.08,
  bombeiro: 0.012, carreira: 0.04, romaria: 0.04, corpo_seco: 0.15, boiuna: 0.12, caipora: 0.02,
  curupira: 0.15, pisadeira: 0.2, anhanga: 0.3, caa_yari: 0.12, angoera: 0.15, ao_ao: 0.1,
};

const MARCA_DO_CAUSO: Partial<Record<IdCauso, Marca>> = {
  ferrador: 'ferro', garimpeiro: 'ouro', padre: 'benta', pedreiro: 'pedra', vidraceiro: 'vidro', mascarado: 'coringa',
};

const multiplica = (id: IdAmuleto) => /Gana ×|×1,05/.test(AMULETOS[id].descricao);

/** Com o Candeeiro, ganhando e com o outro a partir deste número (ele tende a aceitar), vai de falta. */
const FALTA_A_PARTIR_DE = 27;

export class Jogador {
  c: Corrida;
  readonly rnd: () => number;
  /** Sorteio só do jogador virtual, para não mexer no do jogo. */
  readonly cabeca: () => number;
  readonly estilo: EstiloDeJogo;
  vistas: MaoVista[] = [];
  comprados: IdAmuleto[] = [];
  causosUsados: Partial<Record<IdCauso, number>> = {};
  mesas: MesaJogada[] = [];
  gasto = 0;
  tiradas: CorridaJogada['tiradas'] = [];
  /** Usos que encarecem a próxima carta tirada, quando o preço em teste é o de `tirar`. */
  private usosTirar = 0;
  juiz!: Juiz;
  private usoSanfona: UsoDaSanfona = { maos: 0, antes: 0, antesVenceu: 0, depois: 0, depoisVenceu: 0, adiou: 0, adiouCantou: 0, outroCantou: 0, flor: 0, semJanela: 0, desistiu: 0 };
  private adiadas = new WeakSet<Mao>();
  private comJanela = new WeakSet<Mao>();

  /** `corrida`: joga uma corrida já criada (em dupla, a do jogador); sem ela, começa uma nova. */
  constructor(readonly o: OpcoesJogador, corrida?: Corrida) {
    this.rnd = aleatorioComSemente(o.semente);
    this.cabeca = aleatorioComSemente(o.semente ^ 0x5bd1e995);
    this.estilo = o.estilo ?? 'livre';
    ofertarNovos(!!o.novos);
    this.c = corrida ?? new Corrida(this.rnd, o.baralho, o.corrida);
    this.calarDiario();
    const t = o.tirar;
    if (t) {
      const c = this.c;
      Object.defineProperty(c, 'precoTirarCarta', {
        get: () => (c.benfeitorias.includes('ferreiro_da_casa') ? t.base : Math.min(t.teto ?? Infinity, t.base + t.sobe * this.usosTirar)),
      });
    }
    if (o.deSaida) this.c.amuletos = o.deSaida.map((a) => ({ ...a }));
    this.c.pila += o.pilaDeSaida ?? 0;
    for (const x of o.semCartas ?? []) {
      const i = this.c.baralho.findIndex((c) => `${c.numero}-${c.naipe}` === x);
      if (i >= 0) this.c.baralho.splice(i, 1);
    }
    for (const id of o.presente ?? []) this.c.amuletos.push({ id, acabamento: 'assombrado' });
    this.julgar();
  }

  /** O diário completo só serve para o relatório da tela e é lento. */
  calarDiario(): void {
    const mudo = this.c as unknown as Record<string, () => void>;
    mudo.registrarBolicho = () => {};
    mudo.registrarMao = () => {};
  }

  // ---------- Avaliação ----------

  situacao(mudar: Partial<Situacao> = {}): Situacao {
    const c = this.c;
    const mesasFaltando = (TOTAL_PAGOS - c.pago) * 3 + (2 - c.mesaIndice);
    return { amuletos: c.amuletos, niveis: c.niveis, baralho: c.baralho, pila: c.pila, mesasFaltando, contaNova: c.contaNova, contaEmTeste: c.contaEmTeste, ...mudar };
  }

  /** Gosto do estilo por certas mãos, para o baralho ir na direção da build. */
  private gosto(): (mao: readonly Carta[]) => number {
    const naipe = naipePrincipal(this.c.baralho);
    switch (this.estilo) {
      case 'espadao': return (m) => m.reduce((s, c) => s + (forca(c) === 14 ? 0.6 : ehManilha(c) ? 0.25 : 0), 0);
      case 'envido': return (m) => m.reduce((s, c) => s + (c.numero <= 7 && c.numero >= 4 ? 0.12 : 0) + (c.naipe === naipe ? 0.15 : 0), 0);
      case 'flor': return (m) => m.reduce((s, c) => s + (c.naipe === naipe ? 0.4 : 0), 0);
      case 'miudeza': return (m) => m.reduce((s, c) => s + (miuda(c) ? 0.35 : 0), 0);
      case 'figuras': return (m) => m.reduce((s, c) => s + (c.numero >= 10 ? 0.35 : 0), 0);
      case 'marcas': return (m) => m.reduce((s, c) => s + (c.marca ? 0.25 : 0), 0);
      default: return () => 0;
    }
  }

  julgar(): void {
    this.juiz = new Juiz(medirPesos(this.situacao(), amostra(this.vistas)), this.c.amuletos, this.gosto());
  }

  private doEstilo(id: IdAmuleto): boolean {
    if (this.estilo === 'enxuto') return DO_ENXUTO.includes(id);
    return (AMULETOS[id].estilos ?? []).some((e) => PROCURA[this.estilo].includes(e));
  }

  private ganhoAmuletos(novos: readonly AmuletoNaCorrida[], antes: number): number {
    return forcaDaSituacao(this.situacao({ amuletos: novos }), amostra(this.vistas)) - antes;
  }

  /** Valor extra, na hora da compra, para o amuleto que combina com o estilo pedido. */
  private bonus(id: IdAmuleto): number {
    return this.estilo !== 'livre' && this.doEstilo(id) ? (this.o.apego ?? 0.2) : 0;
  }

  // ---------- Mesa ----------

  perfil(): PerfilBot {
    const p = { ...(this.o.casual ? PERFIS.peao : PERFIL_JOGADOR), ...this.o.perfil };
    const tem = (id: IdAmuleto) => this.c.amuletosAtivos.some((a) => a.id === id);
    // Blefe benzido e amuletos que pagam quando o outro corre pedem mais truco no blefe.
    if ((this.c.niveis.blefe ?? 1) > 1) {
      p.blefe = Math.max(p.blefe, 0.5);
      p.blefeEnvido = Math.max(p.blefeEnvido, 0.4);
    }
    if (tem('chapeu_tapeado') || tem('cara_de_pau') || tem('chapeu_de_aba_larga')) {
      p.blefe = Math.max(p.blefe, 0.5);
      p.truco -= 0.1;
    }
    if (tem('trovao_de_agosto') || tem('galo_de_briga') || tem('lanca_de_lanceiro') || tem('mandinga')) {
      p.retruco -= 0.05;
      p.valeQuatro -= 0.05;
    }
    if (tem('assobio' as IdAmuleto) || tem('mascara_de_couro') || tem('conversa_mole') || tem('riso_frouxo' as IdAmuleto)) p.blefe = Math.max(p.blefe, 0.5);
    if (tem('truco_no_escuro')) p.truco -= 0.2;
    if ((['mao_no_bolso', 'pe_de_meia', 'surrao_de_couro', 'guampa_lavrada', 'cria_guaxa', ...Object.keys(VARIANTES)] as IdAmuleto[]).some(tem)) {
      p.blefe = Math.max(p.blefe, 0.5);
      p.truco = Math.min(p.truco, (this.o.casual ? PERFIS.peao : PERFIL_JOGADOR).truco - 0.1);
    }
    if (tem('cordeona_velha')) p.faltaEnvido -= 0.08;
    if (tem('payada_de_contraponto') || tem('gaita_ponteada') || tem('gaita_de_oito_baixos')) p.envido -= 0.1;
    return p;
  }

  // ---------- Candeeiro ----------

  /**
   * O jogador virtual vê o número do adversário (ou que ele tem flor), então sabe quem leva o envido.
   * Responder: `exato` é o bot do jogo com a conta certa (só usado em envido e flor). Abrir: ganhando, canta;
   * perdendo, só blefa se o número do outro for baixo; contra flor, não canta.
   */
  private botComCandeeiro(bot: Bot, exato: Bot, blefe: number): Bot {
    return (mao, rnd = this.cabeca, ctx) => {
      if (!this.c.revelaEnvido || mao.semEnvido) return bot(mao, rnd, ctx);
      const p = mao.pendente?.tipo;
      if (p === 'envido' || p === 'flor') return exato(mao, rnd, ctx);
      const acoes = mao.acoesValidas();
      const tem = (canto: string) => acoes.some((a) => a.tipo === 'cantar' && a.canto === canto);
      if (tem('flor') || !tem('envido')) return bot(mao, rnd, ctx);
      const dele = mao.pontosEnvidoDe(1);
      const meu = mao.pontosEnvidoDe(0);
      if (!mao.temFlorDe(1)) {
        if (meu > dele || (meu === dele && mao.mao === 0)) {
          return { tipo: 'cantar', canto: dele >= FALTA_A_PARTIR_DE && tem('falta_envido') ? 'falta_envido' : 'envido' };
        }
        if (dele <= 23 && rnd() < blefe) return { tipo: 'cantar', canto: 'envido' };
      }
      const calada = Object.create(mao) as Mao;
      calada.acoesValidas = () => acoes.filter((a) => a.tipo !== 'cantar' || !a.canto.includes('envido'));
      return bot(calada, rnd, ctx);
    };
  }

  // ---------- Sanfona ----------

  private sanfonaAtiva(): boolean {
    return this.c.amuletosAtivos.some((a) => a.id === 'sanfona_encantada');
  }

  /**
   * Ensina o jogador virtual a usar a Sanfona sem mexer no bot do jogo. Depois da primeira vaza ele só canta
   * envido pelo que lê (sem sortear blefe de novo a cada vaza). Para segurar o envido na primeira vaza, pergunta
   * ao bot o que faria sem poder cantá-lo (nem trucar, para o outro não correr e levar o envido junto).
   * Se sem o envido ele correria do truco, ou se é a falta para fechar a mesa, canta na hora.
   */
  private botComSanfona(na: Bot, depois: Bot): Bot {
    return (mao, rnd, ctx) => {
      if (!this.sanfonaAtiva()) return na(mao, rnd, ctx);
      const acoes = mao.acoesValidas();
      if (mao.vazas.length > 1) {
        if (acoes.some((a) => a.tipo === 'cantar' && a.canto === 'envido')) this.comJanela.add(mao);
        return depois(mao, rnd, ctx);
      }
      const acao = na(mao, rnd, ctx);
      const modo = this.o.espera ?? 'sempre';
      if (modo === 'nunca' || acao.tipo !== 'cantar' || !acao.canto.includes('envido')) return acao;
      if (acao.canto === 'falta_envido' && !this.c.revelaEnvido) return acao;
      if (mao.pendente?.tipo === 'envido' || (modo === 'pe' && mao.vazaAtual.cartas[1] === null)) return acao;
      const calada = Object.create(mao) as Mao;
      calada.acoesValidas = () => acoes.filter((a) => a.tipo !== 'cantar' || a.canto.includes('flor'));
      const outra = na(calada, rnd, ctx);
      if (outra.tipo === 'nao_quero') return acao;
      this.adiadas.add(mao);
      return outra;
    };
  }

  private contarSanfona(mao: Mao): void {
    if (!this.sanfonaAtiva()) return;
    const u = this.usoSanfona;
    u.maos++;
    const cantos = mao.eventos.filter((e) => e.tipo === 'cantou');
    const meu = cantos.some((e) => e.canto.includes('envido') && e.jogador === 0);
    const tarde = envidoTardio(mao);
    const venceu = Number(mao.cantosVencidos.some((c) => c.jogador === 0 && c.canto.includes('envido')));
    if (meu && tarde) {
      u.depois++;
      u.depoisVenceu += venceu;
    } else if (meu) {
      u.antes++;
      u.antesVenceu += venceu;
    }
    if (!this.adiadas.has(mao)) return;
    u.adiou++;
    const primeiro = cantos.find((e) => e.canto.includes('envido'));
    if (cantos.some((e) => e.canto.includes('flor'))) u.flor++;
    else if (meu && tarde) u.adiouCantou++;
    else if (primeiro && primeiro.jogador === 1) u.outroCantou++;
    else if (!this.comJanela.has(mao)) u.semJanela++;
    else u.desistiu++;
  }

  /** Antes de sentar: multiplicadores no fim e, contra o Domador, o amuleto que menos importa à esquerda. */
  arrumarAmuletos(): void {
    const c = this.c;
    c.amuletos.sort((a, b) => Number(multiplica(a.id)) - Number(multiplica(b.id)));
    if (c.chefeAtual === 'domador' && c.amuletos.length) this.sacrificarParaODomador();
    this.julgar();
  }

  jogarMesa(): void {
    const c = this.c;
    const o = this.o;
    this.arrumarAmuletos();
    const mesa = c.iniciarMesa();
    const fator = o.metas?.[c.pago - 1];
    if (fator) (mesa as { metaGloria: number }).metaGloria = Math.round(mesa.metaGloria * fator);
    // O Candeeiro mostra só o número (usado em botComCandeeiro): não espia carta.
    const espia = c.revelaCarta ? 0.35 : 0;
    const perfil = this.perfil();
    // Com o Candeeiro, o envido e a flor são decididos sabendo os pontos do outro.
    const exato = criarBot(perfil, { espiada: 1 });
    const eu = this.botComSanfona(
      this.botComCandeeiro(criarBot(perfil, { espiada: espia }), exato, perfil.blefeEnvido),
      this.botComCandeeiro(criarBot({ ...perfil, blefeEnvido: 0 }, { espiada: espia }), exato, 0),
    );
    const ele = botDaMesa(c.tipoMesa, c.chefeAtual, c.adversarioMedroso);
    const antes = { pago: c.pago, mesa: c.mesaIndice, chefe: c.chefeAtual, meta: mesa.metaGloria };
    let maior = 0;
    let guarda = 0;
    while (!mesa.resultado && guarda++ < 200) {
      const mao = mesa.novaMao();
      // Facilitadores em estudo: ligam os ganchos só nesta mão.
      const ids = new Set<string>(c.amuletosAtivos.map((a) => a.id));
      const m = mao as unknown as { regrasEnvido: unknown[]; comparar: typeof mao.comparar; guardaJogadas: boolean };
      m.regrasEnvido = [regrasNovas(ids, mao.regrasEnvido[0]), mao.regrasEnvido[1]];
      m.comparar = compararNovo(ids, mao.comparar);
      m.guardaJogadas = ids.has('mao_no_bolso');
      // O adversário lê as cartas com a comparação ao contrário (a primeira é a dele).
      let dele: Mao = mao;
      if (ids.has('sete_irmaos') || ids.has('cola_de_sapateiro')) {
        const minha = m.comparar;
        dele = Object.create(mao) as Mao;
        Object.defineProperty(dele, 'comparar', { value: (a: Carta, b: Carta) => -minha(b, a) });
      }
      if (mao.quemDecide === 0) this.prepararMao(mesa);
      let preparou = mao.eventos.length > 0 || mao.quemDecide === 0;
      while (!mao.terminada) {
        if (mao.quemDecide === 0) {
          // Sendo pé, a pessoa toma mate depois de ver a primeira carta do outro.
          if (!preparou) this.prepararMao(mesa);
          preparou = true;
          // Noiva da Serra com duas cartas iguais (baralhos Miúdo e Florido) pode não deixar carta jogável.
          const acoes = mao.acoesValidas();
          if (!mao.pendente && !acoes.some((x) => x.tipo === 'jogar')) mao.aplicar({ tipo: 'ir_ao_baralho' });
          else {
            let acao = eu(mao, this.cabeca, { tentosFaltando: 0, progressoDoJogador: 0 });
            if (o.trucaSempre && acao.tipo === 'jogar' && !mao.pendente && acoes.some((x) => x.tipo === 'cantar' && x.canto === 'truco')) {
              acao = { tipo: 'cantar', canto: 'truco' };
            }
            mao.aplicar(acao);
          }
        } else {
          mao.aplicar(
            ele(dele, this.rnd, {
              tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo,
              progressoDoJogador: mesa.gloria / mesa.metaGloria,
              raiva: mesa.raiva,
              fama: this.o.semFama ? 0 : mesa.fama,
              correu: mesa.correuDoUltimoTruco,
            }),
          );
        }
      }
      this.contarSanfona(mao);
      this.vistas.push({
        mao, indiceMao: mesa.historico.length, matesRestantes: mesa.mates, matesPorMesa: mesa.matesPorMesa,
        tentosAdversario: mesa.tentosAdversario, anteriores: mesa.historico.map((h) => h.mao),
      });
      maior = Math.max(maior, mesa.encerrarMao().gloria);
    }
    c.concluirMesa();
    const maosDaMesa = mesa.historico.map((h) => h.mao);
    const conta = (f: (m: (typeof maosDaMesa)[number]) => number) => maosDaMesa.reduce((s, m) => s + f(m), 0);
    const envidoMeu = (m: (typeof maosDaMesa)[number]) => m.cantosVencidos.some((x) => x.jogador === 0 && x.canto.includes('envido'));
    this.mesas.push({
      trucou: maosDaMesa.filter((m) => m.eventos.some((e) => e.tipo === 'cantou' && e.jogador === 0 && e.canto === 'truco')).length,
      correu: maosDaMesa.filter((m) => m.eventos.some((e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco_nao_querido')).length,
      corridas: mesa.historico
        .filter((h) => h.mao.eventos.some((e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco_nao_querido'))
        .map((h) => h.gloria.gloria),
      guardadas: maosDaMesa.reduce((s, m) => s + cartasGuardadas(m, 0).length, 0),
      // [mãos, com flor, envido vencido no quero, soma dos pontos de envido, miúdas recebidas, mãos com parda, guardadas, 7 baixo que venceu 3, guardadas a mais]
      cond: [
        maosDaMesa.length,
        conta((m) => Number(m.temFlorDe(0))),
        conta((m) => Number(envidoMeu(m))),
        conta((m) => m.pontosEnvidoDe(0)),
        conta((m) => m.cartasIniciais[0].filter(miuda).length),
        conta((m) => Number(m.vazas.some((v) => v.cartas[0] && v.cartas[1] && (m.comparar?.(v.cartas[0], v.cartas[1]) ?? 1) === 0))),
        conta((m) => cartasGuardadas(m, 0).length),
        conta((m) => m.vazas.filter((v) => v.vencedor === 0 && v.cartas[0]?.numero === 7 && forca(v.cartas[0]) === 4 && v.cartas[1] && forca(v.cartas[1]) === 10).length),
        // guardadas além das que sobraram na mão (só a Mão no Bolso)
        conta((m) => Math.max(0, cartasGuardadas(m, 0).length - m.cartasNaMao(0).length)),
      ],
      ...antes, gloria: mesa.gloria, maos: mesa.historico.length, tentos: mesa.tentosAdversario, maior,
      venceu: mesa.resultado === 'vitoria', pila: c.pila,
    });
  }

  /** O Domador desliga o amuleto da esquerda: põe ali o que faz menos falta. */
  sacrificarParaODomador(): void {
    const c = this.c;
    const s = c.amuletos.map((a) => ({ a, f: this.ganhoAmuletos(c.amuletos.filter((x) => x !== a), 0) }));
    const pior = s.sort((x, y) => y.f - x.f)[0]!.a;
    c.moverAmuleto(c.amuletos.indexOf(pior), 0);
  }

  private usar(i: number, cartas: number[] = []): void {
    const id = this.c.causos[i]!;
    this.c.usarCauso(i, cartas);
    this.causosUsados[id] = (this.causosUsados[id] ?? 0) + 1;
  }

  prepararMao(mesa: Mesa): void {
    this.usarCausosNaMao(mesa);
    this.tomarMates(mesa);
    // Causos que valem só para esta mão: guarda para uma mão boa.
    const c = this.c;
    for (let i = c.causos.length - 1; i >= 0; i--) {
      const id = c.causos[i]!;
      const boa = this.juiz.mao(mesa.maoAtual!.cartasNaMao(0)) > this.valorMedio() * 1.25;
      if ((id === 'carreira' || id === 'romaria' || id === 'bombeiro') && boa && c.podeUsarCauso(i)) this.usar(i);
    }
  }

  private valorMedio(): number {
    const b = this.c.baralho;
    return this.juiz.cartas(b.slice(0, 12), b, this.cabeca, 12).reduce((s, x) => s + x, 0) / Math.min(12, b.length);
  }

  private tomarMates(mesa: Mesa): void {
    const c = this.c;
    const tem = (id: IdAmuleto) => c.amuletosAtivos.some((a) => a.id === id);
    while (mesa.podeTrocar()) {
      const mao = mesa.maoAtual!.cartasNaMao(0);
      const gratis = mesa.trocasGratis > 0;
      // Com amuletos que pagam por mate guardado, só troca quando a mão é muito ruim.
      const guarda = tem('pago_prometido') || (tem('erva_nova') && mesa.mates === 3) ? 1 : tem('lampiao') || tem('bruaca') ? 0.4 : 0.18;
      const base = this.juiz.mao(mao);
      const outras = c.baralho.filter((x) => !mao.includes(x));
      const conjuntos: Carta[][] = [];
      for (let bits = 1; bits < 8; bits++) {
        const sai = mao.filter((_, i) => bits & (1 << i));
        if (sai.length <= mesa.limiteTroca && (sai.length === 1 || mesa.mates > 0)) conjuntos.push(sai);
      }
      let melhor: { sai: Carta[]; ganho: number } | null = null;
      const balaio = tem('balaio_de_miudas' as IdAmuleto);
      // Com a Funda, cada miúda multiplica a Gana: o jogador troca de olho nisso (peso 1,2; com 1,5 ele perdia mesas demais).
      const vale = (m: readonly Carta[]) => this.juiz.mao(m) * (balaio && tem('funda_de_couro') ? 1.2 ** m.filter(miuda).length : 1);
      const miudas = balaio ? outras.filter(miuda) : [];
      for (const sai of conjuntos) {
        const fica = mao.filter((x) => !sai.includes(x));
        const muda = tem('muda_de_flor') ? this.queCompletaAFlor(fica, outras) : null;
        let soma = 0;
        const n = 24;
        for (let k = 0; k < n; k++) {
          const nova = [...fica];
          while (nova.length < 3) {
            const sobra = miudas.filter((y) => !nova.includes(y));
            const de = sobra.length ? sobra : muda?.length ? muda : outras;
            const x = de[Math.floor(this.cabeca() * de.length)]!;
            if (!nova.includes(x)) nova.push(x);
          }
          soma += vale(nova);
        }
        const ganho = soma / n - (balaio ? vale(mao) : base) - (gratis && sai.length === 1 ? 0 : guarda);
        if (ganho > (melhor?.ganho ?? 0)) melhor = { sai, ganho };
      }
      if (!melhor) return;
      if (balaio) {
        const m = mesa as unknown as { restoJogador: Carta[] };
        m.restoJogador = [...m.restoJogador.filter(miuda), ...m.restoJogador.filter((x) => !miuda(x))];
      }
      mesa.trocarCartas(melhor.sai);
    }
  }

  /** Muda de Flor: as cartas de `de` que podem entrar para completar a flor (nenhuma, se ela não age). */
  private queCompletaAFlor(fica: readonly Carta[], de: readonly Carta[]): Carta[] {
    if (fica.length !== 2) return [];
    const naipe = fica.find((c) => c.marca !== 'coringa')?.naipe ?? naipeNaFrente(de, fica)[0]?.naipe;
    return fica.every((c) => c.naipe === naipe || c.marca === 'coringa') ? de.filter((c) => c.naipe === naipe) : [];
  }

  private usarCausosNaMao(mesa: Mesa): void {
    const c = this.c;
    for (let i = c.causos.length - 1; i >= 0; i--) {
      const id = c.causos[i]!;
      if (CAUSOS[id].uso !== 'mao' || !c.podeCausoDeMao) continue;
      const mao = mesa.maoAtual!.cartasNaMao(0);
      const valor = (cs: readonly Carta[]) => this.juiz.cartas(cs, c.baralho, this.cabeca, 40);
      const atuais = valor(mao);
      const media = this.valorMedio();
      let escolha: number[] | null = null;
      const marca = MARCA_DO_CAUSO[id];
      if (marca || id === 'ferreiro' || id === 'payador') {
        const mudar = (x: Carta) => (marca ? carta(x.numero, x.naipe, marca) : id === 'ferreiro' ? subirUmDegrau(x) : carta(7, x.naipe, x.marca));
        const novos = valor(mao.map(mudar));
        const pode = (k: number) =>
          !(mao[k]!.marca && marca) && !(id === 'ferreiro' && noTopoDoNaipe(mao[k]!)) && !(id === 'payador' && mao[k]!.numero < 10);
        // O Ouro não muda o jogo: vai em qualquer carta. A Pedra rende mais em carta fraca.
        const ganho = [0, 1, 2]
          .filter((k) => pode(k) && (marca === 'ouro' || marca === 'pedra' || novos[k]! > atuais[k]! + 0.01))
          .sort((a, b) => novos[b]! - atuais[b]! - (novos[a]! - atuais[a]!));
        // Marca vai em carta que vale a pena repetir; senão espera outra mão.
        if (ganho.length && (!marca || marca === 'ouro' || marca === 'pedra' || atuais[ganho[0]!]! > media)) escolha = ganho.slice(0, CAUSOS[id].cartas);
      } else if (id === 'aparte' || id === 'ao_ao') {
        // Tira as fracas (quem joga miúdo não quer perder as miúdas).
        if (this.estilo !== 'miudeza') {
          const fracas = [0, 1, 2].filter((k) => atuais[k]! < media * 0.85).sort((a, b) => atuais[a]! - atuais[b]!);
          const k = fracas.find((k) => c.podeUsarCauso(i, [k]));
          if (k !== undefined) escolha = id === 'ao_ao' ? [k] : fracas.slice(0, 2);
        }
      } else if (id === 'boiada') {
        const n = naipePrincipal(c.baralho);
        const k = mao.findIndex((x) => x.naipe === n);
        if (k >= 0) escolha = [k];
      } else if (id === 'compadre' || id === 'casamenteira' || id === 'guasqueiro' || id === 'caa_yari' || id === 'angoera') {
        // Fica o par de cartas que mais melhora, julgando a carta que muda (ou o que o baralho ganha).
        let melhor = 0.02;
        const forcaDe = (baralho: readonly Carta[]) => {
          const notas = this.juiz.cartas(baralho, c.baralho, aleatorioComSemente(77), 12);
          return notas.reduce((s, x) => s + x, 0) / notas.length;
        };
        for (const a of [0, 1, 2]) {
          for (const b of [0, 1, 2]) {
            if (a === b || !c.podeUsarCauso(i, [a, b])) continue;
            const x = mao[a]!;
            const y = mao[b]!;
            let ganho: number;
            if (id === 'compadre') ganho = valor([carta(x.numero, y.naipe, y.marca)])[0]! - atuais[b]!;
            else if (id === 'casamenteira') ganho = valor([carta(x.numero, y.naipe, x.marca)])[0]! - atuais[a]! + (media - atuais[b]!) / 3;
            else if (id === 'guasqueiro') ganho = valor([carta(y.numero, y.naipe, x.marca)])[0]! - atuais[b]!;
            else {
              const mudado = c.baralho.map((z) =>
                id === 'angoera'
                  ? z.numero === x.numero ? carta(y.numero, z.naipe, z.marca) : z
                  : z.naipe === x.naipe ? carta(z.numero, y.naipe, z.marca) : z,
              );
              // Na Caá-Yari só 5 cartas mudam; o naipe que fica tem de ser o principal.
              ganho = id === 'caa_yari' && y.naipe !== naipePrincipal(c.baralho) ? 0 : forcaDe(mudado) - forcaDe(c.baralho);
            }
            if (ganho > melhor) {
              melhor = ganho;
              escolha = [a, b];
            }
          }
        }
      } else if (id === 'gaiteiro' || id === 'curupira') {
        const k = atuais.indexOf(Math.max(...atuais));
        if (atuais[k]! > media * 1.25 && (id === 'gaiteiro' || c.pila < 12)) escolha = [k];
      } else if (id === 'corpo_seco') {
        if (this.estilo !== 'miudeza' && this.estilo !== 'figuras') escolha = [atuais.indexOf(Math.min(...atuais))];
      } else if (id === 'boiuna') {
        const alto = atuais.indexOf(Math.max(...atuais));
        const baixo = atuais.indexOf(Math.min(...atuais));
        if (atuais[alto]! > media * 1.2 && alto !== baixo) escolha = [baixo, alto];
      } else if (id === 'lavadeira') {
        const n = naipePrincipal(c.baralho);
        const chefe = mao.findIndex((x) => x.naipe === n);
        if (chefe >= 0) {
          const novos = valor(mao.map((x) => carta(x.numero, n, x.marca)));
          const muda = [0, 1, 2].filter((k) => k !== chefe && mao[k]!.naipe !== n && novos[k]! > atuais[k]! + 0.02);
          if (muda.length) escolha = [chefe, ...muda];
        }
      }
      if (escolha && c.podeUsarCauso(i, escolha)) this.usar(i, escolha);
    }
  }

  // ---------- Bolicho ----------

  private abrirDaMala(): void {
    const c = this.c;
    while (c.malaAberta) {
      const m = c.malaAberta;
      const antes = forcaDaSituacao(this.situacao(), amostra(this.vistas));
      const media = this.valorMedio();
      const notas = m.opcoes.map((e, i) => {
        if (!c.podeEscolherDaMala(i) || (this.o.travado && e.tipo === 'amuleto')) return -1;
        if (e.tipo === 'causo') return this.valorCauso(e.id);
        if (e.tipo === 'benzedura') return this.ganhoBenzedura(e.alvo, antes);
        if (e.tipo === 'amuleto') return this.ganhoAmuletos([...c.amuletos, { id: e.id }], antes) + this.bonus(e.id);
        if (this.estilo === 'enxuto') return -1; // carta a mais engorda o baralho
        return (this.juiz.cartas([e.carta], c.baralho, this.cabeca, 80)[0]! - media) / 8;
      });
      const k = notas.indexOf(Math.max(...notas));
      if (m.trocas !== undefined && notas[k]! < 0.05 && m.trocas <= 1 && c.pila >= m.trocas + 5) {
        c.trocarPremio();
        continue;
      }
      if (notas[k]! > 0) {
        const e = m.opcoes[k]!;
        if (e.tipo === 'amuleto') this.comprados.push(e.id);
        c.escolherDaMala(k);
      } else c.escolherDaMala();
    }
  }

  private valorCauso(id: IdCauso): number {
    const e = this.estilo;
    let v = GANHO_CAUSO[id];
    if (e === 'enxuto' && (id === 'gaiteiro' || id === 'boiuna' || id === 'boiada')) return 0;
    if (e === 'miudeza' && (id === 'aparte' || id === 'ao_ao')) return 0;
    if ((id === 'boiada' || id === 'caa_yari') && e === 'flor') v = 0.12;
    if (id === 'lavadeira' && (e === 'flor' || e === 'envido')) v = 0.12;
    if (id === 'gaiteiro' && e !== 'livre') v = 0.1;
    if (id === 'payador' && e === 'miudeza') v = 0.06;
    if (id === 'ferreiro' && (e === 'miudeza' || e === 'figuras')) v = 0.01;
    if (MARCA_DO_CAUSO[id] && e === 'marcas') v += 0.06;
    if (id === 'corpo_seco' && (e === 'miudeza' || e === 'figuras')) v = 0;
    if (id === 'contrabandista') v = Math.min(20, this.c.pila) * 0.008;
    if (id === 'andarilho' && !this.c.cabeAmuleto) v = 0;
    return v;
  }

  private ganhoBenzedura(alvo: Benzedura, antes: number): number {
    const c = this.c;
    return forcaDaSituacao(this.situacao({ niveis: subirNivel(c.niveis, alvo, c.passoBenzedura) }), amostra(this.vistas)) - antes;
  }

  private usarCausosLivres(): void {
    const c = this.c;
    for (let i = c.causos.length - 1; i >= 0; i--) {
      const id = c.causos[i]!;
      if (CAUSOS[id].uso !== 'livre' || !c.podeUsarCauso(i)) continue;
      if (id === 'caipora') continue;
      if (id === 'pisadeira' && c.vagasUsadas < c.maxAmuletos) continue;
      if (id === 'contrabandista' && c.pila < 10 && c.causos.length < c.maxCausos) continue;
      this.usar(i);
    }
  }

  /** Uma rodada de compras: a melhor compra por pila, até nada valer a pena. */
  private comprarTudo(): void {
    const c = this.c;
    const mesasFaltando = this.situacao().mesasFaltando;
    for (let volta = 0; volta < 30; volta++) {
      this.usarCausosLivres();
      this.abrirDaMala();
      this.julgar();
      const vistas = amostra(this.vistas);
      const antes = forcaDaSituacao(this.situacao(), vistas);
      const opcoes: { nota: number; fazer: () => void }[] = [];
      // Pila guardada rende juros: gastar abaixo do teto custa um pouco mais.
      const custo = (preco: number) => {
        const juros = (p: number) => Math.min(c.tetoJuros, Math.floor(p / 5));
        return preco + (juros(c.pila) - juros(c.pila - preco)) * Math.min(3, mesasFaltando / 3);
      };
      const propor = (ganho: number, preco: number, fazer: () => void, minimo = 0.006) => {
        if (preco > c.pila || ganho <= 0) return;
        const palpite = this.o.casual ? 0.2 + 1.8 * this.cabeca() : 1;
        const nota = (ganho * palpite) / Math.max(1, custo(preco));
        if (nota >= minimo) opcoes.push({ nota, fazer: () => ((this.gasto += preco), fazer()) });
      };
      c.oferta.forEach((item, i) => {
        if (item.vendido || item.preco > c.pila) return;
        if (item.tipo === 'amuleto') {
          if (this.o.travado) return;
          const novo: AmuletoNaCorrida = item.acabamento ? { id: item.id, acabamento: item.acabamento } : { id: item.id };
          const ganho = this.ganhoAmuletos([...c.amuletos, novo], antes) + this.bonus(item.id);
          if (c.podeComprar(i)) propor(ganho, item.preco, () => (c.comprar(i), this.comprados.push(item.id)));
          else {
            // Sem vaga: troca pelo que faz menos falta, se compensar.
            let melhor = -1;
            let melhorGanho = 0.05;
            c.amuletos.forEach((velho, k) => {
              if (velho.acabamento === 'assombrado' || !c.podeVender(k) || AMULETOS[velho.id].vagasAmuletos) return;
              const g = this.ganhoAmuletos([...c.amuletos.filter((x) => x !== velho), novo], antes) + this.bonus(item.id) - this.bonus(velho.id);
              if (g > melhorGanho) {
                melhorGanho = g;
                melhor = k;
              }
            });
            if (melhor >= 0) {
              propor(melhorGanho, item.preco, () => {
                c.vender(melhor);
                c.comprar(i);
                this.comprados.push(item.id);
              });
            }
          }
        } else if (!c.podeComprar(i)) return;
        else if (item.tipo === 'benzedura') propor(this.ganhoBenzedura(item.alvo, antes), item.preco, () => c.comprar(i));
        else if (item.tipo === 'causo') propor(this.valorCauso(item.id), item.preco, () => c.comprar(i), 0.01);
        else if (!this.o.travado || item.mala !== 'amuletos') {
          const v = { amuletos: c.vagasUsadas < c.maxAmuletos ? 0.25 : 0, benzeduras: 0.08, causos: 0.08, cartas: this.estilo === 'enxuto' ? 0 : 0.05 }[item.mala];
          propor(v, item.preco, () => c.comprar(i), 0.01);
        }
      });
      const b = c.benfeitoriaAVenda;
      if (b && c.podeComprarBenfeitoria() && mesasFaltando > 5) {
        const cheio = c.vagasUsadas >= c.maxAmuletos;
        const v = GANHO_BENFEITORIA[b.id] * (b.id.startsWith('mangueira') && !cheio ? 0.4 : 1);
        propor(v, b.preco, () => c.comprarBenfeitoria());
      }
      // Serviços: tirar a pior carta e marcar a melhor.
      const notas = this.juiz.cartas(c.baralho, c.baralho, this.cabeca, 40);
      const media = notas.reduce((s, x) => s + x, 0) / notas.length;
      const pior = notas.indexOf(Math.min(...notas));
      if (c.podeTirarCarta(pior)) {
        const alvoPequeno = c.amuletos.some((a) => a.id === 'rancho_de_barro' || a.id === 'prata_da_casa');
        const vontade = this.estilo === 'enxuto' ? (this.o.vontadeDeTirar ?? 0.1) : 0;
        const preco = c.precoTirarCarta;
        propor(((media - notas[pior]!) * 3) / c.baralho.length + (alvoPequeno ? 0.05 : 0) + vontade, preco, () => {
          c.tirarCarta(pior);
          this.usosTirar++;
          this.tiradas.push({ pago: c.pago, preco, cartas: c.baralho.length });
        });
      }
      const semMarca = notas.map((n, k) => ({ n, k })).filter((x) => !c.baralho[x.k]!.marca).sort((a, z) => z.n - a.n)[0];
      if (semMarca) {
        const x = c.baralho[semMarca.k]!;
        const marcas: Marca[] = ['benta', 'vidro', 'ferro'];
        const com = this.juiz.cartas(marcas.map((m) => carta(x.numero, x.naipe, m)), c.baralho, this.cabeca, 40);
        const m = com.indexOf(Math.max(...com));
        if (c.podeGravarMarca(semMarca.k, marcas[m]!)) {
          propor(((com[m]! - semMarca.n) * 3) / c.baralho.length + (this.estilo === 'marcas' ? 0.04 : 0), c.precoFerraria, () => c.gravarMarca(semMarca.k, marcas[m]!));
        }
      }
      if (!opcoes.length) return;
      opcoes.sort((a, z) => z.nota - a.nota)[0]!.fazer();
    }
  }

  visitarBolicho(): void {
    const c = this.c;
    this.julgar();
    this.abrirDaMala();
    if (this.o.semCompras) return;
    this.comprarTudo();
    // Com pila sobrando além dos juros, troca a mercadoria.
    const reserva = () => (c.pago >= 7 ? 5 : c.tetoJuros * 5);
    for (let k = 0; k < 8 && (c.custoTroca === 0 || c.pila - c.custoTroca >= reserva() || (c.pago <= 2 && !c.amuletos.length && c.pila >= 9)); k++) {
      this.gasto += c.custoTroca;
      c.trocarMercadoria();
      this.comprarTudo();
    }
  }

  // ---------- Corrida ----------

  /** `antesDaMesa` é chamado antes de sentar a cada mesa (o experimento dos chefes ensaia a mesa dali). */
  jogar(antesDaMesa?: (jogador: Jogador) => void): CorridaJogada {
    const c = this.c;
    const pula = this.o.pula ?? 'nunca';
    while (c.fase !== 'vitoria' && c.fase !== 'derrota' && c.pago <= (this.o.ate ?? TOTAL_PAGOS)) {
      if (this.o.semNemesis) c.nemesis = null;
      if (c.fase === 'mesa') {
        const quer = c.mesaIndice === 0 ? pula === 'peao' || pula === 'ambos' : c.mesaIndice === 1 && (pula === 'capataz' || pula === 'ambos');
        if (quer && c.podePular) {
          c.pularMesa();
          const mala = c.prendas.findIndex((p) => p.tipo === 'mala' && p.mala === 'amuletos');
          c.escolherPrenda(mala >= 0 && c.cabeAmuleto ? mala : 2);
          this.abrirDaMala();
        } else {
          antesDaMesa?.(this);
          this.jogarMesa();
        }
      } else if (c.fase === 'recompensa') c.irAoBolicho();
      else if (c.fase === 'bolicho') {
        if (c.tipoMesa === 'patrao') this.usosTirar = Math.max(0, this.usosTirar - (this.o.tirar?.alivio ?? 0));
        this.visitarBolicho();
        c.seguir();
      } else throw new Error(`Fase inesperada: ${c.fase}`);
    }
    return this.relatorio();
  }

  relatorio(): CorridaJogada {
    const c = this.c;
    const b = c.baralho;
    return {
      semente: this.o.semente,
      estilo: this.estilo,
      venceu: c.fase === 'vitoria',
      mesas: this.mesas,
      amuletos: c.amuletos.map((a) => ({ ...a })),
      comprados: this.comprados,
      baralho: {
        cartas: b.length,
        manilhas: b.filter(ehManilha).length,
        espadoes: b.filter((x) => forca(x) === 14).length,
        marcadas: b.filter((x) => x.marca).length,
        maiorNaipe: b.filter((x) => x.naipe === naipePrincipal(b)).length,
      },
      benfeitorias: c.benfeitorias,
      causos: this.causosUsados,
      niveis: c.niveis,
      gasto: this.gasto,
      sobra: c.pila,
      passos: conferirTrilha(progressoNovo(), c).novos.map((t) => t.id),
      miudas: b.filter(miuda).length,
      maos: this.vistas.length,
      flores: this.vistas.filter((v) => v.mao.temFlorDe(0)).length,
      tiradas: this.tiradas,
      sanfona: this.usoSanfona,
      maosVencidas: this.vistas.filter((v) => v.mao.vencedor === 0).length,
    };
  }
}

export function jogarCorrida(o: OpcoesJogador): CorridaJogada {
  return new Jogador(o).jogar();
}
