/**
 * As falas prontas que um jogador manda na mesa, cada uma com a sua careta (`public/caretas/`).
 * Pela rede vai só a posição na lista: fala nova entra no fim, para os aparelhos com versões
 * diferentes do jogo continuarem se entendendo.
 */
export const FALAS = [
  { careta: 'contente', texto: 'Bem jogado!' },
  { careta: 'piscando', texto: 'Te conheço, tchê!' },
  { careta: 'rindo', texto: 'Quá quá quá!' },
  { careta: 'espantado', texto: 'Que sorte, hein?' },
  { careta: 'brabo', texto: 'Mas bah!' },
  { careta: 'suando', texto: 'Escapei por pouco' },
  { careta: 'dormindo', texto: 'Joga, vivente!' },
  { careta: 'triste', texto: 'Me quebrou...' },
] as const;

/** O que chega de outro aparelho pode ser qualquer coisa. */
export const falaValida = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < FALAS.length;
