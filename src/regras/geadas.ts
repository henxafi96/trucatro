/**
 * Geadas: níveis de dificuldade da corrida. Cada uma soma a regra das anteriores.
 * A escada foi medida com corridas simuladas (`npm run simular -- geadas`): o jogador virtual bom vai
 * de ~65% de vitórias sem Geada a ~11% na última, e o casual de ~30% a ~3%.
 */
export const GEADAS: readonly string[] = [
  'O Capataz não pode ser pulado.',
  'As metas de Glória são 10% maiores.',
  'O teto dos juros cai 2 pila.',
  'Vencer o Peão paga 1 pila a menos.',
  'Trocar a mercadoria custa 1 pila a mais.',
  'As metas de Glória são 20% maiores (em vez de 10%).',
  'O adversário fecha a mesa com 1 tento a menos.',
  'Você tem 1 mate a menos por mesa.',
];
export const MAIOR_GEADA = GEADAS.length;

/** O que a Geada muda na corrida, já somadas as anteriores. */
export interface RegrasDaGeada {
  semPularCapataz: boolean;
  fatorMeta: number;
  menosTetoJuros: number;
  menosPremioPeao: number;
  maisCustoTroca: number;
  menosTentos: number;
  menosMates: number;
}

export function regrasDaGeada(geada: number): RegrasDaGeada {
  return {
    semPularCapataz: geada >= 1,
    fatorMeta: geada >= 6 ? 1.2 : geada >= 2 ? 1.1 : 1,
    menosTetoJuros: geada >= 3 ? 2 : 0,
    menosPremioPeao: geada >= 4 ? 1 : 0,
    maisCustoTroca: geada >= 5 ? 1 : 0,
    menosTentos: geada >= 7 ? 1 : 0,
    menosMates: geada >= 8 ? 1 : 0,
  };
}

/** As regras que valem numa Geada, para mostrar ao jogador (a meta de 20% toma o lugar da de 10%). */
export function textosDaGeada(geada: number): string[] {
  return GEADAS.slice(0, geada).filter((_, i) => !(i === 1 && geada >= 6)).map((t) => t.replace(' (em vez de 10%)', ''));
}
