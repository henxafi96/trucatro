import { Corrida, type DadosCorrida, type DadosDupla } from '../regras';

const CHAVE = 'trucatro.corrida.v1';

/** Na dupla, quem guarda (e manda ao parceiro) é a sessão. */
let guardarDupla: () => void = () => {};
export function aoSalvarEmDupla(f: () => void): void {
  guardarDupla = f;
}

export function salvarCorrida(c: Corrida): void {
  if (c.emDupla) return guardarDupla();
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

const CHAVE_DUPLA = 'trucatro.dupla.v1';

/** Corrida em dupla guardada neste aparelho, com a sala em que ela continua. */
export interface DuplaSalva {
  codigo: string;
  anfitriao: boolean;
  dados: DadosDupla;
}

export function salvarDupla(d: DuplaSalva | null): void {
  try {
    if (d) localStorage.setItem(CHAVE_DUPLA, JSON.stringify(d));
    else localStorage.removeItem(CHAVE_DUPLA);
  } catch {
    // sem armazenamento
  }
}

export function carregarDupla(): DuplaSalva | null {
  try {
    const bruto = localStorage.getItem(CHAVE_DUPLA);
    return bruto ? (JSON.parse(bruto) as DuplaSalva) : null;
  } catch {
    return null;
  }
}
