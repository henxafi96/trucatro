import { Corrida, type DadosCorrida } from '../regras';

const CHAVE = 'trucatro.corrida.v1';

export function salvarCorrida(c: Corrida): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(c.paraDados()));
  } catch {
    // Sem armazenamento (navegação privada): o jogo segue sem salvar.
  }
}

export function carregarCorrida(): Corrida | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    return Corrida.deDados(JSON.parse(bruto) as DadosCorrida);
  } catch {
    return null;
  }
}

export function apagarCorrida(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // nada a fazer
  }
}
