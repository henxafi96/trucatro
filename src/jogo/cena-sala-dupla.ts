import Phaser from 'phaser';
import type { MotivoFechada } from '../rede/sala';
import { DIGITOS_DO_CODIGO } from '../rede/sala';
import { BARALHOS } from '../regras';
import { desenharPampa, fundoFixo } from './cenario';
import { CORES, LARG_FUNDO, PAISAGEM, TELA_A, TELA_L, aoGirar, cabecalho, carregarArteDasCartas, carregarIconesDosItens, carregarRetratos, criarBotao, desenharPergaminho, texto } from './desenho';
import { abrirDupla, acompanharDupla, duplaAberta, fecharDupla, irParaATelaDaDupla } from './dupla';
import { avisar, mostrarEscolhaDoBaralho } from './paineis';
import { type DuplaSalva, carregarDupla } from './salvar';

const MOTIVO: Record<MotivoFechada, string> = {
  nao_existe: 'Não achei essa sala. Confira o código com quem criou.',
  cheia: 'Essa sala já tem dois jogadores.',
  sem_servidor: 'Não consegui falar com o servidor das salas. Confira a internet e tente de novo.',
  saiu: 'Seu parceiro saiu da sala.',
};

/** Convite no endereço do jogo: `?dupla=1234` já entra na sala. Vale uma vez só. */
function codigoDoConvite(): string | null {
  const url = new URL(location.href);
  const codigo = url.searchParams.get('dupla');
  if (codigo === null) return null;
  url.searchParams.delete('dupla');
  history.replaceState(null, '', url);
  return /^\d+$/.test(codigo) && codigo.length === DIGITOS_DO_CODIGO ? codigo : null;
}
export const temConvite = () => new URLSearchParams(location.search).has('dupla');

/** Montar a dupla: criar a sala, entrar com o código e escolher cada um o seu baralho. */
export class CenaSalaDupla extends Phaser.Scene {
  private digitando: string | null = null;
  private camada!: Phaser.GameObjects.Container;
  /** O painel dos baralhos está aberto por cima. */
  private escolhendo = false;

  constructor() {
    super('sala-dupla');
  }

  init() {
    this.digitando = null;
    this.escolhendo = false;
  }

  preload() {
    // Quem chega pelo convite não passa pela tela inicial.
    if (!this.textures.exists('carta-ouros-1-g')) carregarArteDasCartas(this);
    if (!this.textures.exists('item-benzedura')) carregarIconesDosItens(this);
    if (!this.textures.exists('retrato-peao')) carregarRetratos(this);
  }

  create() {
    aoGirar(this, () => {
      // O painel dos baralhos é montado para uma posição da tela: a cena recomeça.
      if (this.escolhendo) this.scene.restart();
      else {
        this.fundo();
        this.desenhar();
      }
    });
    this.fundo();
    this.camada = this.add.container(0, 0);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.tecla(e.key));
    const convite = codigoDoConvite();
    if (convite) abrirDupla({ anfitriao: false, codigo: convite });
    this.ligar();
    this.desenhar();
  }

  private fundo() {
    fundoFixo(this, 'fundo-pampa', (g) => desenharPampa(g, PAISAGEM ? 430 : 600)).setDepth(-10);
  }

  private ligar() {
    acompanharDupla(this, () => this.desenhar());
  }

  private abrir(o: Parameters<typeof abrirDupla>[0]) {
    this.digitando = null;
    abrirDupla(o);
    this.ligar();
    this.desenhar();
  }

  private voltar() {
    if (this.digitando !== null) {
      this.digitando = null;
      return this.desenhar();
    }
    if (duplaAberta()) {
      fecharDupla();
      return this.desenhar();
    }
    this.scene.start('inicio');
  }

  // ---------- Desenho ----------

  /** Pergaminho no meio da tela, com título. Devolve o centro e o topo. */
  private quadro(alt: number, titulo: string) {
    this.camada.removeAll(true);
    const cx = TELA_L / 2;
    const topo = (TELA_A - alt) / 2;
    this.camada.add(this.add.rectangle(cx, TELA_A / 2, LARG_FUNDO, TELA_A, 0x0b0805, 0.35));
    const g = this.add.graphics();
    desenharPergaminho(g, cx - 320, topo, 640, alt);
    this.camada.add([g, cabecalho(this, cx, topo + 66, titulo, 44, CORES.tinta)]);
    return { cx, topo };
  }
  private linha(x: number, y: number, msg: string, tamanho = 24, cor = '#5a4030') {
    const t = texto(this, x, y, msg, tamanho, cor, { align: 'center', wordWrap: { width: 540 } });
    this.camada.add(t);
    return t;
  }
  private botao(x: number, y: number, larg: number, rotulo: string, cor: number, acao: () => void, alt = 80) {
    this.camada.add(criarBotao(this, x, y, larg, alt, rotulo, cor, acao));
  }

  private desenhar() {
    const d = duplaAberta();
    if (this.escolhendo) {
      if (d?.sala.estado !== 'fechada') return;
      return void this.scene.restart();
    }
    if (this.digitando !== null) return this.telaDoCodigo(this.digitando);
    if (!d) return this.telaInicial();
    const { sala, sessao } = d;
    // Os dois voltaram: a corrida segue de onde parou.
    if (sala.estado === 'ligada' && sessao.dupla && !sessao.dupla.fim) return irParaATelaDaDupla(this);
    if (sala.estado === 'fechada') {
      const motivo = d.motivo ?? 'saiu';
      fecharDupla();
      this.telaInicial(MOTIVO[motivo]);
    } else if (sala.estado === 'ligada' || sessao.meuBaralho) this.telaDosBaralhos();
    else if (sala.estado === 'esperando' || (sala.estado === 'caiu' && !sessao.dupla)) this.telaDeEspera(sala.codigo);
    else if (sessao.dupla) this.telaDeVolta(sala.codigo);
    else this.telaAbrindo(sala.anfitriao);
  }

  private telaInicial(erro = '') {
    const salva = carregarDupla();
    const { cx, topo } = this.quadro(salva ? 690 : 600, 'Jogar em dupla');
    let y = topo + 150;
    this.linha(cx, y, 'Você e um amigo, cada um no seu celular, contra dois da casa. Cada um monta a sua build e a Glória dos dois soma.');
    y += 80;
    if (erro) this.linha(cx, y, erro, 22, '#9b2a2a');
    y += 70;
    if (salva) {
      const c = salva.dados.jogadores[salva.anfitriao ? 0 : 1].corrida;
      this.botao(cx, y, 440, `Continuar (pago ${c.pago})`, CORES.erva, () => this.continuar(salva));
      y += 98;
    }
    this.botao(cx, y, 440, 'Criar sala', salva ? CORES.couroClaro : CORES.erva, () => this.abrir({ anfitriao: true }));
    this.botao(cx, y + 98, 440, 'Entrar com código', CORES.azul, () => {
      this.digitando = '';
      this.desenhar();
    });
    this.botao(cx, y + 186, 240, 'Voltar', CORES.couroClaro, () => this.voltar(), 60);
  }

  private continuar(s: DuplaSalva) {
    this.abrir({ anfitriao: s.anfitriao, codigo: s.codigo, dados: s.dados });
  }

  private telaAbrindo(anfitriao: boolean) {
    const { cx, topo } = this.quadro(420, anfitriao ? 'Criando a sala' : 'Entrando na sala');
    this.linha(cx, topo + 190, 'Só um instante…', 28);
    this.botao(cx, topo + 320, 240, 'Cancelar', CORES.couroClaro, () => this.voltar());
  }

  private telaDeEspera(codigo: string) {
    const { cx, topo } = this.quadro(640, 'Sala criada');
    this.linha(cx, topo + 140, 'Mande este código para o seu parceiro:');
    this.camada.add(cabecalho(this, cx, topo + 250, codigo.split('').join(' '), 110, '#8a6408'));
    this.linha(cx, topo + 350, 'Ele toca em "Jogar em dupla" e depois em "Entrar com código". Deixe o jogo aberto enquanto espera.', 21);
    this.botao(cx, topo + 450, 440, 'Mandar convite', CORES.erva, () => void this.convidar(codigo));
    this.botao(cx, topo + 550, 240, 'Cancelar', CORES.couroClaro, () => this.voltar(), 60);
  }

  private async convidar(codigo: string) {
    const url = new URL(location.href);
    url.searchParams.set('dupla', codigo);
    const text = `Vamos jogar truco em dupla no Trucatro? O código da sala é ${codigo}.`;
    try {
      if (navigator.share) return await navigator.share({ text, url: url.href });
      await navigator.clipboard.writeText(`${text} ${url.href}`);
      avisar(this, 'Convite copiado. Agora é só colar na conversa.');
    } catch (e) {
      // Fechar a janela de compartilhar não é erro.
      if ((e as Error).name !== 'AbortError') avisar(this, `Passe o código: ${codigo}`);
    }
  }

  private telaDeVolta(codigo: string) {
    const { cx, topo } = this.quadro(480, 'Esperando o parceiro');
    this.linha(cx, topo + 200, 'Seu parceiro também precisa abrir o jogo, tocar em "Jogar em dupla" e depois em "Continuar". A corrida segue de onde parou.');
    this.linha(cx, topo + 290, `Sala ${codigo}`, 20, '#7a5a2a');
    this.botao(cx, topo + 380, 240, 'Cancelar', CORES.couroClaro, () => this.voltar());
  }

  private telaDoCodigo(codigo: string) {
    const { cx, topo } = this.quadro(700, 'Código da sala');
    for (let i = 0; i < DIGITOS_DO_CODIGO; i++) {
      const x = cx + (i - (DIGITOS_DO_CODIGO - 1) / 2) * 96;
      const g = this.add.graphics();
      g.fillStyle(CORES.papelSombra).fillRoundedRect(x - 40, topo + 112, 80, 96, 14);
      g.lineStyle(3, i === codigo.length ? CORES.ouro : CORES.madeira).strokeRoundedRect(x - 40, topo + 112, 80, 96, 14);
      this.camada.add(g);
      if (codigo[i]) this.camada.add(cabecalho(this, x, topo + 160, codigo[i]!, 58, CORES.tinta));
    }
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Voltar', '0', 'Apagar'].forEach((t, i) => {
      const x = cx + ((i % 3) - 1) * 160;
      const y = topo + 275 + Math.floor(i / 3) * 96;
      const numero = /\d/.test(t);
      this.botao(x, y, 148, t, numero ? CORES.couro : CORES.couroClaro, () => (t === 'Voltar' ? this.voltar() : this.tecla(numero ? t : 'Backspace')));
    });
  }

  private tecla(t: string) {
    if (this.digitando === null) return;
    if (t === 'Backspace') this.digitando = this.digitando.slice(0, -1);
    else if (/^\d$/.test(t)) this.digitando += t;
    else return;
    if (this.digitando.length === DIGITOS_DO_CODIGO) this.abrir({ anfitriao: false, codigo: this.digitando });
    else this.desenhar();
  }

  private telaDosBaralhos() {
    const { sessao } = duplaAberta()!;
    const { cx, topo } = this.quadro(560, 'Dupla formada!');
    const { meuBaralho: meu, baralhoDoParceiro: dele } = sessao;
    this.linha(cx, topo + 150, meu ? `Você vai com o baralho ${BARALHOS[meu].nome}.` : 'Cada um escolhe o seu baralho.', 26);
    const parceiro = !sessao.ligada
      ? 'Seu parceiro perdeu a conexão. Esperando ele voltar…'
      : dele
        ? `Seu parceiro escolheu o ${BARALHOS[dele].nome}.`
        : 'Seu parceiro ainda está escolhendo…';
    this.linha(cx, topo + 215, parceiro, 24, '#7a5a2a');
    this.botao(cx, topo + 340, 440, meu ? 'Trocar de baralho' : 'Escolher baralho', meu ? CORES.couroClaro : CORES.erva, () => this.escolher());
    this.botao(cx, topo + 450, 240, 'Sair da sala', CORES.couroClaro, () => this.voltar(), 60);
  }

  private escolher() {
    this.escolhendo = true;
    const fechou = () => {
      this.escolhendo = false;
      if (duplaAberta()) this.desenhar();
    };
    mostrarEscolhaDoBaralho(
      this,
      '',
      (id) => {
        this.escolhendo = false;
        duplaAberta()?.sessao.escolherBaralho(id);
      },
      fechou,
    );
  }
}
