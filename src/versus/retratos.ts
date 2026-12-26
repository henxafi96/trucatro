import { TORRE } from '../ia/torre';

/**
 * Retratos de perfil que se ganham na torre: vencer um adversário abre o retrato dele e, do andar 4
 * em diante, também o de uma assombração. Todos os outros são livres desde o começo.
 */
const ASSOMBRACAO_DO_ANDAR: Record<string, string> = {
  tropeiro: 'fantasma_tropeiro',
  capataz: 'porca_dos_sete_leitoes',
  comadre: 'noiva_da_serra',
  castelhano: 'mula_sem_cabeca',
  juiz_de_paz: 'baile_dos_enforcados',
  lobisomem: 'mae_dagua',
  boitata: 'teiniagua',
};

/** Os retratos que cada andar dá, na ordem da torre. */
export const RETRATOS_DA_TORRE: readonly (readonly string[])[] = TORRE.map(({ id }) => (ASSOMBRACAO_DO_ANDAR[id] ? [id, ASSOMBRACAO_DO_ANDAR[id]] : [id]));

/** O andar (índice) que dá este retrato, ou null se ele é livre. */
export function andarDoRetrato(id: string): number | null {
  const i = RETRATOS_DA_TORRE.findIndex((r) => r.includes(id));
  return i < 0 ? null : i;
}

/** `vencidos`: quantos andares o jogador já venceu numa subida (`Subida.melhor`). `guardados`: os que ele já usava antes. */
export function retratoAberto(id: string, vencidos: number, guardados: readonly string[] = []): boolean {
  const andar = andarDoRetrato(id);
  return andar === null || andar < vencidos || guardados.includes(id);
}
