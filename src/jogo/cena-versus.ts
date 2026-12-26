import Phaser from 'phaser';
import { TORRE } from '../ia/torre';
import { DIGITOS_DO_CODIGO, type EstadoSala, type MotivoFechada } from '../rede/sala';
import { ANDARES_COM_FICHA, type Subida } from '../versus/torneio';
import { cabecalhoDaTela, fundoFixo } from './cenario';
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
  desenharQuadro,
  desenharFolha,
  foiArrasto,
  texto,
} from './desenho';
import { avisar } from './paineis';
import { carregarEquipes, carregarPerfil, carregarRecorde, carregarSala, carregarSubida, salvarPerfil, salvarSala, salvarSubida } from './salvar-versus';
import { SessaoOnline, linkDaSala } from './sessao-online';
import { recorte, moeda } from './gravura';
import { PALETA } from './paleta';

/** Retrato quadrado com moldura; `raio` é a metade do lado. */
export function criarRetrato(cena: Phaser.Scene, id: string, x: number, y: number, raio: number, corMoldura: number = CORES.tinta): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  const borda = Math.max(3, raio * 0.07);
  recorte(g, corMoldura, -raio - borda, -raio - borda, (raio + borda) * 2, (raio + borda) * 2);
  cont.add(g);
  const chave = `retrato-${id}`;
  if (cena.textures.exists(chave)) cont.add(cena.add.image(0, 0, chave).setDisplaySize(raio * 2, raio * 2));
  return cont.setSize(raio * 2, raio * 2);
}

export function fundoVersus(cena: Phaser.Scene, titulo: string, aoVoltar: () => void) {
  fundoFixo(cena, 'campo');
  cabecalhoDaTela(cena.add.graphics(), -SOBRA_X, LARG_FUNDO, 80);
  cabecalho(cena, TELA_L / 2, 40, titulo, 40, PALETA.papel);
  criarBotao(cena, 76, 40, 124, 54, 'Voltar', CORES.neutro, aoVoltar);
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
    texto(this, TELA_L / 2, D ? 112 : 124, 'Truco normal até 12 tentos: sem Glória, sem amuletos.', D ? 23 : 25, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 9 });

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
    this.cartao(pos[0]!, larg, alt, 'Contra a máquina', ['peao', 'comadre', 'boitata'], 'Sem fichas, quem perde volta ao início.', progresso + (recorde !== null ? `  ·  recorde: ${recorde} derrota${recorde === 1 ? '' : 's'}` : subida.melhor > subida.andar ? `  ·  melhor: andar ${subida.melhor + 1}` : ''), 'Subir a torre', CORES.colorado, ['m'], () =>
      this.scene.start('torre'),
    );
    const aberta = carregarSala() ?? carregarEquipes();
    this.cartao(pos[1]!, larg, alt, 'Entre amigos', [carregarPerfil().retrato, 'castelhano'], '1 contra 1, 2x2 ou 3x3 com testa, cada um no seu celular.', aberta ? `Sala ${aberta.codigo} em aberto` : 'Precisa de internet', 'Jogar com amigos', CORES.neutro, ['a'], () =>
      this.scene.start('amigos'),
    );
    this.cartaoPerfil(D ? { x: 340, y: 572, l: 600 } : { x: 40, y: 1016, l: 640 });
  }

  private cartao(p: { x: number; y: number }, larg: number, alt: number, titulo: string, retratos: string[], frase: string, estado: string, rotulo: string, cor: number, teclas: string[], ir: () => void) {
    desenharFolha(this.add.graphics(), p.x, p.y, larg, alt);
    const cx = p.x + larg / 2;
    cabecalho(this, cx, p.y + 50, titulo, 40, PALETA.tinta);
    retratos.forEach((id, i) => criarRetrato(this, id, cx + (i - (retratos.length - 1) / 2) * 130, p.y + 140, 52));
    if (retratos.length === 2) cabecalho(this, cx, p.y + 140, '×', 40, PALETA.coloradoEscuro);
    texto(this, cx, p.y + 222, frase, 22, PALETA.tinta, { align: 'center', wordWrap: { width: larg - 60 } });
    texto(this, cx, p.y + 256, estado, 20, PALETA.cinza, { align: 'center', wordWrap: { width: larg - 60 } });
    criarBotao(this, cx, p.y + alt - 66, 340, 80, rotulo, cor, ir, teclas);
  }

  private cartaoPerfil(p: { x: number; y: number; l: number }) {
    const perfil = carregarPerfil();
    const g = this.add.graphics();
    desenharFolha(g, p.x, p.y, p.l, 116);
    criarRetrato(this, perfil.retrato, p.x + 70, p.y + 58, 44);
    texto(this, p.x + 134, p.y + 40, 'Você joga como', 19, PALETA.cinza).setOrigin(0, 0.5);
    texto(this, p.x + 134, p.y + 72, perfil.nome || 'Sem nome', 28, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5);
    criarBotao(this, p.x + p.l - 96, p.y + 58, 150, 62, 'Mudar', CORES.neutro, () => mostrarPerfil(this, () => this.scene.restart()), ['p']);
  }
}

/** Campo de texto do navegador por cima do jogo: o teclado do celular só abre com um campo de verdade. */
function pedirNome(cena: Phaser.Scene, atual: string, aoSalvar: (nome: string) => void) {
  if (document.getElementById('nome-do-jogador')) return;
  // O Phaser ouve a janela inteira: sem isto, o toque em "Pronto" também vale para o que está embaixo.
  cena.input.enabled = false;
  const fundo = document.createElement('form');
  fundo.style.cssText = `position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:14px;padding-top:16vh;background:${PALETA.tinta}e6;font-family:Bitter,Georgia,serif;touch-action:auto`;
  const rotulo = document.createElement('label');
  rotulo.textContent = 'Seu nome';
  rotulo.style.cssText = `color:${PALETA.papel};font:600 22px Bitter,Georgia,serif`;
  const campo = document.createElement('input');
  campo.maxLength = 14;
  campo.value = atual;
  campo.autocomplete = 'off';
  campo.id = 'nome-do-jogador';
  rotulo.htmlFor = campo.id;
  campo.style.cssText = `font:800 26px Bitter,Georgia,serif;text-align:center;width:min(300px,80vw);padding:12px;border-radius:0;border:4px solid ${PALETA.colorado};background:${PALETA.papel};color:${PALETA.tinta};user-select:text;-webkit-user-select:text`;
  const ok = document.createElement('button');
  ok.textContent = 'Pronto';
  ok.style.cssText = `font:800 22px Bitter,Georgia,serif;padding:12px 36px;border-radius:0;border:0;background:${PALETA.colorado};color:${PALETA.papel}`;
  fundo.append(rotulo, campo, ok);
  // As teclas são do campo, não dos atalhos do jogo.
  fundo.addEventListener('keydown', (e) => e.stopPropagation());
  fundo.addEventListener('submit', (e) => {
    e.preventDefault();
    fundo.remove();
    cena.input.enabled = true;
    aoSalvar(campo.value.replace(/\s+/g, ' ').trim());
  });
  document.body.append(fundo);
  campo.focus();
  campo.select();
}

/** Escolha do nome e do retrato. `aoMudar` redesenha a tela a cada troca; sem ele, só o painel é refeito. */
export function mostrarPerfil(cena: Phaser.Scene, aoFechar: () => void, botao = 'Pronto', aoMudar?: () => void) {
  const perfil = carregarPerfil();
  const alt = 850;
  const { cont, topo } = abrirPainel(cena, alt);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, 'Quem é você?', 38, PALETA.tinta));
  const mudar = (p: Partial<typeof perfil>) => {
    salvarPerfil({ ...perfil, ...p });
    if (aoMudar) return aoMudar();
    cont.destroy();
    mostrarPerfil(cena, aoFechar, botao);
  };
  // Nome e confirmação ficam no alto: deitado, o fim do painel só aparece rolando.
  const campo = cena.add.graphics();
  desenharQuadro(campo, 66, topo + 96, 320, 72);
  cont.add(campo);
  cont.add(texto(cena, 226, topo + 132, perfil.nome || 'Escreva seu nome', perfil.nome ? 30 : 26, perfil.nome ? PALETA.tinta : PALETA.coloradoEscuro, { fontStyle: 'bold' }));
  const toque = cena.add.zone(226, topo + 132, 320, 72).setInteractive({ useHandCursor: true });
  toque.on('pointerup', () => {
    if (!foiArrasto()) pedirNome(cena, perfil.nome, (nome) => mudar({ nome }));
  });
  cont.add(toque);
  cont.add(criarBotao(cena, 528, topo + 132, 240, 72, botao, CORES.principal, () => (cont.destroy(), aoFechar())));
  IDS_RETRATO.forEach((id, i) => {
    const r = criarRetrato(cena, id, LARGURA / 2 + ((i % 6) - 2.5) * 102, topo + 232 + Math.floor(i / 6) * 104, 42, id === perfil.retrato ? CORES.colorado : CORES.tinta);
    if (id === perfil.retrato) r.setScale(1.14);
    r.setInteractive({ useHandCursor: true });
    r.on('pointerup', () => {
      if (!foiArrasto()) mudar({ retrato: id });
    });
    cont.add(r);
  });
}

/** A torre: os dez adversários empilhados, o de baixo mais fácil. */
export class CenaTorre extends Phaser.Scene {
  private subiu = false;
  /** Andar de onde acabou de cair, para mostrar a descida. */
  private caiuDe = 0;

  constructor() {
    super('torre');
  }

  init(dados: { subiu?: boolean; caiuDe?: number }) {
    this.subiu = !!dados?.subiu;
    this.caiuDe = dados?.caiuDe ?? 0;
  }

  create() {
    aoGirar(this, () => this.scene.restart({}));
    const s = carregarSubida();
    fundoVersus(this, 'A torre', () => this.scene.start('versus'));
    if (!s.campeao) {
      moeda(this.add.graphics(), TELA_L - 146, 40, 17);
      texto(this, TELA_L - 118, 40, `${s.fichas} ficha${s.fichas === 1 ? '' : 's'}`, 24, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5);
    }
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
    desenharFolha(g, x - 14, base - n * passo - 12, larg + 28, n * passo + 16);
    TORRE.forEach((l, i) => {
      const y = base - (i + 0.5) * passo;
      const atual = i === s.andar;
      const vencido = i < s.andar;
      recorte(g, atual ? CORES.colorado : vencido ? CORES.campo : CORES.papelSombra, x, y - passo / 2 + 3, larg, passo - 6);
      const cor = atual ? PALETA.papel : vencido ? PALETA.tinta : PALETA.cinza;
      cabecalho(this, x + 34, y, String(i + 1), D ? 26 : 30, cor);
      criarRetrato(this, l.id, x + 96, y, passo * 0.36, atual ? CORES.papel : CORES.tinta);
      texto(this, x + 146, y, l.nome, D ? 24 : 27, cor, { fontStyle: 'bold' }).setOrigin(0, 0.5);
      const quedas = s.quedas[i]!;
      const derrotas = quedas ? `${quedas} derrota${quedas > 1 ? 's' : ''}` : vencido ? 'vencido' : '';
      const nota = [derrotas, !vencido && ANDARES_COM_FICHA.includes(i) ? 'vale 1 ficha' : ''].filter(Boolean).join('  ·  ');
      if (nota) texto(this, x + larg - 18, y, nota, 18, cor).setOrigin(1, 0.5);
    });
    // Seu retrato na beirada do andar atual; depois de vencer, sobe do andar de baixo; depois de perder, cai até o primeiro.
    const yDe = (andar: number) => base - (Math.min(andar, n - 1) + 0.5) * passo;
    const eu = criarRetrato(this, carregarPerfil().retrato, x + larg + 50, yDe(s.andar), D ? 30 : 34, CORES.colorado).setDepth(5);
    if (this.subiu && s.andar > 0) {
      this.subiu = false;
      eu.y = yDe(s.andar - 1);
      this.tweens.add({ targets: eu, y: yDe(s.andar), delay: 350, duration: 700, ease: 'Back.easeInOut' });
    } else if (this.caiuDe > 0) {
      eu.y = yDe(this.caiuDe);
      this.caiuDe = 0;
      this.tweens.add({ targets: eu, y: yDe(s.andar), delay: 350, duration: 900, ease: 'Bounce.easeOut' });
    }
  }

  private desenharFicha(s: Subida) {
    const D = PAISAGEM;
    const p = D ? { x: 720, y: 110, l: 520, a: 570 } : { x: 40, y: 930, l: 640, a: 330 };
    desenharFolha(this.add.graphics(), p.x, p.y, p.l, p.a);
    const cx = p.x + p.l / 2;
    const l = TORRE[s.andar];
    const xt = D ? cx : p.x + 420;
    const yBotao = D ? p.y + p.a - 74 : p.y + p.a - 66;
    if (!l) {
      criarRetrato(this, carregarPerfil().retrato, D ? cx : p.x + 124, D ? p.y + 130 : p.y + 126, D ? 90 : 82);
      cabecalho(this, xt, D ? p.y + 270 : p.y + 60, 'Campeão da torre!', D ? 40 : 36, PALETA.tinta);
      const t = s.totalQuedas;
      texto(this, xt, D ? p.y + 340 : p.y + 140, t ? `Você venceu os ${TORRE.length}, com ${t} derrota${t > 1 ? 's' : ''} no caminho. Dá para fazer com menos?` : `Você venceu os ${TORRE.length} sem perder nenhuma!`, 23, PALETA.tinta, { align: 'center', wordWrap: { width: 400 } });
      criarBotao(this, cx, yBotao, 340, 84, 'Subir de novo', CORES.principal, () => this.subirDeNovo(), ['enter']);
      return;
    }
    criarRetrato(this, l.id, D ? cx : p.x + 124, D ? p.y + 124 : p.y + 126, D ? 90 : 82);
    texto(this, xt, D ? p.y + 240 : p.y + 38, `Andar ${s.andar + 1} de ${TORRE.length}${s.melhor > s.andar && s.melhor < TORRE.length ? `  ·  melhor: andar ${s.melhor + 1}` : ''}`, 18, PALETA.cinza, { fontStyle: 'bold' });
    cabecalho(this, xt, D ? p.y + 282 : p.y + 80, l.nome, 42, PALETA.tinta);
    texto(this, xt, D ? p.y + 350 : p.y + 146, l.estilo, 23, PALETA.cinza, { align: 'center', wordWrap: { width: 390 } });
    const placar = s.luta?.placar;
    const aviso = placar && (placar[0] || placar[1]) ? `Luta em andamento: você ${placar[0]} × ${placar[1]}` : s.andar && !s.fichas ? 'Sem fichas: se perder, volta ao início.' : '';
    if (aviso) texto(this, xt, D ? p.y + 412 : p.y + 196, aviso, 20, PALETA.coloradoEscuro, { fontStyle: 'bold' });
    const rotulo = s.luta ? 'Continuar a luta' : 'Lutar';
    criarBotao(this, cx, yBotao, 340, 84, rotulo, CORES.principal, () => this.scene.start('luta', { subida: s }), ['enter']);
  }

  private subirDeNovo() {
    const s = carregarSubida();
    s.subirDeNovo();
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

/** Os quatro números da sala, cada um no seu quadro. */
export function desenharCodigo(cena: Phaser.Scene, cx: number, y: number, codigo: string) {
  for (let i = 0; i < DIGITOS_DO_CODIGO; i++) {
    const x = cx + (i - (DIGITOS_DO_CODIGO - 1) / 2) * 104;
    const g = cena.add.graphics();
    desenharQuadro(g, x - 44, y - 54, 88, 108);
    cabecalho(cena, x, y, codigo[i] ?? '', 76, PALETA.tinta);
  }
}

/** Teclado de números para digitar o código recebido. `aoMudar` recebe o que está digitado. */
export function desenharTecladoDoCodigo(cena: Phaser.Scene, cx: number, topo: number, digitado: string, aoMudar: (codigo: string) => void) {
  texto(cena, cx, topo + 40, 'Digite o código que o seu amigo passou', 23, PALETA.tinta);
  desenharCodigo(cena, cx, topo + 126, digitado);
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'apagar'].forEach((d, i) => {
    if (!d) return;
    const apaga = d === 'apagar';
    const novo = apaga ? digitado.slice(0, -1) : (digitado + d).slice(0, DIGITOS_DO_CODIGO);
    criarBotao(cena, cx + ((i % 3) - 1) * 150, topo + 246 + Math.floor(i / 3) * 90, 136, 76, apaga ? 'Apagar' : d, CORES.neutro, () => aoMudar(novo), [apaga ? 'backspace' : d]);
  });
}

/** Abre o compartilhar do celular; no computador, copia o convite. */
export async function mandarConvite(cena: Phaser.Scene, text: string, url: string, codigo: string) {
  try {
    if (navigator.share) await navigator.share({ text, url });
    else {
      await navigator.clipboard.writeText(`${text}: ${url}`);
      avisar(cena, 'Convite copiado! Cole na conversa.');
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') avisar(cena, `Passe o código: ${codigo}`);
  }
}

/** Sala de espera: criar e passar o código, ou digitar o código recebido. */
export class CenaSala extends Phaser.Scene {
  private sessao: SessaoOnline | null = null;
  private tela: 'perfil' | 'escolha' | 'codigo' | 'espera' = 'escolha';
  /** Sala que espera o jogador dizer quem é. */
  private pedido: { anfitriao: boolean; codigo?: string } = { anfitriao: true };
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
    if (dados?.convite) this.apresentar({ anfitriao: false, codigo: dados.convite });
  }

  create() {
    aoGirar(this, () => this.desenhar());
    this.pronta = true;
    this.desenhar();
  }

  /** Quem ainda não tem nome escolhe nome e retrato antes de entrar; assim o amigo não vê só "Visitante". */
  private apresentar(o: { anfitriao: boolean; codigo?: string }) {
    if (carregarPerfil().nome) return this.abrir(o);
    this.pedido = o;
    this.tela = 'perfil';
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
      this.scene.start('amigos');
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
    if (this.tela === 'perfil') {
      const entrar = () => {
        this.abrir(this.pedido);
        this.desenhar();
      };
      mostrarPerfil(this, entrar, this.pedido.anfitriao ? 'Criar sala' : 'Entrar na sala', () => this.desenhar());
      return;
    }
    const cx = TELA_L / 2;
    const alt = this.tela === 'codigo' ? 600 : 560;
    const topo = PAISAGEM ? 100 : 260;
    desenharFolha(this.add.graphics(), cx - 310, topo, 620, alt);
    if (this.tela === 'escolha') this.desenharEscolha(cx, topo);
    else if (this.tela === 'codigo') this.desenharTeclado(cx, topo);
    else this.desenharEspera(cx, topo);
  }

  private desenharEscolha(cx: number, topo: number) {
    const salva = carregarSala();
    const aviso = this.recado || 'Um cria a sala e passa o código. O outro entra com ele.';
    texto(this, cx, topo + 70, aviso, 24, this.recado ? PALETA.coloradoEscuro : PALETA.tinta, { fontStyle: this.recado ? 'bold' : 'normal', align: 'center', wordWrap: { width: 520 } });
    let y = topo + 184;
    if (salva) {
      criarBotao(this, cx, y, 440, 84, `Voltar para a sala ${salva.codigo}`, CORES.principal, () => {
        this.abrir({ anfitriao: salva.anfitriao, salva });
        this.desenhar();
      }, ['v']);
      const placar = salva.adversario ? `Partida com ${salva.adversario}` : 'Partida em aberto';
      texto(this, cx, y + 60, `${placar}. O outro também precisa voltar.`, 19, PALETA.cinza);
      y += 130;
    }
    criarBotao(this, cx, y, 440, 84, 'Criar sala', salva ? CORES.neutro : CORES.principal, () => {
      this.apresentar({ anfitriao: true });
      this.desenhar();
    }, ['c']);
    criarBotao(this, cx, y + 110, 440, 84, 'Entrar com código', CORES.neutro, () => {
      this.tela = 'codigo';
      this.recado = '';
      this.desenhar();
    }, ['e']);
  }


  private desenharTeclado(cx: number, topo: number) {
    desenharTecladoDoCodigo(this, cx, topo, this.digitado, (codigo) => {
      this.digitado = codigo;
      if (codigo.length === DIGITOS_DO_CODIGO) this.apresentar({ anfitriao: false, codigo });
      this.desenhar();
    });
  }

  private desenharEspera(cx: number, topo: number) {
    const s = this.sessao!;
    const { estado, codigo, anfitriao } = s.sala;
    const abrindo = estado === 'abrindo';
    texto(this, cx, topo + 44, anfitriao ? 'Código da sala' : 'Entrando na sala', 24, PALETA.tinta);
    desenharCodigo(this, cx, topo + 136, abrindo && anfitriao && !s.duelo.luta ? '' : codigo);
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
    const t = texto(this, cx, topo + 240, frase, 24, PALETA.cinza);
    this.tweens.add({ targets: t, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 });
    if (anfitriao && !abrindo) {
      criarBotao(this, cx, topo + 330, 400, 84, 'Mandar convite', CORES.principal, () => void this.convidar(codigo), ['enter']);
      texto(this, cx, topo + 420, 'O convite leva um link que abre o jogo direto na sala. Deixe esta tela aberta até ele entrar.', 20, PALETA.tinta, { align: 'center', wordWrap: { width: 500 } });
    }
    criarBotao(this, cx, topo + 500, 240, 66, 'Cancelar', CORES.neutro, () => this.voltar());
  }

  private convidar(codigo: string) {
    return mandarConvite(this, `Bora um truco no Pago Assombrado? Sala ${codigo}`, linkDaSala(codigo), codigo);
  }
}
