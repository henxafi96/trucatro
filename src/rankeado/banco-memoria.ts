import type { Banco, JogadorGuardado, NovaPartida, PartidaGuardada, Recado } from './servidor';
import type { Contagem, ErroDoJogo } from './uso';

/** Banco na memória, com o mesmo comportamento das funções SQL. Só para os testes. */
export class BancoNaMemoria implements Banco {
  jogadores = new Map<string, JogadorGuardado>();
  chaves = new Map<string, string>();
  partidas = new Map<string, PartidaGuardada & { criada: number }>();
  fila = new Map<string, { desde: number; visto: number }>();
  salas = new Map<string, { dono: string; visto: number }>();
  limites = new Map<string, number>();
  recados: Recado[] = [];
  contagens: Record<string, number> = {};
  erros = new Map<string, ErroDoJogo & { vezes: number }>();

  async acordar() {}
  async criarJogador(j: JogadorGuardado, chave: string) {
    this.jogadores.set(j.id, { ...j });
    this.chaves.set(chave, j.id);
  }
  async jogadorDaChave(chave: string) {
    const id = this.chaves.get(chave);
    return id ? { ...this.jogadores.get(id)! } : null;
  }
  async jogador(id: string) {
    return { ...this.jogadores.get(id)! };
  }
  async mudarPerfil(id: string, nome: string, retrato: string) {
    Object.assign(this.jogadores.get(id)!, { nome, retrato });
  }
  async partidaAberta(id: string) {
    return structuredClone([...this.partidas.values()].find((p) => !p.fim && p.jogadores.includes(id)) ?? null);
  }
  async lerPartida(id: string) {
    return structuredClone(this.partidas.get(id) ?? null);
  }
  async guardarPartida(p: PartidaGuardada, antes: number) {
    const daqui = this.partidas.get(p.id)!;
    if (daqui.versao !== antes || daqui.fim) return false;
    this.partidas.set(p.id, { ...structuredClone(p), criada: daqui.criada });
    if (p.fim && p.vencedor !== null && p.vale) {
      p.jogadores.forEach((id, i) => {
        const j = this.jogadores.get(id)!;
        j.elo = Math.max(100, j.elo + p.deltas[i]!);
        j.jogos++;
        if (p.vencedor === i) j.vitorias++;
      });
    }
    return true;
  }
  private sentar(a: string, b: string, nova: NovaPartida, umDiaAtras: number, limite: number): string {
    const juntos = [...this.partidas.values()].filter((p) => p.vale && p.fim !== 'cancelada' && p.criada > umDiaAtras && p.jogadores.includes(a) && p.jogadores.includes(b)).length;
    this.partidas.set(nova.id, {
      ...structuredClone(nova),
      jogadores: [a, b],
      elos: [this.jogadores.get(a)!.elo, this.jogadores.get(b)!.elo],
      versao: 1,
      chegou: [false, false],
      vale: juntos < limite,
      fim: null,
      vencedor: null,
      deltas: [0, 0],
      criada: nova.prazo,
    });
    for (const j of [a, b]) void this.sairDaEspera(j);
    return nova.id;
  }
  private livre(id: string) {
    return ![...this.partidas.values()].some((p) => !p.fim && p.jogadores.includes(id));
  }
  async entrarNaFila(id: string, nova: NovaPartida, agora: number, vistoDesde: number, umDiaAtras: number, limite: number) {
    const meu = this.jogadores.get(id)!.elo;
    const outros = [...this.fila].filter(([j, f]) => j !== id && f.visto >= vistoDesde && this.livre(j));
    outros.sort(([a, fa], [b, fb]) => Math.abs(this.jogadores.get(a)!.elo - meu) - Math.abs(this.jogadores.get(b)!.elo - meu) || fa.desde - fb.desde);
    if (outros[0]) return this.sentar(outros[0][0], id, nova, umDiaAtras, limite);
    this.fila.set(id, { desde: this.fila.get(id)?.desde ?? agora, visto: agora });
    return null;
  }
  async abrirSala(id: string, codigo: string, agora: number) {
    const minha = [...this.salas].find(([, s]) => s.dono === id);
    let c = minha?.[0] ?? codigo;
    while (!minha && this.salas.has(c)) c = String((Number(c) + 1) % 10_000).padStart(4, '0');
    this.salas.set(c, { dono: id, visto: agora });
    return c;
  }
  async entrarNaSala(id: string, codigo: string, nova: NovaPartida, vistoDesde: number, umDiaAtras: number, limite: number) {
    const s = this.salas.get(codigo);
    if (!s || s.dono === id || s.visto < vistoDesde || !this.livre(s.dono)) return null;
    return this.sentar(s.dono, id, nova, umDiaAtras, limite);
  }
  async sairDaEspera(id: string) {
    this.fila.delete(id);
    for (const [c, s] of this.salas) if (s.dono === id) this.salas.delete(c);
  }
  async topo(quantos: number) {
    return [...this.jogadores.values()].filter((j) => j.jogos > 0).sort((a, b) => b.elo - a.elo).slice(0, quantos);
  }
  async posicao(elo: number) {
    return 1 + [...this.jogadores.values()].filter((j) => j.jogos > 0 && j.elo > elo).length;
  }
  async dentroDoLimite(oQue: string, hora: number, maximo: number) {
    const k = `${oQue}@${hora}`;
    this.limites.set(k, (this.limites.get(k) ?? 0) + 1);
    return this.limites.get(k)! <= maximo;
  }
  async guardarRecado(r: Recado) {
    this.recados.push(r);
  }
  async contarUso(contagens: Contagem[]) {
    for (const [oque, detalhe] of contagens) {
      const k = `${oque}:${detalhe}`;
      this.contagens[k] = (this.contagens[k] ?? 0) + 1;
    }
  }
  async anotarErro(assinatura: string, e: ErroDoJogo) {
    const k = `${assinatura}@${e.versao}`;
    this.erros.set(k, { ...(this.erros.get(k) ?? e), vezes: (this.erros.get(k)?.vezes ?? 0) + 1 });
  }
}
