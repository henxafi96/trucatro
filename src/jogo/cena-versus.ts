import Phaser from 'phaser';
import { TORRE } from '../ia/torre';
import { DIGITOS_DO_CODIGO, type EstadoSala, type MotivoFechada } from '../rede/sala';
import type { Subida } from '../versus/torneio';
import { desenharCouro, desenharPampa, fundoFixo } from './cenario';
import {
  CORES,
  IDS_RETRATO,
  LARGURA,
  LARG_FUNDO,
  PAISAGEM,
  SOBRA_X,
  TELA_A,
  TELA_L,
  abrirPainel,
  aoGirar,
  cabecalho,
  criarBotao,
  desenharPergaminho,
  foiArrasto,
  texto,
} from './desenho';
import { confirmar } from './menu';
import { avisar } from './paineis';
import { carregarPerfil, carregarRecorde, carregarSala, carregarSubida, salvarPerfil, salvarSala, salvarSubida } from './salvar-versus';
import { SessaoOnline, linkDaSala } from './sessao-online';

/** Retrato redondo com moldura. */
export function criarRetrato(cena: Phaser.Scene, id: string, x: number, y: number, raio: number, corAnel: number = CORES.ouro): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  g.fillStyle(0x000000, 0.4).fillCircle(2, 4, raio);
  g.fillStyle(CORES.couroEscuro).fillCircle(0, 0, raio);
  cont.add(g);
  const chave = `retrato-${id}`;
  if (cena.textures.exists(chave)) cont.add(cena.add.image(0, 0, chave).setDisplaySize(raio * 1.9, raio * 1.9));
  const anel = cena.add.graphics();
  anel.lineStyle(Math.max(2, raio * 0.08), corAnel).strokeCircle(0, 0, raio);
  cont.add(anel);
  return cont.setSize(raio * 2, raio * 2);
}

function fundoVersus(cena: Phaser.Scene, titulo: string, aoVoltar: () => void) {
  fundoFixo(cena, 'fundo-pampa', (g) => desenharPampa(g, PAISAGEM ? 430 : 600));
  cena.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, 0x0b0805, 0.45);
  desenharCouro(cena.add.graphics(), -SOBRA_X, 0, LARG_FUNDO, 80, false, true);
  cabecalho(cena, TELA_L / 2, 40, titulo, 40, '#f4ead2');
  criarBotao(cena, 76, 40, 124, 54, 'Voltar', CORES.couro, aoVoltar);
}

/** Entrada do versus: escolher entre a torre (máquina) e a sala (amigo). */
export class CenaVersus extends Phaser.Scene {
  constructor() {
    super('versus');
  }

  create() {
    aoGirar(this, () => this.scene.restart());
    fundoVersus(this, 'Versus', () => this.scene.start('inicio'));
    const D = PAISAGEM;
    texto(this, TELA_L / 2, D ? 112 : 124, 'Truco normal até 12 tentos: sem Glória, sem amuletos.', D ? 23 : 25, '#f4ead2', { fontStyle: 'italic', stroke: '#000000', strokeThickness: 4 });

    const subida = carregarSubida();
    const recorde = carregarRecorde();
    const andar = Math.min(subida.andar + 1, TORRE.length);
    const progresso = subida.campeao
      ? 'Torre vencida! Suba de novo quando quiser.'
      : subida.andar || subida.luta || subida.totalQuedas
        ? `Você está no andar ${andar} de ${TORRE.length}`
        : `${TORRE.length} adversários, do fácil ao muito difícil`;
    const larg = D ? 560 : 640;
    const alt = D ? 400 : 390;
    const pos = D ? [{ x: 60, y: 146 }, { x: 660, y: 146 }] : [{ x: 40, y: 170 }, { x: 40, y: 590 }];
    this.cartao(pos[0]!, larg, alt, 'Contra a máquina', ['peao', 'comadre', 'boitata'], 'Vença um para enfrentar o próximo, mais difícil.', progresso + (recorde !== null ? `  ·  recorde: ${recorde} derrota${recorde === 1 ? '' : 's'}` : ''), 'Subir a torre', CORES.vermelho, ['m'], () =>
      this.scene.start('torre'),
    );
    const salva = carregarSala();
    this.cartao(pos[1]!, larg, alt, 'Contra um amigo', [carregarPerfil().retrato, 'castelhano'], 'Cada um no seu aparelho, com um código.', salva ? `Sala ${salva.codigo} em aberto${salva.adversario ? ` com ${salva.adversario}` : ''}` : 'Precisa de internet', 'Jogar com amigo', CORES.azul, ['a'], () =>
      this.scene.start('sala'),
    );
    this.cartaoPerfil(D ? { x: 340, y: 572, l: 600 } : { x: 40, y: 1016, l: 640 });
  }

  private cartao(p: { x: number; y: number }, larg: number, alt: number, titulo: string, retratos: string[], frase: string, estado: string, rotulo: string, cor: number, teclas: string[], ir: () => void) {
    desenharPergaminho(this.add.graphics(), p.x, p.y, larg, alt);
    const cx = p.x + larg / 2;
    cabecalho(this, cx, p.y + 50, titulo, 40, CORES.tinta);
    retratos.forEach((id, i) => criarRetrato(this, id, cx + (i - (retratos.length - 1) / 2) * 130, p.y + 140, 52));
    if (retratos.length === 2) cabecalho(this, cx, p.y + 140, '×', 40, '#9b2a2a');
    texto(this, cx, p.y + 222, frase, 22, CORES.tinta, { align: 'center', wordWrap: { width: larg - 60 } });
    texto(this, cx, p.y + 256, estado, 20, '#7a5a2a', { fontStyle: 'italic', align: 'center', wordWrap: { width: larg - 60 } });
    criarBotao(this, cx, p.y + alt - 66, 340, 80, rotulo, cor, ir, teclas);
  }

  private cartaoPerfil(p: { x: number; y: number; l: number }) {
    const perfil = carregarPerfil();
    const g = this.add.graphics();
    g.fillStyle(CORES.couroEscuro, 0.9).fillRoundedRect(p.x, p.y, p.l, 116, 24);
    g.lineStyle(3, CORES.ouro, 0.8).strokeRoundedRect(p.x, p.y, p.l, 116, 24);
    criarRetrato(this, perfil.retrato, p.x + 70, p.y + 58, 44);
    texto(this, p.x + 134, p.y + 40, 'Você joga como', 19, '#b8ad8f').setOrigin(0, 0.5);
    texto(this, p.x + 134, p.y + 72, perfil.nome || 'Sem nome', 28, '#ffd76a', { fontStyle: 'bold' }).setOrigin(0, 0.5);
    criarBotao(this, p.x + p.l - 96, p.y + 58, 150, 62, 'Mudar', CORES.couroClaro, () => mostrarPerfil(this, () => this.scene.restart()), ['p']);
  }
}

/** Campo de texto do navegador por cima do jogo: o teclado do celular só abre com um campo de verdade. */
function pedirNome(atual: string, aoSalvar: (nome: string) => void) {
  const fundo = document.createElement('form');
  fundo.style.cssText = 'position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:14px;padding-top:16vh;background:rgba(11,8,5,.82);font-family:Lora,Georgia,serif;touch-action:auto';
  const rotulo = document.createElement('label');
  rotulo.textContent = 'Seu nome';
  rotulo.style.cssText = 'color:#f4ead2;font-size:22px';
  const campo = document.createElement('input');
  campo.maxLength = 14;
  campo.value = atual;
  campo.autocomplete = 'off';
  campo.id = 'nome-do-jogador';
  rotulo.htmlFor = campo.id;
  campo.style.cssText = 'font:700 26px Lora,Georgia,serif;text-align:center;width:min(300px,80vw);padding:12px;border-radius:14px;border:3px solid #c9a227;background:#f4ead2;color:#2b1d12;user-select:text;-webkit-user-select:text';
  const ok = document.createElement('button');
  ok.textContent = 'Pronto';
  ok.style.cssText = 'font:700 22px Lora,Georgia,serif;padding:12px 36px;border-radius:14px;border:0;background:#4a7a2c;color:#f4ead2';
  fundo.append(rotulo, campo, ok);
  // As teclas são do campo, não dos atalhos do jogo.
  fundo.addEventListener('keydown', (e) => e.stopPropagation());
  fundo.addEventListener('submit', (e) => {
    e.preventDefault();
    fundo.remove();
    aoSalvar(campo.value.replace(/\s+/g, ' ').trim());
  });
  document.body.append(fundo);
  campo.focus();
  campo.select();
}

/** Escolha do nome e do retrato. */
function mostrarPerfil(cena: Phaser.Scene, aoFechar: () => void) {
  const perfil = carregarPerfil();
  const alt = 900;
  const { cont, topo } = abrirPainel(cena, alt);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, 'Escolha seu gaúcho', 38, CORES.tinta));
  const mudar = (p: Partial<typeof perfil>) => {
    salvarPerfil({ ...perfil, ...p });
    cont.destroy();
    mostrarPerfil(cena, aoFechar);
  };
  cont.add(texto(cena, 90, topo + 128, perfil.nome || 'Sem nome', 30, CORES.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
  cont.add(criarBotao(cena, LARGURA - 180, topo + 128, 200, 60, 'Mudar nome', CORES.couroClaro, () => pedirNome(perfil.nome, (nome) => mudar({ nome }))));
  IDS_RETRATO.forEach((id, i) => {
    const r = criarRetrato(cena, id, 132 + (i % 4) * 152, topo + 246 + Math.floor(i / 4) * 144, 58, id === perfil.retrato ? CORES.vermelho : CORES.ouro);
    if (id === perfil.retrato) r.setScale(1.14);
    r.setInteractive({ useHandCursor: true });
    r.on('pointerup', () => {
      if (!foiArrasto()) mudar({ retrato: id });
    });
    cont.add(r);
  });
  cont.add(criarBotao(cena, LARGURA / 2, topo + alt - 66, 260, 76, 'Pronto', CORES.erva, () => (cont.destroy(), aoFechar())));
}

/** A torre: os dez adversários empilhados, o de baixo mais fácil. */
export class CenaTorre extends Phaser.Scene {
  private subiu = false;

  constructor() {
    super('torre');
  }

  init(dados: { subiu?: boolean }) {
    this.subiu = !!dados?.subiu;
  }

  create() {
    aoGirar(this, () => this.scene.restart({}));
    const s = carregarSubida();
    fundoVersus(this, 'A torre', () => this.scene.start('versus'));
    this.desenharTorre(s);
    this.desenharFicha(s);
  }

  private desenharTorre(s: Subida) {
    const D = PAISAGEM;
    const passo = D ? 61 : 78;
    const larg = D ? 520 : 566;
    const x = D ? 60 : 40;
    const base = D ? 698 : 902;
    const g = this.add.graphics();
    const n = TORRE.length;
    // Corpo da torre, de pedra e madeira.
    g.fillStyle(0x000000, 0.45).fillRoundedRect(x - 10, base - n * passo - 6, larg + 28, n * passo + 14, 14);
    g.fillStyle(CORES.madeiraEscura, 0.96).fillRoundedRect(x - 14, base - n * passo - 12, larg + 28, n * passo + 16, 14);
    g.lineStyle(3, CORES.ouro, 0.7).strokeRoundedRect(x - 14, base - n * passo - 12, larg + 28, n * passo + 16, 14);
    TORRE.forEach((l, i) => {
      const y = base - (i + 0.5) * passo;
      const atual = i === s.andar;
      const vencido = i < s.andar;
      g.fillStyle(atual ? CORES.vermelho : vencido ? 0x31472a : CORES.madeira, atual ? 1 : 0.75).fillRoundedRect(x, y - passo / 2 + 3, larg, passo - 6, 10);
      if (atual) g.lineStyle(3, 0xffd76a).strokeRoundedRect(x, y - passo / 2 + 3, larg, passo - 6, 10);
      const cor = atual ? '#ffd76a' : vencido ? '#b9d8a5' : '#b8ad8f';
      cabecalho(this, x + 34, y, String(i + 1), D ? 26 : 30, cor);
      criarRetrato(this, l.id, x + 96, y, passo * 0.41, atual ? 0xffd76a : vencido ? 0x6b9a4a : 0x6b5a4a).setAlpha(atual || vencido ? 1 : 0.55);
      texto(this, x + 146, y, l.nome, D ? 24 : 27, atual ? '#ffffff' : cor, { fontStyle: 'bold' }).setOrigin(0, 0.5);
      const quedas = s.quedas[i]!;
      const nota = vencido ? (quedas ? `vencido após ${quedas} derrota${quedas > 1 ? 's' : ''}` : 'vencido de primeira') : quedas ? `${quedas} derrota${quedas > 1 ? 's' : ''}` : '';
      if (nota) texto(this, x + larg - 18, y, nota, 18, cor, { fontStyle: 'italic' }).setOrigin(1, 0.5);
    });
    // Seu retrato na beirada do andar atual; depois de vencer, sobe do andar de baixo.
    const yDe = (andar: number) => base - (Math.min(andar, n - 1) + 0.5) * passo;
    const eu = criarRetrato(this, carregarPerfil().retrato, x + larg + 50, yDe(s.andar), D ? 32 : 34, CORES.erva).setDepth(5);
    if (this.subiu && s.andar > 0) {
      this.subiu = false;
      eu.y = yDe(s.andar - 1);
      this.tweens.add({ targets: eu, y: yDe(s.andar), delay: 350, duration: 700, ease: 'Back.easeInOut' });
    }
  }

  private desenharFicha(s: Subida) {
    const D = PAISAGEM;
    const p = D ? { x: 720, y: 110, l: 520, a: 570 } : { x: 40, y: 930, l: 640, a: 330 };
    desenharPergaminho(this.add.graphics(), p.x, p.y, p.l, p.a);
    const cx = p.x + p.l / 2;
    const l = TORRE[s.andar];
    const xt = D ? cx : p.x + 420;
    const yBotao = D ? p.y + p.a - 74 : p.y + p.a - 66;
    if (!l) {
      criarRetrato(this, carregarPerfil().retrato, D ? cx : p.x + 124, D ? p.y + 130 : p.y + 126, D ? 90 : 82);
      cabecalho(this, xt, D ? p.y + 270 : p.y + 60, 'Campeão da torre!', D ? 40 : 36, '#8a6408');
      const t = s.totalQuedas;
      texto(this, xt, D ? p.y + 340 : p.y + 140, t ? `Você venceu os ${TORRE.length}, com ${t} derrota${t > 1 ? 's' : ''} no caminho. Dá para fazer com menos?` : `Você venceu os ${TORRE.length} sem perder nenhuma!`, 23, CORES.tinta, { align: 'center', wordWrap: { width: 400 } });
      criarBotao(this, cx, yBotao, 340, 84, 'Subir de novo', CORES.erva, () => this.recomecar(), ['enter']);
      return;
    }
    criarRetrato(this, l.id, D ? cx : p.x + 124, D ? p.y + 124 : p.y + 126, D ? 90 : 82);
    texto(this, xt, D ? p.y + 240 : p.y + 38, `ANDAR ${s.andar + 1} DE ${TORRE.length}`, 18, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 3 });
    cabecalho(this, xt, D ? p.y + 282 : p.y + 80, l.nome, 42, CORES.tinta);
    texto(this, xt, D ? p.y + 350 : p.y + 146, l.estilo, 23, '#5a4030', { fontStyle: 'italic', align: 'center', wordWrap: { width: 390 } });
    const placar = s.luta?.placar;
    if (placar && (placar[0] || placar[1])) texto(this, xt, D ? p.y + 412 : p.y + 196, `Luta em andamento: você ${placar[0]} × ${placar[1]}`, 20, '#9b2a2a', { fontStyle: 'bold' });
    const rotulo = s.luta ? 'Continuar a luta' : s.quedas[s.andar] ? 'Tentar de novo' : 'Lutar';
    criarBotao(this, cx, yBotao, 340, 84, rotulo, CORES.erva, () => this.scene.start('luta', { subida: s }), ['enter']);
    if (s.andar || s.totalQuedas) {
      const recomecar = texto(this, D ? cx : TELA_L - 82, D ? yBotao - 66 : 40, D ? 'Recomeçar a torre' : 'Recomeçar', D ? 20 : 21, D ? '#9b2a2a' : '#e8b9a0', { fontStyle: 'bold' }).setInteractive({ useHandCursor: true });
      recomecar.on('pointerup', () => confirmar(this, 'Voltar para o primeiro andar? O que você já subiu se perde.', 'Recomeçar', () => this.recomecar()));
    }
  }

  private recomecar() {
    const s = carregarSubida();
    s.andar = 0;
    s.quedas = s.quedas.map(() => 0);
    s.luta = null;
    salvarSubida(s);
    this.scene.restart({});
  }
}

const TEXTO_MOTIVO: Record<MotivoFechada, string> = {
  nao_existe: 'Não achei essa sala. Confira o código e se o seu amigo está com ela aberta.',
  cheia: 'Essa sala já tem dois jogadores.',
  sem_servidor: 'Não consegui ligar. Confira a internet e tente de novo.',
  saiu: 'O outro jogador saiu da sala.',
};

/** Sala de espera: criar e passar o código, ou digitar o código recebido. */
export class CenaSala extends Phaser.Scene {
  private sessao: SessaoOnline | null = null;
  private tela: 'escolha' | 'codigo' | 'espera' = 'escolha';
  private digitado = '';
  private recado = '';
  private pronta = false;

  constructor() {
    super('sala');
  }

  init(dados: { convite?: string }) {
    this.sessao = null;
    this.tela = 'escolha';
    this.digitado = '';
    this.recado = '';
    this.pronta = false;
    if (dados?.convite) this.abrir({ anfitriao: false, codigo: dados.convite });
  }

  create() {
    aoGirar(this, () => this.desenhar());
    this.pronta = true;
    this.desenhar();
  }

  private abrir(o: ConstructorParameters<typeof SessaoOnline>[0]) {
    const sessao = new SessaoOnline(o);
    this.sessao = sessao;
    this.tela = 'espera';
    this.recado = '';
    const lutar = () => {
      if (sessao.duelo.luta && sessao.duelo.adversario && sessao.sala.estado === 'ligada') this.scene.start('luta', { sessao });
    };
    sessao.ouvir({
      aoTrocarLuta: lutar,
      aoMudar: lutar,
      aoLance() {},
      aoEstado: (estado: EstadoSala, motivo) => {
        if (estado === 'fechada') {
          this.sessao = null;
          this.recado = TEXTO_MOTIVO[motivo ?? 'sem_servidor'];
          this.tela = 'escolha';
        }
        this.desenhar();
      },
    });
  }

  private voltar() {
    if (this.tela === 'escolha') {
      this.scene.start('versus');
      return;
    }
    // Quem reabriu uma sala antiga e desistiu de esperar ainda pode voltar a ela depois.
    const salva = carregarSala();
    this.sessao?.sair();
    if (salva) salvarSala(salva);
    this.sessao = null;
    this.tela = 'escolha';
    this.digitado = '';
    this.desenhar();
  }

  private desenhar() {
    // Uma notícia da sala pode chegar antes de a cena estar pronta; o `create` desenha.
    if (!this.pronta) return;
    this.children.removeAll(true);
    fundoVersus(this, 'Contra um amigo', () => this.voltar());
    const cx = TELA_L / 2;
    const alt = this.tela === 'codigo' ? 600 : 560;
    const topo = PAISAGEM ? 100 : 260;
    desenharPergaminho(this.add.graphics(), cx - 310, topo, 620, alt);
    if (this.tela === 'escolha') this.desenharEscolha(cx, topo);
    else if (this.tela === 'codigo') this.desenharTeclado(cx, topo);
    else this.desenharEspera(cx, topo);
  }

  private desenharEscolha(cx: number, topo: number) {
    const salva = carregarSala();
    const aviso = this.recado || 'Um cria a sala e passa o código. O outro entra com ele.';
    texto(this, cx, topo + 70, aviso, 24, this.recado ? '#9b2a2a' : CORES.tinta, { fontStyle: this.recado ? 'bold' : 'normal', align: 'center', wordWrap: { width: 520 } });
    let y = topo + 184;
    if (salva) {
      criarBotao(this, cx, y, 440, 84, `Voltar para a sala ${salva.codigo}`, CORES.erva, () => {
        this.abrir({ anfitriao: salva.anfitriao, salva });
        this.desenhar();
      }, ['v']);
      const placar = salva.adversario ? `Partida com ${salva.adversario}` : 'Partida em aberto';
      texto(this, cx, y + 60, `${placar}. O outro também precisa voltar.`, 19, '#7a5a2a', { fontStyle: 'italic' });
      y += 130;
    }
    criarBotao(this, cx, y, 440, 84, 'Criar sala', salva ? CORES.couroClaro : CORES.erva, () => {
      this.abrir({ anfitriao: true });
      this.desenhar();
    }, ['c']);
    criarBotao(this, cx, y + 110, 440, 84, 'Entrar com código', CORES.azul, () => {
      this.tela = 'codigo';
      this.recado = '';
      this.desenhar();
    }, ['e']);
  }

  private desenharCodigo(cx: number, y: number, codigo: string) {
    for (let i = 0; i < DIGITOS_DO_CODIGO; i++) {
      const x = cx + (i - (DIGITOS_DO_CODIGO - 1) / 2) * 104;
      const g = this.add.graphics();
      g.fillStyle(CORES.papelSombra).fillRoundedRect(x - 44, y - 54, 88, 108, 14);
      g.lineStyle(3, CORES.ouro).strokeRoundedRect(x - 44, y - 54, 88, 108, 14);
      cabecalho(this, x, y, codigo[i] ?? '', 76, CORES.tinta);
    }
  }

  private desenharTeclado(cx: number, topo: number) {
    texto(this, cx, topo + 40, 'Digite o código que o seu amigo passou', 23, CORES.tinta);
    this.desenharCodigo(cx, topo + 126, this.digitado);
    const digitar = (d: string) => {
      this.digitado = d === '' ? this.digitado.slice(0, -1) : (this.digitado + d).slice(0, DIGITOS_DO_CODIGO);
      if (this.digitado.length === DIGITOS_DO_CODIGO) this.abrir({ anfitriao: false, codigo: this.digitado });
      this.desenhar();
    };
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'apagar'].forEach((d, i) => {
      if (!d) return;
      const apaga = d === 'apagar';
      criarBotao(this, cx + ((i % 3) - 1) * 150, topo + 246 + Math.floor(i / 3) * 90, 136, 76, apaga ? 'Apagar' : d, apaga ? CORES.couro : CORES.couroClaro, () => digitar(apaga ? '' : d), [apaga ? 'backspace' : d]);
    });
  }

  private desenharEspera(cx: number, topo: number) {
    const s = this.sessao!;
    const { estado, codigo, anfitriao } = s.sala;
    const abrindo = estado === 'abrindo';
    texto(this, cx, topo + 44, anfitriao ? 'Código da sala' : 'Entrando na sala', 24, CORES.tinta);
    this.desenharCodigo(cx, topo + 136, abrindo && anfitriao && !s.duelo.luta ? '' : codigo);
    const frase =
      estado === 'ligada'
        ? 'Ligados! Dando as cartas...'
        : estado === 'caiu' || s.duelo.luta
          ? 'Esperando o outro voltar para a sala...'
          : abrindo
            ? anfitriao
              ? 'Abrindo a sala...'
              : 'Procurando o seu amigo...'
            : 'Esperando o seu amigo entrar...';
    const t = texto(this, cx, topo + 240, frase, 24, '#7a5a2a', { fontStyle: 'italic' });
    this.tweens.add({ targets: t, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 });
    if (anfitriao && !abrindo) {
      criarBotao(this, cx, topo + 330, 400, 84, 'Mandar convite', CORES.erva, () => void this.convidar(codigo), ['enter']);
      texto(this, cx, topo + 420, 'O convite leva um link que abre o jogo direto na sala. Deixe esta tela aberta até ele entrar.', 20, CORES.tinta, { align: 'center', wordWrap: { width: 500 } });
    }
    criarBotao(this, cx, topo + 500, 240, 66, 'Cancelar', CORES.couroClaro, () => this.voltar());
  }

  private async convidar(codigo: string) {
    const url = linkDaSala(codigo);
    const text = `Bora um truco no Trucatro? Sala ${codigo}`;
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
}
