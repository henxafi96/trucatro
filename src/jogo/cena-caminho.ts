import Phaser from 'phaser';
import { CHEFES, type Corrida, NOME_ADVERSARIO, NOME_MALA, TIPOS_MESA, TOTAL_PAGOS } from '../regras';
import { desenharCouro, desenharPampa, fundoFixo } from './cenario';
import {
  ALTURA,
  CORES,
  LARGURA,
  abrirPainel,
  cabecalho,
  criarBotao,
  desenharIconeSelo,
  desenharPergaminho,
  pesponto,
  texto,
} from './desenho';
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

  constructor() {
    super('caminho');
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.painel = null;
  }

  create() {
    const c = this.corrida;
    fundoFixo(this, 'fundo-pampa', (g) => desenharPampa(g, 600));
    this.add.rectangle(LARGURA / 2, ALTURA / 2, LARGURA, ALTURA, 0x0b0805, 0.35);
    this.desenharCabecalho();
    this.desenharEstacoes();
    this.desenharPagos();
    if (c.fase === 'prenda') this.mostrarPrendas();
  }

  private desenharCabecalho() {
    const c = this.corrida;
    const g = this.add.graphics();
    desenharCouro(g, 0, 0, LARGURA, 80, false, true);
    cabecalho(this, 30, 40, `Pago ${c.pago} de ${TOTAL_PAGOS}`, 40, '#f4ead2').setOrigin(0, 0.5);
    const moeda = this.add.graphics();
    desenharIconeSelo(moeda, 'pila', LARGURA - 214, 40, 16);
    texto(this, LARGURA - 190, 40, String(c.pila), 32, '#ffd76a', { fontStyle: 'bold' }).setOrigin(0, 0.5);
    criarBotao(this, LARGURA - 62, 40, 112, 54, 'Menu', CORES.couro, () => {
      if (!this.painel) this.abrirMenu();
    });
    texto(this, LARGURA / 2, 118, 'O caminho até o Patrão', 24, '#f4ead2', {
      fontStyle: 'italic',
      stroke: '#000000',
      strokeThickness: 4,
    });
  }

  /** As três mesas do pago, uma embaixo da outra, ligadas por uma estrada. */
  private desenharEstacoes() {
    const c = this.corrida;
    const atual = c.fase === 'prenda' ? -1 : c.mesaIndice;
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
    const estrada = this.add.graphics();
    const y0 = tops[0]! + 40;
    const y1 = tops[2]! + 40;
    estrada.fillStyle(0x6b4a2a, 0.85).fillRect(LARGURA / 2 - 22, y0, 44, y1 - y0);
    estrada.fillStyle(0x4a321c, 0.7);
    for (let yy = y0 + 10; yy < y1; yy += 26) estrada.fillEllipse(LARGURA / 2 + ((yy / 26) % 2 ? -8 : 8), yy, 10, 7);

    TIPOS_MESA.forEach((_, i) => this.desenharEstacao(i, tops[i]!, alturas[i]!, i === atual));
  }

  private desenharEstacao(i: number, topo: number, alt: number, atual: boolean) {
    const c = this.corrida;
    const info = c.infoMesa(i);
    const resultado = c.resultadoNoPago(i);
    const futura = !atual && resultado === null;
    const esq = 40;
    const larg = LARGURA - 80;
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
    const rx = esq + 92;
    const ry = topo + 98;
    const id = info.chefe ?? info.tipo;
    const chave = `retrato-${id}`;
    g.fillStyle(info.chefe ? 0x9b2a2a : CORES.ouro).fillCircle(rx, ry, 70);
    if (this.textures.exists(chave)) cont.add(this.add.image(rx, ry, chave).setDisplaySize(130, 130));
    const nome = info.chefe ? CHEFES[info.chefe].nome : `Mesa ${info.tipo === 'peao' ? 'do Peão' : 'do Capataz'}`;
    const tx = esq + 186;
    cont.add(texto(this, tx, topo + 34, info.chefe ? 'PATRÃO · CHEFE' : NOME_ADVERSARIO[info.tipo].toUpperCase(), 16, info.chefe ? '#9b2a2a' : '#7a5a2a', { fontStyle: 'bold', letterSpacing: 2 }).setOrigin(0, 0.5));
    cont.add(cabecalho(this, tx, topo + 72, nome, nome.length > 16 ? 32 : 38, CORES.tinta).setOrigin(0, 0.5));
    // Meta de Glória e prêmio, com ícones.
    const yi = topo + 128;
    const icones = this.add.graphics();
    cont.add(icones);
    desenharIconeSelo(icones, 'gloria', tx + 16, yi, 17);
    cont.add(texto(this, tx + 42, yi, String(info.meta), 30, '#8a6408', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(texto(this, tx + 44, yi + 30, 'de Glória', 17, '#7a5a2a').setOrigin(0, 0.5));
    const px = tx + 220;
    desenharIconeSelo(icones, 'pila', px + 14, yi, 15);
    cont.add(texto(this, px + 38, yi, `+${info.premio}`, 30, CORES.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(texto(this, px + 40, yi + 30, 'de prêmio', 17, '#7a5a2a').setOrigin(0, 0.5));

    // Regra do chefe: sempre à vista, para se preparar no Bolicho.
    if (info.chefe) {
      const yr = topo + 214;
      g.fillStyle(0x9b2a2a, 0.08).fillRoundedRect(esq + 24, yr - 34, larg - 48, 68, 14);
      g.lineStyle(2, 0x9b2a2a, 0.5).strokeRoundedRect(esq + 24, yr - 34, larg - 48, 68, 14);
      cont.add(texto(this, LARGURA / 2, yr, CHEFES[info.chefe].regra, 20, '#9b2a2a', { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 80 } }));
    }

    // Selo de situação no canto.
    const selo = resultado === 'vitoria' ? ['VENCIDA', 0x3f7a3a] : resultado === 'pulada' ? ['PULADA', 0x8a6408] : atual ? ['AGORA', 0x9b2a2a] : null;
    if (selo) {
      const [rot, cor] = selo as [string, number];
      const s = this.add.container(esq + larg - 76, topo + 34).setAngle(atual ? 0 : -8);
      const sg = this.add.graphics();
      sg.lineStyle(3, cor).strokeRoundedRect(-62, -18, 124, 36, 8);
      if (atual) sg.fillStyle(cor).fillRoundedRect(-62, -18, 124, 36, 8);
      s.add([sg, texto(this, 0, 0, rot, 18, atual ? '#f4ead2' : Phaser.Display.Color.IntegerToColor(cor).rgba, { fontStyle: 'bold', letterSpacing: 2 })]);
      cont.add(s);
    }

    // Botões da mesa da vez.
    if (atual) {
      const yb = topo + alt - 82;
      if (c.podePular) {
        cont.add(criarBotao(this, LARGURA / 2 - 140, yb, 250, 80, 'Sentar à mesa', CORES.erva, () => this.jogar()));
        cont.add(criarBotao(this, LARGURA / 2 + 140, yb, 250, 80, 'Pular', CORES.bronze, () => this.pular()));
        cont.add(texto(this, LARGURA / 2 + 140, yb + 54, 'ganha uma prenda', 16, '#7a5a2a', { fontStyle: 'italic' }));
      } else {
        cont.add(criarBotao(this, LARGURA / 2, yb, 320, 80, info.chefe ? 'Enfrentar o Patrão' : 'Sentar à mesa', info.chefe ? CORES.vermelho : CORES.erva, () => this.jogar()));
      }
    }
    if (futura) cont.setAlpha(0.72);
    if (resultado) cont.setAlpha(0.8);
    // Entrada suave, a mesa da vez por último.
    cont.y = 30;
    cont.alpha *= 0;
    this.tweens.add({ targets: cont, y: 0, alpha: futura ? 0.72 : resultado ? 0.8 : 1, duration: 300, delay: 80 * i, ease: 'Cubic.easeOut' });
  }

  /** Os pagos da corrida como marcos de uma trilha, no pé da tela. */
  private desenharPagos() {
    const c = this.corrida;
    const y = 1200;
    const g = this.add.graphics();
    const x0 = 110;
    const passo = (LARGURA - 220) / (TOTAL_PAGOS - 1);
    texto(this, LARGURA / 2, y - 48, 'A CORRIDA', 16, '#e8dcb5', { fontStyle: 'bold', letterSpacing: 3 });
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
      {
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
