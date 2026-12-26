import Phaser from 'phaser';
import { CHEFES, type Corrida, NOME_ADVERSARIO, NOME_MALA, TIPOS_MESA, TOTAL_PAGOS } from '../regras';
import { desenharCouro, desenharPampa, fundoFixo } from './cenario';
import {
  CORES,
  LARGURA,
  PAISAGEM,
  TELA_A,
  TELA_L,
  LARG_FUNDO,
  SOBRA_X,
  aoGirar,
  abrirPainel,
  cabecalho,
  criarBotao,
  desenharIconeSelo,
  desenharPergaminho,
  pesponto,
  texto,
} from './desenho';
import { acompanharDupla, itemSairDaDupla, situacaoDoParceiro } from './dupla';
import type { SessaoDupla } from '../rede/sessao-dupla';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { mostrarMala, mostrarOrdemDasCartas } from './paineis';
import { registrarCorrida } from './registro';
import { apagarCorrida, salvarCorrida } from './salvar';
import { NOME_BENZIVEL } from './textos';

/**
 * O caminho do pago: as três mesas (Peão, Capataz e Patrão) em fila, com a meta de
 * Glória, o prêmio e a regra do chefe. Daqui se senta à mesa ou se pula o Peão ou o Capataz.
 */
export class CenaCaminho extends Phaser.Scene {
  private corrida!: Corrida;
  private painel: Phaser.GameObjects.Container | null = null;
  /** Em dupla: a sessão com o parceiro, e o que muda na tela quando ele muda. */
  private sessao: SessaoDupla | null = null;
  private aviso!: Phaser.GameObjects.Text;
  private botoes: Phaser.GameObjects.Container | null = null;
  private refazerBotoes: () => void = () => {};

  constructor() {
    super('caminho');
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.painel = null;
  }

  create() {
    const c = this.corrida;
    aoGirar(this, () => this.scene.restart({ corrida: this.corrida }));
    this.sessao = c.emDupla ? acompanharDupla(this, () => this.parceiroMudou()) : null;
    this.botoes = null;
    fundoFixo(this, 'fundo-pampa', (g) => desenharPampa(g, PAISAGEM ? 430 : 600));
    this.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, 0x0b0805, 0.35);
    this.desenharCabecalho();
    this.desenharEstacoes();
    this.desenharPagos();
    if (c.fase === 'prenda') this.mostrarPrendas();
  }

  private desenharCabecalho() {
    const c = this.corrida;
    const g = this.add.graphics();
    desenharCouro(g, -SOBRA_X, 0, LARG_FUNDO, 80, false, true);
    cabecalho(this, 30, 40, `Pago ${c.pago} de ${TOTAL_PAGOS}`, 40, '#f4ead2').setOrigin(0, 0.5);
    const moeda = this.add.graphics();
    desenharIconeSelo(moeda, 'pila', TELA_L - 214, 40, 16);
    texto(this, TELA_L - 190, 40, String(c.pila), 32, '#ffd76a', { fontStyle: 'bold' }).setOrigin(0, 0.5);
    criarBotao(this, TELA_L - 62, 40, 112, 54, 'Menu', CORES.couro, () => {
      if (!this.painel) this.abrirMenu();
    });
    // Saiu do Bolicho e se arrependeu: dá para voltar enquanto não sentar à mesa nem pular.
    if (c.podeVoltarAoBolicho) {
      criarBotao(this, PAISAGEM ? 130 : 112, PAISAGEM ? 112 : 118, PAISAGEM ? 220 : 196, 48, '← Bolicho', CORES.couroClaro, () => this.voltarAoBolicho(), ['b']);
    }
    this.aviso = texto(this, this.sessao && c.podeVoltarAoBolicho && !PAISAGEM ? 455 : TELA_L / 2, PAISAGEM ? 112 : 118, this.sessao ? situacaoDoParceiro(this.sessao) : 'O caminho até o Patrão', 24, '#f4ead2', {
      fontStyle: 'italic',
      stroke: '#000000',
      strokeThickness: 4,
    });
  }

  /** As três mesas do pago ligadas por uma estrada: em fila (em pé) ou lado a lado (deitada). */
  private desenharEstacoes() {
    const c = this.corrida;
    const atual = c.fase === 'prenda' ? -1 : c.mesaIndice;
    const estrada = this.add.graphics();
    if (PAISAGEM) {
      const larg = 380;
      const vao = 30;
      const x0 = (TELA_L - (larg * 3 + vao * 2)) / 2;
      const yEstrada = 330;
      estrada.fillStyle(0x6b4a2a, 0.85).fillRect(x0 + 100, yEstrada - 22, larg * 2 + vao * 2, 44);
      estrada.fillStyle(0x4a321c, 0.7);
      for (let xx = x0 + 110; xx < x0 + larg * 2 + vao * 2 + 100; xx += 26) estrada.fillEllipse(xx, yEstrada + ((xx / 26) % 2 ? -8 : 8), 7, 10);
      TIPOS_MESA.forEach((_, i) => {
        const alt = i === atual ? 570 : 470;
        const topo = i === atual ? 128 : 178;
        this.desenharEstacao(i, x0 + i * (larg + vao), topo, larg, alt, i === atual);
      });
      return;
    }
    const alturas = TIPOS_MESA.map((tipo, i) => {
      const base = i === atual ? 320 : 196;
      return tipo === 'patrao' ? base + 70 : base;
    });
    const vao = 40;
    const total = alturas.reduce((a, b) => a + b, 0) + vao * 2;
    let y = Math.max(160, 160 + (940 - total) / 2);
    const tops: number[] = [];
    alturas.forEach((h) => {
      tops.push(y);
      y += h + vao;
    });
    // Estrada de chão batido ligando as mesas, com marcas de casco.
    const y0 = tops[0]! + 40;
    const y1 = tops[2]! + 40;
    estrada.fillStyle(0x6b4a2a, 0.85).fillRect(LARGURA / 2 - 22, y0, 44, y1 - y0);
    estrada.fillStyle(0x4a321c, 0.7);
    for (let yy = y0 + 10; yy < y1; yy += 26) estrada.fillEllipse(LARGURA / 2 + ((yy / 26) % 2 ? -8 : 8), yy, 10, 7);

    TIPOS_MESA.forEach((_, i) => this.desenharEstacao(i, 40, tops[i]!, LARGURA - 80, alturas[i]!, i === atual));
  }

  private desenharEstacao(i: number, esq: number, topo: number, larg: number, alt: number, atual: boolean) {
    const c = this.corrida;
    const info = c.infoMesa(i);
    const resultado = c.resultadoNoPago(i);
    const futura = !atual && resultado === null;
    // Deitada, cada mesa é uma coluna: retrato em cima e tudo centralizado.
    const coluna = PAISAGEM;
    const meio = esq + larg / 2;
    const cont = this.add.container(0, 0);
    const g = this.add.graphics();
    cont.add(g);
    if (atual) {
      desenharPergaminho(g, esq, topo, larg, alt);
    } else {
      g.fillStyle(0x000000, 0.45).fillRoundedRect(esq + 4, topo + 8, larg, alt, 22);
      g.fillStyle(resultado ? 0xc9b892 : CORES.papel).fillRoundedRect(esq, topo, larg, alt, 22);
      g.lineStyle(3, CORES.madeiraEscura).strokeRoundedRect(esq, topo, larg, alt, 22);
      pesponto(g, esq + 8, topo + 8, larg - 16, alt - 16, 16, 0x8a5a2a, 0.35);
    }

    // Retrato, nome e o que vale.
    const rx = coluna ? meio : esq + 92;
    const ry = coluna ? topo + 100 : topo + 98;
    const id = info.chefe ?? info.tipo;
    const chave = `retrato-${id}`;
    g.fillStyle(info.chefe ? 0x9b2a2a : CORES.ouro).fillCircle(rx, ry, 70);
    if (this.textures.exists(chave)) cont.add(this.add.image(rx, ry, chave).setDisplaySize(130, 130));
    const nome = info.chefe ? CHEFES[info.chefe].nome : `Mesa ${info.tipo === 'peao' ? 'do Peão' : 'do Capataz'}`;
    const tx = coluna ? meio : esq + 186;
    const ox = coluna ? 0.5 : 0;
    cont.add(texto(this, tx, coluna ? topo + 194 : topo + 34, info.chefe ? 'PATRÃO · CHEFE' : NOME_ADVERSARIO[info.tipo].toUpperCase(), 16, info.chefe ? '#9b2a2a' : '#7a5a2a', { fontStyle: 'bold', letterSpacing: 2 }).setOrigin(ox, 0.5));
    cont.add(cabecalho(this, tx, coluna ? topo + 232 : topo + 72, nome, nome.length > 16 ? 32 : 38, CORES.tinta).setOrigin(ox, 0.5));
    // Meta de Glória e prêmio, com ícones.
    const yi = coluna ? topo + 290 : topo + 128;
    const ix = coluna ? esq + 50 : tx;
    const icones = this.add.graphics();
    cont.add(icones);
    desenharIconeSelo(icones, 'gloria', ix + 16, yi, 17);
    cont.add(texto(this, ix + 42, yi, String(info.meta), 30, '#8a6408', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(texto(this, ix + 44, yi + 30, 'de Glória', 17, '#7a5a2a').setOrigin(0, 0.5));
    const px = coluna ? esq + 220 : tx + 220;
    desenharIconeSelo(icones, 'pila', px + 14, yi, 15);
    cont.add(texto(this, px + 38, yi, `+${info.premio}`, 30, CORES.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(texto(this, px + 40, yi + 30, 'de prêmio', 17, '#7a5a2a').setOrigin(0, 0.5));

    // Regra do chefe: sempre à vista, para se preparar no Bolicho.
    if (info.chefe) {
      const yr = coluna ? topo + 380 : topo + 214;
      const hr = coluna ? 100 : 68;
      g.fillStyle(0x9b2a2a, 0.08).fillRoundedRect(esq + 20, yr - hr / 2, larg - 40, hr, 14);
      g.lineStyle(2, 0x9b2a2a, 0.5).strokeRoundedRect(esq + 20, yr - hr / 2, larg - 40, hr, 14);
      cont.add(texto(this, meio, yr, CHEFES[info.chefe].regra, coluna ? 18 : 20, '#9b2a2a', { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 80 } }));
    }

    // Selo de situação no canto.
    const selo = resultado === 'vitoria' ? ['VENCIDA', 0x3f7a3a] : resultado === 'pulada' ? ['PULADA', 0x8a6408] : atual ? ['AGORA', 0x9b2a2a] : null;
    if (selo) {
      const [rot, cor] = selo as [string, number];
      const s = this.add.container(coluna ? esq + larg - 70 : esq + larg - 76, topo + 34).setAngle(atual ? 0 : -8);
      const sg = this.add.graphics();
      sg.lineStyle(3, cor).strokeRoundedRect(-62, -18, 124, 36, 8);
      if (atual) sg.fillStyle(cor).fillRoundedRect(-62, -18, 124, 36, 8);
      s.add([sg, texto(this, 0, 0, rot, 18, atual ? '#f4ead2' : Phaser.Display.Color.IntegerToColor(cor).rgba, { fontStyle: 'bold', letterSpacing: 2 })]);
      cont.add(s);
    }

    // Botões da mesa da vez.
    if (atual) {
      const yb = topo + alt - (coluna ? 76 : 82);
      if (this.sessao) {
        this.refazerBotoes = () => {
          this.botoes?.destroy();
          this.botoes = this.botoesDaDupla(this.sessao!, meio, yb, !!info.chefe);
          cont.add(this.botoes);
        };
        this.refazerBotoes();
      } else if (c.podePular && coluna) {
        cont.add(criarBotao(this, meio, yb - 74, 300, 76, 'Sentar à mesa', CORES.erva, () => this.jogar()));
        cont.add(criarBotao(this, meio, yb + 12, 300, 60, 'Pular · ganha prenda', CORES.bronze, () => this.pular()));
      } else if (c.podePular) {
        cont.add(criarBotao(this, LARGURA / 2 - 140, yb, 250, 80, 'Sentar à mesa', CORES.erva, () => this.jogar()));
        cont.add(criarBotao(this, LARGURA / 2 + 140, yb, 250, 80, 'Pular', CORES.bronze, () => this.pular()));
        cont.add(texto(this, LARGURA / 2 + 140, yb + 54, 'ganha uma prenda', 16, '#7a5a2a', { fontStyle: 'italic' }));
      } else {
        cont.add(criarBotao(this, meio, yb, coluna ? 300 : 320, 80, info.chefe ? 'Enfrentar o Patrão' : 'Sentar à mesa', info.chefe ? CORES.vermelho : CORES.erva, () => this.jogar()));
      }
    }
    if (futura) cont.setAlpha(0.72);
    if (resultado) cont.setAlpha(0.8);
    // Entrada suave, a mesa da vez por último.
    cont.y = 30;
    cont.alpha *= 0;
    this.tweens.add({ targets: cont, y: 0, alpha: futura ? 0.72 : resultado ? 0.8 : 1, duration: 300, delay: 80 * i, ease: 'Cubic.easeOut' });
  }

  /** Em dupla, sentar e pular só acontecem quando os dois tocam no mesmo botão. */
  private botoesDaDupla(s: SessaoDupla, meio: number, yb: number, chefe: boolean): Phaser.GameObjects.Container {
    const grupo = this.add.container(0, 0);
    const querer = (q: 'sentar' | 'pular') => () => {
      if (this.painel) return;
      if (q === 'sentar' || s.meuQuer === q) return s.querer(s.meuQuer === q ? null : q);
      confirmar(this, 'Pular a mesa? Cada um ganha uma prenda, mas vocês perdem o prêmio da mesa e não passam no Bolicho.', 'Pular', () => s.querer('pular'));
    };
    if (s.meuQuer) {
      const oQue = s.meuQuer === 'sentar' ? 'sentar' : 'pular';
      grupo.add(texto(this, meio, yb - 56, `Você quer ${oQue}. Esperando seu parceiro…`, 20, '#7a5a2a', { fontStyle: 'italic', align: 'center', wordWrap: { width: PAISAGEM ? 320 : 580 } }).setOrigin(0.5, 1).setY(yb - 44));
      grupo.add(criarBotao(this, meio, yb + 4, 300, 72, 'Mudar de ideia', CORES.couroClaro, querer(s.meuQuer)));
      return grupo;
    }
    const pode = this.corrida.podePular;
    const rotulo = chefe ? 'Enfrentar o Patrão' : 'Sentar à mesa';
    const cor = chefe ? CORES.vermelho : CORES.erva;
    if (pode && PAISAGEM) {
      grupo.add(criarBotao(this, meio, yb - 74, 300, 76, rotulo, cor, querer('sentar')));
      grupo.add(criarBotao(this, meio, yb + 12, 300, 60, 'Pular · ganha prenda', CORES.bronze, querer('pular')));
    } else if (pode) {
      grupo.add(criarBotao(this, meio - 140, yb, 250, 80, rotulo, cor, querer('sentar')));
      grupo.add(criarBotao(this, meio + 140, yb, 250, 80, 'Pular', CORES.bronze, querer('pular')));
      grupo.add(texto(this, meio + 140, yb + 54, 'ganha uma prenda', 16, '#7a5a2a', { fontStyle: 'italic' }));
    } else grupo.add(criarBotao(this, meio, yb, PAISAGEM ? 300 : 320, 80, rotulo, cor, querer('sentar')));
    return grupo;
  }

  private parceiroMudou() {
    this.aviso.setText(situacaoDoParceiro(this.sessao!));
    this.refazerBotoes();
  }

  /** Os pagos da corrida como marcos de uma trilha, no pé da tela. */
  private desenharPagos() {
    const c = this.corrida;
    // Deitada, a trilha dos pagos vai no cabeçalho, entre o título e a pila.
    const y = PAISAGEM ? 40 : 1200;
    const g = this.add.graphics();
    const x0 = PAISAGEM ? 400 : 110;
    const passo = PAISAGEM ? 440 / (TOTAL_PAGOS - 1) : (LARGURA - 220) / (TOTAL_PAGOS - 1);
    if (!PAISAGEM) texto(this, LARGURA / 2, y - 48, 'A CORRIDA', 16, '#e8dcb5', { fontStyle: 'bold', letterSpacing: 3 });
    g.lineStyle(4, 0xe8dcb5, 0.35).lineBetween(x0, y, x0 + passo * (TOTAL_PAGOS - 1), y);
    for (let p = 1; p <= TOTAL_PAGOS; p++) {
      const x = x0 + passo * (p - 1);
      if (p < c.pago) {
        g.fillStyle(CORES.ouro).fillCircle(x, y, 13);
      } else if (p === c.pago) {
        g.fillStyle(0x000000, 0.4).fillCircle(x, y + 2, 21);
        g.fillStyle(CORES.vermelho).fillCircle(x, y, 20);
        g.lineStyle(3, CORES.ouro).strokeCircle(x, y, 20);
      } else {
        g.fillStyle(CORES.couroEscuro).fillCircle(x, y, 13);
        g.lineStyle(2, 0xe8dcb5, 0.5).strokeCircle(x, y, 13);
      }
      texto(this, x, y, String(p), p === c.pago ? 20 : 15, p < c.pago ? '#2b1d12' : '#f4ead2', { fontStyle: 'bold' });
    }
  }

  private voltarAoBolicho() {
    if (this.painel) return;
    this.corrida.voltarAoBolicho();
    salvarCorrida(this.corrida);
    this.scene.start('bolicho', { corrida: this.corrida });
  }

  private jogar() {
    if (this.painel) return;
    this.scene.start('mesa', { corrida: this.corrida });
  }

  private pular() {
    if (this.painel) return;
    const c = this.corrida;
    const quem = c.tipoMesa === 'peao' ? 'o Peão' : 'o Capataz';
    confirmar(
      this,
      `Pular ${quem}? Você ganha uma prenda, mas perde o prêmio da mesa e não passa no Bolicho.`,
      'Pular',
      () => {
        c.pularMesa();
        salvarCorrida(c);
        this.scene.restart({ corrida: c });
      },
    );
  }

  /** Prendas por pular o Peão ou o Capataz. */
  private mostrarPrendas() {
    const c = this.corrida;
    const seguir = () => {
      salvarCorrida(c);
      this.scene.restart({ corrida: c });
    };
    if (c.prendas.length === 0 && c.malaAberta) {
      // Voltou de um save com a mala da prenda aberta.
      mostrarMala(this, c, seguir);
      return;
    }
    const { cont, topo } = abrirPainel(this, 720);
    this.painel = cont;
    cont.add(cabecalho(this, LARGURA / 2, topo + 64, 'Prenda', 48, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 118, `Você pulou ${c.tipoMesa === 'peao' ? 'o Peão' : 'o Capataz'}. Escolha uma:`, 24, '#7a5a2a', { fontStyle: 'italic' }));
    c.prendas.forEach((p, i) => {
      const y = topo + 220 + i * 150;
      const [titulo, detalhe] =
        p.tipo === 'mala'
          ? [`${NOME_MALA[p.mala]} de graça`, 'Abra e escolha 1 de 3']
          : p.tipo === 'benzedura'
            ? [`Benzedura: ${NOME_BENZIVEL[p.alvo]}`, `Sobe para o nível ${(c.niveis[p.alvo] ?? 1) + 1}`]
            : [`+${p.valor} pila`, 'Dinheiro na guaiaca'];
      cont.add(
        criarBotao(this, LARGURA / 2, y, 520, 86, titulo, p.tipo === 'pila' ? CORES.bronze : p.tipo === 'mala' ? 0x6b4423 : CORES.azul, () => {
          c.escolherPrenda(i);
          salvarCorrida(c);
          cont.destroy();
          this.painel = null;
          if (c.malaAberta) mostrarMala(this, c, seguir);
          else seguir();
        }),
      );
      cont.add(texto(this, LARGURA / 2, y + 62, detalhe, 19, '#7a5a2a', { fontStyle: 'italic' }));
    });
  }

  private abrirMenu() {
    const reabrir = () => this.abrirMenu();
    const itens: ItemMenu[] = [
      { rotulo: 'Continuar', cor: CORES.erva, acao: () => {} },
      { rotulo: 'Lista de cartas', acao: () => mostrarOrdemDasCartas(this, [], [], reabrir) },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, reabrir) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, reabrir) },
      this.sessao ? itemSairDaDupla(this) : {
        rotulo: 'Abandonar corrida',
        discreto: true,
        acao: () =>
          confirmar(this, 'Abandonar esta corrida? Ela não poderá ser continuada.', 'Abandonar', () => {
            registrarCorrida(this.corrida, 'abandonada');
            apagarCorrida();
            this.scene.start('inicio');
          }, reabrir),
      },
    ];
    mostrarListaDeBotoes(this, 'Menu', itens);
  }
}
