import { type Acabamento, type DefinicaoCauso, DESCRICAO_ACABAMENTO, NOME_ACABAMENTO } from '../regras';
import { type Benzedura, type Canto, type Conquista, CHEFES, type Corrida, type IdChefe, type Marca, type MotivoPontos, NOME_ADVERSARIO } from '../regras';

export const NOME_CANTO: Record<Canto, string> = {
  envido: 'Envido',
  real_envido: 'Real envido',
  falta_envido: 'Falta envido',
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflor_resto: 'Contraflor e o resto',
  truco: 'Truco',
  retruco: 'Retruco',
  vale_quatro: 'Vale quatro',
};

export const NOME_CONQUISTA: Record<Conquista, string> = {
  ...NOME_CANTO,
  blefe: 'Blefe',
};

export const NOME_BENZEDURA: Record<Benzedura, string> = {
  truco: 'Truco',
  envido: 'Envido',
  flor: 'Flor',
  blefe: 'Blefe',
  carteada: 'Carteada',
};

/** O que cada nível acima do 1 dá, em cada benzedura. */
const DESCRICAO_BENZEDURA: Record<Benzedura, string> = {
  truco: 'Quando você vence: truco +15 de Lastro e +1 de Gana; retruco +30 e +2; vale quatro +45 e +3.',
  envido: 'Quando você vence: envido +15 de Lastro e +1 de Gana; real envido +30 e +2; falta envido +45 e +3.',
  flor: 'Quando você vence: flor sem resposta +15 de Lastro e +1 de Gana; flor contra flor, contraflor e contraflor e o resto +45 e +3.',
  blefe: '+60 de Lastro e +4 de Gana quando o adversário corre do seu truco ou envido tendo jogo para ganhar de você.',
  carteada: '+30 de Lastro e +2 de Gana quando você vence a mão nas cartas, sem ninguém correr.',
};

/** A mesma conta em poucas palavras, para caber na mala. */
export const RESUMO_BENZEDURA: Record<Benzedura, string> = {
  truco: 'truco +15 de Lastro e +1 de Gana; retruco, o dobro; vale quatro, o triplo.',
  envido: 'envido +15 de Lastro e +1 de Gana; real envido, o dobro; falta envido, o triplo.',
  flor: 'flor +15 de Lastro e +1 de Gana; se ele também tem flor, o triplo.',
  blefe: '+60 de Lastro e +4 de Gana quando o adversário corre com jogo para ganhar.',
  carteada: '+30 de Lastro e +2 de Gana ao vencer a mão nas cartas.',
};

export function descricaoBenzedura(alvo: Benzedura): string {
  return `Por nível acima do 1:\n${DESCRICAO_BENZEDURA[alvo]}`;
}

export const NOME_MOTIVO: Record<MotivoPontos, string> = {
  envido: 'envido',
  envido_nao_querido: 'envido não querido',
  flor: 'flor',
  flor_contra_flor: 'flor contra flor',
  contraflor: 'contraflor',
  contraflor_nao_querida: 'contraflor não querida',
  truco: 'ganhou a mão',
  truco_nao_querido: 'truco não querido',
  baralho: 'foi ao baralho',
};

export const NOME_RARIDADE: Record<string, string> = { comum: 'Comum', incomum: 'Incomum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário' };

export const NOME_MARCA: Record<Marca, string> = {
  ferro: 'Ferro',
  ouro: 'Ouro',
  benta: 'Benta',
  pedra: 'Pedra',
  coringa: 'Coringa',
  vidro: 'Vidro',
};

export const DESCRICAO_MARCA: Record<Marca, string> = {
  ferro: '+20 de Lastro ao vencer vaza ou envido/flor com ela.',
  ouro: '3 pila quando a carta vem na sua mão, uma vez por mão.',
  benta: '+2 de Gana ao vencer vaza ou envido/flor com ela.',
  pedra: 'Empata (em vez de perder) com as cartas até 3 degraus acima, e cada empate dá +2 de Gana.',
  coringa: 'Conta como qualquer naipe no envido e na flor.',
  vidro: '×2 de Gana ao vencer vaza ou envido/flor com ela, mas pode quebrar (1 em 4).',
};

/** Nomes do adversário com artigo: "O Delegado" / "do Delegado" / "Delegado". */
export interface NomesAdversario {
  o: string;
  do: string;
  curto: string;
}

export function nomesDoAdversario(corrida: Corrida): NomesAdversario {
  const chefe = corrida.chefeAtual;
  if (!chefe) {
    const n = NOME_ADVERSARIO[corrida.tipoMesa];
    return { o: `O ${n}`, do: `do ${n}`, curto: n };
  }
  const nome = CHEFES[chefe].apelido ?? CHEFES[chefe].nome;
  const feminino = nome.startsWith('A ');
  const curto = nome.slice(2);
  return { o: nome, do: `${feminino ? 'da' : 'do'} ${curto}`, curto };
}

/** Raridade do amuleto, com o acabamento quando tem ("Raro · Prateado"). */
export function rotuloAmuleto(raridade: string, acabamento?: Acabamento): string {
  return NOME_RARIDADE[raridade]! + (acabamento ? ` · ${NOME_ACABAMENTO[acabamento]}` : '');
}

/** Descrição do amuleto, com o efeito do acabamento no fim. */
export function descricaoAmuleto(descricao: string, acabamento?: Acabamento): string {
  return acabamento ? `${descricao}\n${NOME_ACABAMENTO[acabamento]}: ${DESCRICAO_ACABAMENTO[acabamento]}` : descricao;
}

/** Onde e quando dá para usar um causo. */
export function ondeUsarCauso(def: DefinicaoCauso): string {
  if (def.uso === 'mao') return 'Use na mesa, no começo de uma mão, antes de jogar ou cantar.';
  if (def.uso === 'mesa') return 'Use durante uma mesa.';
  return 'Use na mesa ou no Bolicho.';
}

/** A regra do chefe como se mostra: a Cruz Missioneira avisa que ela não vale. */
export function regraDoChefe(corrida: Corrida, id: IdChefe): string {
  return corrida.anulaChefe ? `Anulada pela Cruz Missioneira: ${CHEFES[id].regra}` : CHEFES[id].regra;
}
