import Peer, { type DataConnection, type PeerOptions } from 'peerjs';

/**
 * Sala com código para dois aparelhos, sem saber nada de truco: serve ao versus e ao 2x2.
 *
 * Os navegadores conversam direto (WebRTC). O servidor público do PeerJS só apresenta um ao
 * outro; para usar um servidor próprio, defina `VITE_SERVIDOR_SALAS` (ex.: "localhost:9000").
 *
 * As mensagens chegam em ordem enquanto a ligação está de pé. Se ela cair, a sala tenta religar
 * sozinha com o mesmo código, mas o que foi enviado no meio da queda se perde: a cada `ligada`,
 * os dois lados devem trocar o estado inteiro (veja `src/versus/duelo.ts`).
 */

export type EstadoSala =
  /** Falando com o servidor de apresentação. */
  | 'abrindo'
  /** Anfitrião com a sala aberta, ninguém entrou ainda. */
  | 'esperando'
  | 'ligada'
  /** O outro caiu; tentando religar. */
  | 'caiu'
  /** Não tem volta: veja `motivo`. */
  | 'fechada';

export type MotivoFechada = 'nao_existe' | 'cheia' | 'sem_servidor' | 'saiu';

export interface OpcoesSala<M> {
  /** Um por modo de jogo ("versus", "dupla"), para os códigos não se misturarem. */
  modo: string;
  /** Anfitrião: deixe vazio para sortear, ou passe o antigo para reabrir a sala. Convidado: o código recebido. */
  codigo?: string;
  anfitriao: boolean;
  /** Reabrindo uma sala de antes (o jogo foi fechado): insiste até o outro voltar, em vez de desistir. */
  voltando?: boolean;
  /**
   * Só para o anfitrião que divide o código entre várias salas (o trio): de que aparelho é esta e
   * quais são donos das outras. O dono sempre entra, mesmo que alguém tenha pegado o lugar dele, e
   * os donos das outras dão com ela cheia. Um aparelho desconhecido entra se a sala está vaga.
   */
  reserva?: { dono?: string; outros: readonly string[] };
  aoReceber: (msg: M) => void;
  aoMudar: (estado: EstadoSala, motivo?: MotivoFechada) => void;
}

type Envelope<M> = { t: 'msg'; m: M } | { t: 'pedaco'; p: string; fim: boolean } | { t: 'vivo' } | { t: 'cheia' } | { t: 'tchau' };

/** O PeerJS recusa mensagens de mais de 16 KB: as maiores (uma corrida inteira) vão em pedaços deste tamanho, em letras. */
const PEDACO = 4000;

const DIGITOS = 4;
/** De quanto em quanto tempo cada lado avisa que está vivo. */
const PULSO_MS = 2500;
/** Sem notícia por este tempo, a ligação é dada como caída. */
const SILENCIO_MS = 9000;
/** Tempo máximo para uma tentativa de ligação dar certo. */
const TENTATIVA_MS = 12000;
/** Sem conseguir falar com o servidor por este tempo, a primeira ligação desiste. */
const DESISTE_MS = 25000;

const CHAVE_APARELHO = 'trucatro.aparelho.v1';

function sorteado(n: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((b) => (b % 36).toString(36)).join('');
}

/** Identidade deste aparelho: deixa quem caiu voltar para a mesma sala, e só ele. */
function idDoAparelho(): string {
  try {
    const salvo = localStorage.getItem(CHAVE_APARELHO);
    if (salvo) return salvo;
    const novo = sorteado(20);
    localStorage.setItem(CHAVE_APARELHO, novo);
    return novo;
  } catch {
    return sorteado(20);
  }
}

export function sortearCodigo(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 10 ** DIGITOS;
  return String(n).padStart(DIGITOS, '0');
}

export const DIGITOS_DO_CODIGO = DIGITOS;

function opcoesDoServidor(): PeerOptions {
  const proprio = import.meta.env?.VITE_SERVIDOR_SALAS as string | undefined;
  if (!proprio) return {};
  const [host, porta] = proprio.split(':');
  return { host, port: Number(porta ?? 443), path: '/', secure: !porta || porta === '443' };
}

export class Sala<M> {
  readonly anfitriao: boolean;
  private _codigo: string;
  private _estado: EstadoSala = 'abrindo';
  private readonly eu = idDoAparelho();
  private peer: Peer | null = null;
  private conexao: DataConnection | null = null;
  /** O convidado desta sala, depois que alguém entrou. */
  private convidado: string | null = null;
  private ultimaNoticia = 0;
  private tentouEm = 0;
  private jaLigou = false;
  private readonly inicio = Date.now();
  private readonly relogio: ReturnType<typeof setInterval>;
  private readonly acordar = () => {
    if (document.visibilityState === 'visible') this.conferir();
  };

  constructor(private readonly opcoes: OpcoesSala<M>) {
    this.anfitriao = opcoes.anfitriao;
    if (!opcoes.anfitriao && !opcoes.codigo) throw new Error('Para entrar numa sala é preciso o código.');
    this._codigo = opcoes.codigo ?? sortearCodigo();
    this.relogio = setInterval(() => this.conferir(), PULSO_MS);
    document.addEventListener('visibilitychange', this.acordar);
    this.abrirPeer();
  }

  get codigo(): string {
    return this._codigo;
  }
  get estado(): EstadoSala {
    return this._estado;
  }

  /** Anfitrião: o aparelho que está nesta sala, ou esteve antes de cair. */
  get aparelhoDoConvidado(): string | null {
    return this.convidado;
  }

  /** Manda uma mensagem. Devolve `false` (e não manda) se a ligação não está de pé. */
  enviar(msg: M): boolean {
    if (this._estado !== 'ligada') return false;
    const inteira = JSON.stringify(msg);
    if (inteira.length <= PEDACO) return this.mandar(this.conexao, { t: 'msg', m: msg });
    for (let i = 0; i < inteira.length; i += PEDACO) {
      if (!this.mandar(this.conexao, { t: 'pedaco', p: inteira.slice(i, i + PEDACO), fim: i + PEDACO >= inteira.length })) return false;
    }
    return true;
  }

  /** Sai da sala de vez e avisa o outro. */
  fechar(): void {
    if (this._estado === 'fechada') return;
    this.mandar(this.conexao, { t: 'tchau' });
    this.encerrar('saiu', false);
  }

  // ---------- Por dentro ----------

  /** Já houve ligação antes (nesta abertura do jogo ou em outra): vale a pena continuar tentando. */
  private get insiste(): boolean {
    return this.jaLigou || !!this.opcoes.voltando;
  }

  private idDaSala(): string {
    return `trucatro-${this.opcoes.modo}-${this._codigo}`;
  }

  private mandar(c: DataConnection | null, e: Envelope<M>): boolean {
    if (!c?.open) return false;
    try {
      void c.send(e);
      return true;
    } catch {
      return false;
    }
  }

  private mudar(estado: EstadoSala, motivo?: MotivoFechada) {
    if (this._estado === estado || this._estado === 'fechada') return;
    this._estado = estado;
    this.opcoes.aoMudar(estado, motivo);
  }

  private encerrar(motivo: MotivoFechada, avisar = true) {
    clearInterval(this.relogio);
    document.removeEventListener('visibilitychange', this.acordar);
    const peer = this.peer;
    this.peer = null;
    this.conexao = null;
    // Um instante para o "tchau" sair antes de derrubar tudo.
    setTimeout(() => peer?.destroy(), 400);
    if (avisar) this.mudar('fechada', motivo);
    else this._estado = 'fechada';
  }

  private abrirPeer() {
    this.peer?.destroy();
    this.conexao = null;
    this.tentouEm = Date.now();
    // Com o mesmo token, o servidor deixa o anfitrião retomar o código dele depois de uma queda.
    const opcoes: PeerOptions = { ...opcoesDoServidor(), token: this.eu };
    const peer = new Peer(this.anfitriao ? this.idDaSala() : `trucatro-c-${sorteado(16)}`, opcoes);
    this.peer = peer;
    peer.on('open', () => {
      if (peer !== this.peer) return;
      if (this.anfitriao) {
        if (!this.convidado) this.mudar('esperando');
      } else this.ligarAoAnfitriao();
    });
    peer.on('connection', (c) => {
      if (peer === this.peer && this.anfitriao) this.receberConvidado(c);
    });
    peer.on('error', (erro) => {
      if (peer !== this.peer) return;
      if (erro.type === 'unavailable-id' && this.anfitriao && !this.opcoes.codigo && this._estado === 'abrindo') {
        // Código em uso por outra sala: sorteia outro.
        this._codigo = sortearCodigo();
        this.abrirPeer();
      } else if (erro.type === 'peer-unavailable') {
        if (this.insiste) {
          this.conexao = null;
          this.mudar('caiu');
        } else this.encerrar('nao_existe');
      } else if (erro.type === 'browser-incompatible') this.encerrar('sem_servidor');
      // Os outros erros (rede, servidor) são tentados de novo em `conferir`.
    });
  }

  private ligarAoAnfitriao() {
    if (!this.peer?.open) return;
    this.conexao?.close();
    this.tentouEm = Date.now();
    const c = this.peer.connect(this.idDaSala(), { reliable: true, serialization: 'json', metadata: { aparelho: this.eu } });
    this.conexao = c;
    c.on('open', () => this.ligou(c));
    this.escutar(c);
  }

  private aceita(quem: string): boolean {
    const { dono, outros = [] } = this.opcoes.reserva ?? {};
    if (quem === dono) return true;
    return !outros.includes(quem) && (!this.convidado || this.convidado === quem);
  }

  private receberConvidado(c: DataConnection) {
    const quem = String((c.metadata as { aparelho?: unknown } | undefined)?.aparelho ?? c.peer);
    if (!this.aceita(quem)) {
      c.on('open', () => {
        this.mandar(c, { t: 'cheia' });
        setTimeout(() => c.close(), 1000);
      });
      return;
    }
    c.on('open', () => {
      // Dois podem ter chegado juntos: fica quem abriu primeiro.
      if (!this.aceita(quem)) {
        this.mandar(c, { t: 'cheia' });
        return;
      }
      const antiga = this.conexao;
      // O dono do lugar voltou: quem estava nele precisa saber que não é mais daqui.
      if (this.convidado && this.convidado !== quem) this.mandar(antiga, { t: 'cheia' });
      this.convidado = quem;
      this.conexao = c;
      // Um instante para o aviso sair antes de fechar.
      if (antiga && antiga !== c) setTimeout(() => antiga.close(), 1000);
      this.ligou(c);
    });
    this.escutar(c);
  }

  private ligou(c: DataConnection) {
    if (c !== this.conexao || this._estado === 'fechada') return;
    this.jaLigou = true;
    this.ultimaNoticia = Date.now();
    // O convidado que volta antes de o anfitrião notar a queda também precisa trocar o estado.
    if (this._estado === 'ligada') this.mudar('caiu');
    this.mudar('ligada');
  }

  private escutar(c: DataConnection) {
    /** Pedaços já recebidos de uma mensagem grande. Os de uma ligação que caiu se perdem com ela. */
    let pedacos = '';
    c.on('data', (dado) => {
      if (c !== this.conexao) return;
      this.ultimaNoticia = Date.now();
      const e = dado as Envelope<M>;
      if (e?.t === 'msg') this.opcoes.aoReceber(e.m);
      else if (e?.t === 'pedaco') {
        pedacos += e.p;
        if (!e.fim) return;
        const inteira = pedacos;
        pedacos = '';
        this.opcoes.aoReceber(JSON.parse(inteira) as M);
      } else if (e?.t === 'cheia') this.encerrar('cheia');
      else if (e?.t === 'tchau') this.encerrar('saiu');
    });
    const caiu = () => {
      if (c !== this.conexao) return;
      this.conexao = null;
      if (this.jaLigou) this.mudar('caiu');
    };
    c.on('close', caiu);
    c.on('error', caiu);
  }

  /** Batimento: avisa que está vivo, percebe quedas e tenta religar. */
  private conferir() {
    if (this._estado === 'fechada') return;
    const agora = Date.now();
    if (this._estado === 'ligada') {
      if (agora - this.ultimaNoticia > SILENCIO_MS) {
        const c = this.conexao;
        this.conexao = null;
        c?.close();
        this.mudar('caiu');
      } else this.mandar(this.conexao, { t: 'vivo' });
    }
    // Parou de escutar o servidor (celular dormiu, trocou de rede): registra de novo.
    const peer = this.peer;
    const parado = agora - this.tentouEm > TENTATIVA_MS;
    if (!peer || peer.destroyed) {
      if (agora - this.tentouEm > PULSO_MS) this.abrirPeer();
    } else if (peer.disconnected) {
      if (this._estado === 'ligada') peer.reconnect();
      else this.abrirPeer();
    } else if (!peer.open) {
      if (parado) this.abrirPeer();
    } else if (!this.anfitriao && this._estado !== 'ligada' && (!this.conexao || parado)) {
      this.ligarAoAnfitriao();
    }
    if (!this.insiste && this._estado === 'abrindo' && agora - this.inicio > DESISTE_MS) this.encerrar('sem_servidor');
  }
}
