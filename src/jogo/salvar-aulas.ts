/** Quais aulas já foram feitas neste aparelho. */
const CHAVE = 'trucatro.aulas.v1';

export function aulasFeitas(): Set<string> {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return new Set(Array.isArray(lista) ? (lista as string[]) : []);
  } catch {
    return new Set();
  }
}

export function marcarAula(id: string): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify([...aulasFeitas().add(id)]));
  } catch {
    // Sem armazenamento (navegação privada): vale só nesta sessão.
  }
}
