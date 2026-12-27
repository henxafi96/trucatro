import {
  ACABAMENTOS,
  AMULETOS,
  type Acabamento,
  CHANCE_ACABAMENTO,
  NOME_ACABAMENTO,
  PRECO_ACABAMENTO,
  type AmuletoNaCorrida,
  type DefinicaoAmuleto,
  type Estilo,
  type Raridade,
  type IdAmuleto,
  IDS_AMULETOS,
  MAX_AMULETOS,
  aplicarAmuletos,
  comparadorComAmuletos,
  definicao,
  forcaDasMinhas,
  miuda,
  regrasEnvidoDosAmuletos,
} from './amuletos';
import {
  NUMEROS,
  type Naipe,
  type Aleatorio,
  aleatorioComSemente,
  type Carta,
  MARCAS,
  type Marca,
  carta,
  criarBaralho,
  lastro,
  mesmaCarta,
  nomeCarta,
  subirUmDegrau,
  noTopoDoNaipe,
} from './cartas';
import { BARALHO_MINIMO, CAUSOS, CHANCE_VISAGEM, type IdCauso, IDS_CAUSOS, IDS_VISAGENS, MAX_CAUSOS, PRECO_CAUSO, precoVendaCauso } from './causos';
import { CHEFES, type IdChefe, type IdNemesis, TENTOS_DO_NEMESIS, LEITOES, LEITOES_NO_COMECO, TENTOS_DA_MAE_DAGUA, TENTOS_DA_PORCA, TENTOS_DO_FANTASMA, leitoesSoltos, sortearChefes } from './chefes';
import { BENFEITORIAS, type IdBenfeitoria, PRECO_BENFEITORIA, benfeitoriasDisponiveis } from './benfeitorias';
import {
  BENZEDURAS,
  BENZEDURA_DO_CANTO,
  GLORIA_POR_TENTO,
  type Benzedura,
  CONQUISTAS,
  type Conquista,
  FATOR_META_PAGOU,
  type NiveisBenzedura,
  benzeduraDe,
  cartasDoCantoVencido,
  cartasGuardadas,
  florVencida,
  niveisAtuais,
  type PassoPontuacao,
  somarNosMontes,
} from './gloria';
import { type Jogador, type LeituraDaMao, cartaQueVenceuAMao, vazaQueVenceuAMao } from './mao';
import { type Assento, type EventoDupla, VistaDaDupla } from './mao-dupla';
import { type AjusteDaMao, MAOS_DA_FAMA, Mesa, type OpcoesMesa } from './mesa';
import { FATOR_META_NEMESIS, type Nemesis, PAGO_DA_VOLTA, PAGO_DO_NEMESIS, escolherNemesis, tentosDaFlor, tentosDaManilha } from './nemesis';
import type { DadosMesaSolo } from './mesa-solo';
import { estatisticasBaralho } from './baralho';
import { BARALHOS, type IdBaralho } from './baralhos';
import { MAIOR_GEADA, type RegrasDaGeada, regrasDaGeada } from './geadas';

/**
 * Metas de Glória por pago (linhas) e mesa (Peão, Capataz, Patrão).
 * Subiram 10% quando envido e flor passaram a dar Lastro (a mão média rende ~8% mais).
 * Do pago 5 em diante crescem em escala (quase dobram a cada pago), porque as builds
 * que multiplicam Gana passavam do fim com sobra.
 * Quando o canto corrido passou a contar como vencido, a mão média rendeu ~45% mais no
 * começo e mais ainda com amuletos: as metas subiram de ×1,3 (pago 1) a ×2 (pago 6 em diante),
 * medidas com corridas inteiras de bots para a dificuldade média ficar igual.
 */
export const METAS: readonly (readonly [number, number, number])[] = [
  [210, 360, 550],
  [650, 1000, 1500],
  [1550, 2200, 3400],
  [3100, 4500, 7000],
  [7000, 10000, 15500],
  [14000, 21000, 32000],
  [28000, 42000, 68000],
  [60000, 96000, 160000],
];
export const TOTAL_PAGOS = METAS.length;
/** Meta da mesa do chefe quando ele é uma Assombração: maior que a de um Patrão no mesmo pago. */
export const METAS_ASSOMBRACAO: Partial<Record<number, number>> = { 4: 15000, 8: 190000 };
/** Meta de Glória de uma mesa em 1 contra 1, antes da regra do chefe. */
export function metaBase(pago: number, indice: number, chefe: IdChefe | null): number {
  const daAssombracao = indice === 2 && chefe && CHEFES[chefe].assombracao ? METAS_ASSOMBRACAO[pago] : undefined;
  return daAssombracao ?? METAS[pago - 1]![indice]!;
}
/**
 * Só para a corrida sozinho com a conta nova da Glória (em teste): quanto a meta de cada pago muda
 * para a Glória por mão sobre a meta ficar como hoje (medido com o robô).
 */
export const FATOR_META_CONTA_NOVA: readonly number[] = [1.17, 1.08, 1.12, 1.16, 1.12, 1.1, 0.92, 0.87];
/** O mesmo para a conta Dois montes (em teste): a Glória dela cresce com a mesa, e as metas crescem junto. */
export const FATOR_META_DOIS_MONTES: readonly number[] = [1.15, 1.15, 2.2, 2.8, 2.5, 3, 3.8, 4.5];
/** Em dupla, a meta de cada pago é a de sempre vezes este fator: a Glória dos dois soma. */
export const FATOR_META_DUPLA: readonly number[] = [2, 2, 2, 2, 2, 2, 2, 2];
/**
 * O mesmo no trio. Começa no triplo e vai caindo: com o triplo até o fim, três jogadores casuais
 * quase nunca chegavam ao pago 8 (simulações do trio, `scripts/balanco/dupla.ts`).
 */
export const FATOR_META_TRIO: readonly number[] = [3, 3, 2.7, 2.4, 2.1, 1.95, 1.8, 1.8];
/** Quantas pessoas jogam a corrida juntas. */
export type Pessoas = 1 | 2 | 3;
/** Quantas vezes a meta de um jogador sozinho a mesa pede no pago `pago`. */
export const fatorDaMeta = (pessoas: Pessoas, pago: number): number =>
  pessoas === 1 ? 1 : (pessoas === 2 ? FATOR_META_DUPLA : FATOR_META_TRIO)[pago - 1]!;

export type TipoMesa = 'peao' | 'capataz' | 'patrao';
export const TIPOS_MESA: readonly TipoMesa[] = ['peao', 'capataz', 'patrao'];
export const NOME_ADVERSARIO: Record<TipoMesa, string> = { peao: 'Peão', capataz: 'Capataz', patrao: 'Patrão' };

export const PREMIO_MESA: Record<TipoMesa, number> = { peao: 3, capataz: 4, patrao: 5 };
export const PILA_INICIAL = 4;
export const PRECO_BENZEDURA = 3;
/** Cada nível que a benzedura já tem acima do primeiro encarece a próxima. */
export const PRECO_POR_NIVEL = 2;
export const CUSTO_TROCA_BASE = 5;
/** Pila que a marca de Ouro dá quando a carta vem na mão (uma vez por mão). */
export const PILA_OURO = 3;
/** Causo da Romaria: quanto multiplica a Gana da mão. */
export const X_ROMARIA = 1.5;
/** Chance de a carta com marca de Vidro quebrar ao vencer uma vaza. */
export const CHANCE_VIDRO_QUEBRAR = 0.25;
/** Multa do Bolicheiro por "não quero". */
export const MULTA_BOLICHEIRO = 2;
export const PILA_DA_PRENDA = 10;
/** Trancar o Bolicho: sai do acerto da próxima mesa vencida. */
export const PRECO_TRANCA = 2;
/** Serviço do Bolicho: tirar 1 carta do baralho. O preço sobe AUMENTO_TIRAR_CARTA a cada uso e recomeça a cada Patrão vencido. */
export const PRECO_TIRAR_CARTA = 3;
export const AUMENTO_TIRAR_CARTA = 2;
/** Quantos amuletos o Bolicho oferece. */
export const AMULETOS_NO_BOLICHO = 4;
/** Vagas de causos e benzeduras no Bolicho, com pelo menos MINIMO_DE_CADA de cada. */
export const VAGAS_DE_CONSUMIVEIS = 6;
export const MINIMO_DE_CADA = 2;
/** Serviço do Bolicho: a Ferraria grava a marca que você escolher numa carta. */
export const PRECO_FERRARIA = 6;
/** Visagem Caá-Yari: quantas cartas mudam de naipe. */
export const CARTAS_DA_CAA_YARI = 5;
/** Chance de o segundo amuleto do Bolicho (e um da mala de amuletos) combinar com o seu estilo. */
export const CHANCE_DO_ESTILO = 0.6;
/** Lendários só aparecem (na mala de amuletos) a partir deste pago. */
export const PAGO_DOS_LENDARIOS = 4;

export type FaseCorrida = 'mesa' | 'prenda' | 'recompensa' | 'bolicho' | 'vitoria' | 'derrota';

export type TipoMala = 'causos' | 'benzeduras' | 'cartas' | 'amuletos';
export const TIPOS_MALA: readonly TipoMala[] = ['causos', 'benzeduras', 'cartas', 'amuletos'];
export const PRECO_MALA: Record<TipoMala, number> = { causos: 4, benzeduras: 4, cartas: 4, amuletos: 8 };
export const NOME_MALA: Record<TipoMala, string> = {
  causos: 'Mala de Causos',
  benzeduras: 'Mala de Benzeduras',
  cartas: 'Mala de Cartas',
  amuletos: 'Mala de Amuletos',
};

export type ItemBolicho =
  | { tipo: 'amuleto'; id: IdAmuleto; preco: number; vendido?: boolean; acabamento?: Acabamento }
  | { tipo: 'benzedura'; alvo: Benzedura; preco: number; vendido?: boolean }
  | { tipo: 'causo'; id: IdCauso; preco: number; vendido?: boolean }
  | { tipo: 'mala'; mala: TipoMala; preco: number; vendido?: boolean };

/** O que pode sair de uma mala de mascate. */
export type EscolhaMala =
  | { tipo: 'causo'; id: IdCauso }
  | { tipo: 'benzedura'; alvo: Benzedura }
  | { tipo: 'carta'; carta: Carta }
  | { tipo: 'amuleto'; id: IdAmuleto };

export interface MalaAberta {
  mala: TipoMala;
  /** Título no lugar do nome da mala (prêmio do Patrão). */
  titulo?: string;
  opcoes: EscolhaMala[];
  /** Prêmio do Patrão: quantas vezes as opções já foram trocadas (cada troca custa 1 pila a mais, começando de graça). */
  trocas?: number;
}

/** Prendas oferecidas por pular a mesa do Capataz. */
export type Prenda =
  | { tipo: 'mala'; mala: TipoMala }
  | { tipo: 'benzedura'; alvo: Benzedura }
  | { tipo: 'pila'; valor: number };

export interface Recompensa {
  mesa: number;
  mates: number;
  folga: number;
  juros: number;
  amuletos: number;
  /** Pila das cartas com marca de Ouro. */
  marcas?: number;
  /** Multas (Bolicheiro), em número negativo. */
  multas?: number;
  /** Pila devida por trancar o Bolicho, em número negativo. */
  tranca?: number;
  /** Mãe do Ouro: o ganho repetido. */
  dobro?: number;
  total: number;
  /** O que se ganhou além de pila (causo, benzedura), para a tela contar. */
  ganhos?: string[];
}

/** Uma mesa jogada (ou pulada), para o registro da corrida. */
export interface RegistroMesa {
  pago: number;
  tipo: TipoMesa;
  chefe: IdChefe | null;
  meta: number;
  gloria: number;
  tentosAdversario: number;
  alvoAdversario: number;
  maos: number;
  /** Maior Glória numa mão desta mesa. */
  maiorMao: number;
  resultado: 'vitoria' | 'derrota' | 'pulada';
  amuletos: IdAmuleto[];
}

/** Diário da corrida: mesas e o que o jogador fez entre elas. Serve para equilibrar o jogo. */
export interface DiarioCorrida {
  mesas: RegistroMesa[];
  /** Ações em texto curto, na ordem: compras, causos usados, prendas, vendas. */
  acoes: string[];
  /** Cada mão jogada, com cartas, jogadas e os passos da Glória (relatório completo). */
  maos?: RegistroMao[];
  /** Cada visita ao Bolicho (e cada troca de mercadoria): oferta, amuletos e baralho. */
  bolichos?: RegistroBolicho[];
}

/** Uma mão jogada, para o relatório. Cartas em sigla curta (ex.: 1e = espadão, 7o+ferro). */
export interface RegistroMao {
  pago: number;
  tipo: TipoMesa;
  /** Número da mão na mesa (1 = primeira). */
  n: number;
  minhas: string[];
  dele: string[];
  /** Mates que sobraram ao fim da mão. */
  mates: number;
  /** Cantos, respostas, cartas jogadas e vazas, na ordem. */
  jogadas: string[];
  tentos: [number, number];
  /** Cada passo da Glória: de onde veio, o efeito e o Lastro e a Gana até ali. */
  passos: string[];
  lastro: number;
  gana: number;
  gloria: number;
  /** Conta Dois montes: os montes da mesa depois da mão e a Gana que a parada levou. */
  montes?: { lastro: number; gana: number; perdida: number };
}

export interface RegistroBolicho {
  pago: number;
  /** Mesa que acabou de ser vencida. */
  tipo: TipoMesa;
  /** Visita (false) ou troca de mercadoria (true). */
  troca: boolean;
  pila: number;
  oferta: string[];
  benfeitoria: string | null;
  amuletos: string[];
  causos: string[];
  benfeitorias: string[];
  niveis: string;
  baralho: string;
  estatisticas: string;
}

/** Sigla curta de uma carta para o relatório: número, inicial do naipe e marca. */
export function siglaCarta(c: Carta): string {
  return `${c.numero}${c.naipe[0]}${c.marca ? `+${c.marca}` : ''}`;
}

/** Estado salvo da corrida: só dados simples. */
export interface DadosCorrida {
  versao: 1;
  pago: number;
  mesaIndice: number;
  pila: number;
  amuletos: AmuletoNaCorrida[];
  niveis: NiveisBenzedura;
  baralho: Carta[];
  fase: FaseCorrida;
  oferta: ItemBolicho[];
  trocasNoBolicho: number;
  ultimaRecompensa: Recompensa | null;
  gloriaTotal: number;
  mesasVencidas: number;
  // Campos que vieram depois (saves antigos não têm).
  chefes?: IdChefe[];
  causos?: IdCauso[];
  malaAberta?: MalaAberta | null;
  prendas?: Prenda[];
  vitoriasPorCanto?: Partial<Record<Conquista, number>>;
  diario?: DiarioCorrida;
  carneacoes?: number;
  benfeitorias?: IdBenfeitoria[];
  benfeitoriaAVenda?: BenfeitoriaAVenda | null;
  matesPerdidos?: number;
  baralhoDeSaida?: IdBaralho;
  /** Conta nova da Glória, em teste (saves sem o campo usam a conta de sempre). */
  contaNova?: boolean;
  /** Conta Dois montes, em teste (saves sem o campo usam a conta de sempre). */
  doisMontes?: boolean;
  pessoas?: Pessoas;
  geada?: number;
  trancados?: IdAmuleto[];
  estreias?: IdAmuleto[];
  estreados?: IdAmuleto[];
  vazasMiudas?: number;
  /** Se o jogador trucou em cada uma das últimas mãos, para a fama de trucador. */
  trucosRecentes?: boolean[];
  /** Tranca do Bolicho: marcada nesta visita, mercadoria à espera e pila ainda devida. */
  trancado?: boolean;
  guardada?: MercadoriaGuardada | null;
  trancaDevida?: number;
  nemesis?: Nemesis | null;
  /** Saves de antes do trio. */
  emDupla?: boolean;
  /** Mesa em andamento; o resto do save é a corrida como estava ao sentar (veja `MesaSolo`). */
  mesa?: DadosMesaSolo;
}

/** O que muda na corrida conforme o que o jogador já abriu na trilha (veja `progresso.ts`). */
export interface OpcoesCorrida {
  /** Nível de dificuldade, de 0 (sem Geada) a 8. */
  geada?: number;
  /** Amuletos que ainda não podem aparecer. */
  trancados?: readonly IdAmuleto[];
  /** Amuletos recém-abertos, com lugar garantido na mercadoria. */
  estreias?: readonly IdAmuleto[];
  /** Conta nova da Glória, em teste: × dos amuletos somados e truco aceito multiplica. Só sozinho. */
  contaNova?: boolean;
  /** Conta Dois montes, em teste: Lastro e Gana se juntam na mesa toda (`somarNosMontes`). Só sozinho; vence a conta nova. */
  doisMontes?: boolean;
}

/** A benfeitoria oferecida nesta visita ao Bolicho. */
export interface BenfeitoriaAVenda {
  id: IdBenfeitoria;
  preco: number;
  vendida?: boolean;
}

/** Mercadoria de um Bolicho trancado, à espera da próxima visita. */
export interface MercadoriaGuardada {
  oferta: ItemBolicho[];
  benfeitoria: BenfeitoriaAVenda | null;
}

/** Chance de cada raridade num sorteio de amuleto (antes das benfeitorias). */
export const PESO_RARIDADE: Record<Raridade, number> = { comum: 55, incomum: 28, raro: 12, epico: 4, lendario: 1 };

/** Causos que mudaram de nome (saves antigos). */
const CAUSO_RENOMEADO: Record<string, IdCauso> = { peregrino: 'andarilho', carneador: 'gaiteiro' };

/**
 * Item de save antigo: troca causos renomeados e descarta o que não existe mais
 * (amuleto ou causo removido do jogo).
 */
function atualizarItem<T extends ItemBolicho | EscolhaMala>(item: T): T | null {
  if (item.tipo === 'benzedura') {
    const alvo = benzeduraDe(item.alvo);
    return alvo ? { ...item, alvo } : null;
  }
  if (item.tipo === 'causo') {
    const id = CAUSO_RENOMEADO[item.id] ?? item.id;
    return id in CAUSOS ? { ...item, id } : null;
  }
  if (item.tipo === 'amuleto') return item.id in AMULETOS ? item : null;
  return item;
}

function descreverItem(item: ItemBolicho): string {
  switch (item.tipo) {
    case 'amuleto':
      return AMULETOS[item.id].nome + (item.acabamento ? ` ${NOME_ACABAMENTO[item.acabamento].toLowerCase()}` : '');
    case 'benzedura':
      return `benzedura de ${item.alvo}`;
    case 'causo':
      return CAUSOS[item.id].nome;
    case 'mala':
      return NOME_MALA[item.mala];
  }
}

/** Quanto da meta o jogador precisa ter feito para o Breve de São Bento salvar a mesa. */
export const GLORIA_DO_BREVE = 0.75;

export class Corrida {
  pago = 1;
  /** 0 = Peão, 1 = Capataz, 2 = Patrão. */
  mesaIndice = 0;
  pila = PILA_INICIAL;
  amuletos: AmuletoNaCorrida[] = [];
  niveis: NiveisBenzedura = {};
  baralho: Carta[];
  fase: FaseCorrida = 'mesa';
  oferta: ItemBolicho[] = [];
  trocasNoBolicho = 0;
  ultimaRecompensa: Recompensa | null = null;
  gloriaTotal = 0;
  mesasVencidas = 0;
  /** Chefe de cada pago: Patrões e, nos pagos 4 e 8, Assombrações. */
  chefes: IdChefe[];
  causos: IdCauso[] = [];
  /** Mala de mascate aberta, esperando o jogador escolher. */
  malaAberta: MalaAberta | null = null;
  prendas: Prenda[] = [];
  /** Quantas vezes cada canto (e o blefe) foi vencido na corrida. */
  vitoriasPorCanto: Partial<Record<Conquista, number>> = {};
  diario: DiarioCorrida = { mesas: [], acoes: [] };
  /** Quantas cartas o jogador já tirou no Bolicho (o preço sobe a cada uma). */
  /** Cartas tiradas no Bolicho desde o último Patrão vencido: é o que encarece a próxima. */
  carneacoes = 0;
  /** Melhorias permanentes compradas no Bolicho. */
  benfeitorias: IdBenfeitoria[] = [];
  /** Benfeitoria à venda nesta visita (uma por visita; a troca de mercadoria não muda). */
  benfeitoriaAVenda: BenfeitoriaAVenda | null = null;
  /** Tranca marcada nesta visita: ao sentar (ou pular), a mercadoria fica guardada. */
  trancado = false;
  /** Mercadoria trancada, que volta na próxima visita ao Bolicho. */
  guardada: MercadoriaGuardada | null = null;
  /** Pila devida por trancas, descontada no acerto da próxima mesa vencida. */
  trancaDevida = 0;
  /** Mates por mesa perdidos para a Pisadeira. */
  matesPerdidos = 0;
  /** Corrida jogada com um parceiro (veja `CorridaDupla`): as metas são as da dupla. */
  pessoas: Pessoas = 1;
  /** Corrida jogada com parceiros, em dupla ou em trio. */
  get emDupla(): boolean {
    return this.pessoas > 1;
  }
  /** Nível de dificuldade: cada Geada soma a regra das anteriores. */
  readonly geada: number;
  /** Escolhida ao começar a corrida e guardada no save. */
  private readonly comContaNova: boolean;
  /** A corrida usa a conta nova da Glória (em teste)? Nunca em dupla ou em trio. */
  get contaNova(): boolean {
    return this.comContaNova && this.pessoas === 1;
  }
  private readonly comDoisMontes: boolean;
  /** A corrida usa a conta Dois montes (em teste)? Nunca em dupla ou em trio. */
  get doisMontes(): boolean {
    return this.comDoisMontes && this.pessoas === 1;
  }
  /** Corrida com uma conta da Glória em teste: não conta para a trilha. */
  get contaEmTeste(): boolean {
    return this.contaNova || this.doisMontes;
  }
  /**
   * Quanto a conta da Glória muda as metas de um pago: na de sempre, o que o Pagou para ver pede;
   * nas em teste (que não o usam), o fator medido de cada uma.
   */
  fatorMetaDaConta(pago: number): number {
    if (this.doisMontes) return FATOR_META_DOIS_MONTES[pago - 1] ?? 1;
    return this.contaNova ? (FATOR_META_CONTA_NOVA[pago - 1] ?? 1) : FATOR_META_PAGOU;
  }
  private readonly regraGeada: RegrasDaGeada;
  /** Amuletos que o jogador ainda não abriu na trilha: não aparecem nesta corrida. */
  readonly trancados: readonly IdAmuleto[];
  /** Amuletos recém-abertos que ainda têm lugar garantido na mercadoria. */
  estreias: IdAmuleto[];
  /** Estreias que já apareceram nesta corrida. */
  estreados: IdAmuleto[] = [];
  /** Vazas vencidas com 4, 5 ou 6 na corrida (abre o Baralho Miúdo). */
  vazasMiudas = 0;
  /** Se o jogador trucou em cada uma das últimas mãos (veja `famaDeTrucador`). */
  trucosRecentes: boolean[] = [];
  /** O rival que combate a build, escolhido ao chegar no pago dele (só no modo solo). */
  nemesis: Nemesis | null = null;
  /** Causos da Carreira e da Romaria usados na mão em andamento. */
  private efeitosDaMao: { mao: LeituraDaMao; carreira: number; romaria: number } | null = null;
  /** Cartas do adversário espiadas (Causo do Bombeiro). */
  private espiada: { mao: LeituraDaMao; cartas: Carta[] } | null = null;
  /** Maior Glória numa mão da mesa atual. */
  private maiorMaoDaMesa = 0;

  private _mesa: Mesa | null = null;
  /** O sorteio da corrida, guardado enquanto a mesa usa o da semente dela. */
  private aleatorioDeFora: Aleatorio | null = null;
  /** Pila ganho por amuletos durante a mesa atual. */
  private pilaDeAmuletos = 0;
  private pilaDeMarcas = 0;
  private multas = 0;

  constructor(
    private aleatorio: Aleatorio = Math.random,
    /** Baralho de saída escolhido no começo da corrida. */
    readonly baralhoDeSaida: IdBaralho = 'normal',
    { geada = 0, trancados = [], estreias = [], contaNova = false, doisMontes = false }: OpcoesCorrida = {},
  ) {
    this.comDoisMontes = doisMontes;
    this.comContaNova = contaNova && !doisMontes;
    this.geada = Math.max(0, Math.min(MAIOR_GEADA, Math.floor(geada)));
    this.regraGeada = regrasDaGeada(this.geada);
    this.trancados = [...trancados];
    this.estreias = [...estreias];
    const saida = BARALHOS[baralhoDeSaida];
    this.baralho = saida.cartas();
    this.amuletos = (saida.amuletos ?? []).map((a) => ({ ...a }));
    this.chefes = sortearChefes(TOTAL_PAGOS, aleatorio);
  }

  // ---------- Informações ----------

  get tipoMesa(): TipoMesa {
    return TIPOS_MESA[this.mesaIndice]!;
  }
  /** Chefe da mesa atual: na do Patrão ou, uma vez por corrida, o nêmesis na do Capataz. */
  get chefeAtual(): IdChefe | null {
    return this.chefeDaMesa(this.tipoMesa);
  }
  private chefeDaMesa(tipo: TipoMesa): IdChefe | null {
    if (tipo === 'capataz' && this.nemesis?.pago === this.pago) return this.nemesis.id;
    return tipo === 'patrao' ? (this.chefes[this.pago - 1] ?? null) : null;
  }
  /** Próximo chefe a enfrentar, visto do Bolicho ou da mesa atual. */
  get proximoChefe(): { pago: number; id: IdChefe } | null {
    const pago = this.fase === 'bolicho' && this.mesaIndice === 2 ? this.pago + 1 : this.pago;
    const id = this.chefes[pago - 1];
    return id ? { pago, id } : null;
  }
  get nomeAdversario(): string {
    const chefe = this.chefeAtual;
    return chefe ? CHEFES[chefe].nome : NOME_ADVERSARIO[this.tipoMesa];
  }
  get meta(): number {
    return this.infoMesa(this.mesaIndice).meta;
  }
  /** O que se sabe de uma das 3 mesas do pago atual: adversário, meta de Glória e prêmio. */
  infoMesa(indice: number): { tipo: TipoMesa; chefe: IdChefe | null; meta: number; premio: number } {
    const tipo = TIPOS_MESA[indice]!;
    const chefe = this.chefeDaMesa(tipo);
    const regra = this.anulaChefe ? null : chefe;
    const base = metaBase(this.pago, indice, regra) * (regra && CHEFES[regra].nemesis ? FATOR_META_NEMESIS : 1) * fatorDaMeta(this.pessoas, this.pago) * this.regraGeada.fatorMeta * this.fatorMetaDaConta(this.pago);
    return {
      tipo,
      chefe,
      meta: Math.round(regra === 'agiota' ? base * 1.25 : base),
      premio: this.premioDaMesa(tipo, chefe),
    };
  }
  private premioDaMesa(tipo: TipoMesa, chefe: IdChefe | null): number {
    const base = PREMIO_MESA[tipo] - (tipo === 'peao' ? this.regraGeada.menosPremioPeao : 0);
    return base * (chefe === 'agiota' || (chefe && CHEFES[chefe].nemesis) ? 2 : 1);
  }
  /** Como terminou uma mesa já passada deste pago. */
  resultadoNoPago(indice: number): 'vitoria' | 'pulada' | null {
    if (indice >= this.mesaIndice) return null;
    const tipo = TIPOS_MESA[indice];
    const r = [...this.diario.mesas].reverse().find((m) => m.pago === this.pago && m.tipo === tipo);
    return r?.resultado === 'pulada' ? 'pulada' : 'vitoria';
  }
  get mesa(): Mesa | null {
    return this._mesa;
  }
  /** Cruz Missioneira: a regra especial do chefe não vale. */
  get anulaChefe(): boolean {
    // Sentado, vale o que valia ao sentar: perder a Cruz no meio da mesa não muda as regras dela.
    return this._mesa ? this.cruzSentada : this.temCruz;
  }
  private cruzSentada = false;
  private get temCruz(): boolean {
    return this.amuletos.some((a) => definicao(a.id).anulaChefe);
  }
  /** O chefe da mesa, se a regra dele vale. */
  get chefeDaRegra(): IdChefe | null {
    return this.anulaChefe ? null : this.chefeAtual;
  }
  /** Amuletos que funcionam agora (o Domador desliga o da esquerda). */
  get amuletosAtivos(): AmuletoNaCorrida[] {
    return this.chefeAtual === 'domador' && !this.anulaChefe ? this.amuletos.slice(1) : this.amuletos;
  }
  get matesPorMesa(): number {
    if (this.chefeDaRegra === 'posteiro') return 1;
    const benf = (this.tem('acude') ? 2 : this.tem('poco_dagua') ? 1 : 0) - this.matesPerdidos;
    return Math.max(0, 3 + benf - this.regraGeada.menosMates) + this.amuletosAtivos.reduce((s, a) => s + (definicao(a.id).matesExtras ?? 0), 0);
  }
  /** Rebenque: o adversário aceita menos os trucos do jogador. */
  get adversarioMedroso(): boolean {
    return this.amuletosAtivos.some((a) => definicao(a.id).adversarioMedroso);
  }
  get revelaCarta(): boolean {
    return this.amuletosAtivos.some((a) => definicao(a.id).revelaCarta);
  }
  /** Teiniaguá: cartas do jogador mostram só o naipe (quais, a mão diz em `semNumero`). */
  get escondeCartas(): boolean {
    return this.chefeDaRegra === 'teiniagua';
  }
  get custoTroca(): number {
    if (this.tem('compadre_mascate') && this.trocasNoBolicho === 0) return 0;
    return Math.max(0, CUSTO_TROCA_BASE + this.regraGeada.maisCustoTroca + this.trocasNoBolicho - (this.tem('mascate_amigo') ? 2 : 0));
  }
  /** Guardados para cada pila de juros (Cofre de Barro). */
  get jurosACada(): number {
    return Math.min(5, ...this.amuletos.map((a) => definicao(a.id).jurosACada ?? 5));
  }
  /** O jogador já tem esta benfeitoria? */
  tem(b: IdBenfeitoria): boolean {
    return this.benfeitorias.includes(b);
  }
  /** Quantos níveis cada benzedura sobe (2 com a Igreja Matriz). */
  get passoBenzedura(): number {
    return this.tem('igreja_matriz') ? 2 : 1;
  }
  /** Amuletos que ocupam vaga (os Assombrados não ocupam). */
  get vagasUsadas(): number {
    return this.amuletos.filter((a) => a.acabamento !== 'assombrado').length;
  }
  /** Ainda cabe mais um amuleto? */
  get cabeAmuleto(): boolean {
    return this.vagasUsadas < this.maxAmuletos;
  }
  /** Quantos amuletos o Bolicho oferece (Prateleira Nova e Cheia aumentam). */
  get amuletosNoBolicho(): number {
    return AMULETOS_NO_BOLICHO + (this.tem('prateleira_cheia') ? 2 : this.tem('prateleira_nova') ? 1 : 0);
  }
  /** Preço da Ferraria (Forja Própria baixa). */
  get precoFerraria(): number {
    return this.tem('forja_propria') ? 4 : PRECO_FERRARIA;
  }

  /** Algum amuleto ativo tem esta regra? */
  private temRegra(k: keyof DefinicaoAmuleto, amuletos = this.amuletosAtivos): boolean {
    return amuletos.some((a) => !!definicao(a.id)[k]);
  }
  /** Quantos amuletos dá para carregar (a Arca do Tropeiro aumenta). */
  get maxAmuletos(): number {
    const benf = this.tem('mangueira_de_pedra') ? 2 : this.tem('mangueira') ? 1 : 0;
    return MAX_AMULETOS + benf + this.amuletos.reduce((s, a) => s + (definicao(a.id).vagasAmuletos ?? 0), 0);
  }
  /** Quantos causos dá para carregar (a Mala de Garupa aumenta). */
  get maxCausos(): number {
    return MAX_CAUSOS + this.amuletos.reduce((s, a) => s + (definicao(a.id).vagasCausos ?? 0), 0);
  }
  precoDaBenzedura(alvo: Benzedura): number {
    return this.precoBenzedura + PRECO_POR_NIVEL * ((this.niveis[alvo] ?? 1) - 1);
  }

  get precoBenzedura(): number {
    const preco = Math.min(PRECO_BENZEDURA, ...this.amuletos.map((a) => definicao(a.id).precoBenzedura ?? PRECO_BENZEDURA));
    return Math.max(1, preco - (this.tem('capela') ? 1 : 0));
  }
  /** Candeeiro: mostra os pontos de envido do adversário. */
  get revelaEnvido(): boolean {
    return this.temRegra('revelaEnvido');
  }
  /** Teto dos juros (Bolsa de Couro). */
  get tetoJuros(): number {
    const benf = this.tem('cofre_de_ferro') ? 10 : this.tem('livro_caixa') ? 7 : 5;
    return Math.max(benf, ...this.amuletosAtivos.map((a) => definicao(a.id).tetoJuros ?? 5)) - this.regraGeada.menosTetoJuros;
  }

  // ---------- Mesa ----------

  /**
   * Começa (ou recomeça) a mesa atual com os amuletos e benzeduras da corrida.
   * Com `semente`, todo sorteio até o fim da mesa sai dela, para poder refazer a mesa igual.
   */
  iniciarMesa(semente?: number): Mesa {
    this.sairDaSemente();
    this._mesa = null;
    if (semente !== undefined) {
      this.aleatorioDeFora = this.aleatorio;
      this.aleatorio = aleatorioComSemente(semente);
    }
    return this.sentar(new Mesa(this.opcoesDaMesa()));
  }

  /** Acabou a mesa com semente: os sorteios voltam a ser os da corrida. */
  private sairDaSemente(): void {
    if (this.aleatorioDeFora) this.aleatorio = this.aleatorioDeFora;
    this.aleatorioDeFora = null;
  }

  /** Senta numa mesa já montada com as `opcoesDaMesa` (a mesa em dupla monta uma para cada jogador). */
  sentar<T extends Mesa>(mesa: T): T {
    this.cruzSentada = this.temCruz;
    this._mesa = mesa;
    return mesa;
  }

  /** Fecha o Bolicho e prepara as regras da mesa atual, com os amuletos, benzeduras e chefe da corrida. */
  opcoesDaMesa(): OpcoesMesa {
    if (this.fase !== 'mesa') throw new Error('Não é hora de mesa.');
    this.fecharBolicho();
    this.pilaDeAmuletos = 0;
    this.pilaDeMarcas = 0;
    this.multas = 0;
    this.maiorMaoDaMesa = 0;
    const chefe = this.chefeDaRegra;
    let guardada: Carta | null = null;
    const amuletos = this.amuletosAtivos;
    const tentosAdv = amuletos.map((a) => definicao(a.id).tentosAdversario).filter((f) => !!f);
    const forcaDe = forcaDasMinhas(amuletos);
    const tem = (k: keyof DefinicaoAmuleto) => this.temRegra(k, amuletos);
    // Benzedeira de Mão Cheia: todo canto usa o maior nível que você tem.
    let niveis = this.niveis;
    if (tem('benzeduraMaxima')) {
      const maior = Math.max(1, ...Object.values(this.niveis).map((n) => n ?? 1));
      niveis = Object.fromEntries(BENZEDURAS.map((b) => [b, maior]));
    }
    const trocaBaralhos = tem('trocaBaralhos');
    const meuBaralho = trocaBaralhos ? criarBaralho() : this.baralho;
    /** Mãe-d'Água: cartas que afundaram nesta mesa. */
    const afundadas: Carta[] = [];
    const opcoes: OpcoesMesa = {
      metaGloria: this.meta,
      contaEmTeste: this.contaEmTeste,
      trucosAnteriores: this.trucosRecentes,
      niveis,
      baralhoJogador: meuBaralho,
      baralhoAdversario: trocaBaralhos ? this.baralho : undefined,
      trocaGratisPorMao: tem('trocaGratis') ? 1 : 0,
      cartasPorTroca: Math.max(2, ...amuletos.map((a) => definicao(a.id).cartasPorTroca ?? 2)),
      mateDoNaipe: tem('mateDoNaipe'),
      pardaPara: tem('pardaSua') ? 0 : undefined,
      extrasMao: {
        semEnvidoPara: tem('adversarioSemEnvido') ? 1 : undefined,
        envidoQualquerVaza: tem('envidoQualquerVaza') ? 0 : undefined,
        primeiroSempre: tem('adversarioPrimeiro') ? 1 : undefined,
        saci: tem('saci') ? 0 : undefined,
        trucoCorridoCheio: tem('trucoCorridoCheio') ? 0 : undefined,
        abreComAFraca: tem('adversarioAbreFraco') ? 1 : undefined,
        semTrucoPara: tem('adversarioSemTruco') ? 1 : undefined,
        sempreComAPalavra: tem('sempreComAPalavra') ? 0 : undefined,
      },
      cartaGuardada: tem('guardaCarta') ? () => guardada : undefined,
      salvar: tem('salvaMesa')
        ? (alvo) => {
            const k = this.amuletos.findIndex((a) => definicao(a.id).salvaMesa);
            const mesa = this._mesa;
            if (k < 0 || (mesa && mesa.gloria < mesa.metaGloria * GLORIA_DO_BREVE)) return null;
            const [breve] = this.amuletos.splice(k, 1);
            return { tentos: Math.floor(alvo / 2), amuleto: definicao(breve!.id).nome };
          }
        : undefined,
      mates: this.matesPorMesa,
      matesDeVolta: (mao) => amuletos.reduce((s, a) => s + (definicao(a.id).matesDaMao?.(mao) ?? 0), 0),
      aleatorio: this.aleatorio,
      comparar: comparadorComAmuletos(amuletos),
      regrasEnvidoJogador: regrasEnvidoDosAmuletos(amuletos),
      adversarioNaoSobe: amuletos.some((a) => definicao(a.id).adversarioNaoSobe),
      tentosAdversarioDaMao: (mao, anteriores, tentos = mao.pontos[1]) => tentosAdv.reduce((t, f) => f!(mao, t, anteriores), tentos),
      pontuar: (base, ctx) => {
        for (const a of amuletos) this.pilaDeAmuletos += definicao(a.id).pilaPorMao?.(ctx.mao) ?? 0;
        // Só o que é do seu baralho volta: carta recebida do adversário não fica.
        guardada = ctx.mao.cartasNaMao(0).filter((c) => meuBaralho.includes(c)).sort((a, b) => forcaDe(b) - forcaDe(a))[0] ?? null;
        const venceu = ctx.mao.vazas.filter((v) => v.vencedor === 0 && v.cartas[0]).map((v) => v.cartas[0]!);
        this.vazasMiudas += venceu.filter(miuda).length;
        let ajustada = base;
        const causos = this.efeitosDaMao?.mao === ctx.mao ? this.efeitosDaMao : null;
        if (causos) {
          const passos = [...(base.passos ?? [])];
          const efeitos = [...(base.efeitos ?? [])];
          let { lastro: l, gana: g } = base;
          for (let k = 0; k < causos.carreira; k++) {
            l *= 2;
            efeitos.push({ amuleto: 'Causo da Carreira', texto: 'Lastro ×2' });
            passos.push({ origem: 'causo', nome: 'Causo da Carreira', texto: 'Lastro ×2', lastro: l, gana: g, tentos: base.tentos });
          }
          ajustada = { ...base, lastro: l, gana: g, efeitos, passos };
        }
        if (chefe === 'castelhano') {
          const tirar = venceu.filter((c) => c.naipe === 'ouros').reduce((s, c) => s + lastro(c), 0);
          if (tirar) {
            const efeitos = [...(ajustada.efeitos ?? []), { amuleto: 'O Castelhano', texto: `−${tirar} Lastro` }];
            const lastroNovo = ajustada.lastro - tirar;
            const passos = [
              ...(ajustada.passos ?? []),
              { origem: 'chefe' as const, nome: 'O Castelhano', texto: `−${tirar} Lastro`, lastro: lastroNovo, gana: ajustada.gana, tentos: ajustada.tentos },
            ];
            ajustada = { ...ajustada, lastro: lastroNovo, efeitos, passos };
          }
        }
        const daMao = aplicarAmuletos(ajustada, { ...ctx, amuletos, pila: this.pila, baralho: this.baralho, contaNova: this.contaNova });
        // A Romaria multiplica a Gana já pronta, depois dos amuletos.
        for (let k = 0; k < (causos?.romaria ?? 0); k++) {
          daMao.gana = Math.round(daMao.gana * X_ROMARIA * 100) / 100;
          daMao.gloria = Math.floor((daMao.lastro + GLORIA_POR_TENTO * daMao.tentos) * daMao.gana);
          const texto = `×${String(X_ROMARIA).replace('.', ',')} Gana`;
          daMao.efeitos.push({ amuleto: 'Causo da Romaria', texto });
          daMao.passos.push({ origem: 'causo', nome: 'Causo da Romaria', texto, lastro: daMao.lastro, gana: daMao.gana, tentos: daMao.tentos });
        }
        const resumo = this.doisMontes && ctx.montes ? somarNosMontes(ctx.montes, ctx.mao, daMao) : daMao;
        // Marcas que mexem na corrida: Ouro dá pila, Vidro pode quebrar. Não mudam a Glória.
        const aviso = (origem: 'marca' | 'pila' | 'chefe', nome: string, texto: string, vaza?: number, carta?: Pick<PassoPontuacao, 'afundou' | 'quebrou'>) => {
          resumo.efeitos.push({ amuleto: nome, texto });
          resumo.passos.push({ origem, nome, texto, vaza, ...carta, lastro: resumo.lastro, gana: resumo.gana, tentos: resumo.tentos });
        };
        // Ouro: paga por a carta ter vindo na mão, jogada ou não, uma vez por mão.
        if (ctx.mao.cartasIniciais[0].some((c) => c.marca === 'ouro')) {
          this.pilaDeMarcas += PILA_OURO;
          aviso('pila', 'Marca de Ouro', `+${PILA_OURO} pila`);
        }
        const quebradas: Carta[] = [];
        ctx.mao.vazas.forEach((v, i) => {
          const c = v.cartas[0];
          if (v.vencedor !== 0 || !c) return;
          if (c.marca === 'vidro' && this.aleatorio() < CHANCE_VIDRO_QUEBRAR) {
            this.tirarDoBaralho(c);
            quebradas.push(c);
            aviso('marca', 'Marca de Vidro', `${nomeCarta(c)} quebrou!`, i, { quebrou: c });
          }
        });
        // As cartas que ficaram na mão (mão ganha no "não quero" ou com o adversário no baralho)
        // também disparam, como se tivessem vencido vaza.
        for (const c of cartasGuardadas(ctx.mao, 0)) {
          if (c.marca === 'vidro' && !quebradas.some((q) => mesmaCarta(q, c)) && this.aleatorio() < CHANCE_VIDRO_QUEBRAR) {
            this.tirarDoBaralho(c);
            quebradas.push(c);
            aviso('marca', 'Marca de Vidro', `${nomeCarta(c)} quebrou!`, undefined, { quebrou: c });
          }
        }
        // As cartas do envido (ou da flor) vencido disparam a marca de novo.
        const noCanto = florVencida(ctx.mao, 0) > 0 ? 'na flor' : 'no envido';
        for (const c of cartasDoCantoVencido(ctx.mao, 0)) {
          if (c.marca === 'vidro' && !quebradas.some((q) => mesmaCarta(q, c)) && this.aleatorio() < CHANCE_VIDRO_QUEBRAR) {
            this.tirarDoBaralho(c);
            quebradas.push(c);
            aviso('marca', `Marca de Vidro ${noCanto}`, `${nomeCarta(c)} quebrou!`, undefined, { quebrou: c });
          }
        }
        if (chefe === 'bolicheiro') {
          const recusas = ctx.mao.eventos.filter((e) => e.tipo === 'nao_quis' && e.jogador === 0).length;
          if (recusas) {
            this.multas += recusas * MULTA_BOLICHEIRO;
            aviso('chefe', 'O Bolicheiro', `−${recusas * MULTA_BOLICHEIRO} pila`);
          }
        }
        if (chefe === 'mae_dagua') {
          const c = cartaQueVenceuAMao(ctx.mao);
          if (c) {
            afundadas.push(c);
            aviso('chefe', "A Mãe-d'Água", `${nomeCarta(c)} afundou`, undefined, { afundou: c });
          }
        }
        for (const c of resumo.conquistas) this.vitoriasPorCanto[c] = (this.vitoriasPorCanto[c] ?? 0) + 1;
        this.registrarMao(ctx.mao, ctx.indiceMao, ctx.matesRestantes, resumo);
        this.maiorMaoDaMesa = Math.max(this.maiorMaoDaMesa, resumo.gloria);
        return resumo;
      },
    };
    switch (chefe) {
      case 'delegado':
        opcoes.semEnvido = true;
        break;
      case 'tropeiro':
        opcoes.tentosIniciaisAdversario = 4;
        break;
      case 'juiz_de_paz':
        opcoes.pardaPara = 1;
        break;
      case 'mula_sem_cabeca':
        opcoes.alvoAdversario = 9;
        break;
      case 'boitata':
        opcoes.aoDarCartas = ({ minhas, resto }) => {
          if (resto.length === 0) return;
          let k = 0;
          minhas.forEach((c, i) => {
            if (lastro(c) > lastro(minhas[k]!)) k = i;
          });
          const levada = minhas[k]!;
          const entra = resto.shift()!;
          minhas[k] = entra;
          return { aviso: `O Boitatá levou o seu ${nomeCarta(levada)}!`, queimada: { sai: levada, entra } };
        };
        break;
      case 'teiniagua':
        // A ordem das cartas já é sorteada: basta rodar o lugar da que fica à mostra.
        opcoes.aoDarCartas = ({ indiceMao }) => ({ semNumero: [0, 1, 2].filter((i) => i !== indiceMao % 3) });
        break;
      case 'lobisomem':
        opcoes.aoDarCartas = ({ indiceMao }) => {
          if ((indiceMao + 1) % 3 !== 0) return;
          return {
            comparar: comparadorComAmuletos(amuletos, true),
            aviso: 'Lua cheia! Nesta mão as cartas fracas vencem as fortes.',
          };
        };
        break;
      case 'noiva_da_serra':
        opcoes.aoDarCartas = ({ minhas }) => {
          let presa = 0;
          minhas.forEach((c, i) => {
            if (forcaDe(c) > forcaDe(minhas[presa]!)) presa = i;
          });
          return { presa, aviso: `A Noiva pegou carona no seu ${nomeCarta(minhas[presa]!)}: só sai na última vaza.` };
        };
        break;
      case 'fantasma_tropeiro':
        opcoes.primeiraVirada = true;
        opcoes.tentosIniciaisAdversario = TENTOS_DO_FANTASMA;
        break;
      case 'baile_dos_enforcados':
        opcoes.aoDarCartas = ({ indiceMao, minhas, dele }) => {
          if ((indiceMao + 1) % 2 !== 0) return;
          const i = Math.floor(this.aleatorio() * minhas.length);
          const k = Math.floor(this.aleatorio() * dele.length);
          const [dada, recebida] = [minhas[i]!, dele[k]!];
          minhas[i] = recebida;
          dele[k] = dada;
          return { aviso: `Troca de pares! Você deu ${nomeCarta(dada)} e recebeu ${nomeCarta(recebida)}.`, permuta: { dada, recebida } };
        };
        break;
      case 'mae_dagua':
        opcoes.foraDoBaralho = afundadas;
        // Em dupla afunda uma carta só, a de quem levou a vaza: o tento também é um só.
        opcoes.tentosNoFimDaMao = (mao) => (vazaQueVenceuAMao(mao) ? TENTOS_DA_MAE_DAGUA : 0);
        break;
      case 'porca_dos_sete_leitoes':
        opcoes.tentosNoFimDaMao = (mao, anteriores) => {
          const antes = LEITOES_NO_COMECO + leitoesSoltos(anteriores);
          const ninhadas = Math.floor((antes + leitoesSoltos([mao])) / LEITOES) - Math.floor(antes / LEITOES);
          return ninhadas * TENTOS_DA_PORCA;
        };
        break;
      case 'capinador':
        opcoes.tentosNoFimDaMao = tentosDaFlor;
        break;
      case 'adagueiro':
        opcoes.tentosNoFimDaMao = tentosDaManilha;
        break;
      case 'estancieiro':
        if (!trocaBaralhos) opcoes.baralhoAdversario = criarBaralho().filter((c) => !miuda(c));
        break;
    }
    const aoDar = [...amuletos]
      // O Véu escolhe por último, depois de quem troca as cartas do adversário.
      .sort((a, b) => Number(a.id === 'veu_da_noiva') - Number(b.id === 'veu_da_noiva'))
      .map((a) => definicao(a.id).aoDarCartas)
      .filter((f) => !!f);
    if (aoDar.length) {
      const doChefe = opcoes.aoDarCartas;
      opcoes.aoDarCartas = (ctx) => {
        let ajuste: AjusteDaMao = doChefe?.(ctx) ?? {};
        const comparar = ajuste.comparar ?? opcoes.comparar;
        for (const f of aoDar) {
          const novo = f!({ ...ctx, comparar }, () => this.aleatorio());
          // Teiniaguá: o aviso não pode dizer as cartas que ela esconde.
          if (novo?.permuta && chefe === 'teiniagua') novo.aviso = 'Convite do Baile: você trocou uma carta com o adversário.';
          if (novo) ajuste = { ...ajuste, ...novo, aviso: [ajuste.aviso, novo.aviso].filter(Boolean).join(' ') || undefined };
        }
        return ajuste;
      };
    }
    if (chefe && chefe in TENTOS_DO_NEMESIS) opcoes.tentosIniciaisAdversario = TENTOS_DO_NEMESIS[chefe as IdNemesis];
    if (this.regraGeada.menosTentos) opcoes.alvoAdversario = (opcoes.alvoAdversario ?? 12) - this.regraGeada.menosTentos;
    const alvoExtra = amuletos.reduce((s, a) => s + (definicao(a.id).alvoExtra ?? 0), 0);
    if (alvoExtra) {
      opcoes.alvoAdversario = (opcoes.alvoAdversario ?? 12) + alvoExtra;
      opcoes.alvoExtra = alvoExtra;
    }
    return opcoes;
  }

  /** Guarda a mão no diário, para o relatório completo. */
  private registrarMao(mao: LeituraDaMao, indice: number, mates: number, resumo: ReturnType<typeof aplicarAmuletos>): void {
    const nomes = ['você', 'ele', 'parceiro', 'ele (2)'];
    const quem = (j: Jogador, assento?: Assento) => {
      if (assento === undefined) return j === 0 ? 'você' : 'ele';
      // O lugar é visto por quem conta: o jogador do lugar 2 também se chama "você".
      const eu = mao instanceof VistaDaDupla ? mao.assento : 0;
      return nomes[(assento - eu + 4) % 4]!;
    };
    const jogadas: string[] = [];
    for (const e of mao.eventos as readonly EventoDupla[]) {
      if (e.tipo === 'jogou') jogadas.push(`${quem(e.jogador, e.assento)} ${siglaCarta(e.carta)}`);
      else if (e.tipo === 'cantou') jogadas.push(`${quem(e.jogador, e.assento)} canta ${e.canto}`);
      else if (e.tipo === 'quis') jogadas.push(`${quem(e.jogador, e.assento)} quer`);
      else if (e.tipo === 'nao_quis') jogadas.push(`${quem(e.jogador, e.assento)} não quer`);
      else if (e.tipo === 'foi_ao_baralho') jogadas.push(`${quem(e.jogador, e.assento)} vai ao baralho`);
      else if (e.tipo === 'vaza') jogadas.push(`[vaza ${e.indice + 1}: ${e.vencedor === null ? 'parda' : quem(e.vencedor)}]`);
      else if (e.tipo === 'pontos') jogadas.push(`(${quem(e.jogador)} +${e.pontos} ${e.motivo})`);
      else if (e.tipo === 'saci') jogadas.push(`saci: ${siglaCarta(e.sai)} → ${siglaCarta(e.entra)}`);
    }
    const passos = resumo.passos.map(
      (p) => `${p.origem}${p.nome ? ` ${p.nome}` : ''}${p.vaza !== undefined ? ` (vaza ${p.vaza + 1})` : ''}: ${p.texto} → L${p.lastro} G${p.gana}${p.tentos ? ` T${p.tentos}` : ''}`,
    );
    (this.diario.maos ??= []).push({
      pago: this.pago,
      tipo: this.tipoMesa,
      n: indice + 1,
      minhas: mao.cartasIniciais[0].map(siglaCarta),
      dele: mao.cartasIniciais[1].map(siglaCarta),
      mates,
      jogadas,
      tentos: [mao.pontos[0], mao.pontos[1]],
      passos,
      lastro: resumo.lastro,
      gana: resumo.gana,
      gloria: resumo.gloria,
      ...(resumo.montes ? { montes: { ...resumo.montes.depois, perdida: resumo.montes.perdida } } : {}),
    });
  }

  /** Guarda a visita ao Bolicho no diário: oferta, amuletos, baralho e estatísticas. */
  private registrarBolicho(troca: boolean): void {
    const e = estatisticasBaralho(this.baralho, regrasEnvidoDosAmuletos(this.amuletos));
    const porNaipe = (['espadas', 'paus', 'ouros', 'copas'] as const).map((n) => `${n[0]}${this.baralho.filter((c) => c.naipe === n).length}`).join(' ');
    (this.diario.bolichos ??= []).push({
      pago: this.pago,
      tipo: this.tipoMesa,
      troca,
      pila: this.pila,
      oferta: this.oferta.map((i) => `${descreverItem(i)} (${i.preco})`),
      benfeitoria: this.benfeitoriaAVenda ? BENFEITORIAS[this.benfeitoriaAVenda.id].nome : null,
      amuletos: this.amuletos.map(
        (a) => `${AMULETOS[a.id].nome}${a.acabamento ? ` ${NOME_ACABAMENTO[a.acabamento].toLowerCase()}` : ''}${a.estado ? ` [${a.estado}]` : ''}`,
      ),
      causos: this.causos.map((id) => CAUSOS[id].nome),
      benfeitorias: this.benfeitorias.map((b) => BENFEITORIAS[b].nome),
      niveis: Object.entries(this.niveis)
        .filter(([, n]) => (n ?? 1) > 1)
        .map(([k, n]) => `${k} ${n}`)
        .join(', '),
      baralho: [...this.baralho]
        .sort((a, b) => a.naipe.localeCompare(b.naipe) || a.numero - b.numero)
        .map(siglaCarta)
        .join(' '),
      estatisticas: `${e.cartas} cartas (${porNaipe}) · ${e.manilhas} manilhas · flor ${Math.round(e.chanceFlor * 100)}% · envido médio ${e.mediaEnvido.toFixed(1)} · manilha na mão ${Math.round(e.chanceManilha * 100)}%`,
    });
  }

  /** Tira uma carta do baralho do jogador (a mesma peça, se der; senão uma igual com a mesma marca). */
  private tirarDoBaralho(c: Carta): void {
    let k = this.baralho.indexOf(c);
    if (k < 0) k = this.baralho.findIndex((x) => mesmaCarta(x, c) && x.marca === c.marca);
    if (k >= 0) this.baralho.splice(k, 1);
  }

  /** Chamar quando a mesa tiver resultado. Paga a recompensa ou encerra a corrida. */
  concluirMesa(): void {
    const mesa = this._mesa;
    if (!mesa || !mesa.resultado) throw new Error('A mesa não terminou.');
    this.gloriaTotal += mesa.gloria;
    this.trucosRecentes = mesa.trucos.slice(-MAOS_DA_FAMA);
    // Sorteado ainda com a semente da mesa, para sair igual quando ela é refeita.
    const causoNovo = this.amuletos.some((a) => definicao(a.id).causoPorMesa) ? this.sortear(IDS_CAUSOS) : null;
    this._mesa = null;
    this.sairDaSemente();
    this.diario.mesas.push({
      pago: this.pago,
      tipo: this.tipoMesa,
      chefe: this.chefeAtual,
      meta: mesa.metaGloria,
      gloria: mesa.gloria,
      tentosAdversario: mesa.tentosAdversario,
      alvoAdversario: mesa.alvoAdversario,
      maos: mesa.historico.length,
      maiorMao: this.maiorMaoDaMesa,
      resultado: mesa.resultado,
      amuletos: this.amuletos.map((a) => a.id),
    });
    if (mesa.resultado === 'derrota') {
      this.fase = 'derrota';
      return;
    }
    this.mesasVencidas++;
    const premio = this.premioDaMesa(this.tipoMesa, this.chefeAtual);
    const ativos = this.amuletosAtivos;
    const info = { tentosAdversario: mesa.tentosAdversario, matesSobrando: mesa.mates, matesPorMesa: mesa.matesPorMesa, chefe: this.chefeAtual && (CHEFES[this.chefeAtual].assombracao ? ('assombracao' as const) : ('patrao' as const)) };
    const ganhos: string[] = [];
    for (const a of ativos) {
      const def = definicao(a.id);
      this.pilaDeAmuletos += def.pilaPorMesa?.(info, a) ?? 0;
      def.aoVencerMesa?.(a, info);
      if (def.causoPorMesa && causoNovo && this.causos.length < this.maxCausos) {
        this.causos.push(causoNovo);
        ganhos.push(`Causo novo: ${CAUSOS[causoNovo].nome}.`);
      }
      if (def.benzeduraPorChefe && info.chefe) {
        const alvo = [...BENZEDURAS].sort((x, y) => (this.niveis[x] ?? 1) - (this.niveis[y] ?? 1))[0]!;
        this.niveis[alvo] = (this.niveis[alvo] ?? 1) + 1;
        ganhos.push(`Benzedura de ${alvo} no nível ${this.niveis[alvo]}.`);
      }
    }
    const r: Recompensa = {
      mesa: premio,
      mates: mesa.mates,
      folga: Math.floor(Math.max(0, mesa.alvoAdversario - mesa.tentosAdversario) / 3),
      juros: Math.min(this.tetoJuros, Math.floor(this.pila / this.jurosACada)),
      amuletos: this.pilaDeAmuletos,
      marcas: this.pilaDeMarcas,
      multas: -this.multas,
      tranca: -this.trancaDevida,
      total: 0,
      ...(ganhos.length ? { ganhos } : {}),
    };
    this.trancaDevida = 0;
    const descontos = (r.multas ?? 0) + (r.tranca ?? 0);
    r.total = r.mesa + r.mates + r.folga + r.juros + r.amuletos + (r.marcas ?? 0) + descontos;
    // Mãe do Ouro: o que se ganhou vem em dobro (as multas e a tranca não).
    if (ativos.some((a) => definicao(a.id).dobraPila)) {
      const ganho = r.total - descontos;
      r.dobro = ganho;
      r.total += ganho;
    }
    this.pila = Math.max(0, this.pila + r.total);
    this.ultimaRecompensa = r;
    const ultima = this.pago === TOTAL_PAGOS && this.mesaIndice === TIPOS_MESA.length - 1;
    this.fase = ultima ? 'vitoria' : 'recompensa';
  }

  // ---------- Pular o Peão ou o Capataz ----------

  /** Dá para pular a mesa do Peão ou do Capataz antes de jogar a primeira mão. */
  get podePular(): boolean {
    if (this.fase !== 'mesa' || this.tipoMesa === 'patrao') return false;
    if (this.tipoMesa === 'capataz' && this.regraGeada.semPularCapataz) return false;
    if (this.nemesis?.fugiu && this.chefeAtual === this.nemesis.id) return false;
    const m = this._mesa;
    return !m || (m.historico.length === 0 && (!m.maoAtual || m.maoAtual.eventos.length === 0));
  }
  get podePularCapataz(): boolean {
    return this.podePular && this.tipoMesa === 'capataz';
  }

  /** Pula a mesa: em troca, escolha uma de três prendas e vá direto à mesa seguinte, sem Bolicho. */
  pularMesa(): void {
    if (!this.podePular) throw new Error('Não dá para pular esta mesa.');
    this._mesa = null;
    this.sairDaSemente();
    this.fecharBolicho();
    this.diario.mesas.push({
      pago: this.pago,
      tipo: this.tipoMesa,
      chefe: null,
      meta: this.meta,
      gloria: 0,
      tentosAdversario: 0,
      alvoAdversario: 12,
      maos: 0,
      maiorMao: 0,
      resultado: 'pulada',
      amuletos: this.amuletos.map((a) => a.id),
    });
    this.anotar(`pulou ${this.nomeAdversario}`);
    // Do nêmesis só se foge uma vez: ele espera mais adiante.
    if (this.nemesis && this.chefeAtual === this.nemesis.id) this.nemesis = { ...this.nemesis, pago: PAGO_DA_VOLTA, fugiu: true };
    this.fase = 'prenda';
    this.prendas = [
      { tipo: 'mala', mala: this.sortear(TIPOS_MALA) },
      { tipo: 'benzedura', alvo: this.sortear(BENZEDURAS) },
      { tipo: 'pila', valor: PILA_DA_PRENDA },
    ];
  }
  pularCapataz(): void {
    if (!this.podePularCapataz) throw new Error('Não dá para pular esta mesa.');
    this.pularMesa();
  }

  escolherPrenda(i: number): void {
    const p = this.prendas[i];
    if (this.fase !== 'prenda' || !p || this.malaAberta) throw new Error('Não dá para escolher isso.');
    this.prendas = [];
    this.anotar(`prenda: ${p.tipo === 'pila' ? `${p.valor} pila` : p.tipo === 'benzedura' ? `benzedura de ${p.alvo}` : NOME_MALA[p.mala]}`);
    if (p.tipo === 'pila') this.pila += p.valor;
    else if (p.tipo === 'benzedura') this.benzer(p.alvo);
    else {
      this.abrirMala(p.mala);
      return; // vai para o Patrão depois de escolher da mala
    }
    this.irAMesaSeguinte();
  }

  /** Depois da prenda: a mesa seguinte do mesmo pago (a pulada fica para trás). */
  private irAMesaSeguinte(): void {
    this.mesaIndice = Math.min(2, this.mesaIndice + 1);
    this.fase = 'mesa';
  }

  // ---------- Bolicho ----------

  irAoBolicho(): void {
    if (this.fase !== 'recompensa') throw new Error('Não é hora do Bolicho.');
    this.fase = 'bolicho';
    this.trocasNoBolicho = 0;
    if (this.tipoMesa === 'patrao') this.carneacoes = 0;
    if (this.guardada) this.reabrirGuardada();
    else {
      this.gerarOferta();
      const livres = benfeitoriasDisponiveis(this.benfeitorias);
      this.benfeitoriaAVenda = livres.length ? { id: this.sortear(livres), preco: PRECO_BENFEITORIA } : null;
    }
    this.registrarBolicho(false);
    // Venceu o Patrão: escolhe 1 de 3 cartas para o baralho (ou nenhuma).
    if (this.tipoMesa === 'patrao') this.abrirPremioDoPatrao();
  }

  /** 3 cartas, todas com marca, para o prêmio do Patrão. */
  private cartasDoPremio(): EscolhaMala[] {
    return this.sortearDiferentes(criarBaralho(), 3).map((c) => ({ tipo: 'carta', carta: carta(c.numero, c.naipe, this.sortear(MARCAS)) }));
  }

  private abrirPremioDoPatrao(): void {
    this.malaAberta = { mala: 'cartas', titulo: 'Prêmio do Patrão', opcoes: this.cartasDoPremio(), trocas: 0 };
  }

  /** Preço para trocar as cartas do prêmio do Patrão (0, 1, 2... a cada troca; zera no próximo prêmio). */
  get precoTrocaPremio(): number | null {
    return this.malaAberta?.trocas === undefined ? null : this.malaAberta.trocas;
  }

  podeTrocarPremio(): boolean {
    const preco = this.precoTrocaPremio;
    return preco !== null && this.pila >= preco;
  }

  /** Sorteia outras 3 cartas para o prêmio do Patrão. */
  trocarPremio(): void {
    if (!this.podeTrocarPremio()) throw new Error('Não dá para trocar o prêmio.');
    const mala = this.malaAberta!;
    this.pila -= mala.trocas!;
    this.anotar(`trocou o prêmio do Patrão por ${mala.trocas}`);
    this.malaAberta = { ...mala, opcoes: this.cartasDoPremio(), trocas: mala.trocas! + 1 };
  }

  // ---------- Serviços do Bolicho ----------

  get precoTirarCarta(): number {
    return PRECO_TIRAR_CARTA + (this.tem('ferreiro_da_casa') ? 0 : AUMENTO_TIRAR_CARTA * this.carneacoes);
  }

  podeTirarCarta(k: number): boolean {
    return (
      this.fase === 'bolicho' &&
      !this.malaAberta &&
      !!this.baralho[k] &&
      this.pila >= this.precoTirarCarta &&
      this.baralho.length > BARALHO_MINIMO
    );
  }

  /** Tira a carta `k` do baralho, pagando o preço do serviço. */
  tirarCarta(k: number): void {
    if (!this.podeTirarCarta(k)) throw new Error('Não dá para tirar essa carta.');
    this.pila -= this.precoTirarCarta;
    const [c] = this.baralho.splice(k, 1);
    this.anotar(`tirou ${nomeCarta(c!)} por ${this.precoTirarCarta}`);
    this.carneacoes++;
  }

  podeGravarMarca(k: number, marca: Marca): boolean {
    const c = this.baralho[k];
    return this.fase === 'bolicho' && !this.malaAberta && !!c && c.marca !== marca && this.pila >= this.precoFerraria;
  }

  /** Ferraria: grava a marca escolhida na carta `k` (troca a que ela tinha). */
  gravarMarca(k: number, marca: Marca): void {
    if (!this.podeGravarMarca(k, marca)) throw new Error('Não dá para gravar essa marca.');
    this.pila -= this.precoFerraria;
    const c = this.baralho[k]!;
    this.baralho[k] = carta(c.numero, c.naipe, marca);
    this.anotar(`gravou ${marca} em ${nomeCarta(c)}`);
  }

  /** @internal */
  sortear<T>(itens: readonly T[]): T {
    return itens[Math.floor(this.aleatorio() * itens.length)]!;
  }

  /** Estilos dos amuletos que o jogador carrega (envido, flor, truco...). */
  get estilos(): Set<Estilo> {
    return new Set(this.amuletos.flatMap((a) => AMULETOS[a.id].estilos ?? []));
  }

  /**
   * Sorteia um amuleto que o jogador ainda não tem. Com `doEstilo`, prefere amuletos que
   * combinam com os estilos que ele já carrega (se houver algum disponível).
   */
  private sortearAmuleto(
    excluir: Set<IdAmuleto>,
    raridade?: Raridade,
    doEstilo = false,
    podeLendario = false,
  ): IdAmuleto | null {
    if (!raridade) raridade = this.sortearRaridade();
    // Lendários: só na mala de amuletos, a partir do pago PAGO_DOS_LENDARIOS, e um por corrida.
    const lendarioLiberado = podeLendario && this.lendarioLiberado;
    if (raridade === 'lendario' && (!lendarioLiberado || this.tudoTrancado('lendario'))) raridade = 'epico';
    if (raridade === 'epico' && this.tudoTrancado('epico')) raridade = 'raro';
    let livres = IDS_AMULETOS.filter(
      (id) => !(this.emDupla && AMULETOS[id].soSozinho) && !excluir.has(id) && !this.trancados.includes(id) && (AMULETOS[id].raridade !== 'lendario' || lendarioLiberado),
    );
    if (doEstilo) {
      const meus = this.estilos;
      const combinam = livres.filter((id) => AMULETOS[id].estilos?.some((e) => meus.has(e)));
      if (combinam.length) livres = combinam;
    }
    if (livres.length === 0) return null;
    const daRaridade = livres.filter((id) => AMULETOS[id].raridade === raridade);
    return this.sortear(daRaridade.length ? daRaridade : livres);
  }

  private get lendarioLiberado(): boolean {
    return this.pago >= PAGO_DOS_LENDARIOS && !this.amuletos.some((a) => AMULETOS[a.id].raridade === 'lendario');
  }

  /** O jogador ainda não abriu nenhum amuleto desta raridade. */
  private tudoTrancado(raridade: Raridade): boolean {
    return this.trancados.length > 0 && IDS_AMULETOS.every((id) => AMULETOS[id].raridade !== raridade || this.trancados.includes(id));
  }

  /** Estreia: um amuleto recém-aberto que ainda não apareceu entra na mercadoria com certeza. */
  private estrear(lendario: boolean, excluir: ReadonlySet<IdAmuleto>): IdAmuleto | null {
    const id = this.estreias.find((e) => (AMULETOS[e].raridade === 'lendario') === lendario && !excluir.has(e));
    if (!id) return null;
    this.estreias = this.estreias.filter((e) => e !== id);
    this.estreados.push(id);
    return id;
  }

  /** Sorteia a raridade de um amuleto (Sesmaria e Sesmaria Grande dobram raros e épicos). */
  private sortearRaridade(): Raridade {
    const pesos = { ...PESO_RARIDADE };
    if (this.tem('sesmaria')) pesos.raro *= 2;
    if (this.tem('sesmaria_grande')) pesos.epico *= 2;
    const total = Object.values(pesos).reduce((s, v) => s + v, 0);
    let r = this.aleatorio() * total;
    for (const k of Object.keys(pesos) as Raridade[]) {
      r -= pesos[k];
      if (r < 0) return k;
    }
    return 'comum';
  }

  /** Sorteia se um amuleto do Bolicho vem com acabamento. */
  private sortearAcabamento(): Acabamento | undefined {
    let r = this.aleatorio();
    for (const a of ACABAMENTOS) {
      r -= CHANCE_ACABAMENTO[a];
      if (r < 0) return a;
    }
    return undefined;
  }

  /** 3 causos para a Mala de Causos: cada um pode ser uma visagem (a Anhangá com metade da chance). */
  private sortearCausosDaMala(): IdCauso[] {
    const saida: IdCauso[] = [];
    while (saida.length < 3) {
      let id: IdCauso;
      if (this.aleatorio() < CHANCE_VISAGEM) {
        id = this.sortear(IDS_VISAGENS);
        if (id === 'anhanga' && this.aleatorio() < 0.5) id = this.sortear(IDS_VISAGENS.filter((v) => v !== 'anhanga'));
      } else id = this.sortear(IDS_CAUSOS);
      if (!saida.includes(id)) saida.push(id);
    }
    return saida;
  }

  private sortearDiferentes<T>(itens: readonly T[], n: number): T[] {
    const livres = [...itens];
    const saida: T[] = [];
    while (saida.length < n && livres.length) {
      saida.push(livres.splice(Math.floor(this.aleatorio() * livres.length), 1)[0]!);
    }
    return saida;
  }

  /**
   * Oferta do Bolicho: 4 amuletos, 6 causos e benzeduras (pelo menos 2 de cada) e 1 mala de mascate.
   * O 2º e o 4º amuleto costumam (CHANCE_DO_ESTILO) combinar com o estilo dos que você já tem.
   */
  private gerarOferta(): void {
    const excluir = new Set<IdAmuleto>(this.amuletos.map((a) => a.id));
    const oferta: ItemBolicho[] = [];
    for (let i = 0; i < this.amuletosNoBolicho; i++) {
      // As vagas pares (2ª e 4ª) costumam puxar para o estilo dos amuletos que você tem.
      // Uma estreia por visita, na primeira vaga.
      const estreia = i === 0 && this.trocasNoBolicho === 0 ? this.estrear(false, excluir) : null;
      const id = estreia ?? this.sortearAmuleto(excluir, undefined, i % 2 === 1 && this.aleatorio() < CHANCE_DO_ESTILO);
      if (!id) break;
      excluir.add(id);
      const acabamento = this.sortearAcabamento();
      const preco = this.precoAmuleto(id) + (acabamento ? PRECO_ACABAMENTO[acabamento] : 0);
      oferta.push(acabamento ? { tipo: 'amuleto', id, preco, acabamento } : { tipo: 'amuleto', id, preco });
    }
    // Vagas de causos e benzeduras: pelo menos MINIMO_DE_CADA de cada, o resto ao acaso.
    let nCausos = MINIMO_DE_CADA;
    for (let i = 0; i < VAGAS_DE_CONSUMIVEIS - 2 * MINIMO_DE_CADA; i++) if (this.aleatorio() < 0.5) nCausos++;
    const extra = this.amuletos.some((a) => definicao(a.id).vitrine) ? 1 : 0;
    const nBenzeduras = VAGAS_DE_CONSUMIVEIS - nCausos + extra;
    nCausos += extra;
    for (const id of this.sortearDiferentes(IDS_CAUSOS, nCausos)) oferta.push({ tipo: 'causo', id, preco: PRECO_CAUSO });
    for (const alvo of this.sortearDiferentes(BENZEDURAS, nBenzeduras)) {
      oferta.push({ tipo: 'benzedura', alvo, preco: this.precoDaBenzedura(alvo) });
    }
    const mala = this.sortear(TIPOS_MALA);
    oferta.push({ tipo: 'mala', mala, preco: PRECO_MALA[mala] });
    this.oferta = oferta;
  }

  /** Preço de um amuleto no Bolicho, com o desconto da Gaveta do Bolicheiro. */
  precoAmuleto(id: IdAmuleto): number {
    const desconto = this.amuletos.reduce((s, a) => s + (definicao(a.id).descontoAmuletos ?? 0), 0);
    return Math.max(1, AMULETOS[id].preco - desconto);
  }

  podeComprar(i: number): boolean {
    const item = this.oferta[i];
    if (!item || item.vendido || this.fase !== 'bolicho' || this.pila < item.preco || this.malaAberta) return false;
    if (item.tipo === 'amuleto' && item.acabamento !== 'assombrado' && !this.cabeAmuleto) return false;
    if (item.tipo === 'causo' && this.causos.length >= this.maxCausos) return false;
    return !this.malaSemVaga(item);
  }

  /** Mala de causos ou de amuletos sem lugar para guardar o que sair dela. */
  malaSemVaga(item: ItemBolicho): boolean {
    if (item.tipo !== 'mala') return false;
    if (item.mala === 'causos') return this.causos.length >= this.maxCausos;
    if (item.mala === 'amuletos') return !this.cabeAmuleto;
    return false;
  }

  comprar(i: number): void {
    if (!this.podeComprar(i)) throw new Error('Não dá para comprar isso.');
    const item = this.oferta[i]!;
    this.pila -= item.preco;
    item.vendido = true;
    this.anotar(`comprou ${descreverItem(item)} por ${item.preco}`);
    switch (item.tipo) {
      case 'amuleto':
        this.amuletos.push(item.acabamento ? { id: item.id, acabamento: item.acabamento } : { id: item.id });
        break;
      case 'benzedura':
        this.benzer(item.alvo);
        break;
      case 'causo':
        this.causos.push(item.id);
        break;
      case 'mala':
        this.abrirMala(item.mala);
        break;
    }
  }

  /** Anota uma ação no diário, com o pago e a mesa em que aconteceu. */
  private anotar(texto: string): void {
    this.diario.acoes.push(`P${this.pago} ${NOME_ADVERSARIO[this.tipoMesa]}: ${texto}`);
  }

  /** Sobe o nível de uma benzedura (2 níveis com a Igreja Matriz). */
  private benzer(alvo: Benzedura): void {
    this.niveis[alvo] = (this.niveis[alvo] ?? 1) + this.passoBenzedura;
  }

  podeComprarBenfeitoria(): boolean {
    const b = this.benfeitoriaAVenda;
    return this.fase === 'bolicho' && !this.malaAberta && !!b && !b.vendida && this.pila >= b.preco;
  }

  comprarBenfeitoria(): void {
    if (!this.podeComprarBenfeitoria()) throw new Error('Não dá para comprar a benfeitoria.');
    const b = this.benfeitoriaAVenda!;
    this.pila -= b.preco;
    b.vendida = true;
    this.benfeitorias.push(b.id);
    this.anotar(`comprou a benfeitoria ${BENFEITORIAS[b.id].nome} por ${b.preco}`);
  }

  /** Abre uma mala de mascate: 3 opções do tipo dela, o jogador fica com 1 (ou nenhuma). */
  private abrirMala(mala: TipoMala): void {
    let opcoes: EscolhaMala[] = [];
    switch (mala) {
      case 'causos':
        opcoes = this.sortearCausosDaMala().map((id) => ({ tipo: 'causo', id }));
        break;
      case 'benzeduras':
        opcoes = this.sortearDiferentes(BENZEDURAS, 3).map((alvo) => ({ tipo: 'benzedura', alvo }));
        break;
      case 'cartas':
        opcoes = this.sortearDiferentes(criarBaralho(), 3).map((c) => ({
          tipo: 'carta',
          carta: carta(c.numero, c.naipe, this.sortear(MARCAS)),
        }));
        break;
      case 'amuletos': {
        const excluir = new Set<IdAmuleto>(this.amuletos.map((a) => a.id));
        const podeLendario = this.lendarioLiberado;
        for (let i = 0; i < 3; i++) {
          const id = (i === 0 && podeLendario ? this.estrear(true, excluir) : null) ?? this.sortearAmuleto(excluir, undefined, i === 0 && this.aleatorio() < CHANCE_DO_ESTILO, true);
          if (!id) break;
          excluir.add(id);
          opcoes.push({ tipo: 'amuleto', id });
        }
        break;
      }
    }
    this.malaAberta = { mala, opcoes };
  }

  podeEscolherDaMala(i: number): boolean {
    const e = this.malaAberta?.opcoes[i];
    if (!e) return false;
    if (e.tipo === 'causo') return this.causos.length < this.maxCausos;
    if (e.tipo === 'amuleto') return this.cabeAmuleto;
    return true;
  }

  /** Fica com a opção `i` da mala; sem `i`, fecha a mala sem levar nada. */
  escolherDaMala(i?: number): void {
    if (!this.malaAberta) throw new Error('Não há mala aberta.');
    if (i !== undefined) {
      if (!this.podeEscolherDaMala(i)) throw new Error('Não dá para levar isso.');
      const e = this.malaAberta.opcoes[i]!;
      this.anotar(`levou da mala: ${e.tipo === 'carta' ? `${nomeCarta(e.carta)}${e.carta.marca ? ` (${e.carta.marca})` : ''}` : e.tipo === 'benzedura' ? `benzedura de ${e.alvo}` : e.tipo === 'causo' ? CAUSOS[e.id].nome : AMULETOS[e.id].nome}`);
      if (e.tipo === 'causo') this.causos.push(e.id);
      else if (e.tipo === 'benzedura') this.benzer(e.alvo);
      else if (e.tipo === 'carta') this.baralho.push(e.carta);
      else this.amuletos.push({ id: e.id });
    }
    this.malaAberta = null;
    if (this.fase === 'prenda') this.irAMesaSeguinte();
  }

  // ---------- Causos ----------

  /** Cartas da sua mão agora, se der para usar um causo de mão (antes de jogar e de cantar). */
  private maoParaCausos(): readonly Carta[] | null {
    const mao = this._mesa?.maoAtual;
    if (this.fase !== 'mesa' || !mao || !mao.podeTrocar(0)) return null;
    return mao.cartasNaMao(0);
  }

  /** Dá para usar causos de mão agora? */
  get podeCausoDeMao(): boolean {
    return !!this.maoParaCausos();
  }

  /** Pode usar o causo `i` agora? `cartas` são índices das cartas da sua mão. */
  podeUsarCauso(i: number, cartas: readonly number[] = []): boolean {
    const id = this.causos[i];
    if (!id || this.malaAberta) return false;
    const def = CAUSOS[id];
    const naMesa = this.fase === 'mesa' && !!this._mesa;
    if (def.uso === 'mesa' && !(naMesa && this._mesa!.maoAtual && !this._mesa!.maoAtual.terminada)) return false;
    if (def.uso === 'livre' && !(naMesa || this.fase === 'bolicho')) return false;
    if (def.uso === 'mao') {
      const mao = this.maoParaCausos();
      if (!mao) return false;
      if (cartas.length < def.minimo || cartas.length > def.cartas) return false;
      if (new Set(cartas).size !== cartas.length || cartas.some((k) => !mao[k])) return false;
      const escolhidas = cartas.map((k) => mao[k]!);
      return this.alvosServem(id, escolhidas, mao);
    }
    switch (id) {
      case 'tropeiro':
        return this.amuletos.length > 0;
      case 'andarilho':
        return this.cabeAmuleto;
      case 'caipora':
        // Precisa de dois: o da direita ganha, o da esquerda some.
        return this.amuletos.length >= 2 && !this.amuletos.at(-1)!.acabamento;
      case 'pisadeira':
        return this.amuletos.some((a) => a.acabamento !== 'assombrado');
      case 'bombeiro':
        return !this.espiada || this.espiada.mao !== this._mesa?.maoAtual;
    }
    return true;
  }

  /** As cartas escolhidas servem para este causo de mão? Ninguém gasta um causo à toa. */
  private alvosServem(id: IdCauso, escolhidas: readonly Carta[], mao: readonly Carta[]): boolean {
    const [a, b] = escolhidas as [Carta, Carta];
    const sobra = this.baralho.length - BARALHO_MINIMO;
    switch (id) {
      case 'ferreiro':
        return !escolhidas.some(noTopoDoNaipe);
      case 'payador':
        return escolhidas.every((c) => c.numero >= 10);
      case 'corpo_seco':
      case 'boiuna':
        return sobra > 0;
      case 'curupira':
        return mao.length >= 2;
      case 'compadre':
        return a.numero !== b.numero;
      case 'casamenteira':
        return a.naipe !== b.naipe && sobra > 0 && this.indiceNoBaralho(b) >= 0;
      case 'aparte':
        return sobra >= escolhidas.length && escolhidas.every((c) => this.indiceNoBaralho(c) >= 0);
      case 'guasqueiro':
        return !!a.marca && a.marca !== b.marca;
      case 'caa_yari':
        return a.naipe !== b.naipe && this.baralho.some((c) => c.naipe === a.naipe);
      case 'angoera':
        return a.numero !== b.numero && this.baralho.some((c) => c.numero === a.numero);
      case 'ao_ao': {
        const n = this.baralho.filter((c) => c.numero === a.numero).length;
        return n > 0 && n <= sobra;
      }
    }
    return true;
  }

  /** Índice no baralho da carta `c` da mão (a mesma peça, ou uma igual com a mesma marca). */
  private indiceNoBaralho(c: Carta): number {
    const k = this.baralho.indexOf(c);
    return k >= 0 ? k : this.baralho.findIndex((x) => mesmaCarta(x, c) && x.marca === c.marca);
  }

  /** Muda uma carta da mão e a mesma carta no baralho. */
  private mudarNaMao(c: Carta, nova: Carta): void {
    const k = this.indiceNoBaralho(c);
    if (k >= 0) this.baralho[k] = nova;
    this._mesa!.maoAtual!.trocarCartas(0, [c], [nova]);
  }

  /**
   * Muda cartas do baralho, pela posição. As que estão na mão mudam junto, e o que ainda
   * vai ser comprado nesta mão também.
   */
  private mudarNoBaralho(posicoes: readonly number[], muda: (c: Carta) => Carta): void {
    const mao = this._mesa!.maoAtual!;
    const minhas = [...mao.cartasNaMao(0)];
    const naMao = new Map<number, Carta>();
    // Primeiro a mesma peça; depois uma igual, com a mesma marca.
    for (const c of minhas) {
      const k = this.baralho.indexOf(c);
      if (k >= 0) naMao.set(k, c);
    }
    for (const c of minhas) {
      if (this.baralho.includes(c)) continue;
      const k = this.baralho.findIndex((x, i) => !naMao.has(i) && mesmaCarta(x, c) && x.marca === c.marca);
      if (k >= 0) naMao.set(k, c);
    }
    for (const k of posicoes) {
      const velha = this.baralho[k]!;
      const nova = muda(velha);
      this.baralho[k] = nova;
      const minha = naMao.get(k);
      if (minha) mao.trocarCartas(0, [minha], [nova]);
      this._mesa!.trocarNoBaralho(velha, nova);
    }
  }

  /** Posições no baralho das cartas que passam no filtro. */
  private posicoesNoBaralho(filtro: (c: Carta) => boolean): number[] {
    return this.baralho.flatMap((c, k) => (filtro(c) ? [k] : []));
  }

  /** Tira do baralho estas cartas dele. Se alguma está na mão, ainda se joga nesta mão. */
  private apartar(cartas: readonly Carta[]): void {
    for (const c of cartas) {
      const k = this.indiceNoBaralho(c);
      if (k < 0) continue;
      const [fora] = this.baralho.splice(k, 1);
      this._mesa?.trocarNoBaralho(fora!, null);
    }
  }

  /** A benzedura de nível mais alto; no empate, a do jeito que o jogador mais venceu. */
  get benzeduraMaisAlta(): Benzedura {
    const vezes = (b: Benzedura) =>
      CONQUISTAS.reduce((s, c) => s + ((c === 'blefe' ? 'blefe' : BENZEDURA_DO_CANTO[c]) === b ? (this.vitoriasPorCanto[c] ?? 0) : 0), 0);
    const nivel = (b: Benzedura) => this.niveis[b] ?? 1;
    return BENZEDURAS.reduce((m, b) => (nivel(b) > nivel(m) || (nivel(b) === nivel(m) && vezes(b) > vezes(m)) ? b : m));
  }

  /** Destrói uma carta ao acaso do baralho, menos as da lista. Devolve a carta. */
  private destruirAoAcaso(poupar: readonly Carta[]): Carta | null {
    const livres = this.baralho.filter((c) => !poupar.includes(c));
    if (!livres.length) return null;
    const c = this.sortear(livres);
    this.apartar([c]);
    return c;
  }

  /** Usa o causo `i`. Devolve um texto curto do que aconteceu. */
  usarCauso(i: number, cartas: readonly number[] = []): string {
    if (!this.podeUsarCauso(i, cartas)) throw new Error('Não dá para usar este causo assim.');
    const id = this.causos[i]!;
    const def = CAUSOS[id];
    const mao = def.uso === 'mao' ? this.maoParaCausos()! : [];
    const escolhidas = cartas.map((k) => mao[k]!);
    this.causos.splice(i, 1);
    this.anotar(`usou ${def.nome}`);
    const marcar = (m: Marca) => {
      for (const c of escolhidas) this.mudarNaMao(c, carta(c.numero, c.naipe, m));
      return `${escolhidas.map(nomeCarta).join(' e ')}: marca ${m}.`;
    };
    switch (id) {
      case 'ferreiro':
      case 'payador': {
        const novas = escolhidas.map((c) => (id === 'ferreiro' ? subirUmDegrau(c) : carta(7, c.naipe, c.marca)));
        escolhidas.forEach((c, k) => this.mudarNaMao(c, novas[k]!));
        return novas.map(nomeCarta).join(', ');
      }
      case 'lavadeira': {
        const naipe = escolhidas[0]!.naipe;
        for (const c of escolhidas.slice(1)) this.mudarNaMao(c, carta(c.numero, naipe, c.marca));
        return `Tudo de ${naipe}.`;
      }
      case 'gaiteiro': {
        const c = escolhidas[0]!;
        this.baralho.push(carta(c.numero, c.naipe, c.marca));
        return `Mais um ${nomeCarta(c)} no baralho.`;
      }
      case 'ferrador':
        return marcar('ferro');
      case 'garimpeiro':
        return marcar('ouro');
      case 'padre':
        return marcar('benta');
      case 'pedreiro':
        return marcar('pedra');
      case 'vidraceiro':
        return marcar('vidro');
      case 'mascarado':
        return marcar('coringa');
      case 'compadre': {
        const [modelo, muda] = escolhidas as [Carta, Carta];
        const nova = carta(modelo.numero, muda.naipe, muda.marca);
        this.mudarNaMao(muda, nova);
        return `${nomeCarta(muda)} virou ${nomeCarta(nova)}.`;
      }
      case 'casamenteira': {
        const [fica, sai] = escolhidas as [Carta, Carta];
        const nova = carta(fica.numero, sai.naipe, fica.marca);
        this.mudarNaMao(fica, nova);
        this.apartar([sai]);
        return `${nomeCarta(fica)} virou ${nomeCarta(nova)}; ${nomeCarta(sai)} sai do baralho.`;
      }
      case 'aparte':
        this.apartar(escolhidas);
        return `${escolhidas.map(nomeCarta).join(' e ')} ${escolhidas.length > 1 ? 'saem' : 'sai'} do baralho.`;
      case 'boiada': {
        const naipe = escolhidas[0]!.naipe;
        const novas = [0, 1, 2].map(() => carta(this.sortear(NUMEROS), naipe));
        this.baralho.push(...novas);
        return `Entraram no baralho: ${novas.map(nomeCarta).join(', ')}.`;
      }
      case 'guasqueiro': {
        const [modelo, recebe] = escolhidas as [Carta, Carta];
        this.mudarNaMao(recebe, carta(recebe.numero, recebe.naipe, modelo.marca));
        return `${nomeCarta(recebe)}: marca ${modelo.marca}.`;
      }
      case 'caa_yari': {
        const [de, para] = escolhidas.map((c) => c.naipe) as [Naipe, Naipe];
        const alvos = this.sortearDiferentes(this.posicoesNoBaralho((c) => c.naipe === de), CARTAS_DA_CAA_YARI);
        this.mudarNoBaralho(alvos, (c) => carta(c.numero, para, c.marca));
        return `${alvos.length} carta${alvos.length > 1 ? 's' : ''} de ${de} ${alvos.length > 1 ? 'viraram' : 'virou'} ${para}.`;
      }
      case 'angoera': {
        const [de, para] = escolhidas as [Carta, Carta];
        const alvos = this.posicoesNoBaralho((c) => c.numero === de.numero);
        this.mudarNoBaralho(alvos, (c) => carta(para.numero, c.naipe, c.marca));
        this.pila -= Math.floor(this.pila / 2);
        return `${alvos.length} carta${alvos.length > 1 ? 's mudaram' : ' mudou'} de número. Metade do pila sumiu.`;
      }
      case 'ao_ao': {
        const numero = escolhidas[0]!.numero;
        const mortas = this.baralho.filter((c) => c.numero === numero);
        this.apartar(mortas);
        return `${mortas.length} carta${mortas.length > 1 ? 's sumiram' : ' sumiu'} do baralho.`;
      }
      case 'benzedeira': {
        const alvo = this.benzeduraMaisAlta;
        this.niveis[alvo] = (this.niveis[alvo] ?? 1) + 1;
        return `Benzedura de ${alvo} subiu para o nível ${this.niveis[alvo]}.`;
      }
      case 'contrabandista': {
        const ganho = Math.min(20, this.pila);
        this.pila += ganho;
        return `+${ganho} pila.`;
      }
      case 'tropeiro': {
        const ganho = Math.min(20, this.amuletos.reduce((s, _a, k) => s + this.precoVenda(k), 0));
        this.pila += ganho;
        return `+${ganho} pila.`;
      }
      case 'contador': {
        const novos: IdCauso[] = [];
        for (const novo of this.sortearDiferentes(IDS_CAUSOS, 2)) {
          if (this.causos.length >= this.maxCausos) break;
          this.causos.push(novo);
          novos.push(novo);
        }
        return novos.length ? `Ganhou ${novos.map((n) => CAUSOS[n].nome).join(' e ')}.` : 'Sem vaga para causos.';
      }
      case 'andarilho': {
        const excluir = new Set<IdAmuleto>(this.amuletos.map((a) => a.id));
        const novo = this.sortearAmuleto(excluir, 'incomum');
        if (!novo) return 'Nada na estrada.';
        this.amuletos.push({ id: novo });
        return `Achou ${AMULETOS[novo].nome}.`;
      }
      case 'bombeiro': {
        const m = this._mesa!.maoAtual!;
        const dele = [...m.cartasNaMao(1)];
        if (!dele.length) return 'Ele não tem mais cartas.';
        this.espiada = { mao: m, cartas: dele };
        return `Ele tem ${dele.map(nomeCarta).join(', ')}.`;
      }
      case 'carreira':
      case 'romaria': {
        const m = this._mesa!.maoAtual!;
        if (this.efeitosDaMao?.mao !== m) this.efeitosDaMao = { mao: m, carreira: 0, romaria: 0 };
        this.efeitosDaMao[id]++;
        return id === 'carreira' ? 'Lastro em dobro nesta mão.' : 'Gana ×1,5 nesta mão.';
      }
      case 'corpo_seco': {
        const c = escolhidas[0]!;
        const nova = carta(1, 'espadas', c.marca);
        this.mudarNaMao(c, nova);
        const morta = this.destruirAoAcaso([nova]);
        return `${nomeCarta(c)} virou espadão${morta ? `; ${nomeCarta(morta)} sumiu do baralho` : ''}.`;
      }
      case 'boiuna': {
        const [some, copia] = escolhidas as [Carta, Carta];
        this.tirarDoBaralho(some);
        this.baralho.push(carta(copia.numero, copia.naipe, copia.marca), carta(copia.numero, copia.naipe, copia.marca));
        return `${nomeCarta(some)} sumiu; mais 2 ${nomeCarta(copia)}.`;
      }
      case 'caipora': {
        const alvo = this.amuletos.at(-1)!;
        alvo.acabamento = this.sortear(['prateado', 'dourado', 'encantado'] as const);
        const [morto] = this.amuletos.splice(0, 1);
        return `${AMULETOS[alvo.id].nome} ficou ${NOME_ACABAMENTO[alvo.acabamento].toLowerCase()}; ${AMULETOS[morto!.id].nome} sumiu.`;
      }
      case 'curupira': {
        const modelo = escolhidas[0]!;
        for (const c of mao.filter((c) => c !== modelo)) this.mudarNaMao(c, carta(modelo.numero, modelo.naipe, modelo.marca));
        this.pila = 0;
        return `Três ${nomeCarta(modelo)}. O pila sumiu.`;
      }
      case 'pisadeira': {
        const alvo = this.sortear(this.amuletos.filter((a) => a.acabamento !== 'assombrado'));
        alvo.acabamento = 'assombrado';
        this.matesPerdidos++;
        return `${AMULETOS[alvo.id].nome} ficou assombrado; -1 mate por mesa.`;
      }
      case 'anhanga':
        for (const b of BENZEDURAS) this.niveis[b] = (this.niveis[b] ?? 1) + 1;
        return 'As 5 benzeduras subiram 1 nível.';
    }
  }

  /** Cartas do adversário espiadas pelo Causo do Bombeiro nesta mão. */
  cartasEspiadas(mao: LeituraDaMao): readonly Carta[] {
    return this.espiada?.mao === mao ? this.espiada.cartas : [];
  }

  precoVenda(i: number): number {
    const a = this.amuletos[i];
    return a ? Math.floor((AMULETOS[a.id].preco + (a.acabamento ? PRECO_ACABAMENTO[a.acabamento] : 0)) / 2) : 0;
  }

  /** Dá para vender o amuleto `i`? Não se ele abre vagas que você está usando (Arca do Tropeiro, Mala de Garupa). */
  podeVender(i: number): boolean {
    const a = this.amuletos[i];
    if (this.fase !== 'bolicho' || !a) return false;
    const def = definicao(a.id);
    if (def.vagasAmuletos && this.vagasUsadas - (a.acabamento === 'assombrado' ? 0 : 1) > this.maxAmuletos - def.vagasAmuletos) return false;
    if (def.vagasCausos && this.causos.length > this.maxCausos - def.vagasCausos) return false;
    return true;
  }

  vender(i: number): void {
    if (!this.podeVender(i)) throw new Error('Não dá para vender isso.');
    this.pila += this.precoVenda(i);
    this.anotar(`vendeu ${AMULETOS[this.amuletos[i]!.id].nome} por ${this.precoVenda(i)}`);
    this.amuletos.splice(i, 1);
  }

  podeVenderCauso(i: number): boolean {
    return this.fase === 'bolicho' && !!this.causos[i];
  }

  venderCauso(i: number): void {
    if (!this.podeVenderCauso(i)) throw new Error('Não dá para vender isso.');
    const [id] = this.causos.splice(i, 1) as [IdCauso];
    this.pila += precoVendaCauso(id);
    this.anotar(`vendeu ${CAUSOS[id].nome} por ${precoVendaCauso(id)}`);
  }

  /** Dá para jogar fora o causo `i`? Só na mesa, com a mão em andamento (no Bolicho ele se vende). */
  podeDescartarCauso(i: number): boolean {
    const mao = this._mesa?.maoAtual;
    return this.fase === 'mesa' && !!mao && !mao.terminada && !!this.causos[i];
  }

  /** Joga fora o causo `i` sem usar e sem ganhar nada, para abrir a vaga. Devolve o que aconteceu. */
  descartarCauso(i: number): string {
    if (!this.podeDescartarCauso(i)) throw new Error('Não dá para descartar este causo agora.');
    const [id] = this.causos.splice(i, 1) as [IdCauso];
    this.anotar(`descartou ${CAUSOS[id].nome}`);
    return `Descartou: ${CAUSOS[id].nome}.`;
  }

  /** Muda a ordem dos amuletos (a ordem importa: são aplicados da esquerda para a direita). */
  moverAmuleto(de: number, para: number): void {
    if (!this.amuletos[de] || para < 0 || para >= this.amuletos.length) return;
    const [a] = this.amuletos.splice(de, 1);
    this.amuletos.splice(para, 0, a!);
  }

  /** Depois desta visita há outra? Antes do último Patrão não há o que trancar. */
  get podeTrancar(): boolean {
    return this.fase === 'bolicho' && !(this.pago === TOTAL_PAGOS && this.mesaIndice === TIPOS_MESA.length - 2);
  }

  /** Marca ou desmarca a tranca. Só vale (e só custa) ao sentar à mesa ou pular. */
  alternarTranca(): void {
    if (!this.podeTrancar || this.malaAberta) throw new Error('Não dá para trancar o Bolicho agora.');
    this.trancado = !this.trancado;
  }

  /** A mercadoria trancada volta como estava: comprado continua vendido, com os mesmos preços. */
  private reabrirGuardada(): void {
    const { oferta, benfeitoria } = this.guardada!;
    this.guardada = null;
    // Amuleto que veio por outro caminho (mala, prenda) não se compra de novo.
    for (const item of oferta) if (item.tipo === 'amuleto' && this.amuletos.some((a) => a.id === item.id)) item.vendido = true;
    this.oferta = oferta;
    this.benfeitoriaAVenda = benfeitoria;
  }

  trocarMercadoria(): void {
    if (this.fase !== 'bolicho' || this.pila < this.custoTroca || this.malaAberta) {
      throw new Error('Pila insuficiente.');
    }
    this.pila -= this.custoTroca;
    this.trocasNoBolicho++;
    this.trancado = false;
    this.gerarOferta();
    this.registrarBolicho(true);
  }

  /** Sai do Bolicho e vai para a próxima mesa. */
  seguir(): void {
    if (this.fase !== 'bolicho') throw new Error('Não está no Bolicho.');
    this.malaAberta = null;
    this.mesaIndice++;
    if (this.mesaIndice >= TIPOS_MESA.length) {
      this.mesaIndice = 0;
      this.pago++;
    }
    if (this.pago === PAGO_DO_NEMESIS && this.mesaIndice === 0 && this.pessoas === 1 && !this.nemesis) {
      this.nemesis = { id: escolherNemesis(this), pago: PAGO_DO_NEMESIS };
    }
    // A mercadoria fica guardada: até sentar à mesa (ou pular), dá para voltar ao Bolicho.
    this.fase = 'mesa';
  }

  /** Saiu do Bolicho e ainda não sentou à mesa nem pulou: pode voltar lá. */
  get podeVoltarAoBolicho(): boolean {
    return this.fase === 'mesa' && !this._mesa && this.oferta.length > 0;
  }

  /** Volta ao Bolicho com a mesma mercadoria, os mesmos preços e as trocas já feitas. */
  voltarAoBolicho(): void {
    if (!this.podeVoltarAoBolicho) throw new Error('Não dá para voltar ao Bolicho agora.');
    if (this.mesaIndice === 0) {
      this.pago--;
      this.mesaIndice = TIPOS_MESA.length - 1;
    } else this.mesaIndice--;
    this.fase = 'bolicho';
    this.anotar('voltou ao Bolicho');
  }

  /** Fecha o Bolicho de vez (sentou à mesa ou pulou). */
  private fecharBolicho(): void {
    if (this.trancado && this.oferta.length) {
      this.guardada = { oferta: this.oferta, benfeitoria: this.benfeitoriaAVenda };
      this.trancaDevida += PRECO_TRANCA;
      this.trancado = false;
      this.anotar(`trancou o Bolicho por ${PRECO_TRANCA}`);
    }
    this.oferta = [];
    this.benfeitoriaAVenda = null;
  }

  // ---------- Salvar ----------

  paraDados(): DadosCorrida {
    return structuredClone({
      versao: 1 as const,
      pago: this.pago,
      mesaIndice: this.mesaIndice,
      pila: this.pila,
      amuletos: this.amuletos,
      niveis: this.niveis,
      baralho: this.baralho,
      fase: this.fase,
      oferta: this.oferta,
      trocasNoBolicho: this.trocasNoBolicho,
      ultimaRecompensa: this.ultimaRecompensa,
      gloriaTotal: this.gloriaTotal,
      mesasVencidas: this.mesasVencidas,
      chefes: this.chefes,
      causos: this.causos,
      malaAberta: this.malaAberta,
      prendas: this.prendas,
      vitoriasPorCanto: this.vitoriasPorCanto,
      diario: this.diario,
      carneacoes: this.carneacoes,
      benfeitorias: this.benfeitorias,
      benfeitoriaAVenda: this.benfeitoriaAVenda,
      matesPerdidos: this.matesPerdidos,
      baralhoDeSaida: this.baralhoDeSaida,
      pessoas: this.pessoas,
      geada: this.geada,
      trancados: [...this.trancados],
      estreias: this.estreias,
      estreados: this.estreados,
      vazasMiudas: this.vazasMiudas,
      trucosRecentes: this.trucosRecentes,
      trancado: this.trancado,
      guardada: this.guardada,
      trancaDevida: this.trancaDevida,
      nemesis: this.nemesis,
      ...(this.comContaNova ? { contaNova: true } : {}),
      ...(this.comDoisMontes ? { doisMontes: true } : {}),
    });
  }

  static deDados(d: DadosCorrida, aleatorio: Aleatorio = Math.random): Corrida {
    if (d.versao !== 1) throw new Error('Versão de save desconhecida.');
    // Montar a corrida sorteia os chefes, que o save substitui: não gasta o sorteio de quem continua.
    const c = new Corrida(Math.random, d.baralhoDeSaida && d.baralhoDeSaida in BARALHOS ? d.baralhoDeSaida : 'normal', {
      geada: d.geada,
      trancados: d.trancados?.filter((id) => id in AMULETOS),
      estreias: d.estreias?.filter((id) => id in AMULETOS),
      contaNova: d.contaNova === true,
      doisMontes: d.doisMontes === true,
    });
    c.aleatorio = aleatorio;
    const dados = structuredClone(d);
    c.pago = dados.pago;
    c.mesaIndice = dados.mesaIndice;
    c.pila = dados.pila;
    c.amuletos = dados.amuletos.filter((a) => a.id in AMULETOS);
    c.niveis = niveisAtuais(dados.niveis);
    c.baralho = dados.baralho;
    c.fase = dados.fase;
    c.oferta = dados.oferta.map(atualizarItem).filter((i): i is ItemBolicho => !!i);
    c.trocasNoBolicho = dados.trocasNoBolicho;
    c.ultimaRecompensa = dados.ultimaRecompensa;
    c.gloriaTotal = dados.gloriaTotal;
    c.mesasVencidas = dados.mesasVencidas;
    if (dados.chefes?.length === TOTAL_PAGOS && dados.chefes.every((id) => id in CHEFES)) c.chefes = dados.chefes;
    c.causos = (dados.causos ?? []).map((id) => CAUSO_RENOMEADO[id] ?? id).filter((id) => id in CAUSOS);
    if (dados.malaAberta) {
      const opcoes = dados.malaAberta.opcoes.map(atualizarItem).filter((e): e is EscolhaMala => !!e);
      c.malaAberta = opcoes.length ? { ...dados.malaAberta, opcoes } : null;
    } else c.malaAberta = null;
    c.prendas = (dados.prendas ?? []).map((p) => (p.tipo === 'benzedura' ? { ...p, alvo: benzeduraDe(p.alvo)! } : p));
    c.vitoriasPorCanto = dados.vitoriasPorCanto ?? {};
    c.estreados = dados.estreados ?? [];
    c.vazasMiudas = dados.vazasMiudas ?? 0;
    c.trucosRecentes = dados.trucosRecentes ?? [];
    c.trancado = dados.trancado ?? false;
    c.guardada = dados.guardada
      ? { ...dados.guardada, oferta: dados.guardada.oferta.map(atualizarItem).filter((i): i is ItemBolicho => !!i) }
      : null;
    if (c.guardada?.benfeitoria && !(c.guardada.benfeitoria.id in BENFEITORIAS)) c.guardada.benfeitoria = null;
    c.trancaDevida = dados.trancaDevida ?? 0;
    c.nemesis = dados.nemesis && dados.nemesis.id in CHEFES ? dados.nemesis : null;
    c.diario = dados.diario ?? { mesas: [], acoes: [] };
    c.carneacoes = dados.carneacoes ?? 0;
    c.benfeitorias = (dados.benfeitorias ?? []).filter((id) => id in BENFEITORIAS);
    c.matesPerdidos = dados.matesPerdidos ?? 0;
    c.pessoas = dados.pessoas ?? (dados.emDupla ? 2 : 1);
    c.benfeitoriaAVenda = dados.benfeitoriaAVenda && dados.benfeitoriaAVenda.id in BENFEITORIAS ? dados.benfeitoriaAVenda : null;
    // Save de antes das benfeitorias, parado no Bolicho: oferece uma agora.
    if (dados.benfeitoriaAVenda === undefined && c.fase === 'bolicho') {
      const livres = benfeitoriasDisponiveis(c.benfeitorias);
      if (livres.length) c.benfeitoriaAVenda = { id: c.sortear(livres), preco: PRECO_BENFEITORIA };
    }
    return c;
  }
}
