import Phaser from 'phaser';
import { sortearTreino } from '../ia/torre';
import { PARTIDAS_DE_AVALIACAO, PARTIDAS_POR_DIA_COM_O_MESMO } from '../rankeado/elo';
import type { FichaDoJogador } from '../rankeado/servidor';
import { criarRetrato, fundoVersus, mostrarPerfil } from './cena-versus';
import { CORES, LARGURA, PAISAGEM, TELA_A, TELA_L, TOQUE_MIN, abrirPainel, aoGirar, cabecalho, criarBotao, desenharFolha, encaixarRotulo, entre, texto } from './desenho';
import { type Espera, esperaAtual, esperar } from './espera';
import { abrirFormulario } from './formulario';
import { avisar } from './paineis';
import { PALETA } from './paleta';
import { carregarPerfil, guardarRetrato, salvarPerfil } from './salvar-versus';
import { chaveDaConta, codigoBonito, minhaFicha, naConta, pedir, recuperarConta, verPartida } from './servidor';
import { SessaoRank } from './sessao-rank';
import { tocar } from './som';

/** Depois deste tempo na fila, o jogo oferece a torre para passar o tempo. */
const OFERECE_TORRE_MS = 30_000;

/** Endereço que abre o jogo direto na sala valendo elo. */
const linkDoDesafio = (codigo: string) => `${location.origin}${location.pathname}?elo=${codigo}`;

/** Código que veio no link; quem abre a sala é que limpa o endereço. */
export function codigoDoDesafio(): string | null {
  const codigo = new URLSearchParams(location.search).get('elo');
  if (!codigo) return null;
  return /^\d{4}$/.test(codigo) ? codigo : null;
}

const NAO_ENTROU = 'O outro jogador não entrou. Seguimos procurando.';

const relogio = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const eloDe = (f: { elo: number; jogos: number }) => (f.jogos < PARTIDAS_DE_AVALIACAO ? `${f.elo}, em avaliação` : String(f.elo));

interface Dados {
  /** Partida já marcada: vai direto para ela. */
  partida?: string;
  /** Entra na fila assim que abrir. */
  procurar?: boolean;
  /** Veio do link de um amigo. */
  codigo?: string;
  /** De onde saiu a `partida`: quem veio da fila volta para ela se o outro não entrar. */
  origem?: 'fila' | 'sala';
}

/** Partida rápida: truco normal valendo elo, contra quem estiver na fila ou contra um amigo. */
export class CenaRapida extends Phaser.Scene {
  private dados: Dados = {};
  private ficha: FichaDoJogador | null = null;
  private tela: 'perfil' | 'carregando' | 'menu' | 'espera' | 'chegando' = 'carregando';
  private recado = '';
  /** Muda a cada abertura: uma resposta atrasada não mexe na tela seguinte. */
  private vez = 0;
  private cronometro: Phaser.GameObjects.Text | null = null;
  private ofereceu = false;
  /** Já voltou uma vez para a fila por não ter chegado a tempo; na segunda, para. */
  private faltei = false;

  constructor() {
    super('rapida');
  }

  init(dados: Dados) {
    this.dados = dados ?? {};
    this.ficha = null;
    this.recado = '';
    this.vez++;
    this.tela = carregarPerfil().nome ? 'carregando' : 'perfil';
  }

  create() {
    aoGirar(this, () => this.desenhar());
    this.events.once('shutdown', () => this.vez++);
    this.desenhar();
    if (this.tela === 'carregando') void this.carregar();
  }

  /** Na tela de espera (ou voltando a ela): quando aparecer alguém, entra direto. */
  get aguardando(): boolean {
    return this.tela === 'espera' || this.tela === 'carregando';
  }

  override update() {
    const e = esperaAtual();
    if (this.tela !== 'espera' || !e) return;
    const ms = Date.now() - e.desde;
    this.cronometro?.setText(relogio(ms));
    if (e.tipo === 'fila' && !this.ofereceu && ms > OFERECE_TORRE_MS) this.desenhar();
  }

  private mostrar(tela: typeof this.tela, recado = '') {
    this.tela = tela;
    this.recado = recado;
    this.desenhar();
  }

  private async carregar() {
    const vez = this.vez;
    const { partida, procurar, codigo, origem = esperaAtual()?.tipo } = this.dados;
    this.dados = {};
    this.mostrar('carregando');
    try {
      const ficha = await minhaFicha();
      if (vez !== this.vez) return;
      this.ficha = ficha;
      const aberta = partida ?? ficha.partida;
      if (aberta) {
        // Já há partida: a espera acabou, e um aviso atrasado dela não pode reabrir a tela.
        esperaAtual()?.parar();
        return await this.entrar(aberta, origem);
      }
      if (codigo) return await this.entrarNaSala(codigo);
      if (procurar) return this.esperar('fila');
      const e = esperaAtual();
      this.mostrar(e ? 'espera' : 'menu', this.recado);
    } catch (e) {
      if (vez === this.vez) this.mostrar('menu', (e as Error).message);
    }
  }

  // ---------- Encontro ----------

  private esperar(tipo: 'fila' | 'sala') {
    if (!this.ficha) return;
    this.ofereceu = false;
    esperar(this.game, tipo, this.ficha.canal, () => {
      if (this.scene.isActive() && this.tela === 'espera') this.desenhar();
    });
    this.mostrar('espera');
  }

  private async entrarNaSala(codigo: string) {
    const vez = this.vez;
    this.mostrar('carregando');
    try {
      const { partida } = await naConta<{ partida: string }>('entrar_na_sala', { codigo });
      if (vez === this.vez) await this.entrar(partida);
    } catch (e) {
      if (vez === this.vez) this.mostrar('menu', (e as Error).message);
    }
  }

  /** Avisa que chegou e espera o outro chegar; com os dois, começa a luta. */
  private async entrar(partida: string, origem?: 'fila' | 'sala') {
    const vez = this.vez;
    this.mostrar('chegando');
    const vista = await verPartida(partida);
    if (vez !== this.vez) return;
    const rank = new SessaoRank(vista, this.ficha!.canal);
    // Se a partida ainda estava de pé quando pedimos, chegamos a tempo: quem faltou foi o outro.
    const cheguei = !vista.fim;
    const conferir = () => {
      if (rank.luta.fim) {
        const cancelada = rank.luta.fim.motivo === 'cancelada';
        rank.fechar();
        if (cancelada && origem === 'fila' && (cheguei || !this.faltei)) {
          this.faltei = !cheguei;
          this.events.off('shutdown', largar);
          this.esperar('fila');
          this.mostrar('espera', NAO_ENTROU);
          return;
        }
        void this.recarregar(cancelada ? 'O outro jogador não apareceu. Seu elo continua igual.' : 'A partida já tinha acabado.');
      } else if (rank.luta.comecou) {
        this.faltei = false;
        tocar('chefe');
        this.events.off('shutdown', largar);
        rank.ouvir(null);
        this.scene.start('luta', { rank });
      }
    };
    const largar = () => rank.fechar();
    this.events.once('shutdown', largar);
    rank.ouvir({ aoFala() {}, aoLance: conferir, aoMudar() {} });
    conferir();
  }

  private async recarregar(recado: string) {
    const vez = this.vez;
    this.ficha = await minhaFicha().catch(() => this.ficha);
    if (vez === this.vez) this.mostrar('menu', recado);
  }

  private voltar() {
    if (this.tela === 'espera') {
      esperaAtual()?.parar();
      void this.recarregar('');
      return;
    }
    this.scene.start('inicio');
  }

  // ---------- Desenho ----------

  private desenhar() {
    this.children.removeAll(true);
    this.cronometro = null;
    fundoVersus(this, 'Partida rápida', () => this.voltar());
    if (this.tela === 'perfil') {
      mostrarPerfil(this, () => void this.carregar(), 'Entrar', () => this.desenhar());
      return;
    }
    const cx = TELA_L / 2;
    if (this.tela === 'menu') return this.desenharMenu(cx);
    // Em pé, a folha encosta no pé da tela, com os botões ao alcance do polegar.
    const alt = PAISAGEM ? 560 : entre(640, 760);
    const topo = PAISAGEM ? 96 : TELA_A - 24 - alt;
    desenharFolha(this.add.graphics(), cx - 310, topo, 620, alt);
    if (this.tela === 'espera') return this.desenharEspera(cx, topo, alt);
    const t = texto(this, cx, topo + alt / 2, this.tela === 'chegando' ? 'Achamos alguém! Esperando os dois chegarem...' : 'Falando com o servidor...', 27, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 500 } });
    this.tweens.add({ targets: t, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 });
  }

  private desenharMenu(cx: number) {
    const D = PAISAGEM;
    const f = this.ficha;
    const alt = D ? 590 : !f ? 560 : entre(960, 1080);
    const topo = D ? 96 : TELA_A - 24 - alt;
    const larg = D ? 1100 : 620;
    desenharFolha(this.add.graphics(), cx - larg / 2, topo, larg, alt);
    if (!f) {
      texto(this, cx, topo + 140, this.recado || 'Não consegui falar com o servidor.', 28, PALETA.coloradoEscuro, { fontStyle: 'bold', align: 'center', wordWrap: { width: 500 } });
      criarBotao(this, cx, D ? topo + 310 : topo + alt - 202, 440, D ? 84 : 100, 'Tentar de novo', CORES.principal, () => void this.carregar());
      criarBotao(this, cx, D ? topo + 420 : topo + alt - 82, 440, D ? 70 : TOQUE_MIN, 'Jogar contra a máquina', CORES.neutro, () => this.scene.start('torre'));
      return;
    }
    const conta = f.jogos ? `${f.vitorias} vitória${f.vitorias === 1 ? '' : 's'} em ${f.jogos}  ·  ${f.posicao}º lugar` : 'Nenhuma partida ainda';
    const aviso = this.recado || 'Truco normal até 12 tentos. O servidor dá as cartas e confere tudo. Quem fica 1 minuto parado perde.';
    const amigo = `Contra um amigo também vale elo, até ${PARTIDAS_POR_DIA_COM_O_MESMO} por dia com a mesma pessoa.`;
    const corAviso = this.recado ? PALETA.coloradoEscuro : PALETA.tinta;
    const estiloAviso = this.recado ? 'bold' : 'normal';
    const procurar = () => ((this.faltei = false), this.esperar('fila'));
    // Os botões: a linha de cima, a de baixo e a largura de cada metade.
    let xb: number;
    let yProcurar: number;
    let yTexto: number;
    let yAmigo: number;
    let yConta: number;
    if (D) {
      // Deitada, a ficha fica ao lado dos botões.
      const xf = cx - 275;
      xb = cx + 270;
      criarRetrato(this, f.retrato, xf - 190, topo + 104, 62);
      const nome = cabecalho(this, xf - 100, topo + 62, f.nome, 38, PALETA.tinta).setOrigin(0, 0.5);
      encaixarRotulo(nome, 330, 60);
      texto(this, xf - 100, topo + 106, `Elo ${eloDe(f)}`, 27, PALETA.coloradoEscuro, { fontStyle: 'bold' }).setOrigin(0, 0.5);
      texto(this, xf - 100, topo + 146, conta, 21, PALETA.cinza).setOrigin(0, 0.5);
      texto(this, xf, topo + 270, aviso, 22, corAviso, { fontStyle: estiloAviso, align: 'center', wordWrap: { width: 470 } });
      yProcurar = topo + 90;
      yTexto = topo + 182;
      yAmigo = topo + 260;
      yConta = topo + 364;
    } else {
      xb = cx;
      const r = entre(72, 90);
      criarRetrato(this, f.retrato, cx, topo + 28 + r, r);
      let y = topo + 28 + 2 * r + 42;
      const nome = cabecalho(this, cx, y, f.nome, 46, PALETA.tinta);
      encaixarRotulo(nome, 560, 70);
      texto(this, cx, (y += 52), `Elo ${eloDe(f)}`, 32, PALETA.coloradoEscuro, { fontStyle: 'bold' });
      texto(this, cx, (y += 44), conta, 24, PALETA.cinza);
      yConta = topo + alt - 72;
      yAmigo = yConta - 108;
      yTexto = yAmigo - 90;
      yProcurar = yTexto - 102;
      texto(this, cx, (y + 20 + yProcurar - 58) / 2, aviso, 25, corAviso, { fontStyle: estiloAviso, align: 'center', wordWrap: { width: 540 } });
    }
    const h = D ? 76 : 92;
    criarBotao(this, xb, yProcurar, 480, D ? 92 : 112, 'Procurar adversário', CORES.principal, procurar, ['enter']);
    texto(this, xb, yTexto, amigo, D ? 19 : 22, PALETA.cinza, { align: 'center', wordWrap: { width: D ? 470 : 540 } });
    const [meia, dx] = D ? [234, 123] : [270, 143];
    criarBotao(this, xb - dx, yAmigo, meia, h, 'Chamar amigo', CORES.neutro, () => this.esperar('sala'));
    criarBotao(this, xb + dx, yAmigo, meia, h, 'Tenho um código', CORES.neutro, () => this.pedirCodigo());
    criarBotao(this, xb - dx, yConta, meia, h, 'Os melhores', CORES.apoio, () => void this.mostrarTopo());
    criarBotao(this, xb + dx, yConta, meia, h, 'Minha conta', CORES.apoio, () => this.mostrarConta());
  }

  private desenharEspera(cx: number, topo: number, alt: number) {
    const D = PAISAGEM;
    const e: Espera | null = esperaAtual();
    if (!e) return;
    const ms = Date.now() - e.desde;
    const fila = e.tipo === 'fila';
    texto(this, cx, topo + (D ? 54 : 66), fila ? 'Procurando adversário...' : 'Passe este código ao seu amigo', D ? 27 : 30, PALETA.tinta, { fontStyle: 'bold' });
    if (fila) this.cronometro = cabecalho(this, cx, topo + (D ? 144 : 176), relogio(ms), D ? 84 : 110, PALETA.tinta);
    else cabecalho(this, cx, topo + (D ? 144 : 176), e.codigo ?? '...', D ? 96 : 110, PALETA.tinta);
    const y = topo + (D ? 262 : 320);
    const yAcao = D ? y + 104 : topo + alt - 190;
    const altAcao = D ? 84 : 100;
    const letra = D ? 22 : 25;
    if (e.erro) texto(this, cx, y, e.erro, letra, PALETA.coloradoEscuro, { fontStyle: 'bold', align: 'center', wordWrap: { width: 500 } });
    else if (fila && ms > OFERECE_TORRE_MS) {
      this.ofereceu = true;
      texto(this, cx, y, 'Pouca gente por aqui agora. Quer um jogo rápido contra a máquina enquanto espera? Você continua na fila.', letra, PALETA.tinta, { align: 'center', wordWrap: { width: 500 } });
      criarBotao(this, cx, yAcao, 440, altAcao, 'Jogar contra a máquina', CORES.principal, () => this.scene.start('luta', { treino: sortearTreino(Math.random()) }), ['enter']);
    } else if (fila) texto(this, cx, y, this.recado || 'Deixe o jogo aberto. A partida começa sozinha quando aparecer alguém.', letra, this.recado ? PALETA.coloradoEscuro : PALETA.cinza, { fontStyle: this.recado ? 'bold' : 'normal', align: 'center', wordWrap: { width: 500 } });
    else {
      texto(this, cx, y, 'Na Partida rápida, ele toca em "Tenho um código". Ou mande o convite, que já abre aqui.', letra, PALETA.cinza, { align: 'center', wordWrap: { width: 500 } });
      if (e.codigo) criarBotao(this, cx, yAcao, 440, altAcao, 'Mandar convite', CORES.principal, () => void this.convidar(e.codigo!), ['enter']);
    }
    criarBotao(this, cx, D ? topo + 490 : topo + alt - 70, 240, D ? 70 : TOQUE_MIN, 'Cancelar', CORES.neutro, () => this.voltar());
  }

  private async convidar(codigo: string) {
    const url = linkDoDesafio(codigo);
    const text = `Bora um truco valendo elo no Pago Assombrado? Código ${codigo}`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text}: ${url}`);
        avisar(this, 'Convite copiado! Cole na conversa com o seu amigo.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') avisar(this, `Passe o código ${codigo} para o seu amigo.`);
    }
  }

  private pedirCodigo() {
    let codigo = '';
    abrirFormulario(
      this,
      { titulo: 'Entrar na sala', campos: [{ id: 'codigo', rotulo: 'Código de 4 números', maximo: 4, numeros: true }], botao: 'Entrar' },
      async (v) => {
        if (!/^\d{4}$/.test(v.codigo ?? '')) return 'O código tem 4 números.';
        codigo = v.codigo!;
      },
      () => {
        if (codigo) void this.entrarNaSala(codigo);
      },
    );
  }

  private async mostrarTopo() {
    const vez = this.vez;
    let topo: FichaDoJogador[];
    try {
      ({ topo } = await pedir<{ topo: FichaDoJogador[] }>('topo'));
    } catch (e) {
      avisar(this, (e as Error).message);
      return;
    }
    if (vez !== this.vez || this.tela !== 'menu') return;
    const passo = 48;
    const alt = 250 + Math.max(2, topo.length) * passo;
    const p = abrirPainel(this, alt);
    p.cont.add(cabecalho(this, LARGURA / 2, p.topo + 58, 'Os melhores', 40, PALETA.tinta));
    if (!topo.length) p.cont.add(texto(this, LARGURA / 2, p.topo + 150, 'Ninguém jogou ainda. O primeiro lugar está vago!', 23, PALETA.cinza, { align: 'center', wordWrap: { width: 480 } }));
    topo.forEach((j, i) => {
      const y = p.topo + 122 + i * passo;
      const meu = i === (this.ficha?.posicao ?? 0) - 1 && j.nome === this.ficha?.nome;
      const cor = meu ? PALETA.coloradoEscuro : PALETA.tinta;
      p.cont.add([
        texto(this, 104, y, `${i + 1}º`, 23, cor, { fontStyle: 'bold' }).setOrigin(1, 0.5),
        criarRetrato(this, j.retrato, 140, y, 18),
        texto(this, 176, y, j.nome, 24, cor, { fontStyle: 'bold' }).setOrigin(0, 0.5),
        texto(this, 500, y, `${j.vitorias} de ${j.jogos}`, 22, PALETA.cinza).setOrigin(1, 0.5),
        texto(this, 630, y, String(j.elo), 26, cor, { fontStyle: 'bold' }).setOrigin(1, 0.5),
      ]);
    });
    p.cont.add(criarBotao(this, LARGURA / 2, p.topo + alt - 66, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => p.cont.destroy()));
  }

  private mostrarConta() {
    const chave = chaveDaConta();
    if (!chave) return;
    const { cont, topo } = abrirPainel(this, 640);
    const [a, b] = [codigoBonito(chave).slice(0, 11), codigoBonito(chave).slice(12)];
    cont.add([
      cabecalho(this, LARGURA / 2, topo + 60, 'Minha conta', 40, PALETA.tinta),
      texto(this, LARGURA / 2, topo + 142, 'Este é o seu código de recuperação. Guarde bem: ele traz seu elo de volta em outro celular, e quem tiver o código entra na sua conta.', 22, PALETA.tinta, { align: 'center', wordWrap: { width: 540 } }),
      cabecalho(this, LARGURA / 2, topo + 252, `${a}\n${b}`, 40, PALETA.coloradoEscuro, { align: 'center' }),
      criarBotao(this, LARGURA / 2, topo + 366, 440, TOQUE_MIN, 'Copiar o código', CORES.principal, () => {
        void navigator.clipboard?.writeText(codigoBonito(chave)).then(
          () => avisar(this, 'Código copiado! Cole num lugar seguro.'),
          () => avisar(this, 'Não deu para copiar. Anote o código à mão.'),
        );
      }),
      criarBotao(this, LARGURA / 2, topo + 462, 440, TOQUE_MIN, 'Já tenho outra conta', CORES.neutro, () => (cont.destroy(), this.recuperar())),
      criarBotao(this, LARGURA / 2, topo + 562, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => cont.destroy()),
    ]);
  }

  private recuperar() {
    let trocou = false;
    abrirFormulario(
      this,
      {
        titulo: 'Recuperar conta',
        aviso: 'A conta deste aparelho será trocada pela do código. Se quiser voltar para ela depois, guarde antes o código dela.',
        campos: [{ id: 'chave', rotulo: 'Código de recuperação', maximo: 40, dica: 'ABCDE-FGHJK-LMNPQ-RSTUV' }],
        botao: 'Recuperar',
      },
      async ({ chave = '' }) => {
        try {
          const f = await recuperarConta(chave);
          guardarRetrato(f.retrato);
          salvarPerfil({ nome: f.nome, retrato: f.retrato });
          trocou = true;
        } catch (e) {
          return (e as Error).message;
        }
      },
      () => {
        if (trocou) void this.carregar();
      },
    );
  }
}
