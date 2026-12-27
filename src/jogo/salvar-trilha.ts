import { type Corrida, type OpcoesCorrida, type PassoDaTrilha, type Progresso, amuletosTrancados, conferirTrilha, lerProgresso, progressoDoHistorico } from '../regras';
import { carregarRegistro } from './registro';
import { carregarDupla } from './salvar';

const CHAVE = 'trucatro.trilha.v1';
let atual: Progresso | null = null;

function guardar(p: Progresso): void {
  atual = p;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(p));
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
}

/**
 * Lê a trilha do aparelho. Na primeira vez, quem já tem corridas começa com o que já conquistou:
 * chamar ao abrir o jogo, antes de registrar qualquer corrida nova. `salva`: a corrida em andamento.
 */
export function abrirTrilha(salva: Corrida | null): Progresso {
  if (atual) return atual;
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) return (atual = lerProgresso(JSON.parse(bruto) as Partial<Progresso>));
  } catch {
    // dado estragado ou sem armazenamento: refaz pelo histórico
  }
  // As corridas de teste (conta nova ou dois montes da Glória) não contam.
  const antigas = carregarRegistro().filter((r) => !r.contaNova && !r.doisMontes).map((r) => ({ venceu: r.resultado === 'vitoria', pago: r.pago, baralho: r.baralho }));
  const emAndamento = [salva?.contaEmTeste ? undefined : salva?.pago, carregarDupla(2)?.dados.jogadores[0].corrida.pago, carregarDupla(3)?.dados.jogadores[0].corrida.pago];
  for (const pago of emAndamento) if (pago) antigas.push({ venceu: false, pago, baralho: undefined });
  guardar(progressoDoHistorico(antigas));
  return atual!;
}

export const trilha = (): Progresso => atual ?? abrirTrilha(null);

/** Confere uma corrida depois de cada mesa (ou ao abandonar) e devolve o que ela abriu. Chamar uma vez só por mesa. */
export function conferirNaTrilha(c: Corrida): PassoDaTrilha[] {
  const { progresso, novos } = conferirTrilha(trilha(), c);
  guardar(progresso);
  return novos;
}

export function mudarTudoAberto(aberto: boolean): void {
  guardar({ ...trilha(), tudoAberto: aberto || undefined });
}

/** O que uma corrida nova recebe da trilha. */
export function opcoesDaTrilha(geada: number): OpcoesCorrida {
  const p = trilha();
  return { geada, trancados: amuletosTrancados(p), estreias: p.estreias };
}
