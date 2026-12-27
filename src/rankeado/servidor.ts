import type { Aleatorio } from '../regras/cartas';
import type { Jogador } from '../regras/mao';
import { falaValida } from '../versus/falas';
import { ELO_INICIAL, PARTIDAS_POR_DIA_COM_O_MESMO, pontosEmJogo } from './elo';
import { ALVO, type DadosDaPartida, PartidaDoServidor } from './partida-servidor';
import { assinaturaDoErro, CONTAGENS_POR_PEDIDO, type Contagem, contagemValida, type ErroDoJogo, LIMITES_DO_ERRO, semEnderecos } from './uso';
import { type FimDaPartida, type VistaDaPartida, vistaDaMao } from './vista';

/**
 * O servidor do rankeado, sem saber em que banco guarda nem em que máquina roda: o `Banco` do
 * Supabase fica em `supabase/functions/jogo/`, e o dos testes, na memória (`banco-memoria.ts`).
 * Ele dá as cartas, confere cada lance pelas regras e decide quem venceu. Nada do que o celular
 * manda vale sem passar por aqui.
 */

export interface JogadorGuardado {
  id: string;
  nome: string;
  retrato: string;
  elo: number;
  jogos: number;
  vitorias: number;
  /** Endereço secreto por onde o servidor avisa este jogador. */
  canal: string;
}

export interface PartidaGuardada {
  id: string;
  jogadores: [string, string];
  /** Elo de cada um ao começar: é ele que entra na conta. */
  elos: [number, number];
  dados: DadosDaPartida;
  versao: number;
  chegou: [boolean, boolean];
  /** Até quando vai a vez (ou a chegada), em milissegundos. */
  prazo: number;
  vale: boolean;
  fim: FimDaPartida | null;
  vencedor: Jogador | null;
  deltas: [number, number];
}

export type NovaPartida = Pick<PartidaGuardada, 'id' | 'dados' | 'prazo'>;

export interface Recado {
  tipo: 'bug' | 'ideia';
  texto: string;
  contato: string;
  contexto: string;
  jogador: string | null;
}

export interface Banco {
  acordar(): Promise<void>;
  criarJogador(j: JogadorGuardado, chave: string): Promise<void>;
  jogadorDaChave(chave: string): Promise<JogadorGuardado | null>;
  jogador(id: string): Promise<JogadorGuardado>;
  mudarPerfil(id: string, nome: string, retrato: string): Promise<void>;
  /** Partida sem fim em que o jogador está. */
  partidaAberta(id: string): Promise<PartidaGuardada | null>;
  lerPartida(id: string): Promise<PartidaGuardada | null>;
  /**
   * Guarda se ninguém mexeu nela antes (`versao` ainda é `antes`). Se acabou, soma os `deltas`
   * ao elo dos dois no mesmo passo. Devolve se guardou.
   */
  guardarPartida(p: PartidaGuardada, antes: number): Promise<boolean>;
  /**
   * De uma vez só: se alguém espera na fila (visto depois de `vistoDesde`), senta os dois na
   * partida `nova`; senão, deixa o jogador esperando. `umDiaAtras` serve ao limite por dupla.
   */
  entrarNaFila(id: string, nova: NovaPartida, agora: number, vistoDesde: number, umDiaAtras: number, limite: number): Promise<string | null>;
  /** Abre (ou mantém) a sala do jogador e devolve o código. */
  abrirSala(id: string, codigo: string, agora: number): Promise<string>;
  /** Senta o jogador com o dono da sala, na partida `nova`, se a sala existe e o dono está por perto. */
  entrarNaSala(id: string, codigo: string, nova: NovaPartida, vistoDesde: number, umDiaAtras: number, limite: number): Promise<string | null>;
  /** Sai da fila e fecha a sala. */
  sairDaEspera(id: string): Promise<void>;
  topo(quantos: number): Promise<JogadorGuardado[]>;
  posicao(elo: number): Promise<number>;
  /** Conta um uso desta hora. Devolve se ainda está dentro do limite. */
  dentroDoLimite(oQue: string, hora: number, maximo: number): Promise<boolean>;
  guardarRecado(r: Recado): Promise<void>;
  /** Soma um em cada contagem de hoje. */
  contarUso(contagens: Contagem[]): Promise<void>;
  /** Anota o erro, ou soma um se ele já apareceu nessa versão. */
  anotarErro(assinatura: string, e: ErroDoJogo): Promise<void>;
}

export interface Ambiente {
  banco: Banco;
  agora(): number;
  /** Sorteio que ninguém consegue prever. */
  sortear: Aleatorio;
  novoId(): string;
  /** Embaralha um segredo num código sem volta: o banco nunca guarda a chave de ninguém. */
  resumir(texto: string): Promise<string>;
  avisar(canal: string, aviso: Aviso): Promise<void>;
}

export type Aviso = { t: 'partida'; id: string } | { t: 'vista'; vista: VistaDaPartida } | { t: 'fala'; partida: string; i: number };

/** Erro que o jogador pode ver. */
export class Recusa extends Error {
  constructor(readonly codigo: 'conta' | 'limite' | 'sala' | 'lance' | 'partida' | 'pedido', mensagem: string) {
    super(mensagem);
  }
}

/** Tempo para os dois abrirem a partida depois do encontro. */
export const PRAZO_CHEGADA = 30_000;
export const PRAZO_VEZ = 60_000;
/** A primeira vez de cada mão tem folga, por causa do resumo e das cartas voando. */
export const FOLGA_MAO_NOVA = 15_000;
/** Tolerância com a demora da rede. */
const FOLGA_REDE = 2_000;
/** Quem espera avisa que está vivo a cada 20 s; sem aviso por este tempo, sai da fila. */
const VALIDADE_ESPERA = 45_000;
const HORA = 3_600_000;

// Sem O/0 e I/1, que se confundem ao copiar à mão.
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TAMANHO_CHAVE = 20;

export const limparChave = (t: unknown) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const limparTexto = (t: unknown, max: number) =>
  // eslint-disable-next-line no-control-regex
  String(t ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max);
const limparNome = (t: unknown) => limparTexto(t, 40).replace(/\s+/g, ' ').slice(0, 14).trim() || 'Visitante';
const limparRetrato = (t: unknown) => (/^[a-z0-9-]{1,24}$/.test(String(t)) ? String(t) : 'peao');

export interface FichaDoJogador {
  nome: string;
  retrato: string;
  elo: number;
  jogos: number;
  vitorias: number;
  posicao: number;
  canal: string;
  /** Partida em andamento, para voltar a ela. */
  partida: string | null;
}

type Pedido = Record<string, unknown>;

export class Servidor {
  constructor(private readonly a: Ambiente) {}

  /** Atende um pedido. `origem` identifica de onde veio (endereço de rede), só para os limites. */
  async atender(pedido: unknown, origem: string): Promise<unknown> {
    const p = (pedido && typeof pedido === 'object' ? pedido : {}) as Pedido;
    switch (p.op) {
      case 'oi':
        await this.a.banco.acordar();
        return { ok: true };
      case 'criar_conta':
        return this.criarConta(p, origem);
      case 'recado':
        return this.recado(p, origem);
      case 'uso':
        return this.uso(p, origem);
      case 'erro':
        return this.erro(p, origem);
      case 'topo':
        return { topo: (await this.a.banco.topo(20)).map(({ nome, retrato, elo, jogos, vitorias }) => ({ nome, retrato, elo, jogos, vitorias })) };
    }
    const eu = await this.quem(p.chave);
    if (!eu) throw new Recusa('conta', 'Conta não encontrada. Confira o código.');
    switch (p.op) {
      case 'eu':
        return this.ficha(eu);
      case 'perfil':
        await this.a.banco.mudarPerfil(eu.id, limparNome(p.nome), limparRetrato(p.retrato));
        return { ok: true };
      case 'fila':
        return this.fila(eu);
      case 'abrir_sala':
        return this.abrirSala(eu);
      case 'entrar_na_sala':
        return this.entrarNaSala(eu, p.codigo);
      case 'sair_da_espera':
        await this.a.banco.sairDaEspera(eu.id);
        return { partida: (await this.aberta(eu.id))?.id ?? null };
      case 'ver':
        return this.ver(eu, p);
      case 'jogar':
        return this.jogar(eu, p);
      case 'falar':
        return this.falar(eu, p);
      case 'desistir':
        return this.desistir(eu, p);
    }
    throw new Recusa('pedido', 'Pedido desconhecido.');
  }

  // ---------- Conta ----------

  private async quem(chave: unknown): Promise<JogadorGuardado | null> {
    const c = limparChave(chave);
    return c.length === TAMANHO_CHAVE ? this.a.banco.jogadorDaChave(await this.a.resumir(`chave:${c}`)) : null;
  }

  private async limitar(oQue: string, quem: string, maximo: number): Promise<void> {
    const k = `${oQue}:${(await this.a.resumir(`origem:${quem}`)).slice(0, 24)}`;
    if (!(await this.a.banco.dentroDoLimite(k, Math.floor(this.a.agora() / HORA), maximo))) {
      throw new Recusa('limite', 'Muitos pedidos seguidos. Tente de novo mais tarde.');
    }
  }

  private async criarConta(p: Pedido, origem: string) {
    // Muita gente no 4G divide o mesmo endereço.
    await this.limitar('conta', origem, 20);
    let chave = '';
    while (chave.length < TAMANHO_CHAVE) chave += LETRAS[Math.floor(this.a.sortear() * LETRAS.length)];
    const j: JogadorGuardado = { id: this.a.novoId(), nome: limparNome(p.nome), retrato: limparRetrato(p.retrato), elo: ELO_INICIAL, jogos: 0, vitorias: 0, canal: `j-${this.a.novoId()}` };
    await this.a.banco.criarJogador(j, await this.a.resumir(`chave:${chave}`));
    return { chave };
  }

  private async ficha(eu: JogadorGuardado): Promise<FichaDoJogador> {
    const { nome, retrato, elo, jogos, vitorias, canal } = eu;
    const partida = (await this.aberta(eu.id))?.id ?? null;
    return { nome, retrato, elo, jogos, vitorias, canal, partida, posicao: await this.a.banco.posicao(elo) };
  }

  private async recado(p: Pedido, origem: string) {
    const texto = limparTexto(p.texto, 2000);
    if (texto.length < 5) throw new Recusa('pedido', 'Escreva um pouco mais.');
    await this.limitar('recado', origem, 10);
    const eu = p.chave ? await this.quem(p.chave) : null;
    await this.a.banco.guardarRecado({
      tipo: p.tipo === 'ideia' ? 'ideia' : 'bug',
      texto,
      contato: limparTexto(p.contato, 120),
      contexto: limparTexto(p.contexto, 60_000),
      jogador: eu?.id ?? null,
    });
    return { ok: true };
  }

  // ---------- Uso e erros ----------

  /** Nem conta nem endereço são guardados: a origem só serve ao limite por hora, e já embaralhada. */
  private async uso(p: Pedido, origem: string) {
    const boas = (Array.isArray(p.contagens) ? p.contagens.slice(0, CONTAGENS_POR_PEDIDO) : []).filter(contagemValida);
    if (!boas.length) return { ok: true };
    await this.limitar('uso', origem, 120);
    await this.a.banco.contarUso(boas);
    return { ok: true };
  }

  private async erro(p: Pedido, origem: string) {
    const campo = (k: keyof ErroDoJogo) => limparTexto(semEnderecos(String(p[k] ?? '').slice(0, 4 * LIMITES_DO_ERRO[k])), LIMITES_DO_ERRO[k]);
    const e: ErroDoJogo = { versao: campo('versao'), mensagem: campo('mensagem'), pilha: campo('pilha'), cena: campo('cena'), aparelho: campo('aparelho') };
    if (!e.mensagem) throw new Recusa('pedido', 'Erro sem mensagem.');
    await this.limitar('erro', origem, 30);
    await this.a.banco.anotarErro((await this.a.resumir(`erro:${assinaturaDoErro(e)}`)).slice(0, 16), e);
    return { ok: true };
  }

  // ---------- Encontro ----------

  private nova(): NovaPartida {
    return { id: this.a.novoId(), dados: PartidaDoServidor.nova(this.a.sortear), prazo: this.a.agora() + PRAZO_CHEGADA };
  }

  private async fila(eu: JogadorGuardado) {
    const aberta = await this.aberta(eu.id);
    if (aberta) return { partida: aberta.id };
    const agora = this.a.agora();
    const id = await this.a.banco.entrarNaFila(eu.id, this.nova(), agora, agora - VALIDADE_ESPERA, agora - 24 * HORA, PARTIDAS_POR_DIA_COM_O_MESMO);
    if (id) await this.chamar(id);
    return { partida: id };
  }

  private async abrirSala(eu: JogadorGuardado) {
    const aberta = await this.aberta(eu.id);
    if (aberta) return { partida: aberta.id };
    const codigo = String(Math.floor(this.a.sortear() * 10_000)).padStart(4, '0');
    return { partida: null, codigo: await this.a.banco.abrirSala(eu.id, codigo, this.a.agora()) };
  }

  private async entrarNaSala(eu: JogadorGuardado, codigo: unknown) {
    const aberta = await this.aberta(eu.id);
    if (aberta) return { partida: aberta.id };
    // São só 10 mil códigos: sem limite, daria para tentar todos.
    await this.limitar('sala', eu.id, 30);
    const agora = this.a.agora();
    const id = await this.a.banco.entrarNaSala(eu.id, String(codigo), this.nova(), agora - VALIDADE_ESPERA, agora - 24 * HORA, PARTIDAS_POR_DIA_COM_O_MESMO);
    if (!id) throw new Recusa('sala', 'Não achei essa sala. Confira o código e se o seu amigo está com ela aberta.');
    await this.chamar(id);
    return { partida: id };
  }

  private async chamar(id: string) {
    const p = (await this.a.banco.lerPartida(id))!;
    await Promise.all(p.jogadores.map(async (j) => this.a.avisar((await this.a.banco.jogador(j)).canal, { t: 'partida', id })));
  }

  // ---------- Partida ----------

  private async aberta(id: string): Promise<PartidaGuardada | null> {
    const p = await this.a.banco.partidaAberta(id);
    if (!p) return null;
    const q = await this.cobrar(p);
    return q.fim ? null : q;
  }

  private abrir(p: PartidaGuardada) {
    return new PartidaDoServidor(p.dados, this.a.sortear);
  }

  /** Fecha a partida cujo prazo passou: perde quem estava na vez; se alguém nem chegou, não vale. */
  private async cobrar(p: PartidaGuardada): Promise<PartidaGuardada> {
    if (p.fim || this.a.agora() <= p.prazo + FOLGA_REDE) return p;
    const vez = this.abrir(p).vez;
    const chegaram = p.chegou[0] && p.chegou[1] && vez !== null;
    const q = chegaram ? this.encerrada(p, 'tempo', vez === 0 ? 1 : 0) : this.encerrada(p, 'cancelada', null);
    if (await this.a.banco.guardarPartida(q, p.versao)) {
      await this.contar(q, 0);
      return q;
    }
    return (await this.a.banco.lerPartida(p.id))!;
  }

  private encerrada(p: PartidaGuardada, fim: FimDaPartida, vencedor: Jogador | null): PartidaGuardada {
    const deltas: [number, number] = [0, 0];
    if (vencedor !== null && p.vale) {
      const perdeu = vencedor === 0 ? 1 : 0;
      const pts = pontosEmJogo(p.elos[vencedor], p.elos[perdeu]);
      deltas[vencedor] = pts;
      deltas[perdeu] = -pts;
    }
    return { ...p, versao: p.versao + 1, fim, vencedor, deltas };
  }

  private async minha(eu: JogadorGuardado, id: unknown): Promise<{ p: PartidaGuardada; j: Jogador }> {
    const p = /^[0-9a-f-]{36}$/.test(String(id)) ? await this.a.banco.lerPartida(String(id)) : null;
    const j = p ? p.jogadores.indexOf(eu.id) : -1;
    if (!p || j < 0) throw new Recusa('partida', 'Partida não encontrada.');
    return { p: await this.cobrar(p), j: j as Jogador };
  }

  private async ver(eu: JogadorGuardado, pedido: Pedido) {
    for (let i = 0; i < 4; i++) {
      const { p, j } = await this.minha(eu, pedido.partida);
      if (p.fim || p.chegou[j]) return { vista: await this.vista(p, j, Number(pedido.desde) || 0) };
      const chegou: [boolean, boolean] = [p.chegou[0] || j === 0, p.chegou[1] || j === 1];
      const juntos = chegou[0] && chegou[1];
      const q = { ...p, chegou, versao: p.versao + 1, prazo: juntos ? this.a.agora() + PRAZO_VEZ + FOLGA_MAO_NOVA : p.prazo };
      if (!(await this.a.banco.guardarPartida(q, p.versao))) continue;
      if (juntos) await this.contar(q, 0, j);
      return { vista: await this.vista(q, j, 0) };
    }
    throw new Recusa('partida', 'Não consegui abrir a partida. Tente de novo.');
  }

  private async jogar(eu: JogadorGuardado, pedido: Pedido) {
    const { p, j } = await this.minha(eu, pedido.partida);
    const desde = Number(pedido.desde) || 0;
    // O lance vale para a versão que o jogador via: um toque repetido não joga duas vezes.
    if (p.fim || p.versao !== pedido.versao) return { vista: await this.vista(p, j, desde) };
    if (!p.chegou[0] || !p.chegou[1]) throw new Recusa('lance', 'O outro ainda não chegou.');
    const partida = this.abrir(p);
    const acao = partida.acaoValida(j, pedido.acao);
    if (!acao) throw new Recusa('lance', 'Esse lance não vale agora.');
    const daMao = partida.maos.length - 1;
    partida.aplicar(acao);
    const maoNova = partida.maos.length - 1 > daMao;
    let q: PartidaGuardada = { ...p, dados: partida.paraDados(), versao: p.versao + 1, prazo: this.a.agora() + PRAZO_VEZ + (maoNova ? FOLGA_MAO_NOVA : 0) };
    if (partida.vencedor !== null) q = { ...this.encerrada(q, 'placar', partida.vencedor), versao: p.versao + 1 };
    if (!(await this.a.banco.guardarPartida(q, p.versao))) {
      return { vista: await this.vista((await this.a.banco.lerPartida(p.id))!, j, desde) };
    }
    await this.contar(q, daMao, j);
    return { vista: await this.vista(q, j, Math.min(desde, daMao)) };
  }

  private async desistir(eu: JogadorGuardado, pedido: Pedido) {
    for (let i = 0; i < 4; i++) {
      const { p, j } = await this.minha(eu, pedido.partida);
      if (p.fim) return { vista: await this.vista(p, j, 0) };
      const comecou = p.chegou[0] && p.chegou[1];
      const q = comecou ? this.encerrada(p, 'desistiu', j === 0 ? 1 : 0) : this.encerrada(p, 'cancelada', null);
      if (!(await this.a.banco.guardarPartida(q, p.versao))) continue;
      await this.contar(q, 0, j);
      return { vista: await this.vista(q, j, 0) };
    }
    throw new Recusa('partida', 'Não consegui sair da partida. Tente de novo.');
  }

  /** Repassa ao outro uma das falas prontas. Só vai o número dela: texto livre não passa. */
  private async falar(eu: JogadorGuardado, pedido: Pedido) {
    if (!falaValida(pedido.i)) throw new Recusa('pedido', 'Fala desconhecida.');
    const { p, j } = await this.minha(eu, pedido.partida);
    if (p.fim || !p.chegou[0] || !p.chegou[1]) return { ok: false };
    await this.limitar('fala', eu.id, 150);
    const { canal } = await this.a.banco.jogador(p.jogadores[j === 0 ? 1 : 0]);
    await this.a.avisar(canal, { t: 'fala', partida: p.id, i: pedido.i });
    return { ok: true };
  }

  /** Conta a novidade a quem não fez o pedido. */
  private async contar(p: PartidaGuardada, desde: number, menos?: Jogador) {
    await Promise.all(
      ([0, 1] as const).filter((j) => j !== menos).map(async (j) => {
        const { canal } = await this.a.banco.jogador(p.jogadores[j]);
        await this.a.avisar(canal, { t: 'vista', vista: await this.vista(p, j, desde) });
      }),
    );
  }

  private async vista(p: PartidaGuardada, eu: Jogador, desde: number): Promise<VistaDaPartida> {
    const ele: Jogador = eu === 0 ? 1 : 0;
    const outro = await this.a.banco.jogador(p.jogadores[ele]);
    const comecou = p.chegou[0] && p.chegou[1];
    const partida = comecou ? this.abrir(p) : null;
    const de = Math.max(0, Math.floor(desde));
    return {
      id: p.id,
      versao: p.versao,
      eu,
      alvo: ALVO,
      adversario: { nome: outro.nome, retrato: outro.retrato, elo: p.elos[ele], jogos: outro.jogos },
      vale: p.vale,
      comecou,
      restam: Math.max(0, p.prazo - this.a.agora()),
      fim: p.fim && { motivo: p.fim, vencedor: p.vencedor, delta: p.deltas[eu], elo: p.elos[eu] + p.deltas[eu] },
      maos: partida ? partida.maos.map((m, i) => ({ m, i })).slice(de).map(({ m, i }) => vistaDaMao(m, i, eu)) : [],
    };
  }
}
