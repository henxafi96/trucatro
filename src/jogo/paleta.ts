/**
 * As quatro tintas da gravura (a paleta "Geada") e as poucas sobras delas para letra pequena.
 * É o único lugar com as cores do jogo: as telas (`desenho.ts`) e os geradores de arte
 * (`scripts/`) leem daqui. Depois de mudar, rode `npm run arte`.
 */
export const PALETA = {
  /** Tinta escura: contornos, letras e a noite. */
  tinta: '#17202a',
  /** A tinta um pouco mais clara: cortes na noite e blocos escuros. */
  tintaClara: '#273340',
  /** Cor do chão: o campo com geada. */
  campo: '#9db3b3',
  /** O campo um pouco mais escuro, só para textura. */
  campoEscuro: '#889f9f',
  papel: '#f0ece0',
  /** Papel envelhecido, para separar blocos dentro dos painéis. */
  papelSombra: '#dcd8ca',
  /** Destaque: lenço, naipes vermelhos, perigo e a ação mais forte. */
  colorado: '#b23323',
  /** Destaque para letra pequena em cima do papel. */
  coloradoEscuro: '#912517',
  /** Destaque para letra pequena em cima da tinta. */
  coloradoClaro: '#ee8573',
  /** Texto secundário em cima do papel. */
  cinza: '#4f5c66',
  /** Texto secundário em cima da tinta. */
  cinzaClaro: '#b9c4c6',
  /** Botão que não dá para usar agora. */
  apagado: '#b4b8b2',
} as const;
