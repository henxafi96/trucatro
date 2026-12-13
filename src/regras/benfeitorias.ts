/**
 * Benfeitorias: melhorias permanentes compradas no Bolicho (como os vouchers do Balatro).
 * Cada uma tem uma versão melhorada, que só aparece depois de você ter a primeira.
 */

export type IdBenfeitoria =
  | 'prateleira_nova'
  | 'prateleira_cheia'
  | 'poco_dagua'
  | 'acude'
  | 'livro_caixa'
  | 'cofre_de_ferro'
  | 'mascate_amigo'
  | 'compadre_mascate'
  | 'capela'
  | 'igreja_matriz'
  | 'forja_propria'
  | 'ferreiro_da_casa'
  | 'sesmaria'
  | 'sesmaria_grande'
  | 'mangueira'
  | 'mangueira_de_pedra';

export interface DefinicaoBenfeitoria {
  nome: string;
  descricao: string;
  /** Benfeitoria que precisa ter antes (a versão melhorada só aparece depois dela). */
  requer?: IdBenfeitoria;
}

/** Preço de toda benfeitoria. */
export const PRECO_BENFEITORIA = 10;

export const BENFEITORIAS: Record<IdBenfeitoria, DefinicaoBenfeitoria> = {
  prateleira_nova: { nome: 'Prateleira Nova', descricao: 'O Bolicho oferece 1 amuleto a mais.' },
  prateleira_cheia: { nome: 'Prateleira Cheia', descricao: 'O Bolicho oferece mais 1 amuleto (2 a mais no total).', requer: 'prateleira_nova' },
  poco_dagua: { nome: "Poço d'Água", descricao: '+1 mate em cada mesa.' },
  acude: { nome: 'Açude', descricao: 'Mais 1 mate em cada mesa (2 a mais no total).', requer: 'poco_dagua' },
  livro_caixa: { nome: 'Livro-Caixa', descricao: 'O teto dos juros sobe para 7 pila.' },
  cofre_de_ferro: { nome: 'Cofre de Ferro', descricao: 'O teto dos juros sobe para 10 pila.', requer: 'livro_caixa' },
  mascate_amigo: { nome: 'Mascate Amigo', descricao: 'Trocar a mercadoria custa 2 pila a menos.' },
  compadre_mascate: { nome: 'Compadre Mascate', descricao: 'A primeira troca de mercadoria de cada visita é grátis.', requer: 'mascate_amigo' },
  capela: { nome: 'Capela', descricao: 'Benzeduras custam 1 pila a menos.' },
  igreja_matriz: { nome: 'Igreja Matriz', descricao: 'Cada benzedura sobe 2 níveis em vez de 1.', requer: 'capela' },
  forja_propria: { nome: 'Forja Própria', descricao: 'A Ferraria custa 4 pila em vez de 6.' },
  ferreiro_da_casa: { nome: 'Ferreiro da Casa', descricao: 'O preço para tirar carta do baralho para de subir.', requer: 'forja_propria' },
  sesmaria: { nome: 'Sesmaria', descricao: 'Amuletos raros aparecem o dobro de vezes.' },
  sesmaria_grande: { nome: 'Sesmaria Grande', descricao: 'Amuletos épicos também aparecem o dobro de vezes.', requer: 'sesmaria' },
  mangueira: { nome: 'Mangueira', descricao: 'Você carrega 1 amuleto a mais.' },
  mangueira_de_pedra: { nome: 'Mangueira de Pedra', descricao: 'Você carrega mais 1 amuleto (2 a mais no total).', requer: 'mangueira' },
};

export const IDS_BENFEITORIAS = Object.keys(BENFEITORIAS) as IdBenfeitoria[];

/** Benfeitorias que ainda podem aparecer, dado o que o jogador já tem. */
export function benfeitoriasDisponiveis(tem: readonly IdBenfeitoria[]): IdBenfeitoria[] {
  return IDS_BENFEITORIAS.filter((id) => !tem.includes(id) && (!BENFEITORIAS[id].requer || tem.includes(BENFEITORIAS[id].requer!)));
}
