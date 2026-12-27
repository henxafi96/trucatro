import type { Aleatorio } from './cartas';
import type { LeituraDaMao } from './mao';

/**
 * Chefes: cada Patrão e cada Assombração (pagos 4 e 8) muda uma regra da mesa.
 * Os efeitos ficam na corrida e na mesa; aqui só o nome e a regra para mostrar.
 */
export type IdPatrao =
  | 'delegado'
  | 'bolicheiro'
  | 'tropeiro'
  | 'comadre'
  | 'juiz_de_paz'
  | 'castelhano'
  | 'charlatao'
  | 'agiota'
  | 'domador'
  | 'posteiro';
export type IdAssombracao =
  | 'boitata'
  | 'teiniagua'
  | 'lobisomem'
  | 'mula_sem_cabeca'
  | 'noiva_da_serra'
  | 'fantasma_tropeiro'
  | 'baile_dos_enforcados'
  | 'mae_dagua'
  | 'porca_dos_sete_leitoes';
/** Os que podem virar o nêmesis da corrida, um para cada build (veja `nemesis.ts`). */
export type IdNemesis = 'escrivao' | 'capinador' | 'sao_tome' | 'adagueiro' | 'estancieiro';
export type IdChefe = IdPatrao | IdAssombracao | IdNemesis;

export interface DefinicaoChefe {
  nome: string;
  /** Nome curto, com artigo, para o placar e os avisos da mesa. */
  apelido?: string;
  regra: string;
  assombracao?: boolean;
  /** Nêmesis: o que ele ouviu falar da build, para o aviso antes da mesa. */
  nemesis?: string;
}

export const CHEFES: Record<IdChefe, DefinicaoChefe> = {
  delegado: { nome: 'O Delegado', regra: 'Proibido cantar envido. A flor continua valendo.' },
  bolicheiro: { nome: 'O Bolicheiro', regra: 'Cada "não quero" seu custa 2 pila.' },
  tropeiro: { nome: 'O Tropeiro', regra: 'O adversário já começa com 4 tentos.' },
  comadre: { nome: 'A Comadre', regra: 'Ela sabe as suas cartas.' },
  juiz_de_paz: { nome: 'O Juiz de Paz', regra: 'Vaza parda é dele.' },
  castelhano: { nome: 'O Castelhano', regra: 'Cartas de ouros não dão Lastro.' },
  charlatao: { nome: 'O Charlatão', regra: 'Truca e retruca toda mão, com jogo ou sem.' },
  agiota: { nome: 'O Agiota', regra: 'Meta 25% maior, mas o prêmio da mesa dobra.' },
  domador: { nome: 'O Domador', regra: 'O amuleto mais à esquerda não funciona.' },
  posteiro: { nome: 'O Posteiro', regra: 'Só 1 mate nesta mesa.' },
  boitata: {
    nome: 'O Boitatá',
    regra: 'A cada mão, a cobra de fogo leva a sua carta de maior Lastro e você compra outra.',
    assombracao: true,
  },
  teiniagua: {
    nome: 'A Teiniaguá',
    regra: 'Em cada mão, duas das suas cartas mostram só o naipe até serem jogadas.',
    assombracao: true,
  },
  lobisomem: {
    nome: 'O Lobisomem',
    regra: 'A cada 3 mãos é lua cheia: as cartas fracas vencem as fortes.',
    assombracao: true,
  },
  mula_sem_cabeca: { nome: 'A Mula sem Cabeça', regra: 'O adversário vence com 9 tentos.', assombracao: true },
  noiva_da_serra: {
    nome: 'A Noiva da Serra',
    apelido: 'A Noiva',
    regra: 'A cada mão ela pega carona na sua carta mais forte, que só pode sair na última vaza.',
    assombracao: true,
  },
  fantasma_tropeiro: {
    nome: 'O Fantasma Tropeiro',
    apelido: 'O Fantasma',
    regra: 'Já começa com 2 tentos. A primeira carta dele em cada mão vem virada até você jogar a sua.',
    assombracao: true,
  },
  baile_dos_enforcados: {
    nome: 'O Baile dos Enforcados',
    apelido: 'O Baile',
    regra: 'A cada 2 mãos os pares trocam: cada um passa uma carta sorteada para o outro.',
    assombracao: true,
  },
  mae_dagua: {
    nome: "A Mãe-d'Água Missioneira",
    apelido: "A Mãe-d'Água",
    regra: 'A carta que venceu a mão para você afunda, não volta nesta mesa e dá 1 tento para ela.',
    assombracao: true,
  },
  porca_dos_sete_leitoes: {
    nome: 'A Porca dos Sete Leitões',
    apelido: 'A Porca',
    regra: 'Chega com 4 leitões soltos e cada vaza perdida solta mais um. A cada 7, ela ganha 2 tentos.',
    assombracao: true,
  },
  escrivao: { nome: 'O Escrivão', regra: 'Nunca corre do seu envido e sempre sobe para real envido.', nemesis: 'Ouviu falar do seu envido' },
  capinador: { nome: 'O Capinador', regra: 'Começa com 2 tentos. Cada flor sua dá 1 tento a ele.', nemesis: 'Ouviu falar das suas flores' },
  sao_tome: { nome: 'O São Tomé', regra: 'Começa com 4 tentos. Depois de correr de um truco seu, sempre paga para ver o próximo.', nemesis: 'Ouviu falar do seu truco' },
  adagueiro: { nome: 'O Adagueiro', regra: 'Começa com 3 tentos. Ganha 1 tento em cada mão em que você leva vaza com manilha.', nemesis: 'Ouviu falar das suas manilhas' },
  estancieiro: { nome: 'O Estancieiro', regra: 'O baralho dele não tem 4, 5 nem 6.', nemesis: 'Ouviu falar das suas miúdas' },
};

export const NEMESES: readonly IdNemesis[] = ['escrivao', 'capinador', 'sao_tome', 'adagueiro', 'estancieiro'];

export const PATROES: readonly IdPatrao[] = [
  'delegado',
  'bolicheiro',
  'tropeiro',
  'comadre',
  'juiz_de_paz',
  'castelhano',
  'charlatao',
  'agiota',
  'domador',
  'posteiro',
];
export const ASSOMBRACOES: readonly IdAssombracao[] = [
  'boitata',
  'teiniagua',
  'lobisomem',
  'mula_sem_cabeca',
  'noiva_da_serra',
  'fantasma_tropeiro',
  'baile_dos_enforcados',
  'mae_dagua',
  'porca_dos_sete_leitoes',
];

/** Pagos em que o chefe é uma Assombração, e não um Patrão. */
export const PAGOS_ASSOMBRADOS: readonly number[] = [4, 8];

/** Com quantos tentos cada nêmesis começa: quem tem o contra-ataque mais leve começa na frente. */
export const TENTOS_DO_NEMESIS: Record<IdNemesis, number> = { escrivao: 0, capinador: 2, sao_tome: 4, adagueiro: 3, estancieiro: 0 };

/** Porca dos Sete Leitões: quantas vazas perdidas rendem os tentos dela. */
export const LEITOES = 7;
/** Leitões que ela já traz soltos: sem eles, a mesa quase sempre acaba antes do sétimo. */
export const LEITOES_NO_COMECO = 4;
export const TENTOS_DA_PORCA = 2;
/** Tentos com que o Fantasma Tropeiro começa e os que a Mãe-d'Água ganha por carta afundada. */
export const TENTOS_DO_FANTASMA = 2;
export const TENTOS_DA_MAE_DAGUA = 1;

/** Vazas que o jogador perdeu nestas mãos: cada uma solta um leitão. */
export function leitoesSoltos(maos: readonly Pick<LeituraDaMao, 'vazas'>[]): number {
  return maos.reduce((s, m) => s + m.vazas.filter((v) => v.vencedor === 1).length, 0);
}

/** Sorteia os chefes de uma corrida: Patrões diferentes e, nos `PAGOS_ASSOMBRADOS`, Assombrações diferentes. */
export function sortearChefes(pagos: number, aleatorio: Aleatorio): IdChefe[] {
  const sorteio = <T>(todos: readonly T[]) => {
    let livres: T[] = [];
    return (): T => {
      if (!livres.length) livres = [...todos];
      return livres.splice(Math.floor(aleatorio() * livres.length), 1)[0]!;
    };
  };
  const patrao = sorteio(PATROES);
  const assombracao = sorteio(ASSOMBRACOES);
  return Array.from({ length: pagos }, (_, i) => (PAGOS_ASSOMBRADOS.includes(i + 1) ? assombracao() : patrao()));
}
