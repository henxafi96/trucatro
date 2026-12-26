/**
 * Figuras das cartas: sota = peão, cavalo = o crioulo encilhado, rei = estancieiro de coroa.
 * Desenhadas numa caixa de 200 × 200, no mesmo traço dos retratos.
 */
import { B, C, L, P, T, goiva, vezes } from '../gravura/base';
import { pessoa } from '../retratos/pessoas';

/** Cabeça de cavalo de perfil, com a crina e a rédea. `cor` é a tinta da crina. */
function cavalo(cor: string, metal: string): string {
  return (
    P('M112,204 C120,164 118,146 106,134 C92,138 78,150 62,158 C50,164 36,158 34,146 C33,138 42,128 50,114 C60,96 64,78 76,62 L80,34 L97,55 C126,52 152,72 164,104 C174,130 178,166 180,204Z', T) +
    P('M80,34 L97,55 C126,52 152,72 164,104 C174,130 178,166 180,204 L196,204 C198,150 190,96 166,68 C146,46 120,36 98,42Z', cor, `stroke="${T}" stroke-width="2"`) +
    P('M76,62 C70,50 84,44 98,50 C96,66 88,78 80,82Z', cor) +
    L('M51,114 L84,136 M92,60 L98,128 M84,136 L104,128', B, 7) +
    L('M100,126 C130,140 150,170 156,204', B, 6) +
    C(98, 126, 6.5, metal) +
    C(84, 136, 6.5, metal) +
    P('M70,88 L88,84 L84,96 L74,96Z', B) +
    C(47, 143, 4, B) +
    L('M44,155 L64,147', B, 3) +
    vezes(12, (i) => goiva(104 + i * 5.5, 74 + i * 10, 20, 150 - i * 6, 1.7, B)) +
    vezes(4, (i) => goiva(62 + i * 5, 116 - i * 9, 16, 115, 1.4, B)) +
    vezes(10, (i) => goiva(124 + i * 7, 54 + i * 13, 22, 60 + i * 3, 1.8, T))
  );
}

/** Desenho da figura; `cor` é a tinta das roupas e da coroa, `metal` a dos detalhes. */
export function figura(numero: number, cor: string, metal: string): string {
  if (numero === 11) return cavalo(cor, metal);
  if (numero === 10) return pessoa({ chapeu: 'aba', roupa: 'poncho', cor, lenco: cor, rosto: 'liso' });
  return pessoa({ chapeu: 'coroa', roupa: 'poncho', cor, lenco: cor, rosto: 'barba_branca' });
}
