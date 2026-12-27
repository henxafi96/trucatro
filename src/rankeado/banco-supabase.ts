import type { Jogador } from '../regras/mao';
import type { DadosDaPartida } from './partida-servidor';
import type { Banco, JogadorGuardado, NovaPartida, PartidaGuardada, Recado } from './servidor';
import type { Contagem, ErroDoJogo } from './uso';
import type { FimDaPartida } from './vista';

interface Linha {
  id: string;
  j0: string;
  j1: string;
  elo0: number;
  elo1: number;
  dados: DadosDaPartida;
  versao: number;
  chegou0: boolean;
  chegou1: boolean;
  prazo: number;
  vale: boolean;
  fim: FimDaPartida | null;
  vencedor: Jogador | null;
  delta0: number;
  delta1: number;
}

const COLUNAS = 'id,nome,retrato,elo,jogos,vitorias,canal';
const uuid = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Id estranho.');
  return id;
};

const daLinha = (l: Linha): PartidaGuardada => ({
  id: l.id,
  jogadores: [l.j0, l.j1],
  elos: [l.elo0, l.elo1],
  dados: l.dados,
  versao: l.versao,
  chegou: [l.chegou0, l.chegou1],
  prazo: l.prazo,
  vale: l.vale,
  fim: l.fim,
  vencedor: l.vencedor,
  deltas: [l.delta0, l.delta1],
});

/** O banco de verdade, pela API de dados do Supabase. As funções SQL ficam em `supabase/migrations/`. */
export class BancoSupabase implements Banco {
  constructor(private readonly url: string, private readonly segredo: string) {}

  private async pedir<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
    const r = await fetch(`${this.url}/rest/v1/${caminho}`, {
      method: metodo,
      headers: { apikey: this.segredo, 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const texto = await r.text();
    if (!r.ok) throw new Error(`Banco: ${metodo} ${caminho.split('?')[0]} deu ${r.status}: ${texto.slice(0, 300)}`);
    return (texto ? JSON.parse(texto) : null) as T;
  }
  private chamar<T>(funcao: string, corpo: unknown): Promise<T> {
    return this.pedir<T>(`rpc/${funcao}`, 'POST', corpo);
  }

  async acordar() {
    await this.pedir('jogadores?select=id&limit=1');
  }
  async criarJogador(j: JogadorGuardado, chave: string) {
    await this.pedir('jogadores', 'POST', { ...j, chave });
  }
  async jogadorDaChave(chave: string) {
    return (await this.pedir<JogadorGuardado[]>(`jogadores?chave=eq.${encodeURIComponent(chave)}&select=${COLUNAS}`))[0] ?? null;
  }
  async jogador(id: string) {
    const [j] = await this.pedir<JogadorGuardado[]>(`jogadores?id=eq.${uuid(id)}&select=${COLUNAS}`);
    if (!j) throw new Error('Jogador sumiu.');
    return j;
  }
  async mudarPerfil(id: string, nome: string, retrato: string) {
    await this.pedir(`jogadores?id=eq.${uuid(id)}`, 'PATCH', { nome, retrato });
  }
  async partidaAberta(id: string) {
    const [l] = await this.pedir<Linha[]>(`partidas?fim=is.null&or=(j0.eq.${uuid(id)},j1.eq.${uuid(id)})&limit=1`);
    return l ? daLinha(l) : null;
  }
  async lerPartida(id: string) {
    const [l] = await this.pedir<Linha[]>(`partidas?id=eq.${uuid(id)}`);
    return l ? daLinha(l) : null;
  }
  guardarPartida(p: PartidaGuardada, antes: number) {
    return this.chamar<boolean>('guardar_partida', {
      p_id: p.id, p_antes: antes, p_versao: p.versao, p_dados: p.dados, p_chegou0: p.chegou[0], p_chegou1: p.chegou[1],
      p_prazo: p.prazo, p_fim: p.fim, p_vencedor: p.vencedor, p_delta0: p.deltas[0], p_delta1: p.deltas[1],
    });
  }
  entrarNaFila(id: string, nova: NovaPartida, agora: number, vistoDesde: number, umDiaAtras: number, limite: number) {
    return this.chamar<string | null>('entrar_na_fila', {
      p_eu: id, p_id: nova.id, p_dados: nova.dados, p_prazo: nova.prazo, p_agora: agora, p_visto: vistoDesde,
      p_desde: new Date(umDiaAtras).toISOString(), p_limite: limite,
    });
  }
  abrirSala(id: string, codigo: string, agora: number) {
    return this.chamar<string>('abrir_sala', { p_eu: id, p_codigo: codigo, p_agora: agora });
  }
  entrarNaSala(id: string, codigo: string, nova: NovaPartida, vistoDesde: number, umDiaAtras: number, limite: number) {
    return this.chamar<string | null>('entrar_na_sala', {
      p_eu: id, p_codigo: codigo, p_id: nova.id, p_dados: nova.dados, p_prazo: nova.prazo, p_visto: vistoDesde,
      p_desde: new Date(umDiaAtras).toISOString(), p_limite: limite,
    });
  }
  async sairDaEspera(id: string) {
    await Promise.all([this.pedir(`fila?jogador=eq.${uuid(id)}`, 'DELETE'), this.pedir(`salas?dono=eq.${uuid(id)}`, 'DELETE')]);
  }
  topo(quantos: number) {
    return this.pedir<JogadorGuardado[]>(`jogadores?jogos=gt.0&order=elo.desc,jogos.desc&limit=${quantos}&select=${COLUNAS}`);
  }
  async posicao(elo: number) {
    const r = await fetch(`${this.url}/rest/v1/jogadores?jogos=gt.0&elo=gt.${Math.floor(elo)}&select=id&limit=1`, { headers: { apikey: this.segredo, Prefer: 'count=exact' } });
    await r.body?.cancel();
    return 1 + (Number(r.headers.get('content-range')?.split('/')[1]) || 0);
  }
  dentroDoLimite(oQue: string, hora: number, maximo: number) {
    return this.chamar<boolean>('dentro_do_limite', { p_oque: oQue, p_hora: hora, p_maximo: maximo });
  }
  async guardarRecado(r: Recado) {
    await this.pedir('recados', 'POST', r);
  }
  async contarUso(contagens: Contagem[]) {
    await this.chamar('contar_uso', { p_contagens: contagens });
  }
  async anotarErro(assinatura: string, e: ErroDoJogo) {
    await this.chamar('anotar_erro', { p_assinatura: assinatura, p_versao: e.versao, p_mensagem: e.mensagem, p_pilha: e.pilha, p_cena: e.cena, p_aparelho: e.aparelho });
  }
}
