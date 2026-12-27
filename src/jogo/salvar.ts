import type { AparelhosDoTrio } from '../rede/sala-trio';
import { Corrida, type DadosCorrida, MesaSolo, type AssentoJogador, type DadosDupla } from '../regras';

const CHAVE = 'trucatro.corrida.v1';

/** Na dupla, quem guarda (e manda ao parceiro) é a sessão. */
let guardarDupla: () => void = () => {};
export function aoSalvarEmDupla(f: () => void): void {
  guardarDupla = f;
}

/** Corridas de mentira (as aulas): nunca tomam o lugar da corrida salva. */
const deAula = new WeakSet<Corrida>();
export function naoGuardar(c: Corrida): void {
  deAula.add(c);
}

export const ehDeAula = (c: Corrida) => deAula.has(c);

export function salvarCorrida(c: Corrida): void {
  if (deAula.has(c)) return;
  if (c.emDupla) return guardarDupla();
  guardar(c.paraDados());
}

/** Salva a corrida com a mesa em andamento: chamar a cada lance. */
export function salvarMesa(m: MesaSolo): void {
  guardar(m.paraDados());
}

function guardar(d: DadosCorrida): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(d));
  } catch {
    // Sem armazenamento (navegação privada): o jogo segue sem salvar.
  }
}

/** A corrida salva e, se o jogo foi fechado no meio de uma mesa, a mesa de onde parou. */
export function carregarCorrida(): { corrida: Corrida; mesa: MesaSolo | null } | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const dados = JSON.parse(bruto) as DadosCorrida;
    const mesa = MesaSolo.deDados(dados);
    return { corrida: mesa?.corrida ?? Corrida.deDados(dados), mesa };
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
