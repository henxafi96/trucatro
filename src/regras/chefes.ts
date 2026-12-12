import type { Aleatorio } from './cartas';

/**
 * Chefes: cada Patrão (pagos 1 a 7) e cada Assombração (pago 8) muda uma regra da mesa.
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
export type IdAssombracao = 'boitata' | 'teiniagua' | 'lobisomem' | 'mula_sem_cabeca';
export type IdChefe = IdPatrao | IdAssombracao;

export interface DefinicaoChefe {
  nome: string;
  regra: string;
  assombracao?: boolean;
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
    regra: 'Suas cartas mostram só o naipe até serem jogadas.',
    assombracao: true,
  },
  lobisomem: {
    nome: 'O Lobisomem',
    regra: 'A cada 3 mãos é lua cheia: as cartas fracas vencem as fortes.',
    assombracao: true,
  },
  mula_sem_cabeca: { nome: 'A Mula sem Cabeça', regra: 'O adversário vence com 9 tentos.', assombracao: true },
};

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
export const ASSOMBRACOES: readonly IdAssombracao[] = ['boitata', 'teiniagua', 'lobisomem', 'mula_sem_cabeca'];

/** Sorteia os chefes de uma corrida: 7 Patrões diferentes e uma Assombração no último pago. */
export function sortearChefes(pagos: number, aleatorio: Aleatorio): IdChefe[] {
  const livres = [...PATROES];
  const chefes: IdChefe[] = [];
  for (let i = 0; i < pagos - 1; i++) {
    if (livres.length === 0) livres.push(...PATROES);
    chefes.push(livres.splice(Math.floor(aleatorio() * livres.length), 1)[0]!);
  }
  chefes.push(ASSOMBRACOES[Math.floor(aleatorio() * ASSOMBRACOES.length)]!);
  return chefes;
}
