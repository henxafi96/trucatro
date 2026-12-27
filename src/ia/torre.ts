import { type Bot, type PerfilBot, criarBot } from './bot';

/**
 * A torre do versus: dez adversários no truco normal, do mais fácil ao mais difícil.
 * A ordem foi medida com `npm run medir-torre` (cada um contra jogadores virtuais).
 *
 * Aqui os adversários não têm regra especial como os chefes da corrida: muda só o jeito de jogar.
 * As assombrações do fim da torre espiam as cartas do jogador (`espiada`), e o jogo avisa isso.
 */
export interface Lutador {
  /** Mesmo id do retrato (`public/retratos`). */
  id: string;
  /** Com artigo: "O Peão", "A Comadre". */
  nome: string;
  /** Uma frase curta sobre o jeito de jogar, que serve de dica. */
  estilo: string;
  perfil: PerfilBot;
  /** De 0 a 1: quanto ele enxerga as suas cartas. */
  espiada?: number;
}

/** O melhor jogo honesto que a simulação achou: conta bem as cartas, aceita na medida e blefa. */
const MESTRE: PerfilBot = {
  leitura: 16,
  distracao: 0,
  truco: 0.6,
  retruco: 0.7,
  valeQuatro: 0.79,
  aceita: 0.33,
  blefe: 0.28,
  desconfianca: 0.5,
  malicia: 0.08,
  envido: 0.48,
  aceitaEnvido: 0.43,
  realEnvido: 0.79,
  faltaEnvido: 0.88,
  blefeEnvido: 0.1,
};

export const TORRE: readonly Lutador[] = [
  {
    id: 'peao',
    nome: 'O Peão',
    estilo: 'Aprendeu a jogar ontem. Joga qualquer carta e corre fácil.',
    perfil: { leitura: 3, distracao: 1, truco: 0.97, retruco: 2, valeQuatro: 2, aceita: 0.85, blefe: 0, desconfianca: 0, malicia: 0, envido: 0.93, aceitaEnvido: 0.85, realEnvido: 2, faltaEnvido: 1, blefeEnvido: 0 },
  },
  {
    id: 'posteiro',
    nome: 'O Posteiro',
    estilo: 'Cauteloso. Só canta com jogo na mão.',
    perfil: { leitura: 4, distracao: 0.85, truco: 0.92, retruco: 0.97, valeQuatro: 2, aceita: 0.72, blefe: 0.02, desconfianca: 0.1, malicia: 0, envido: 0.85, aceitaEnvido: 0.72, realEnvido: 0.97, faltaEnvido: 1, blefeEnvido: 0 },
  },
  {
    id: 'domador',
    nome: 'O Domador',
    estilo: 'Teimoso. Quer quase todo truco, mesmo sem carta.',
    perfil: { leitura: 5, distracao: 0.75, truco: 0.85, retruco: 0.93, valeQuatro: 0.97, aceita: 0.15, blefe: 0.03, desconfianca: 0.9, malicia: 0, envido: 0.85, aceitaEnvido: 0.25, realEnvido: 0.95, faltaEnvido: 1, blefeEnvido: 0.02 },
  },
  {
    id: 'tropeiro',
    nome: 'O Tropeiro',
    estilo: 'Honesto e atento. Blefa pouco.',
    perfil: { leitura: 8, distracao: 0.4, truco: 0.8, retruco: 0.88, valeQuatro: 0.93, aceita: 0.58, blefe: 0.05, desconfianca: 0.3, malicia: 0, envido: 0.75, aceitaEnvido: 0.6, realEnvido: 0.9, faltaEnvido: 0.97, blefeEnvido: 0.02 },
  },
  {
    id: 'capataz',
    nome: 'O Capataz',
    estilo: 'Fanfarrão. Truca à toa para te assustar.',
    perfil: { leitura: 10, distracao: 0.25, truco: 0.72, retruco: 0.82, valeQuatro: 0.9, aceita: 0.5, blefe: 0.3, desconfianca: 0.6, malicia: 0, envido: 0.68, aceitaEnvido: 0.52, realEnvido: 0.88, faltaEnvido: 0.95, blefeEnvido: 0.12 },
  },
  {
    id: 'comadre',
    nome: 'A Comadre',
    estilo: 'Rainha do envido. Canta e sobe por qualquer ponto.',
    perfil: { ...MESTRE, leitura: 10, distracao: 0.25, aceita: 0.45, blefe: 0.12, envido: 0.42, realEnvido: 0.72, blefeEnvido: 0.2 },
  },
  {
    id: 'castelhano',
    nome: 'O Castelhano',
    estilo: 'Matreiro. Esconde jogo bom e te espera no retruco.',
    perfil: { ...MESTRE, leitura: 12, distracao: 0.05, malicia: 0.45, retruco: 0.66, aceita: 0.38 },
  },
  {
    id: 'juiz_de_paz',
    nome: 'O Juiz de Paz',
    estilo: 'Conta todas as cartas e quase não erra.',
    perfil: MESTRE,
  },
  {
    id: 'lobisomem',
    nome: 'O Lobisomem',
    estilo: 'Assombração. Fareja uma parte das tuas cartas.',
    perfil: MESTRE,
    espiada: 0.3,
  },
  {
    id: 'boitata',
    nome: 'O Boitatá',
    estilo: 'Dono da torre. Enxerga quase tudo o que tens na mão.',
    perfil: MESTRE,
    espiada: 0.6,
  },
];

/**
 * Adversário do jogo rápido de quem espera na fila: um da torre que não espia as cartas, sem repetir
 * o último.
 */
export function sortearTreino(sorteio: number, anterior?: string): Lutador {
  const podem = TORRE.filter((l) => !l.espiada && l.id !== anterior);
  return podem[Math.floor(sorteio * podem.length)]!;
}

export function botDoLutador(l: Lutador): Bot {
  return criarBot(l.perfil, { espiada: l.espiada });
}
