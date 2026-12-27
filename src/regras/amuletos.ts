import { type Aleatorio, type Carta, type Naipe, NAIPES, compararCartas, criarBaralho, ehManilha, forca, lastro, mesmaCarta, nomeCarta } from './cartas';
import type { OpcoesEnvido } from './envido';
import {
  GLORIA_POR_TENTO,
  type PassoPontuacao,
  type ResumoGloria,
  cartasGuardadas,
  envidoVencido,
  florVencida,
  NOME_PAGOU_PARA_VER,
  NOME_TRINCA,
} from './gloria';
import type { Canto, LeituraDaMao, MotivoPontos } from './mao';
import type { AjusteDaMao, ContextoDistribuicao, ContextoPontuacao } from './mesa';
import { type EventoDupla, VistaDaDupla } from './mao-dupla';

/**
 * Comum: efeito simples, para qualquer baralho. Incomum: efeito com condição ou ajuste pequeno de regra.
 * Raro: multiplicadores com condição e amuletos que crescem. Épico: muito forte, mas só para uma build.
 * Lendário: quebra uma regra do jogo (só um por corrida).
 */
export type Raridade = 'comum' | 'incomum' | 'raro' | 'epico' | 'lendario';
export const RARIDADES: readonly Raridade[] = ['comum', 'incomum', 'raro', 'epico', 'lendario'];

/**
 * Estilo de jogo a que o amuleto pertence. O Bolicho prefere oferecer amuletos
 * do mesmo estilo dos que você já tem, para as peças de uma build aparecerem juntas.
 */
export type Estilo =
  | 'envido'
  | 'flor'
  | 'truco'
  | 'naipe'
  | 'miudeza'
  | 'manilha'
  | 'figuras'
  | 'parda'
  | 'pila'
  | 'marca'
  | 'baralho';

/** Um amuleto que o jogador carrega. Dados simples, para poder salvar a corrida. */
export interface AmuletoNaCorrida {
  id: IdAmuleto;
  /** Estado acumulado (ex.: Gana ganha pelo Galo de Briga). */
  estado?: number;
  /** Acabamento (Prateado, Dourado, Encantado, Assombrado), como as edições dos coringas. */
  acabamento?: Acabamento;
}

/** Acabamentos de amuleto: um enfeite raro que soma ao efeito do amuleto. */
export type Acabamento = 'prateado' | 'dourado' | 'encantado' | 'assombrado';
export const ACABAMENTOS: readonly Acabamento[] = ['prateado', 'dourado', 'encantado', 'assombrado'];
export const NOME_ACABAMENTO: Record<Acabamento, string> = {
  prateado: 'Prateado',
  dourado: 'Dourado',
  encantado: 'Encantado',
  assombrado: 'Assombrado',
};
export const DESCRICAO_ACABAMENTO: Record<Acabamento, string> = {
  prateado: '+30 de Lastro em toda mão.',
  dourado: '+2 de Gana em toda mão.',
  encantado: 'Gana ×1,5 em toda mão.',
  assombrado: 'Não ocupa vaga de amuleto.',
};
/** Chance de um amuleto do Bolicho vir com cada acabamento. */
export const CHANCE_ACABAMENTO: Record<Acabamento, number> = { prateado: 0.08, dourado: 0.05, encantado: 0.01, assombrado: 0.005 };
/** Quanto o acabamento soma ao preço do amuleto. */
export const PRECO_ACABAMENTO: Record<Acabamento, number> = { prateado: 2, dourado: 3, encantado: 5, assombrado: 5 };
export const LASTRO_PRATEADO = 30;
export const GANA_DOURADO = 2;
export const MULT_ENCANTADO = 1.5;

/** Aplica o acabamento de um amuleto sobre a pontuação. Devolve o texto do efeito, ou null. */
function aplicarAcabamento(p: PontuacaoEmAndamento, a: AmuletoNaCorrida): string | null {
  switch (a.acabamento) {
    case 'prateado':
      p.lastro += LASTRO_PRATEADO;
      return `+${LASTRO_PRATEADO} Lastro`;
    case 'dourado':
      p.gana += GANA_DOURADO;
      return `+${GANA_DOURADO} Gana`;
    case 'encantado':
      p.gana *= MULT_ENCANTADO;
      return `Gana ×${String(MULT_ENCANTADO).replace('.', ',')}`;
    default:
      return null;
  }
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
  /** Pila do jogador agora. */
  pila?: number;
  /** Baralho do jogador. */
  baralho?: readonly Carta[];
  /** Conta nova da Glória, em teste (só a corrida sozinho). */
  contaNova?: boolean;
}

/** Como terminou uma mesa vencida (amuletos que pagam ou crescem no fim da mesa). */
export interface InfoMesaVencida {
  tentosAdversario: number;
  matesSobrando: number;
  matesPorMesa: number;
  /** Que chefe foi vencido, se a mesa era de um. */
  chefe?: 'patrao' | 'assombracao' | null;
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
  /** Ajusta os tentos que o adversário leva da mão. Recebe as mãos já fechadas da mesa. */
  tentosAdversario?: (mao: LeituraDaMao, tentos: number, anteriores: readonly LeituraDaMao[]) => number;
  /** Regras de envido e flor que o amuleto dá ao jogador. */
  envido?: OpcoesEnvido;
  /** O adversário não pode subir o truco (retruco e vale quatro). */
  adversarioNaoSobe?: boolean;
  /** Pila ganho ao fim de cada mão. */
  pilaPorMao?: (mao: LeituraDaMao) => number;
  /** O adversário fica mais medroso para aceitar o seu truco. */
  adversarioMedroso?: boolean;
  estilos?: Estilo[];
  /** Só as suas cartas: se devolver true, a sua carta vence a dele no truco. */
  vantagem?: (minha: Carta, dele: Carta) => boolean;
  /** Sete Irmãos: os seus 7 de copas e de paus ficam logo acima do 3 e abaixo das manilhas. */
  seteIrmaos?: boolean;
  /** Cola de Sapateiro: a sua carta empata, em vez de perder, com a que está um degrau acima. */
  cola?: boolean;
  /** Teto dos juros (padrão 5). */
  tetoJuros?: number;
  /** Pila a mais ao vencer uma mesa. */
  pilaPorMesa?: (info: InfoMesaVencida, eu: AmuletoNaCorrida) => number;
  /** Juros: 1 pila a cada tantos guardados (padrão 5). */
  jurosACada?: number;
  causoPorMesa?: boolean;
  benzeduraPorChefe?: boolean;
  /** Vagas a mais de causos e de benzeduras no Bolicho (uma de cada). */
  vitrine?: boolean;
  /** Chamado ao vencer uma mesa (amuletos que crescem). */
  aoVencerMesa?: (eu: AmuletoNaCorrida, info: InfoMesaVencida) => void;
  /** Todo pila ganho nas mesas vem em dobro. */
  dobraPila?: boolean;
  vagasAmuletos?: number;
  vagasCausos?: number;
  precoBenzedura?: number;
  /** Desconto nos amuletos do Bolicho. */
  descontoAmuletos?: number;
  /** Uma troca de 1 carta por mão sem gastar mate. */
  trocaGratis?: boolean;
  /** Cartas por mate. */
  cartasPorTroca?: number;
  /** As cartas que entram no mate vêm do naipe mais comum entre as que ficam na mão. */
  mateDoNaipe?: boolean;
  /** Vaza parda é sua. */
  pardaSua?: boolean;
  adversarioSemEnvido?: boolean;
  envidoQualquerVaza?: boolean;
  /** O adversário joga primeiro em toda vaza. */
  adversarioPrimeiro?: boolean;
  /** Mostra os pontos de envido do adversário. */
  revelaEnvido?: boolean;
  /** O adversário compra do seu baralho e você do baralho padrão. */
  trocaBaralhos?: boolean;
  /** Tentos a mais que o adversário precisa para fechar a mesa. */
  alvoExtra?: number;
  /** Toda benzedura vale o nível da mais alta. */
  benzeduraMaxima?: boolean;
  /** Pito do Saci. */
  saci?: boolean;
  /** Mates que voltam ao fim da mão, sem passar do total da mesa (Cuia Cheia). */
  matesDaMao?: (mao: LeituraDaMao) => number;
  /** Truco corrido vale o canto recusado, não o anterior. */
  trucoCorridoCheio?: boolean;
  /** Regra que ainda não existe na mesa em dupla e trio: lá o Bolicho não oferece. */
  soSozinho?: boolean;
  adversarioAbreFraco?: boolean;
  adversarioSemTruco?: boolean;
  sempreComAPalavra?: boolean;
  guardaCarta?: boolean;
  salvaMesa?: boolean;
  anulaChefe?: boolean;
  /** Mexe nas cartas ao dar cada mão, depois do chefe. */
  aoDarCartas?: (ctx: ContextoDistribuicao, sorteio: Aleatorio) => AjusteDaMao | void;
  /** Como mostrar o estado acumulado na ficha (padrão "+N"). */
  mostrarEstado?: (estado: number) => string;
}

const TRUCOS: Canto[] = ['truco', 'retruco', 'vale_quatro'];
const ENVIDOS: Canto[] = ['envido', 'real_envido', 'falta_envido'];
const MOTIVOS_TRUCO: MotivoPontos[] = ['truco', 'truco_nao_querido', 'baralho'];
const NAO_QUERO: MotivoPontos[] = ['truco_nao_querido', 'envido_nao_querido', 'contraflor_nao_querida'];

/** Cartas do jogador que venceram vazas nesta mão. */
function cartasVencedoras(mao: LeituraDaMao): Carta[] {
  return mao.vazas.filter((v) => v.vencedor === 0 && v.cartas[0]).map((v) => v.cartas[0]!);
}

/** Cartas que o jogador jogou nesta mão, vencendo a vaza ou não. */
function cartasJogadas(mao: LeituraDaMao): Carta[] {
  return mao.vazas.filter((v) => v.cartas[0]).map((v) => v.cartas[0]!);
}

export const miuda = (c: Carta) => c.numero >= 4 && c.numero <= 6;
export const figura = (c: Carta) => c.numero >= 10;

/** O adversário correu: não quis o seu truco ou foi ao baralho. */
function adversarioCorreu(mao: LeituraDaMao): boolean {
  return mao.eventos.some(
    (e) =>
      (e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco_nao_querido') ||
      (e.tipo === 'foi_ao_baralho' && e.jogador === 1),
  );
}

/** Vazas que empataram pela força das cartas (mesmo que alguma regra tenha dado a parda a alguém). */
function vazasPardas(mao: LeituraDaMao): number {
  return mao.vazas.filter((v) => v.parda ?? (v.cartas[0] && v.cartas[1] && compararCartas(v.cartas[0], v.cartas[1]) === 0)).length;
}

function naipeMaisComum(baralho: readonly Carta[]): Naipe {
  let melhor: Naipe = 'espadas';
  let n = -1;
  for (const naipe of NAIPES) {
    const k = baralho.filter((c) => c.naipe === naipe).length;
    if (k > n) {
      melhor = naipe;
      n = k;
    }
  }
  return melhor;
}

const BARALHO_PADRAO = criarBaralho();
type Comparar = (minha: Carta, dele: Carta) => number;
/** A carta mais forte da mão do adversário: a que ganha de mais cartas do jogador. */
function maisForteDele(cs: readonly Carta[], comparar: Comparar = compararCartas): number {
  const n = cs.map((c) => BARALHO_PADRAO.filter((x) => comparar(x, c) < 0).length);
  return n.indexOf(Math.max(...n));
}
/** A carta mais fraca da mão do jogador: a que ganha de menos cartas. */
function minhaMaisFraca(cs: readonly Carta[], comparar: Comparar = compararCartas): number {
  const n = cs.map((c) => BARALHO_PADRAO.filter((x) => comparar(c, x) > 0).length);
  return n.indexOf(Math.min(...n));
}

const arred = (x: number) => Math.round(x * 100) / 100;

function cantosDoJogador(mao: LeituraDaMao): Canto[] {
  return mao.cantosVencidos.filter((c) => c.jogador === 0).map((c) => c.canto);
}

/** Venceu o envido, querido ou não, mesmo com um envido de 0 pontos. */
const venceuEnvido = (mao: LeituraDaMao) => cantosDoJogador(mao).some((c) => ENVIDOS.includes(c));

/** O adversário não quis o seu truco (no retruco e no vale quatro também). Ir ao baralho não conta. */
const correuDoTruco = (mao: LeituraDaMao) => mao.eventos.some((e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco_nao_querido');

/** Você cantou o truco antes de jogar a sua primeira carta (em dupla, vale o seu canto e a sua carta). */
function trucoNoEscuro(mao: LeituraDaMao): boolean {
  const eu = mao instanceof VistaDaDupla ? mao.assento : null;
  for (const e of mao.eventos as readonly EventoDupla[]) {
    const meu = 'jogador' in e && (eu === null ? e.jogador === 0 : e.assento === eu);
    if (!meu) continue;
    if (e.tipo === 'jogou') return false;
    if (e.tipo === 'cantou' && e.canto === 'truco') return true;
  }
  return false;
}

/** O primeiro canto de envido da mão saiu depois da primeira vaza (só a Sanfona Encantada deixa). */
export function envidoTardio(mao: LeituraDaMao): boolean {
  let houveVaza = false;
  for (const e of mao.eventos) {
    if (e.tipo === 'vaza') houveVaza = true;
    else if (e.tipo === 'cantou' && ENVIDOS.includes(e.canto)) return houveVaza;
  }
  return false;
}

const numero = (x: number) => String(arred(x)).replace('.', ',');

/** Multiplica a Gana por `x` (1 = não fez nada). */
function multiplicar(p: PontuacaoEmAndamento, x: number): string | null {
  if (x === 1) return null;
  p.gana *= x;
  return `×${numero(x)} Gana`;
}
function somarGana(p: PontuacaoEmAndamento, x: number): string | null {
  if (!x) return null;
  p.gana += x;
  return `+${numero(x)} Gana`;
}
function somarLastro(p: PontuacaoEmAndamento, x: number): string | null {
  if (!x) return null;
  p.lastro += x;
  return `+${numero(x)} Lastro`;
}
/** Soma ao estado dos amuletos que crescem e devolve o total (já contando esta mão). */
const crescer = (eu: AmuletoNaCorrida, mais: number) => {
  if (mais) eu.estado = (eu.estado ?? 0) + mais;
  return eu.estado ?? 0;
};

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
  | 'sete_leguas'
  | 'bombacha_de_gala'
  | 'poncho_de_duas_caras'
  | 'cola_de_sapateiro'
  | 'sete_irmaos'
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
  | 'peonada'
  | 'chiripa'
  | 'brinco_de_prenda'
  | 'bombacha_remendada'
  | 'tirador'
  | 'lampiao'
  | 'ultimo_trago'
  | 'cevadeira'
  | 'erva_de_barbaqua'
  | 'porongo'
  | 'bota_de_garrao'
  | 'pingo_manso'
  | 'arreio_de_prata'
  | 'medalhinha'
  | 'copo_de_canha'
  | 'rapadura'
  | 'facao_de_lida'
  | 'lenco_branco'
  | 'carretilha'
  | 'bolsa_de_couro'
  | 'prego_torto'
  | 'viola_de_dez_cordas'
  | 'candeeiro'
  | 'coxonilho'
  | 'muda_de_flor'
  | 'arapuca'
  | 'trovao_de_agosto'
  | 'cabresto'
  | 'polaina'
  | 'bandeira_do_divino'
  | 'pente_de_chifre'
  | 'corte_pequena'
  | 'sino_de_capela'
  | 'carreta_de_boi'
  | 'mala_de_garupa'
  | 'gaveta_do_bolicheiro'
  | 'terco_da_vo'
  | 'bruaca'
  | 'rede_de_pesca'
  | 'ferradura_nova'
  | 'chimarrao_de_roda'
  | 'ultimo_folego'
  | 'faixa_de_campeao'
  | 'cavalo_crioulo'
  | 'galpao_cheio'
  | 'brasao_da_estancia'
  | 'cordeona_velha'
  | 'estrela_dalva'
  | 'mandinga'
  | 'facao_de_prata'
  | 'pedra_de_amolar'
  | 'santo_antonio'
  | 'bau_da_estancia'
  | 'prata_da_casa'
  | 'tropa_grande'
  | 'payada_de_contraponto'
  | 'sanfona_encantada'
  | 'flor_do_pampa'
  | 'bandeira_farroupilha'
  | 'lanca_de_lanceiro'
  | 'chapeu_tapeado'
  | 'lobisomem_manso'
  | 'corte_real'
  | 'espelho_da_teiniagua'
  | 'ferraria_completa'
  | 'pago_prometido'
  | 'rancho_de_barro'
  | 'carreta_fantasma'
  | 'pito_do_saci'
  | 'vela_do_negrinho'
  | 'salamanca_do_jarau'
  | 'mae_do_ouro'
  | 'troca_de_baralhos'
  | 'pala_invisivel'
  | 'tento_de_ouro'
  | 'benzedeira_de_mao_cheia'
  | 'porteira_aberta'
  | 'arca_do_tropeiro'
  | 'trova_de_desafio'
  | 'caderneta_de_versos'
  | 'cuia_cheia'
  | 'laco_de_tentos'
  | 'canteiro_da_vo'
  | 'flor_prensada'
  | 'ramo_de_arruda'
  | 'flor_grauda'
  | 'truco_no_escuro'
  | 'conversa_mole'
  | 'mascara_de_couro'
  | 'guampa_lavrada'
  | 'surrao_de_couro'
  | 'funda_de_couro'
  | 'formigueiro'
  | 'piquete'
  | 'cria_guaxa'
  | 'saideira'
  | 'caixa_de_marimbondo'
  | 'sinuelo'
  | 'bocal'
  | 'fio_do_bigode'
  | 'carta_na_manga'
  | 'leitao_de_barro'
  | 'breve_de_sao_bento'
  | 'fieira_de_dentes'
  | 'cruz_missioneira'
  | 'brasa_do_boitata'
  | 'veu_da_noiva'
  | 'convite_do_baile'
  | 'frete_do_tropeiro'
  | 'gado_de_cria'
  | 'tesouro_enterrado'
  | 'moeda_de_prata'
  | 'erveira'
  | 'cofre_de_barro'
  | 'chaleira_de_ferro'
  | 'causo_de_galpao'
  | 'benzedeira_andarilha'
  | 'vitrine_de_feira';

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
      const n = mao.cantosVencidos.filter((c) => c.jogador === 0 && c.querido && TRUCOS.includes(c.canto)).length;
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
    descricao: 'Na primeira mão de cada mesa, Gana ×1,5.',
    raridade: 'incomum',
    preco: 7,
    pontuar: (p, { indiceMao }) => {
      if (indiceMao !== 0) return null;
      p.gana *= 1.5;
      return '×1,5 Gana';
    },
  },
  galo_de_briga: {
    nome: 'Galo de Briga',
    descricao: 'Cada retruco ou vale quatro que você vence dá +1 Gana permanente a este amuleto.',
    raridade: 'raro',
    preco: 9,
    estilos: ['truco'],
    pontuar: (p, { mao }, eu) => {
      const novos = cantosDoJogador(mao).filter((c) => c === 'retruco' || c === 'vale_quatro').length;
      eu.estado = (eu.estado ?? 0) + novos;
      if (!eu.estado) return null;
      p.gana += eu.estado;
      return `+${eu.estado} Gana`;
    },
  },
  chapeu_de_aba_larga: {
    nome: 'Chapéu de Aba Larga',
    descricao:
      'Quando o adversário corre do seu truco, vale o canto que ele recusou, e não o anterior (correr do vale quatro conta vale quatro vencido). E +1 Gana.',
    raridade: 'raro',
    preco: 9,
    estilos: ['truco'],
    trucoCorridoCheio: true,
    pontuar: (p, { mao }) => {
      if (!mao.cantosVencidos.some((c) => c.jogador === 0 && c.corrido && TRUCOS.includes(c.canto))) return null;
      p.gana += 1;
      return '+1 Gana';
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
    raridade: 'epico',
    preco: 12,
    estilos: ['manilha'],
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
  sete_leguas: {
    nome: 'Sete-Léguas',
    descricao: 'No seu envido, o 7 conta como qualquer naipe. Não vale para a flor.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['envido'],
    envido: { seteCoringa: true },
  },
  bombacha_de_gala: {
    nome: 'Bombacha de Gala',
    descricao: 'No seu envido, sota, cavalo e rei valem 5. A flor não muda.',
    raridade: 'comum',
    preco: 5,
    estilos: ['envido'],
    envido: { figurasValem: 5 },
  },
  poncho_de_duas_caras: {
    nome: 'Poncho de Duas Caras',
    descricao: 'Para a sua flor, espadas e paus são um naipe só, e copas e ouros também. O envido não muda.',
    raridade: 'epico',
    preco: 12,
    estilos: ['flor'],
    envido: { coresNaFlor: true },
  },
  cola_de_sapateiro: {
    nome: 'Cola de Sapateiro',
    descricao: 'No truco, a sua carta empata, em vez de perder, com a que está um degrau acima na lista de cartas.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['parda'],
    cola: true,
  },
  sete_irmaos: {
    nome: 'Sete Irmãos',
    descricao: 'Seus 7 de copas e de paus ficam logo acima do 3: vencem o 3 e tudo abaixo, e só perdem para as manilhas.',
    raridade: 'raro',
    preco: 8,
    estilos: ['manilha'],
    seteIrmaos: true,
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
    descricao: '4, 5 e 6 que vencem vaza dão 30 de Lastro (em vez de 4 a 6) e +1 Gana cada.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      const miudas = cartasVencedoras(mao).filter(miuda);
      if (!miudas.length) return null;
      const extra = miudas.reduce((s, c) => s + 30 - lastro(c), 0);
      p.lastro += extra;
      p.gana += miudas.length;
      return `+${extra} Lastro, +${miudas.length} Gana`;
    },
  },
  peonada: {
    nome: 'Peonada',
    descricao: 'Seus 4, 5 e 6 vencem a sota, o cavalo e o rei do adversário.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    vantagem: (minha, dele) => miuda(minha) && figura(dele),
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
  // ---------- Comuns ----------
  brinco_de_prenda: {
    nome: 'Brinco de Prenda',
    descricao: '+8 de Lastro por vaza que você vence.',
    raridade: 'comum',
    preco: 4,
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).length;
      if (!n) return null;
      p.lastro += 8 * n;
      return `+${8 * n} Lastro`;
    },
  },
  bombacha_remendada: {
    nome: 'Bombacha Remendada',
    descricao: '+15 de Lastro se você venceu a mão.',
    raridade: 'comum',
    preco: 3,
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0) return null;
      p.lastro += 15;
      return '+15 Lastro';
    },
  },
  tirador: {
    nome: 'Tirador',
    descricao: '+1 Gana quando você vence a primeira vaza.',
    raridade: 'comum',
    preco: 4,
    pontuar: (p, { mao }) => {
      if (mao.vazas[0]?.vencedor !== 0) return null;
      p.gana += 1;
      return '+1 Gana';
    },
  },
  lampiao: {
    nome: 'Lampião a Querosene',
    descricao: '+5 de Lastro por mate que ainda sobra.',
    raridade: 'comum',
    preco: 4,
    pontuar: (p, { matesRestantes }) => {
      if (!matesRestantes) return null;
      p.lastro += 5 * matesRestantes;
      return `+${5 * matesRestantes} Lastro`;
    },
  },
  ultimo_trago: {
    nome: 'Último Trago',
    descricao: '+25 de Lastro quando o adversário já tem 4 tentos ou mais.',
    raridade: 'comum',
    preco: 3,
    pontuar: (p, { tentosAdversario }) => {
      if ((tentosAdversario ?? 0) < 4) return null;
      p.lastro += 25;
      return '+25 Lastro';
    },
  },
  cevadeira: {
    nome: 'Cevadeira',
    descricao: 'Seu envido que o adversário não quis dá +15 de Lastro.',
    raridade: 'comum',
    preco: 3,
    estilos: ['envido'],
    pontuar: (p, { mao }) => {
      if (!mao.eventos.some((e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'envido_nao_querido')) return null;
      p.lastro += 15;
      return '+15 Lastro';
    },
  },
  erva_de_barbaqua: {
    nome: 'Erva de Barbaquá',
    descricao: 'Real envido vencido dá +25 de Lastro.',
    raridade: 'comum',
    preco: 4,
    estilos: ['envido'],
    pontuar: (p, { mao }) => {
      if (!cantosDoJogador(mao).includes('real_envido')) return null;
      p.lastro += 25;
      return '+25 Lastro';
    },
  },
  porongo: {
    nome: 'Porongo',
    descricao: '+20 de Lastro em toda mão em que você tem flor, cantada ou não.',
    raridade: 'comum',
    preco: 4,
    estilos: ['flor'],
    pontuar: (p, { mao }) => {
      if (!mao.temFlorDe(0)) return null;
      p.lastro += 20;
      return '+20 Lastro';
    },
  },
  bota_de_garrao: {
    nome: 'Bota de Garrão',
    descricao: '+1 Gana se foi você quem cantou o primeiro truco da mão.',
    raridade: 'comum',
    preco: 4,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      const primeiro = mao.eventos.find((e) => e.tipo === 'cantou' && e.canto === 'truco');
      if (!primeiro || primeiro.tipo !== 'cantou' || primeiro.jogador !== 0) return null;
      p.gana += 1;
      return '+1 Gana';
    },
  },
  pingo_manso: {
    nome: 'Pingo Manso',
    descricao: '+20 de Lastro quando você aceita o truco do adversário e vence a mão.',
    raridade: 'comum',
    preco: 4,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0) return null;
      const aceitou = mao.eventos.some(
        (e, i) => e.tipo === 'cantou' && e.jogador === 1 && TRUCOS.includes(e.canto) && mao.eventos[i + 1]?.tipo === 'quis',
      );
      if (!aceitou) return null;
      p.lastro += 20;
      return '+20 Lastro';
    },
  },
  arreio_de_prata: {
    nome: 'Arreio de Prata',
    descricao: '+10 de Lastro por carta de espadas que vence vaza.',
    raridade: 'comum',
    preco: 4,
    estilos: ['naipe'],
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).filter((c) => c.naipe === 'espadas').length;
      if (!n) return null;
      p.lastro += 10 * n;
      return `+${10 * n} Lastro`;
    },
  },
  medalhinha: {
    nome: 'Medalhinha',
    descricao: '+10 de Lastro por carta de ouros que vence vaza.',
    raridade: 'comum',
    preco: 4,
    estilos: ['naipe'],
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).filter((c) => c.naipe === 'ouros').length;
      if (!n) return null;
      p.lastro += 10 * n;
      return `+${10 * n} Lastro`;
    },
  },
  copo_de_canha: {
    nome: 'Copo de Canha',
    descricao: '+1 Gana se você jogou 2 ou mais cartas de copas.',
    raridade: 'comum',
    preco: 4,
    estilos: ['naipe'],
    pontuar: (p, { mao }) => {
      if (cartasJogadas(mao).filter((c) => c.naipe === 'copas').length < 2) return null;
      p.gana += 1;
      return '+1 Gana';
    },
  },
  rapadura: {
    nome: 'Rapadura',
    descricao: '+5 de Lastro por 4, 5 ou 6 que você jogou.',
    raridade: 'comum',
    preco: 3,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      const n = cartasJogadas(mao).filter(miuda).length;
      if (!n) return null;
      p.lastro += 5 * n;
      return `+${5 * n} Lastro`;
    },
  },
  facao_de_lida: {
    nome: 'Facão de Lida',
    descricao: '+6 de Lastro por sota, cavalo ou rei que você jogou.',
    raridade: 'comum',
    preco: 3,
    estilos: ['figuras'],
    pontuar: (p, { mao }) => {
      const n = cartasJogadas(mao).filter(figura).length;
      if (!n) return null;
      p.lastro += 6 * n;
      return `+${6 * n} Lastro`;
    },
  },
  lenco_branco: {
    nome: 'Lenço Branco',
    descricao: '+2 Gana quando há vaza parda e você vence a mão.',
    raridade: 'comum',
    preco: 4,
    estilos: ['parda'],
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0 || !vazasPardas(mao)) return null;
      p.gana += 2;
      return '+2 Gana';
    },
  },
  carretilha: {
    nome: 'Carretilha',
    descricao: 'Ganha 1 pila por mão que você vence sem ninguém cantar truco.',
    raridade: 'comum',
    preco: 3,
    estilos: ['pila'],
    pilaPorMao: (mao) =>
      mao.vencedor === 0 && !mao.eventos.some((e) => e.tipo === 'cantou' && TRUCOS.includes(e.canto)) ? 1 : 0,
  },
  bolsa_de_couro: {
    nome: 'Bolsa de Couro',
    descricao: 'O teto dos juros sobe de 5 para 7 pila.',
    raridade: 'comum',
    preco: 4,
    estilos: ['pila'],
    tetoJuros: 7,
  },
  prego_torto: {
    nome: 'Prego Torto',
    descricao: '+10 de Lastro por carta com marca que você jogou.',
    raridade: 'comum',
    preco: 4,
    estilos: ['marca'],
    pontuar: (p, { mao }) => {
      const n = cartasJogadas(mao).filter((c) => c.marca).length;
      if (!n) return null;
      p.lastro += 10 * n;
      return `+${10 * n} Lastro`;
    },
  },

  // ---------- Incomuns ----------
  viola_de_dez_cordas: {
    nome: 'Viola de Dez Cordas',
    descricao: 'Seu envido conta 2 pontos a mais.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['envido'],
    envido: { bonusEnvido: 2 },
  },
  candeeiro: {
    nome: 'Candeeiro',
    descricao: 'Você vê os pontos de envido do adversário.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['envido'],
    revelaEnvido: true,
  },
  coxonilho: {
    nome: 'Coxonilho',
    descricao: 'Sua flor vale 4 tentos em vez de 3.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['flor'],
    envido: { florVale: 4 },
  },
  muda_de_flor: {
    nome: 'Muda de Flor',
    descricao: 'No mate de 1 carta, se as 2 que ficam são do mesmo naipe, a que entra também é, enquanto o baralho tiver.',
    raridade: 'raro',
    preco: 8,
    estilos: ['flor', 'naipe'],
    mateDoNaipe: true,
  },
  arapuca: {
    nome: 'Arapuca',
    descricao: 'Retruco que você canta em cima do truco dele e vence dá +3 Gana.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      const armou = mao.eventos.some(
        (e, i) =>
          e.tipo === 'cantou' && e.jogador === 0 && e.canto === 'retruco' &&
          mao.eventos.slice(0, i).some((x) => x.tipo === 'cantou' && x.jogador === 1 && x.canto === 'truco'),
      );
      const venceu = cantosDoJogador(mao).some((c) => c === 'retruco' || c === 'vale_quatro');
      if (!armou || !venceu) return null;
      p.gana += 3;
      return '+3 Gana';
    },
  },
  trovao_de_agosto: {
    nome: 'Trovão de Agosto',
    descricao: 'Vale quatro vencido dá +4 Gana a mais.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      if (!cantosDoJogador(mao).includes('vale_quatro')) return null;
      p.gana += 4;
      return '+4 Gana';
    },
  },
  cabresto: {
    nome: 'Cabresto',
    descricao: 'O adversário não pode cantar envido (você ainda pode).',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    adversarioSemEnvido: true,
  },
  polaina: {
    nome: 'Polaina',
    descricao: 'Seu primeiro "não quero" de cada mesa não dá tentos ao adversário.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    tentosAdversario: (mao, tentos, anteriores) => {
      const naoQuis = (m: LeituraDaMao) =>
        m.eventos.find((e) => e.tipo === 'pontos' && e.jogador === 1 && NAO_QUERO.includes(e.motivo));
      if (anteriores.some((m) => naoQuis(m))) return tentos;
      const e = naoQuis(mao);
      return e && e.tipo === 'pontos' ? tentos - e.pontos : tentos;
    },
  },
  bandeira_do_divino: {
    nome: 'Bandeira do Divino',
    descricao: '+1 Gana por carta do naipe mais comum no seu baralho que vence vaza.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['naipe'],
    pontuar: (p, { mao, baralho }) => {
      if (!baralho?.length) return null;
      const naipe = naipeMaisComum(baralho);
      const n = cartasVencedoras(mao).filter((c) => c.naipe === naipe).length;
      if (!n) return null;
      p.gana += n;
      return `+${n} Gana`;
    },
  },
  pente_de_chifre: {
    nome: 'Pente de Chifre',
    descricao: 'Cada manilha que vence vaza dá +1 Gana.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['manilha'],
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).filter(ehManilha).length;
      if (!n) return null;
      p.gana += n;
      return `+${n} Gana`;
    },
  },
  corte_pequena: {
    nome: 'Corte Pequena',
    descricao: 'Sota, cavalo e rei que vencem vaza dão 20 de Lastro (em vez de 10).',
    raridade: 'incomum',
    preco: 5,
    estilos: ['figuras'],
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).filter(figura).length;
      if (!n) return null;
      p.lastro += 10 * n;
      return `+${10 * n} Lastro`;
    },
  },
  sino_de_capela: {
    nome: 'Sino de Capela',
    descricao: 'Vaza parda é sua.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['parda'],
    pardaSua: true,
  },
  carreta_de_boi: {
    nome: 'Carreta de Boi',
    descricao: '+2 de Lastro permanente a cada mão que você vence.',
    raridade: 'incomum',
    preco: 6,
    pontuar: (p, { mao }, eu) => {
      if (mao.vencedor === 0) eu.estado = (eu.estado ?? 0) + 2;
      if (!eu.estado) return null;
      p.lastro += eu.estado;
      return `+${eu.estado} Lastro`;
    },
  },
  mala_de_garupa: {
    nome: 'Mala de Garupa',
    descricao: 'Você carrega 3 causos em vez de 2.',
    raridade: 'incomum',
    preco: 5,
    vagasCausos: 1,
  },
  gaveta_do_bolicheiro: {
    nome: 'Gaveta do Bolicheiro',
    descricao: 'Os amuletos do Bolicho custam 2 pila a menos.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['pila'],
    descontoAmuletos: 2,
  },
  terco_da_vo: {
    nome: 'Terço da Vó',
    descricao: 'Benzeduras custam 1 pila a menos.',
    raridade: 'incomum',
    preco: 5,
    precoBenzedura: 2,
  },
  bruaca: {
    nome: 'Bruaca',
    descricao: '+3 pila por mesa vencida sem usar mate.',
    raridade: 'incomum',
    preco: 5,
    estilos: ['pila'],
    pilaPorMesa: ({ matesSobrando, matesPorMesa }) => (matesSobrando >= matesPorMesa ? 3 : 0),
  },
  rede_de_pesca: {
    nome: 'Rede de Pesca',
    descricao: 'Cada mate troca até 3 cartas.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['baralho'],
    cartasPorTroca: 3,
  },
  ferradura_nova: {
    nome: 'Ferradura Nova',
    descricao: 'Cartas com marca de Ferro dão +40 de Lastro em vez de +20.',
    raridade: 'incomum',
    preco: 5,
    estilos: ['marca'],
    pontuar: (p, { mao }) => {
      const n = [...cartasVencedoras(mao), ...cartasGuardadas(mao, 0)].filter((c) => c.marca === 'ferro').length;
      if (!n) return null;
      p.lastro += 20 * n;
      return `+${20 * n} Lastro`;
    },
  },

  // ---------- Raros ----------
  chimarrao_de_roda: {
    nome: 'Chimarrão de Roda',
    descricao: 'Gana ×1,5 se você venceu envido e truco na mesma mão.',
    raridade: 'raro',
    preco: 9,
    estilos: ['envido', 'truco'],
    pontuar: (p, { mao }) => {
      const c = cantosDoJogador(mao);
      if (!c.some((x) => ENVIDOS.includes(x)) || !c.some((x) => TRUCOS.includes(x))) return null;
      p.gana *= 1.5;
      return '×1,5 Gana';
    },
  },
  ultimo_folego: {
    nome: 'Último Fôlego',
    descricao: 'Gana ×2 quando o adversário tem 4 tentos ou mais.',
    raridade: 'raro',
    preco: 8,
    pontuar: (p, { tentosAdversario }) => {
      if ((tentosAdversario ?? 0) < 4) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
  faixa_de_campeao: {
    nome: 'Faixa de Campeão',
    descricao: '+0,5 Gana permanente a cada mesa vencida com o adversário em 6 tentos ou menos.',
    raridade: 'raro',
    preco: 9,
    mostrarEstado: (n) => `+${String(n).replace('.', ',')}`,
    aoVencerMesa: (eu, { tentosAdversario }) => {
      if (tentosAdversario <= 6) eu.estado = (eu.estado ?? 0) + 0.5;
    },
    pontuar: (p, _ctx, eu) => {
      if (!eu.estado) return null;
      p.gana += eu.estado;
      return `+${eu.estado} Gana`;
    },
  },
  cavalo_crioulo: {
    nome: 'Cavalo Crioulo',
    descricao: '+0,1 Gana permanente por vaza que você vence na corrida.',
    raridade: 'raro',
    preco: 9,
    mostrarEstado: (e) => `+${String(arred(e / 10)).replace('.', ',')}`,
    pontuar: (p, { mao }, eu) => {
      eu.estado = (eu.estado ?? 0) + cartasVencedoras(mao).length;
      if (!eu.estado) return null;
      const g = arred(eu.estado / 10);
      p.gana += g;
      return `+${String(g).replace('.', ',')} Gana`;
    },
  },
  galpao_cheio: {
    nome: 'Galpão Cheio',
    descricao: 'Gana ×1,5 com 5 amuletos ou mais.',
    raridade: 'raro',
    preco: 8,
    pontuar: (p, { amuletos }) => {
      if (amuletos.length < 5) return null;
      p.gana *= 1.5;
      return '×1,5 Gana';
    },
  },
  brasao_da_estancia: {
    nome: 'Brasão da Estância',
    descricao: '+1 Gana para cada amuleto Incomum que você tem.',
    raridade: 'raro',
    preco: 8,
    pontuar: (p, { amuletos }) => {
      const n = amuletos.filter((a) => AMULETOS[a.id].raridade === 'incomum').length;
      if (!n) return null;
      p.gana += n;
      return `+${n} Gana`;
    },
  },
  cordeona_velha: {
    nome: 'Cordeona Velha',
    descricao: 'Falta envido vencida dá Gana ×3.',
    raridade: 'raro',
    preco: 8,
    estilos: ['envido'],
    pontuar: (p, { mao }) => {
      if (!cantosDoJogador(mao).includes('falta_envido')) return null;
      p.gana *= 3;
      return '×3 Gana';
    },
  },
  estrela_dalva: {
    nome: "Estrela-d'Alva",
    descricao: 'Gana ×1,5 para cada flor que você venceu nesta mesa (contando esta mão).',
    raridade: 'raro',
    preco: 9,
    estilos: ['flor'],
    pontuar: (p, { mao, anteriores }) => {
      const n = [...(anteriores ?? []), mao].filter((m) => florVencida(m, 0) > 0).length;
      if (!n) return null;
      p.gana *= 1.5 ** n;
      return `×${String(arred(1.5 ** n)).replace('.', ',')} Gana`;
    },
  },
  mandinga: {
    nome: 'Mandinga',
    descricao: 'Retruco vencido dá Gana ×1,5.',
    raridade: 'raro',
    preco: 8,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      if (!cantosDoJogador(mao).includes('retruco')) return null;
      p.gana *= 1.5;
      return '×1,5 Gana';
    },
  },
  facao_de_prata: {
    nome: 'Facão de Prata',
    descricao: 'Gana ×2 se você venceu a mão sem jogar carta mais forte que um rei.',
    raridade: 'raro',
    preco: 9,
    estilos: ['miudeza', 'figuras'],
    pontuar: (p, { mao }) => {
      const jogadas = cartasJogadas(mao);
      if (mao.vencedor !== 0 || !jogadas.length || jogadas.some((c) => forca(c) > 7)) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
  pedra_de_amolar: {
    nome: 'Pedra de Amolar',
    descricao: 'Manilhas que vencem vaza dão o dobro de Lastro.',
    raridade: 'raro',
    preco: 8,
    estilos: ['manilha'],
    pontuar: (p, { mao }) => {
      const extra = cartasVencedoras(mao).filter(ehManilha).reduce((s, c) => s + lastro(c), 0);
      if (!extra) return null;
      p.lastro += extra;
      return `+${extra} Lastro`;
    },
  },
  santo_antonio: {
    nome: 'Santo Antônio',
    descricao: 'Gana ×2 quando você vence a mão com vaza parda.',
    raridade: 'raro',
    preco: 8,
    estilos: ['parda'],
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0 || !vazasPardas(mao)) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
  bau_da_estancia: {
    nome: 'Baú da Estância',
    descricao: '+1 Gana a cada 10 pila que você tem.',
    raridade: 'raro',
    preco: 9,
    estilos: ['pila'],
    pontuar: (p, { pila }) => {
      const n = Math.floor((pila ?? 0) / 10);
      if (!n) return null;
      p.gana += n;
      return `+${n} Gana`;
    },
  },
  prata_da_casa: {
    nome: 'Prata da Casa',
    descricao: 'Gana ×1,5 com baralho de 30 cartas ou menos.',
    raridade: 'raro',
    preco: 8,
    estilos: ['baralho'],
    pontuar: (p, { baralho }) => {
      if (!baralho || baralho.length > 30) return null;
      p.gana *= 1.5;
      return '×1,5 Gana';
    },
  },
  tropa_grande: {
    nome: 'Tropa Grande',
    descricao: '+3 de Lastro por carta acima de 40 no seu baralho.',
    raridade: 'raro',
    preco: 8,
    estilos: ['baralho'],
    pontuar: (p, { baralho }) => {
      const n = Math.max(0, (baralho?.length ?? 0) - 40);
      if (!n) return null;
      p.lastro += 3 * n;
      return `+${3 * n} Lastro`;
    },
  },

  // ---------- Épicos ----------
  payada_de_contraponto: {
    nome: 'Payada de Contraponto',
    descricao: 'Ao vencer o envido, Gana × (seus pontos de envido ÷ 15). Envido de 33 dá ×2,2.',
    raridade: 'epico',
    preco: 13,
    estilos: ['envido'],
    pontuar: (p, { mao }) => {
      const pontos = envidoVencido(mao, 0);
      if (pontos <= 15) return null;
      p.gana *= pontos / 15;
      return `×${String(arred(pontos / 15)).replace('.', ',')} Gana`;
    },
  },
  sanfona_encantada: {
    nome: 'Sanfona Encantada',
    descricao:
      'Você pode cantar envido em qualquer vaza, antes de jogar a sua carta, mesmo com truco aceito. Envido vencido depois da primeira vaza dá Gana ×4.',
    raridade: 'epico',
    preco: 12,
    estilos: ['envido'],
    envidoQualquerVaza: true,
    pontuar: (p, { mao }) => multiplicar(p, venceuEnvido(mao) && envidoTardio(mao) ? 4 : 1),
  },
  flor_do_pampa: {
    nome: 'Flor do Pampa',
    descricao: 'Sua flor vale 6 tentos, e toda flor que você vence dá Gana ×3.',
    raridade: 'epico',
    preco: 13,
    estilos: ['flor'],
    envido: { florVale: 6 },
    pontuar: (p, { mao }) => {
      if (!florVencida(mao, 0)) return null;
      p.gana *= 3;
      return '×3 Gana';
    },
  },
  bandeira_farroupilha: {
    nome: 'Bandeira Farroupilha',
    descricao: 'Gana ×3 quando as suas 3 cartas são do mesmo naipe, com flor cantada ou não.',
    raridade: 'epico',
    preco: 13,
    estilos: ['naipe', 'flor'],
    pontuar: (p, { mao }) => {
      const [a, ...resto] = mao.cartasIniciais[0];
      if (!a || resto.some((c) => c.naipe !== a.naipe)) return null;
      p.gana *= 3;
      return '×3 Gana';
    },
  },
  lanca_de_lanceiro: {
    nome: 'Lança de Lanceiro',
    descricao: 'Truco vencido dá Gana ×1,5; retruco, ×2; vale quatro, ×3.',
    raridade: 'epico',
    preco: 13,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      const c = cantosDoJogador(mao);
      const x = c.includes('vale_quatro') ? 3 : c.includes('retruco') ? 2 : c.includes('truco') ? 1.5 : 0;
      if (!x) return null;
      p.gana *= x;
      return `×${String(x).replace('.', ',')} Gana`;
    },
  },
  chapeu_tapeado: {
    nome: 'Chapéu Tapeado',
    descricao: 'Quando o adversário corre do seu truco (ou vai ao baralho), Gana ×2.',
    raridade: 'epico',
    preco: 12,
    estilos: ['truco'],
    pontuar: (p, { mao }) => {
      if (!adversarioCorreu(mao)) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
  lobisomem_manso: {
    nome: 'Lobisomem Manso',
    descricao: 'Seus 4, 5 e 6 vencem as manilhas, os 3 e os 2 do adversário (e continuam perdendo para o resto).',
    raridade: 'epico',
    preco: 12,
    estilos: ['miudeza'],
    vantagem: (minha, dele) => miuda(minha) && (ehManilha(dele) || dele.numero === 3 || dele.numero === 2),
  },
  corte_real: {
    nome: 'Corte Real',
    descricao: 'Sua sota, cavalo e rei vencem os 3 e os 2 do adversário.',
    raridade: 'epico',
    preco: 12,
    estilos: ['figuras'],
    vantagem: (minha, dele) => figura(minha) && (dele.numero === 2 || dele.numero === 3),
  },
  espelho_da_teiniagua: {
    nome: 'Espelho da Teiniaguá',
    descricao: 'Toda parda é sua, e cada parda dá +2 Gana.',
    raridade: 'epico',
    preco: 12,
    estilos: ['parda'],
    pardaSua: true,
    pontuar: (p, { mao }) => {
      const n = vazasPardas(mao);
      if (!n) return null;
      p.gana += 2 * n;
      return `+${2 * n} Gana`;
    },
  },
  ferraria_completa: {
    nome: 'Ferraria Completa',
    descricao: 'Cada carta com marca que vence vaza dá Gana ×1,3.',
    raridade: 'epico',
    preco: 13,
    estilos: ['marca'],
    pontuar: (p, { mao }) => {
      const n = cartasVencedoras(mao).filter((c) => c.marca).length;
      if (!n) return null;
      p.gana *= 1.3 ** n;
      return `×${String(arred(1.3 ** n)).replace('.', ',')} Gana`;
    },
  },
  pago_prometido: {
    nome: 'Pago Prometido',
    descricao: 'Cada mate que sobra no fim de uma mesa vencida vira +0,5 Gana permanente.',
    raridade: 'epico',
    preco: 12,
    mostrarEstado: (n) => `+${String(n).replace('.', ',')}`,
    aoVencerMesa: (eu, { matesSobrando }) => {
      eu.estado = (eu.estado ?? 0) + matesSobrando * 0.5;
    },
    pontuar: (p, _ctx, eu) => {
      if (!eu.estado) return null;
      p.gana += eu.estado;
      return `+${eu.estado} Gana`;
    },
  },
  rancho_de_barro: {
    nome: 'Rancho de Barro',
    descricao: 'Gana ×3 com 20 cartas no baralho (o mínimo).',
    raridade: 'epico',
    preco: 12,
    estilos: ['baralho'],
    pontuar: (p, { baralho }) => {
      if (!baralho || baralho.length > 20) return null;
      p.gana *= 3;
      return '×3 Gana';
    },
  },
  carreta_fantasma: {
    nome: 'Carreta Fantasma',
    descricao: '+0,05 Gana por carta no seu baralho (60 cartas dão +3).',
    raridade: 'epico',
    preco: 12,
    estilos: ['baralho'],
    pontuar: (p, { baralho }) => {
      const g = arred(0.05 * (baralho?.length ?? 0));
      if (!g) return null;
      p.gana += g;
      return `+${String(g).replace('.', ',')} Gana`;
    },
  },

  // ---------- Lendários ----------
  pito_do_saci: {
    nome: 'Pito do Saci',
    descricao: 'Uma vez por mão, quando você ia perder uma vaza, o Saci troca a sua carta pela menor da sua mão que vence.',
    raridade: 'lendario',
    preco: 18,
    saci: true,
  },
  vela_do_negrinho: {
    nome: 'Vela do Negrinho',
    descricao: 'Toda mão, você pode trocar 1 carta sem gastar mate.',
    raridade: 'lendario',
    preco: 16,
    trocaGratis: true,
  },
  salamanca_do_jarau: {
    nome: 'Salamanca do Jarau',
    descricao: 'No fim de cada mão, este amuleto ganha ×1,05 de Gana permanente. Cresce sem limite.',
    raridade: 'lendario',
    preco: 18,
    mostrarEstado: (e) => `×${String(arred(1.05 ** e)).replace('.', ',')}`,
    pontuar: (p, _ctx, eu) => {
      eu.estado = (eu.estado ?? 0) + 1;
      const x = arred(1.05 ** eu.estado);
      p.gana *= x;
      return `×${String(x).replace('.', ',')} Gana`;
    },
  },
  mae_do_ouro: {
    nome: 'Mãe do Ouro',
    descricao: 'Todo pila que você ganha nas mesas vem em dobro.',
    raridade: 'lendario',
    preco: 16,
    estilos: ['pila'],
    dobraPila: true,
  },
  troca_de_baralhos: {
    nome: 'Troca de Baralhos',
    descricao: 'O adversário compra do seu baralho, e você do baralho padrão de 40 cartas.',
    raridade: 'lendario',
    preco: 16,
    estilos: ['baralho'],
    trocaBaralhos: true,
  },
  pala_invisivel: {
    nome: 'Pala Invisível',
    descricao: 'O adversário sempre joga primeiro em toda vaza.',
    raridade: 'lendario',
    preco: 18,
    adversarioPrimeiro: true,
  },
  tento_de_ouro: {
    nome: 'Tento de Ouro',
    descricao: 'Cada tento seu vale 40 de Glória em vez de 20.',
    raridade: 'lendario',
    preco: 18,
    pontuar: (p, { mao }) => {
      const t = mao.pontos[0];
      if (!t) return null;
      p.lastro += GLORIA_POR_TENTO * t;
      return `+${GLORIA_POR_TENTO * t} Lastro`;
    },
  },
  benzedeira_de_mao_cheia: {
    nome: 'Benzedeira de Mão Cheia',
    descricao: 'Todas as suas benzeduras valem o nível da mais alta.',
    raridade: 'lendario',
    preco: 16,
    benzeduraMaxima: true,
  },
  porteira_aberta: {
    nome: 'Porteira Aberta',
    descricao: 'O adversário precisa de 3 tentos a mais para fechar a mesa.',
    raridade: 'lendario',
    preco: 18,
    alvoExtra: 3,
  },
  arca_do_tropeiro: {
    nome: 'Arca do Tropeiro',
    descricao: 'Você carrega 7 amuletos em vez de 5.',
    raridade: 'lendario',
    preco: 16,
    vagasAmuletos: 2,
  },

  // ---------- Builds: envido ----------
  trova_de_desafio: {
    nome: 'Trova de Desafio',
    descricao: 'Vencer o envido com 27 pontos ou mais dá Gana ×3.',
    raridade: 'epico',
    preco: 12,
    estilos: ['envido'],
    pontuar: (p, { mao }) => multiplicar(p, envidoVencido(mao, 0) >= 27 ? 3 : 1),
  },
  caderneta_de_versos: {
    nome: 'Caderneta de Versos',
    descricao: 'Cada envido que você vence dá +0,8 Gana permanente.',
    raridade: 'raro',
    preco: 8,
    estilos: ['envido'],
    mostrarEstado: (n) => `+${numero(n * 0.8)}`,
    pontuar: (p, { mao }, eu) => somarGana(p, arred(crescer(eu, venceuEnvido(mao) ? 1 : 0) * 0.8)),
  },
  cuia_cheia: {
    nome: 'Cuia Cheia',
    descricao: 'Vencer o envido devolve 1 mate, sem passar do total da mesa.',
    raridade: 'raro',
    preco: 8,
    estilos: ['envido'],
    matesDaMao: (mao) => (venceuEnvido(mao) ? 1 : 0),
    // Só avisa na contagem: quem devolve o mate é a mesa.
    pontuar: (_p, { mao, matesRestantes, matesPorMesa }) => (venceuEnvido(mao) && matesRestantes < matesPorMesa ? '+1 mate' : null),
  },
  laco_de_tentos: {
    nome: 'Laço de Tentos',
    descricao: 'Cada envido que você vence dá +6 de Lastro permanente.',
    raridade: 'raro',
    preco: 8,
    estilos: ['envido'],
    mostrarEstado: (n) => `+${n * 6}`,
    pontuar: (p, { mao }, eu) => somarLastro(p, crescer(eu, venceuEnvido(mao) ? 1 : 0) * 6),
  },

  // ---------- Builds: flor ----------
  canteiro_da_vo: {
    nome: 'Canteiro da Vó',
    descricao: 'Cada flor que você vence dá +0,3 Gana permanente.',
    raridade: 'raro',
    preco: 9,
    estilos: ['flor'],
    mostrarEstado: (n) => `+${numero(n * 0.3)}`,
    pontuar: (p, { mao }, eu) => somarGana(p, arred(crescer(eu, florVencida(mao, 0) ? 1 : 0) * 0.3)),
  },
  flor_prensada: {
    nome: 'Flor Prensada',
    descricao: 'Cada flor que você vence dá +10 de Lastro permanente.',
    raridade: 'raro',
    preco: 9,
    estilos: ['flor'],
    mostrarEstado: (n) => `+${n * 10}`,
    pontuar: (p, { mao }, eu) => somarLastro(p, crescer(eu, florVencida(mao, 0) ? 1 : 0) * 10),
  },
  ramo_de_arruda: {
    nome: 'Ramo de Arruda',
    descricao: 'Cada sota, cavalo ou rei na flor que você vence dá +2 Gana.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['flor'],
    pontuar: (p, { mao }) => somarGana(p, florVencida(mao, 0) ? 2 * mao.cartasIniciais[0].filter(figura).length : 0),
  },
  flor_grauda: {
    nome: 'Flor Graúda',
    descricao: 'Vencer a flor com 30 pontos ou mais dá +8 Gana.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['flor'],
    pontuar: (p, { mao }) => somarGana(p, florVencida(mao, 0) >= 30 ? 8 : 0),
  },

  // ---------- Builds: blefe ----------
  truco_no_escuro: {
    nome: 'Truco no Escuro',
    descricao: 'Cantar truco antes de jogar a sua primeira carta e vencer a mão dá Gana ×2.',
    raridade: 'epico',
    preco: 13,
    estilos: ['truco'],
    pontuar: (p, { mao }) => multiplicar(p, mao.vencedor === 0 && trucoNoEscuro(mao) ? 2 : 1),
  },
  conversa_mole: {
    nome: 'Conversa Mole',
    descricao: 'Cada vez que o adversário corre do seu truco, +0,8 Gana permanente.',
    raridade: 'raro',
    preco: 9,
    estilos: ['truco'],
    mostrarEstado: (n) => `+${numero(n * 0.8)}`,
    pontuar: (p, { mao }, eu) => somarGana(p, arred(crescer(eu, correuDoTruco(mao) ? 1 : 0) * 0.8)),
  },
  mascara_de_couro: {
    nome: 'Máscara de Couro',
    descricao: 'Se o adversário correu do seu truco e você não tinha manilha nem 3, Gana ×3.',
    raridade: 'raro',
    preco: 9,
    estilos: ['truco'],
    pontuar: (p, { mao }) => multiplicar(p, correuDoTruco(mao) && mao.cartasIniciais[0].every((c) => !ehManilha(c) && c.numero !== 3) ? 3 : 1),
  },

  // ---------- Builds: cartas guardadas ----------
  guampa_lavrada: {
    nome: 'Guampa Lavrada',
    descricao: 'Começa em Gana ×1, e cada carta guardada (na mão quando o outro corre) soma 0,02 a esse multiplicador, permanente.',
    raridade: 'epico',
    preco: 13,
    estilos: ['truco'],
    mostrarEstado: (n) => `×${numero(1 + n * 0.02)}`,
    pontuar: (p, { mao }, eu) => multiplicar(p, arred(1 + crescer(eu, cartasGuardadas(mao, 0).length) * 0.02)),
  },
  surrao_de_couro: {
    nome: 'Surrão de Couro',
    descricao: 'Cada carta guardada (na mão quando o outro corre) dá +3 de Lastro permanente.',
    raridade: 'raro',
    preco: 9,
    estilos: ['truco'],
    mostrarEstado: (n) => `+${n * 3}`,
    pontuar: (p, { mao }, eu) => somarLastro(p, crescer(eu, cartasGuardadas(mao, 0).length) * 3),
  },

  // ---------- Builds: miudeza ----------
  funda_de_couro: {
    nome: 'Funda de Couro',
    descricao: 'Cada 4, 5 ou 6 que veio na sua mão dá Gana ×1,5, jogado ou não.',
    raridade: 'epico',
    preco: 13,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => multiplicar(p, 1.5 ** mao.cartasIniciais[0].filter(miuda).length),
  },
  formigueiro: {
    nome: 'Formigueiro',
    descricao: 'Cada 4, 5 ou 6 que você joga dá +0,5 Gana permanente.',
    raridade: 'raro',
    preco: 8,
    estilos: ['miudeza'],
    mostrarEstado: (n) => `+${numero(n * 0.5)}`,
    pontuar: (p, { mao }, eu) => somarGana(p, crescer(eu, cartasJogadas(mao).filter(miuda).length) * 0.5),
  },
  piquete: {
    nome: 'Piquete',
    descricao: 'Dois ou mais 4, 5 e 6 na sua mão dão +5 Gana.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => somarGana(p, mao.cartasIniciais[0].filter(miuda).length >= 2 ? 5 : 0),
  },
  cria_guaxa: {
    nome: 'Cria Guaxa',
    descricao: 'Cada 4, 5 ou 6 guardado (na mão quando o outro corre) dá +20 de Lastro e +2 Gana.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      const n = cartasGuardadas(mao, 0).filter(miuda).length;
      if (!n) return null;
      p.lastro += 20 * n;
      p.gana += 2 * n;
      return `+${20 * n} Lastro, +${2 * n} Gana`;
    },
  },

  // ---------- Regras, adversário e assombrações ----------
  saideira: {
    nome: 'Saideira',
    descricao: 'Fechando a mão com as duas primeiras vazas, a carta que sobrou também dá o Lastro dela.',
    raridade: 'comum',
    preco: 4,
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0 || mao.motivoFim !== 'vazas' || mao.vazas.length !== 2 || mao.vazas.some((v) => v.vencedor !== 0)) return null;
      const c = mao.cartasNaMao(0)[0];
      return c ? somarLastro(p, lastro(c)) : null;
    },
  },
  caixa_de_marimbondo: {
    nome: 'Caixa de Marimbondo',
    descricao: '+1 Gana por nível de raiva do adversário (até +3).',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    soSozinho: true,
    pontuar: (p, { raiva }) => somarGana(p, raiva ?? 0),
  },
  sinuelo: {
    nome: 'Sinuelo',
    descricao: 'Quando o adversário abre a mão, ele sai com a carta mais fraca dele.',
    raridade: 'incomum',
    preco: 6,
    soSozinho: true,
    adversarioAbreFraco: true,
  },
  bocal: {
    nome: 'Bocal',
    descricao: 'Só você pode cantar o primeiro truco da mão.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['truco'],
    soSozinho: true,
    adversarioSemTruco: true,
  },
  fio_do_bigode: {
    nome: 'Fio do Bigode',
    descricao: 'Depois que ele aceita o seu truco, você mesmo pode subir para retruco e vale quatro.',
    raridade: 'incomum',
    preco: 7,
    estilos: ['truco'],
    soSozinho: true,
    sempreComAPalavra: true,
  },
  carta_na_manga: {
    nome: 'Carta na Manga',
    descricao: 'A carta mais forte que sobrar na sua mão fica com você na mão seguinte da mesa.',
    raridade: 'raro',
    preco: 8,
    soSozinho: true,
    guardaCarta: true,
  },
  leitao_de_barro: {
    nome: 'Leitão de Barro',
    descricao: 'A cada 2 vazas que você vence na mesa, o adversário perde 1 tento.',
    raridade: 'raro',
    preco: 8,
    // Em dupla e trio o piso por mão comeria o desconto.
    soSozinho: true,
    tentosAdversario: (mao, tentos, anteriores) => {
      const vazas = (ms: readonly LeituraDaMao[]) => ms.reduce((s, m) => s + cartasVencedoras(m).length, 0);
      return tentos - (Math.floor(vazas([...anteriores, mao]) / 2) - Math.floor(vazas(anteriores) / 2));
    },
  },
  breve_de_sao_bento: {
    nome: 'Breve de São Bento',
    descricao: 'Se o adversário ia fechar a mesa e você já fez 3/4 da Glória, ele volta para a metade dos tentos. Depois o breve se desfaz.',
    raridade: 'raro',
    preco: 9,
    soSozinho: true,
    salvaMesa: true,
  },
  fieira_de_dentes: {
    nome: 'Fieira de Dentes',
    descricao: '+1 Gana permanente por Patrão (ou nêmesis) vencido e +2 por Assombração.',
    raridade: 'raro',
    preco: 9,
    aoVencerMesa: (eu, { chefe }) => {
      if (chefe) eu.estado = (eu.estado ?? 0) + (chefe === 'assombracao' ? 2 : 1);
    },
    pontuar: (p, _ctx, eu) => somarGana(p, eu.estado ?? 0),
  },
  cruz_missioneira: {
    nome: 'Cruz Missioneira',
    descricao: 'A regra especial e a meta maior dos Patrões e das Assombrações não valem na sua mesa.',
    raridade: 'lendario',
    preco: 16,
    soSozinho: true,
    anulaChefe: true,
  },
  brasa_do_boitata: {
    nome: 'Brasa do Boitatá',
    descricao: 'No começo de cada mão, a cobra leva a carta mais forte do adversário e ele compra outra.',
    raridade: 'lendario',
    preco: 18,
    soSozinho: true,
    aoDarCartas: ({ minhas, dele, restoDele, comparar }) => {
      // O chefe pode ter dado ao jogador uma carta que ainda está neste monte.
      const k = restoDele?.findIndex((c) => !minhas.some((m) => mesmaCarta(m, c))) ?? -1;
      if (k < 0) return;
      dele[maisForteDele(dele, comparar)] = restoDele!.splice(k, 1)[0]!;
      return { aviso: 'A Brasa levou a melhor carta dele!' };
    },
  },
  veu_da_noiva: {
    nome: 'Véu da Noiva',
    descricao: 'A carta mais forte do adversário só pode sair na última vaza.',
    raridade: 'lendario',
    preco: 18,
    soSozinho: true,
    aoDarCartas: ({ dele, comparar }) => ({ presaDele: maisForteDele(dele, comparar) }),
  },
  convite_do_baile: {
    nome: 'Convite do Baile',
    descricao: 'No começo de cada mão, a sua carta mais fraca troca de lugar com uma carta sorteada do adversário.',
    raridade: 'lendario',
    preco: 18,
    soSozinho: true,
    aoDarCartas: ({ minhas, dele, comparar }, sorteio) => {
      const i = minhaMaisFraca(minhas, comparar);
      const k = Math.floor(sorteio() * dele.length);
      const [dada, recebida] = [minhas[i]!, dele[k]!];
      minhas[i] = recebida;
      dele[k] = dada;
      return { aviso: `Convite do Baile: você deu ${nomeCarta(dada)} e recebeu ${nomeCarta(recebida)}.`, permuta: { dada, recebida } };
    },
  },
  // ---------- Uso geral: pila e recursos ----------
  frete_do_tropeiro: {
    nome: 'Frete do Tropeiro',
    descricao: '+1 pila por mesa vencida.',
    raridade: 'comum',
    preco: 4,
    estilos: ['pila'],
    pilaPorMesa: () => 1,
  },
  gado_de_cria: {
    nome: 'Gado de Cria',
    descricao: 'Cada chefe vencido dá +1 pila, para sempre, a todas as mesas vencidas daí em diante.',
    raridade: 'raro',
    preco: 8,
    estilos: ['pila'],
    pilaPorMesa: (info, eu) => (eu.estado ?? 0) + (info.chefe ? 1 : 0),
    aoVencerMesa: (eu, { chefe }) => {
      if (chefe) eu.estado = (eu.estado ?? 0) + 1;
    },
  },
  tesouro_enterrado: {
    nome: 'Tesouro Enterrado',
    descricao: '+4 pila ao vencer a mesa de um Patrão ou de uma Assombração.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['pila'],
    pilaPorMesa: ({ chefe }) => (chefe ? 4 : 0),
  },
  moeda_de_prata: {
    nome: 'Moeda de Prata',
    descricao: 'Ganha 1 pila por truco aceito que você vence.',
    raridade: 'comum',
    preco: 4,
    estilos: ['pila'],
    pilaPorMao: (mao) =>
      mao.eventos.some((e) => e.tipo === 'pontos' && e.jogador === 0 && e.motivo === 'truco') ? 1 : 0,
  },
  erveira: {
    nome: 'Erveira',
    descricao: 'Cada mate que sobra na mesa vencida vale mais 1 pila.',
    raridade: 'comum',
    preco: 5,
    estilos: ['pila'],
    pilaPorMesa: ({ matesSobrando }) => matesSobrando,
  },
  cofre_de_barro: {
    nome: 'Cofre de Barro',
    descricao: 'Os juros rendem 1 pila a cada 3 guardados, em vez de 5.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['pila'],
    jurosACada: 3,
  },
  chaleira_de_ferro: {
    nome: 'Chaleira de Ferro',
    descricao: '+2 mates por mesa.',
    raridade: 'raro',
    preco: 8,
    estilos: ['pila'],
    matesExtras: 2,
  },
  causo_de_galpao: {
    nome: 'Causo de Galpão',
    descricao: 'Ao vencer uma mesa, você ouve um causo novo, se houver vaga.',
    raridade: 'raro',
    preco: 8,
    estilos: ['pila'],
    causoPorMesa: true,
  },
  benzedeira_andarilha: {
    nome: 'Benzedeira Andarilha',
    descricao: 'Ao vencer um chefe, a sua benzedura mais fraca sobe 1 nível.',
    raridade: 'raro',
    preco: 9,
    estilos: ['pila'],
    benzeduraPorChefe: true,
  },
  vitrine_de_feira: {
    nome: 'Vitrine de Feira',
    descricao: 'O Bolicho oferece mais 1 causo e 1 benzedura.',
    raridade: 'comum',
    preco: 4,
    estilos: ['pila'],
    vitrine: true,
  },
};
export const IDS_AMULETOS = Object.keys(AMULETOS) as IdAmuleto[];
export const MAX_AMULETOS = 5;

export function definicao(id: IdAmuleto): DefinicaoAmuleto {
  return AMULETOS[id];
}

/** Texto curto do estado acumulado de um amuleto, para a ficha ("" se não tem). */
export function textoDoEstado(a: AmuletoNaCorrida): string {
  if (!a.estado) return '';
  const f = AMULETOS[a.id].mostrarEstado;
  return f ? f(a.estado) : `+${a.estado}`;
}

/** Aplica os amuletos, da esquerda para a direita, sobre a Glória base da mão. */
export function aplicarAmuletos(
  base: ResumoGloria,
  ctx: ContextoAmuleto,
): ResumoGloria & { efeitos: PontuacaoEmAndamento['efeitos']; passos: PassoPontuacao[] } {
  // A trinca e o Pagou para ver valem depois dos amuletos: saem da base e voltam no fim.
  const { pagou, trinca } = base;
  const semOsDoFim = (pagou?.ganaAntes ?? base.gana) / (trinca ?? 1);
  const p: PontuacaoEmAndamento = { lastro: base.lastro, gana: semOsDoFim, efeitos: [...(base.efeitos ?? [])] };
  let passos: PassoPontuacao[] = [...(base.passos ?? [])];
  const primeiroDoFim = passos.findIndex((x) => x.origem === 'trinca' || x.origem === 'pagou');
  if (primeiroDoFim >= 0) {
    // O que veio depois deles (chefe, causo) passa a mostrar a Gana sem os dois.
    const depois = passos.slice(primeiroDoFim).filter((x) => x.origem !== 'trinca' && x.origem !== 'pagou');
    passos = [...passos.slice(0, primeiroDoFim), ...depois.map((x) => ({ ...x, gana: semOsDoFim }))];
  }
  const vezes = (x: number) => `×${String(arred(x)).replace('.', ',')} Gana`;
  const passoDaConta = (nome: string, texto: string) => {
    p.efeitos.push({ amuleto: nome, texto });
    passos.push({ origem: 'conta', nome, texto, lastro: p.lastro, gana: Math.round(p.gana * 100) / 100, tentos: base.tentos });
  };
  // Conta nova: os × dos amuletos não multiplicam um ao outro; juntam (x − 1) e entram de uma vez no fim.
  let somaDosX = 1;
  const guardarX = (antes: number, texto: string | null) => {
    if (!ctx.contaNova || !texto?.includes('×')) return texto;
    somaDosX += p.gana / antes - 1;
    p.gana = antes;
    return texto;
  };
  for (const a of ctx.amuletos) {
    const def = definicao(a.id);
    let antes = p.gana;
    const doAmuleto = guardarX(antes, def.pontuar?.(p, ctx, a) ?? null);
    const ganaDoAmuleto = p.gana;
    antes = p.gana;
    const doAcabamento = guardarX(antes, aplicarAcabamento(p, a));
    for (const [texto, gana] of [[doAmuleto, ganaDoAmuleto], [doAcabamento, p.gana]] as const) {
      if (!texto) continue;
      p.efeitos.push({ amuleto: def.nome, texto });
      passos.push({
        origem: 'amuleto',
        nome: def.nome,
        idAmuleto: a.id,
        texto,
        lastro: p.lastro,
        gana: Math.round((ctx.contaNova ? gana : p.gana) * 100) / 100,
        tentos: base.tentos,
      });
    }
  }
  if (somaDosX !== 1) {
    p.gana *= somaDosX;
    passoDaConta('Soma dos ×', vezes(somaDosX));
  }
  if (ctx.contaNova && ctx.mao.vencedor === 0) {
    const queridos = ctx.mao.cantosVencidos.filter((c) => c.jogador === 0 && c.querido);
    const truco = X_TRUCO_ACEITO.find(([canto]) => queridos.some((c) => c.canto === canto));
    if (truco) {
      p.gana *= truco[1];
      passoDaConta(truco[2], vezes(truco[1]));
    }
  }
  if (trinca) {
    p.gana *= trinca;
    const texto = vezes(trinca);
    p.efeitos.push({ amuleto: NOME_TRINCA, texto });
    passos.push({ origem: 'trinca', nome: NOME_TRINCA, texto, lastro: p.lastro, gana: Math.round(p.gana * 100) / 100, tentos: base.tentos });
  }
  let ganaAntesDePagar = 0;
  if (pagou) {
    ganaAntesDePagar = Math.round(p.gana * 100) / 100;
    p.gana *= pagou.vezes;
    const texto = vezes(pagou.vezes);
    p.efeitos.push({ amuleto: NOME_PAGOU_PARA_VER, texto });
    passos.push({ origem: 'pagou', nome: NOME_PAGOU_PARA_VER, texto, lastro: p.lastro, gana: Math.round(p.gana * 100) / 100, tentos: base.tentos });
  }
  const gana = Math.round(p.gana * 100) / 100;
  return {
    ...base,
    lastro: p.lastro,
    gana,
    gloria: Math.floor((p.lastro + GLORIA_POR_TENTO * base.tentos) * gana),
    efeitos: p.efeitos,
    passos,
    ...(pagou ? { pagou: { vezes: pagou.vezes, ganaAntes: ganaAntesDePagar } } : {}),
  };
}

/** Conta nova da Glória: quanto cada truco aceito e vencido multiplica a Gana (vale só o maior). */
export const X_TRUCO_ACEITO = [
  ['vale_quatro', 3, 'Vale quatro aceito'],
  ['retruco', 2, 'Retruco aceito'],
  ['truco', 1.5, 'Truco aceito'],
] as const;

/** Força das cartas levando em conta amuletos que mudam a hierarquia. */
export function forcaComAmuletos(amuletos: readonly AmuletoNaCorrida[]): (c: Carta) => number {
  const mods = amuletos.map((a) => definicao(a.id).forca).filter((f) => !!f);
  if (mods.length === 0) return forca;
  return (c: Carta) => mods.reduce((v, m) => m!(c, v), forca(c));
}

/** Onde o Sete Irmãos põe o 7: entre o 3 (força 10) e a menor manilha (11). */
const FORCA_DOS_SETE_IRMAOS = 10.5;

/** Força das suas cartas: a dos amuletos mais o Sete Irmãos, que não vale para o adversário. */
export function forcaDasMinhas(amuletos: readonly AmuletoNaCorrida[]): (c: Carta) => number {
  const f = forcaComAmuletos(amuletos);
  if (!amuletos.some((a) => definicao(a.id).seteIrmaos)) return f;
  return (c: Carta) => (c.numero === 7 && forca(c) === 4 ? FORCA_DOS_SETE_IRMAOS : f(c));
}

/**
 * Comparação de cartas levando em conta os amuletos (e a marca Pedra). `a` é sempre a carta do jogador
 * e `b` a do adversário: Peonada, Sete Irmãos e Cola de Sapateiro são só do jogador.
 * Na lua cheia a ordem vira (e as vantagens, como a Peonada, não valem).
 */
export function comparadorComAmuletos(amuletos: readonly AmuletoNaCorrida[], luaCheia = false) {
  const virar = (f: (c: Carta) => number) => (luaCheia ? (c: Carta) => 15 - f(c) : f);
  const minha = virar(forcaDasMinhas(amuletos));
  const dele = virar(forcaComAmuletos(amuletos));
  const vantagens = luaCheia ? [] : amuletos.map((a) => definicao(a.id).vantagem).filter((v) => !!v);
  const cola = amuletos.some((a) => definicao(a.id).cola);
  return (a: Carta, b: Carta) => {
    if (vantagens.some((v) => v!(a, b))) return 1;
    const r = compararCartas(a, b, minha, dele);
    // Um degrau acima: a próxima força da lista (com o Sete Irmãos, do 7 dele para a menor manilha é um degrau).
    const falta = dele(b) - minha(a);
    return cola && r < 0 && falta > 0 && falta <= 1 ? 0 : r;
  };
}

/** Regras de envido do jogador somando os amuletos. */
export function regrasEnvidoDosAmuletos(amuletos: readonly AmuletoNaCorrida[]): OpcoesEnvido {
  const r: OpcoesEnvido = {};
  for (const a of amuletos) {
    const e = definicao(a.id).envido;
    if (!e) continue;
    if (e.naipesVizinhos) r.naipesVizinhos = true;
    if (e.asNaFlor) r.asNaFlor = true;
    if (e.figurasValem) r.figurasValem = Math.max(r.figurasValem ?? 0, e.figurasValem);
    if (e.seteCoringa) r.seteCoringa = true;
    if (e.coresNaFlor) r.coresNaFlor = true;
    if (e.bonusEnvido) r.bonusEnvido = (r.bonusEnvido ?? 0) + e.bonusEnvido;
    if (e.florVale) r.florVale = Math.max(r.florVale ?? 3, e.florVale);
  }
  return r;
}
