/** Figuras das cartas: sota = peão novo, cavalo = o crioulo, rei = estancieiro velho de coroa. Caixa de 200 × 200. */
import { B, G, K, T, V } from '../gravura/base';
import { cavalo, gaucho } from '../gravura/gaucho';
import { cenario } from '../gravura/paisagem';

const busto = (c: string) => G('translate(8 14) scale(.615)', c);

/** `vermelho`: copas e ouros, com o pala na tinta de destaque. */
export function figura(numero: number, vermelho: boolean): string {
  const pala = vermelho ? K : T;
  const lenco = vermelho ? B : K;
  if (numero === 11) return cenario(V, B, T, 6) + G('translate(-4 2)', cavalo());
  if (numero === 10) return cenario(V, B, T, 5) + busto(gaucho({ barba: 'nenhuma', pala, lenco, faixa: vermelho ? K : V }));
  return cenario(V, B, T, 4) + busto(gaucho({ chap: 'coroa', branca: true, pala, lenco }));
}
