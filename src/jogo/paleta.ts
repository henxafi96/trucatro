/**
 * As quatro tintas da gravura. É o único lugar com as cores do jogo: as telas (`desenho.ts`)
 * e os geradores de arte (`scripts/`) leem daqui. Depois de mudar, rode `npm run cartas`.
 */
export const PALETA = {
  /** Tinta escura: contornos, letras e o fundo da mesa. */
  tinta: '#14120f',
  /** Cor do chão: fundos claros, cortes de luz e o botão de confirmar. */
  erva: '#a3bd3c',
  /** A cor do chão um pouco mais escura, só para textura. */
  ervaEscura: '#8da52c',
  papel: '#f6f3ea',
  /** Papel envelhecido, para separar blocos dentro dos painéis. */
  papelSombra: '#e4dfcf',
  /** Destaque: lua, naipes vermelhos, perigo e a ação mais forte. */
  colorado: '#d42a1e',
  /** Destaque para letra pequena em cima do papel. */
  coloradoEscuro: '#a81d13',
  /** Destaque para letra pequena em cima da tinta. */
  coloradoClaro: '#f0503f',
  /** Texto secundário em cima do papel. */
  cinza: '#57544a',
  /** Texto secundário em cima da tinta. */
  cinzaClaro: '#cfcabb',
  /** Botão que não dá para usar agora. */
  apagado: '#c9c4b4',
} as const;
