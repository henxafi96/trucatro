import type { RealtimeClient } from '@supabase/realtime-js';
import type { Aviso, FichaDoJogador } from '../rankeado/servidor';
import type { VistaDaPartida } from '../rankeado/vista';
import { carregarPerfil } from './salvar-versus';

/**
 * Conversa com o servidor do jogo: conta, fila, rankeado e recados. O endereço e a chave abaixo são
 * públicos de propósito: sozinhos não abrem tabela nenhuma, só chamam a função `jogo`, que
 * confere tudo. `VITE_SERVIDOR_JOGO=http://localhost:9300` troca por um servidor de teste.
 */
const PROPRIO = import.meta.env?.VITE_SERVIDOR_JOGO as string | undefined;
const ENDERECO = PROPRIO ?? 'https://plqoyxoxonzbacatwncd.supabase.co';
const CHAVE_PUBLICA = 'sb_publishable_6fjFfkfG4QD5oyQYiGMAuQ_65MDLHrO';

/**
 * O banco fica em São Paulo e cada lance o consulta várias vezes: a função roda ao lado dele, e não
 * perto de quem joga, para a volta longa acontecer uma vez só.
 */
const REGIAO = PROPRIO ? '' : '?forceFunctionRegion=sa-east-1';

const CHAVE_CONTA = 'trucatro.conta.v1';

export class ErroDoServidor extends Error {
  /** `rede`: nem chegou lá. Os outros códigos são os de `Recusa`. */
  constructor(readonly codigo: string, mensagem: string) {
    super(mensagem);
  }
}

export async function pedir<T>(op: string, dados: Record<string, unknown> = {}): Promise<T> {
  let r: Response;
  let corpo: unknown;
  try {
    r = await fetch(`${ENDERECO}/functions/v1/jogo${REGIAO}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CHAVE_PUBLICA },
      body: JSON.stringify({ ...dados, op }),
      signal: AbortSignal.timeout(15_000),
    });
    corpo = await r.json();
  } catch {
    throw new ErroDoServidor('rede', 'Não consegui falar com o servidor. Confira a internet e tente de novo.');
  }
  const { erro, mensagem } = corpo as { erro?: string; mensagem?: string };
  if (!r.ok) throw new ErroDoServidor(erro ?? 'servidor', mensagem ?? 'O servidor não respondeu direito. Tente de novo.');
  return corpo as T;
}

// ---------- Conta ----------

let naMemoria: string | null = null;

export function chaveDaConta(): string | null {
  try {
    return localStorage.getItem(CHAVE_CONTA) ?? naMemoria;
  } catch {
    return naMemoria;
  }
}

function guardarChave(chave: string): void {
  naMemoria = chave;
  try {
    localStorage.setItem(CHAVE_CONTA, chave);
  } catch {
    // Sem armazenamento: a conta vale até fechar o jogo.
  }
}

/** "ABCDE-FGHJK-LMNPQ-RSTUV": mais fácil de copiar à mão. */
export const codigoBonito = (chave: string) => chave.match(/.{1,5}/g)!.join('-');

/** A ficha do jogador; quem ainda não tem conta ganha uma, com o nome e o retrato do aparelho. */
export async function minhaFicha(): Promise<FichaDoJogador> {
  const { nome, retrato } = carregarPerfil();
  if (!chaveDaConta()) guardarChave((await pedir<{ chave: string }>('criar_conta', { nome, retrato })).chave);
  const ficha = await naConta<FichaDoJogador>('eu');
  if (nome && (ficha.nome !== nome || ficha.retrato !== retrato)) {
    await naConta('perfil', { nome, retrato });
    Object.assign(ficha, { nome, retrato });
  }
  return ficha;
}

/** Troca a conta deste aparelho pela do código. Só troca se o código existir. */
export async function recuperarConta(codigo: string): Promise<FichaDoJogador> {
  const chave = codigo.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const ficha = await pedir<FichaDoJogador>('eu', { chave });
  guardarChave(chave);
  return ficha;
}

export function naConta<T>(op: string, dados: Record<string, unknown> = {}): Promise<T> {
  return pedir<T>(op, { ...dados, chave: chaveDaConta() });
}

export const verPartida = async (partida: string, desde = 0) => (await naConta<{ vista: VistaDaPartida }>('ver', { partida, desde })).vista;

// ---------- Avisos ----------

/**
 * Escuta os avisos do servidor no canal secreto do jogador. `aoLigar` roda a cada vez que a ligação
 * fica de pé: o que foi avisado antes disso se perdeu, então é hora de perguntar.
 */
export function escutar(canal: string, aoAviso: (a: Aviso) => void, aoLigar: () => void): () => void {
  let cliente: RealtimeClient | null = null;
  let parou = false;
  void import('@supabase/realtime-js').then(
    ({ RealtimeClient: Cliente }) => {
      if (parou) return;
      cliente = new Cliente(`${ENDERECO.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: CHAVE_PUBLICA } });
      cliente
        .channel(canal)
        .on('broadcast', { event: 'aviso' }, (m) => !parou && aoAviso(m.payload as Aviso))
        .subscribe((estado) => {
          if (!parou && estado === 'SUBSCRIBED') aoLigar();
        });
    },
    () => {}, // sem a biblioteca, ficam as perguntas de tempos em tempos
  );
  return () => {
    parou = true;
    void cliente?.disconnect();
  };
}
