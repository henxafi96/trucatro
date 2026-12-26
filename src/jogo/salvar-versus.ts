import type { AparelhosDaRoda } from '../rede/sala-roda';
import type { Roda } from '../regras';
import type { EstadoDuelo, Perfil } from '../versus/duelo';
import type { EstadoEquipes, Pessoa } from '../versus/equipes';
import { TORRE } from '../ia/torre';
import { retratoAberto } from '../versus/retratos';
import { type DadosSubida, Subida } from '../versus/torneio';

/** O que o modo versus guarda no aparelho: quem é você, a subida da torre e a última sala. */

const CHAVE_PERFIL = 'trucatro.versus.perfil.v1';
const CHAVE_TORRE = 'trucatro.versus.torre.v1';
const CHAVE_RECORDE = 'trucatro.versus.recorde.v1';
const CHAVE_RETRATOS = 'trucatro.versus.retratos.v1';
const CHAVE_SALA = 'trucatro.versus.sala.v1';
const CHAVE_EQUIPES = 'trucatro.versus.equipes.v1';

function ler<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: unknown): void {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // Sem armazenamento (navegação privada): vale só nesta sessão.
  }
}

export function carregarPerfil(): Perfil {
  return { nome: '', retrato: 'bolicheiro', ...ler<Partial<Perfil>>(CHAVE_PERFIL) };
}
export const salvarPerfil = (p: Perfil) => gravar(CHAVE_PERFIL, p);

export function carregarSubida(): Subida {
  const dados = ler<DadosSubida>(CHAVE_TORRE);
  if (!dados) return new Subida();
  try {
    return Subida.deDados(dados);
  } catch {
    // A luta guardada não abre nesta versão: mantém o andar e recomeça só a luta.
    return Subida.deDados({ ...dados, luta: null });
  }
}
export const salvarSubida = (s: Subida) => gravar(CHAVE_TORRE, s.paraDados());

/** Menor número de derrotas numa torre vencida, ou null se nunca venceu. */
export const carregarRecorde = () => ler<number>(CHAVE_RECORDE);
export const salvarRecorde = (quedas: number) => gravar(CHAVE_RECORDE, quedas);

/**
 * Retratos da torre que o jogador tem sem ter vencido o andar: o que ele já usava antes de existirem
 * retratos trancados, ou o que veio com a conta recuperada.
 */
function retratosGuardados(): string[] {
  const guardados = ler<string[]>(CHAVE_RETRATOS);
  if (Array.isArray(guardados)) return guardados;
  const usado = ler<Partial<Perfil>>(CHAVE_PERFIL)?.retrato;
  const primeiros = usado ? [usado] : [];
  gravar(CHAVE_RETRATOS, primeiros);
  return primeiros;
}
export const guardarRetrato = (id: string) => gravar(CHAVE_RETRATOS, [...new Set([...retratosGuardados(), id])]);

/** Diz quais retratos este jogador pode usar. */
export function conferirRetratos(): (id: string) => boolean {
  const guardados = retratosGuardados();
  // Quem venceu a torre antes de ela guardar o melhor andar só tem o recorde.
  const vencidos = carregarRecorde() !== null ? TORRE.length : carregarSubida().melhor;
  return (id) => retratoAberto(id, vencidos, guardados);
}

export interface SalaSalva {
  codigo: string;
  anfitriao: boolean;
  estado: EstadoDuelo;
  adversario: string;
}
export const carregarSala = () => ler<SalaSalva>(CHAVE_SALA);
export const salvarSala = (s: SalaSalva | null) => gravar(CHAVE_SALA, s);

/** A última partida de 2x2 ou de 3x3 com testa. */
export interface EquipesSalvas {
  n: Roda;
  codigo: string;
  anfitriao: boolean;
  /** O meu lugar na sala. */
  eu: Pessoa;
  /** Só no anfitrião: de que aparelho é cada lugar, e a partida. */
  aparelhos?: AparelhosDaRoda<Pessoa>;
  estado: EstadoEquipes | null;
}
export const carregarEquipes = () => ler<EquipesSalvas>(CHAVE_EQUIPES);
export const salvarEquipes = (s: EquipesSalvas | null) => gravar(CHAVE_EQUIPES, s);
