import type { AparelhosDoTrio } from '../rede/sala-trio';
import { Corrida, type DadosCorrida, type AssentoJogador, type DadosDupla } from '../regras';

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

const CHAVE_DUPLA = { 2: 'trucatro.dupla.v1', 3: 'trucatro.trio.v1' } as const;

/** Corrida em dupla ou em trio guardada neste aparelho, com a sala em que ela continua. */
export interface DuplaSalva {
  codigo: string;
  anfitriao: boolean;
  /** O meu lugar. Os saves de dupla antigos não têm: 0 é o anfitrião e 2 o convidado. */
  lugar?: AssentoJogador;
  /** No anfitrião do trio: de que aparelho é cada lugar. Os saves antigos não têm. */
  aparelhos?: AparelhosDoTrio;
  dados: DadosDupla;
}

export const lugarNaDupla = (d: DuplaSalva): AssentoJogador => d.lugar ?? (d.anfitriao ? 0 : 2);

export function salvarDupla(pessoas: 2 | 3, d: DuplaSalva | null): void {
  try {
    if (d) localStorage.setItem(CHAVE_DUPLA[pessoas], JSON.stringify(d));
    else localStorage.removeItem(CHAVE_DUPLA[pessoas]);
  } catch {
    // sem armazenamento
  }
}

export function carregarDupla(pessoas: 2 | 3): DuplaSalva | null {
  try {
    const bruto = localStorage.getItem(CHAVE_DUPLA[pessoas]);
    return bruto ? (JSON.parse(bruto) as DuplaSalva) : null;
  } catch {
    return null;
  }
}
