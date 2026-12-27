import Phaser from 'phaser';
import { CHEFES, type Corrida, NOME_ADVERSARIO, NOME_MALA, PAGO_DA_VOLTA, TIPOS_MESA, TOTAL_PAGOS, textosDaGeada } from '../regras';
import { cabecalhoDaTela, fundoFixo } from './cenario';
import {
  CORES,
  LARGURA,
  LETRA_MIN,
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
  desenharFolha,
  desenharQuadro,
  texto,
} from './desenho';
import { acompanharDupla, itemSairDaDupla, situacaoDoParceiro } from './dupla';
import type { SessaoDupla } from '../rede/sessao-dupla';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { mostrarMala, mostrarOrdemDasCartas } from './paineis';
import { registrarCorrida } from './registro';
import { apagarCorrida, salvarCorrida } from './salvar';
import { NOME_BENZEDURA, regraDoChefe } from './textos';
import { contorno, recorte } from './gravura';
import { PALETA } from './paleta';
import { itemReportarBug } from './recado';

/** A menor letra que se lê: a do celular em pé ou a da tela deitada. */
const letra = (n: number) => Math.max(n, PAISAGEM ? 18 : LETRA_MIN);
/** Em pé, o centro da linha dos pagos; o rótulo "A corrida" vai acima. */
const yDosPagos = () => TELA_A - 56;

/**
 * O caminho do pago: as três mesas (Peão, Capataz e Patrão) em fila, com a meta de
 * Glória, o prêmio e a regra do chefe (ou do nêmesis, na do Capataz). Daqui se senta à mesa ou se pula o Peão ou o Capataz.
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
    fundoFixo(this, 'campo');
    this.desenharCabecalho();
    this.desenharEstacoes();
    this.desenharPagos();
    if (c.fase === 'prenda') this.mostrarPrendas();
  }

  private desenharCabecalho() {
    const c = this.corrida;
    const g = this.add.graphics();
    // Em pé a faixa engorda, para o botão do menu caber um dedo.
    const meioY = PAISAGEM ? 40 : 48;
    cabecalhoDaTela(g, -SOBRA_X, LARG_FUNDO, meioY * 2);
    cabecalho(this, 30, meioY, `Pago ${c.pago} de ${TOTAL_PAGOS}`, 40, PALETA.papel).setOrigin(0, 0.5);
    const moeda = this.add.graphics();
    desenharIconeSelo(moeda, 'pila', TELA_L - 214, meioY, 16);
    texto(this, TELA_L - 190, meioY, String(c.pila), 32, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5);
    criarBotao(this, TELA_L - 66, meioY, 112, PAISAGEM ? 60 : 80, 'Menu', CORES.neutro, () => {
      if (!this.painel) this.abrirMenu();
    });
    // Saiu do Bolicho e se arrependeu: dá para voltar enquanto não sentar à mesa nem pular.
    if (c.podeVoltarAoBolicho) {
      criarBotao(this, PAISAGEM ? 130 : 160, PAISAGEM ? 116 : 148, PAISAGEM ? 220 : 270, PAISAGEM ? 60 : 80, 'Voltar ao Bolicho', CORES.neutro, () => this.voltarAoBolicho(), ['b']);
    }
    // Ao lado do botão de voltar, o aviso da conta em teste não cabe no meio: vai para a direita, em duas linhas se precisar.
    const aoLado = c.podeVoltarAoBolicho && !PAISAGEM;
    this.aviso = texto(this, aoLado ? 505 : TELA_L / 2, PAISAGEM ? (this.sessao ? 92 : 104) : c.podeVoltarAoBolicho ? 148 : 126, this.sessao ? situacaoDoParceiro(this.sessao) : `${CHEFES[c.chefes[c.pago - 1]!].assombracao ? 'O caminho até a assombração' : 'O caminho até o Patrão'}${c.geada ? ` · Geada ${c.geada}` : ''}${c.contaNova ? ' · Conta nova' : c.doisMontes ? ' · Dois montes' : ''}`, this.sessao ? letra(20) : 24, PALETA.papel, {
      align: 'center',
      ...(aoLado ? { wordWrap: { width: 390 } } : {}),
      // O que os parceiros fazem muda a toda hora, e ao lado do botão de voltar fica a lua: a faixa escura não deixa sumir.
      ...(this.sessao || aoLado ? { backgroundColor: PALETA.tinta, padding: { x: 10, y: 3 } } : { stroke: PALETA.tinta, strokeThickness: 4 }),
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
      estrada.lineStyle(5, CORES.papel);
      for (const d of [-11, 11]) estrada.lineBetween(x0 + 100, yEstrada + d, x0 + larg * 2 + vao * 2 + 100, yEstrada + d);
      TIPOS_MESA.forEach((_, i) => {
        const alt = i !== atual ? 470 : c.infoMesa(i).chefe && TIPOS_MESA[i] === 'capataz' ? 584 : 570;
        const topo = i === atual ? 128 : 178;
        this.desenharEstacao(i, x0 + i * (larg + vao), topo, larg, alt, i === atual);
      });
      return;
    }
    const alturas = TIPOS_MESA.map((tipo, i) => {
      // O nêmesis, na mesa do Capataz, leva a frase, a regra e o preço de fugir.
      if (tipo === 'capataz' && c.infoMesa(i).chefe) return this.alturaDoNemesis(i, i === atual);
      const base = i === atual ? (this.sessao ? 340 : 320) : 196;
      return tipo === 'patrao' ? base + 70 : base;
    });
    // As três mesas se espalham entre o cabeçalho e os pagos: primeiro os vãos, depois a mesa da vez.
    const topoLivre = c.podeVoltarAoBolicho ? 204 : 160;
    const livre = yDosPagos() - 80 - topoLivre;
    const soma = alturas.reduce((a, b) => a + b, 0);
    const vao = Math.max(14, Math.min(56, (livre - soma) / 2));
    const extra = Math.max(0, Math.min(90, livre - soma - vao * 2));
    if (atual >= 0) alturas[atual] = alturas[atual]! + extra;
    const total = soma + (atual >= 0 ? extra : 0) + vao * 2;
    let y = topoLivre + Math.max(0, (livre - total) / 2);
    const tops: number[] = [];
    alturas.forEach((h) => {
      tops.push(y);
      y += h + vao;
    });
    // Trilho de carreta ligando as mesas.
    estrada.lineStyle(5, CORES.papel);
    for (const d of [-11, 11]) estrada.lineBetween(LARGURA / 2 + d, tops[0]! + 40, LARGURA / 2 + d, tops[2]! + 40);

    TIPOS_MESA.forEach((_, i) => this.desenharEstacao(i, 40, tops[i]!, LARGURA - 80, alturas[i]!, i === atual));
  }

  /** Em pé, o cartão do nêmesis tem a altura do que ele diz: mede os textos antes de desenhar. */
  private alturaDoNemesis(i: number, atual: boolean): number {
    const c = this.corrida;
    const id = c.infoMesa(i).chefe!;
    const medir = (frase: string, larg: number) => {
      const t = texto(this, 0, 0, frase, letra(20), PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg } });
      const h = t.height;
      t.destroy();
      return h;
    };
    const aviso = this.avisoDaFuga(i, atual);
    const quadro = medir(`${CHEFES[id].nemesis}.`, 570) + medir(regraDoChefe(c, id), 570) + 16;
    return 178 + quadro + (aviso ? 6 + medir(aviso, 600) : 0) + (atual ? 140 : 14);
  }

  private avisoDaFuga(i: number, atual: boolean): string | null {
    const c = this.corrida;
    if (c.nemesis?.fugiu && !c.resultadoNoPago(i)) return 'Dessa vez não dá para fugir.';
    return atual && c.podePular ? `Se fugir, ele volta no pago ${PAGO_DA_VOLTA} e aí não dá para pular.` : null;
  }

  private desenharEstacao(i: number, esq: number, topo: number, larg: number, alt: number, atual: boolean) {
    const c = this.corrida;
    const info = c.infoMesa(i);
    const resultado = c.resultadoNoPago(i);
    // Deitada, cada mesa é uma coluna: retrato em cima e tudo centralizado.
    const coluna = PAISAGEM;
    const meio = esq + larg / 2;
    const cont = this.add.container(0, 0);
    const g = this.add.graphics();
    cont.add(g);
    const def = info.chefe ? CHEFES[info.chefe] : null;
    const nemesis = def?.nemesis !== undefined;
    // Deitada, a coluna do nêmesis aperta o retrato para caber o resto.
    const apertada = coluna && nemesis;
    // A mesa da vez é papel limpo; as outras, papel escurecido.
    desenharFolha(g, esq, topo, larg, alt, atual ? CORES.papel : resultado ? CORES.cinzaClaro : CORES.papelSombra);

    // Retrato, nome e o que vale.
    const rx = coluna ? meio : esq + 92;
    const ry = apertada ? topo + 70 : coluna ? topo + 100 : topo + 98;
    const lado = apertada ? 116 : 140;
    const id = info.chefe ?? info.tipo;
    const chave = `retrato-${id}`;
    recorte(g, info.chefe ? CORES.colorado : CORES.tinta, rx - lado / 2, ry - lado / 2, lado, lado);
    if (this.textures.exists(chave)) cont.add(this.add.image(rx, ry, chave).setDisplaySize(lado - 10, lado - 10));
    const nome = info.chefe ? CHEFES[info.chefe].nome : `Mesa ${info.tipo === 'peao' ? 'do Peão' : 'do Capataz'}`;
    const tx = coluna ? meio : esq + 186;
    const ox = coluna ? 0.5 : 0;
    const rotulo = !def ? NOME_ADVERSARIO[info.tipo] : nemesis ? 'Seu nêmesis' : def.assombracao ? 'Chefe, assombração' : 'Chefe, patrão';
    cont.add(texto(this, tx, apertada ? topo + 146 : coluna ? topo + 194 : topo + 34, rotulo, letra(18), info.chefe ? PALETA.coloradoEscuro : PALETA.cinza, { fontStyle: 'bold' }).setOrigin(ox, 0.5));
    cont.add(cabecalho(this, tx, apertada ? topo + 178 : coluna ? topo + 232 : topo + 72, nome, nome.length > 23 ? 27 : nome.length > 16 ? 32 : 38, PALETA.tinta).setOrigin(ox, 0.5));
    // Meta de Glória e prêmio, com ícones.
    const yi = apertada ? topo + 218 : coluna ? topo + 290 : topo + 128;
    const ix = coluna ? esq + 50 : tx;
    const icones = this.add.graphics();
    cont.add(icones);
    desenharIconeSelo(icones, 'gloria', ix + 16, yi, 17);
    cont.add(texto(this, ix + 42, yi, String(info.meta), 30, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(texto(this, ix + 44, yi + 30, 'de Glória', letra(17), PALETA.cinza).setOrigin(0, 0.5));
    const px = coluna ? esq + 220 : tx + 220;
    desenharIconeSelo(icones, 'pila', px + 14, yi, 15);
    cont.add(texto(this, px + 38, yi, `+${info.premio}`, 30, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(texto(this, px + 40, yi + 30, 'de prêmio', letra(17), PALETA.cinza).setOrigin(0, 0.5));

    // Do nêmesis: o que ele ouviu falar, a regra e o preço de fugir, à vista desde que se chega ao pago.
    if (def && nemesis) {
      const topoQuadro = apertada ? topo + 262 : topo + 178;
      const estilo = { fontStyle: 'bold', align: 'center', wordWrap: { width: coluna ? larg - 56 : larg - 70 } };
      const frase = texto(this, meio, 0, `${def.nemesis}.`, letra(coluna ? 17 : 20), PALETA.tinta, estilo).setOrigin(0.5, 0);
      const regra = texto(this, meio, 0, regraDoChefe(c, info.chefe!), letra(coluna ? 17 : 20), PALETA.coloradoEscuro, estilo).setOrigin(0.5, 0);
      const altura = frase.height + regra.height + 16;
      desenharQuadro(g, esq + 20, topoQuadro, larg - 40, altura, CORES.colorado);
      cont.add(frase.setY(topoQuadro + 8));
      cont.add(regra.setY(topoQuadro + 8 + frase.height));
      const aviso = this.avisoDaFuga(i, atual);
      if (aviso) {
        cont.add(texto(this, meio, topoQuadro + altura + 6, aviso, letra(coluna ? 16 : 18), PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 40 } }).setOrigin(0.5, 0));
      }
    } else if (info.chefe) {
      // Regra do chefe: sempre à vista, para se preparar no Bolicho.
      const yr = coluna ? topo + 388 : topo + 214;
      const regra = texto(this, meio, yr, regraDoChefe(c, info.chefe), letra(coluna ? 18 : 20), PALETA.coloradoEscuro, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 80 } });
      const hr = Math.max(coluna ? 92 : 68, regra.height + 12);
      desenharQuadro(g, esq + 20, yr - hr / 2, larg - 40, hr, CORES.colorado);
      cont.add(regra);
    }

    // Selo de situação no canto.
    const selo = resultado === 'vitoria' ? ['Vencida', CORES.tinta] : resultado === 'pulada' ? ['Pulada', CORES.tinta] : atual ? ['Agora', CORES.colorado] : null;
    if (selo) {
      const [rot, cor] = selo as [string, number];
      const s = this.add.container(coluna ? esq + larg - 70 : esq + larg - 76, topo + 34).setAngle(atual ? 0 : -8);
      const sg = this.add.graphics();
      contorno(sg, 3, cor, -62, -18, 124, 36);
      if (atual) recorte(sg, cor, -62, -18, 124, 36);
      s.add([sg, texto(this, 0, 0, rot, letra(18), atual ? PALETA.papel : Phaser.Display.Color.IntegerToColor(cor).rgba, { fontStyle: 'bold' })]);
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
      } else if (nemesis && coluna && c.podePular) {
        cont.add(criarBotao(this, meio, yb - 60, 320, 76, 'Enfrentar o nêmesis', CORES.colorado, () => this.jogar()));
        cont.add(criarBotao(this, meio, yb + 12, 300, 60, 'Pular · ganha prenda', CORES.apoio, () => this.pular()));
      } else if (nemesis && c.podePular) {
        cont.add(criarBotao(this, meio - 115, yb - 12, 310, 80, 'Enfrentar o nêmesis', CORES.colorado, () => this.jogar()));
        cont.add(criarBotao(this, meio + 175, yb - 12, 210, 80, 'Pular', CORES.apoio, () => this.pular()));
        cont.add(texto(this, meio + 175, yb + 48, 'ganha uma prenda', letra(16), PALETA.cinza));
      } else if (c.podePular && coluna) {
        cont.add(criarBotao(this, meio, yb - 74, 300, 76, 'Sentar à mesa', CORES.principal, () => this.jogar()));
        cont.add(criarBotao(this, meio, yb + 12, 300, 60, 'Pular · ganha prenda', CORES.apoio, () => this.pular()));
      } else if (c.podePular) {
        // A legenda do "Pular" fica entre o botão e a borda do cartão.
        cont.add(criarBotao(this, LARGURA / 2 - 140, yb - 12, 250, 80, 'Sentar à mesa', CORES.principal, () => this.jogar()));
        cont.add(criarBotao(this, LARGURA / 2 + 140, yb - 12, 250, 80, 'Pular', CORES.apoio, () => this.pular()));
        cont.add(texto(this, LARGURA / 2 + 140, yb + 48, 'ganha uma prenda', letra(16), PALETA.cinza));
      } else {
        cont.add(criarBotao(this, meio, yb, nemesis ? 340 : coluna ? 300 : 320, 80, nemesis ? 'Enfrentar o nêmesis' : def ? (def.assombracao ? 'Enfrentar o chefe' : 'Enfrentar o Patrão') : 'Sentar à mesa', info.chefe ? CORES.colorado : CORES.principal, () => this.jogar()));
      }
    }
        // Entrada suave, a mesa da vez por último.
    cont.y = 30;
    cont.alpha *= 0;
    this.tweens.add({ targets: cont, y: 0, alpha: 1, duration: 300, delay: 80 * i, ease: 'Cubic.easeOut' });
  }

  /** Em dupla, sentar e pular só acontecem quando todos tocam no mesmo botão. */
  private botoesDaDupla(s: SessaoDupla, meio: number, yb: number, chefe: boolean): Phaser.GameObjects.Container {
    const grupo = this.add.container(0, 0);
    const querer = (q: 'sentar' | 'pular') => () => {
      if (this.painel) return;
      if (q === 'sentar' || s.meuQuer === q) return s.querer(s.meuQuer === q ? null : q);
      confirmar(this, 'Pular a mesa? Cada um ganha uma prenda, mas vocês perdem o prêmio da mesa e não passam no Bolicho.', 'Pular', () => s.querer('pular'));
    };
    if (s.meuQuer) {
      const oQue = s.meuQuer === 'sentar' ? 'sentar' : 'pular';
      grupo.add(texto(this, meio, yb - 56, `Você quer ${oQue}. Esperando ${s.pessoas === 2 ? 'seu parceiro' : 'os parceiros'}…`, letra(20), PALETA.cinza, { align: 'center', wordWrap: { width: PAISAGEM ? 320 : 580 } }).setOrigin(0.5, 1).setY(yb - 44));
      grupo.add(criarBotao(this, meio, yb + 4, 300, 72, 'Mudar de ideia', CORES.neutro, querer(s.meuQuer)));
      return grupo;
    }
    const pode = this.corrida.podePular;
    const rotulo = chefe ? 'Enfrentar o chefe' : 'Sentar à mesa';
    const cor = chefe ? CORES.colorado : CORES.principal;
    if (pode && PAISAGEM) {
      grupo.add(criarBotao(this, meio, yb - 74, 300, 76, rotulo, cor, querer('sentar')));
      grupo.add(criarBotao(this, meio, yb + 12, 300, 60, 'Pular · ganha prenda', CORES.apoio, querer('pular')));
    } else if (pode) {
      grupo.add(criarBotao(this, meio - 140, yb, 250, 80, rotulo, cor, querer('sentar')));
      grupo.add(criarBotao(this, meio + 140, yb, 250, 80, 'Pular', CORES.apoio, querer('pular')));
      grupo.add(texto(this, meio + 140, yb + 54, 'ganha uma prenda', letra(16), PALETA.cinza));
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
    const y = PAISAGEM ? 40 : yDosPagos();
    const g = this.add.graphics();
    const x0 = PAISAGEM ? 400 : 110;
    const passo = PAISAGEM ? 440 / (TOTAL_PAGOS - 1) : (LARGURA - 220) / (TOTAL_PAGOS - 1);
    if (!PAISAGEM) texto(this, LARGURA / 2, y - 48, 'A corrida', letra(20), PALETA.tinta, { fontStyle: 'bold' });
    g.lineStyle(4, PAISAGEM ? CORES.papel : CORES.tinta).lineBetween(x0, y, x0 + passo * (TOTAL_PAGOS - 1), y);
    for (let p = 1; p <= TOTAL_PAGOS; p++) {
      const x = x0 + passo * (p - 1);
      const r = p === c.pago ? (PAISAGEM ? 21 : 23) : PAISAGEM ? 15 : 19;
      g.fillStyle(PAISAGEM ? CORES.papel : CORES.tinta).fillCircle(x, y, r + 3);
      g.fillStyle(p === c.pago ? CORES.colorado : p < c.pago ? CORES.papel : CORES.tinta).fillCircle(x, y, r);
      texto(this, x, y, String(p), letra(p === c.pago ? 20 : 15), p < c.pago ? PALETA.tinta : PALETA.papel, { fontStyle: 'bold' });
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
    const nemesis = c.chefeAtual && CHEFES[c.chefeAtual].nemesis !== undefined;
    const quem = nemesis ? CHEFES[c.chefeAtual!].nome.replace(/^O /, 'o ') : c.tipoMesa === 'peao' ? 'o Peão' : 'o Capataz';
    confirmar(
      this,
      `Pular ${quem}? Você ganha uma prenda, mas perde o prêmio da mesa e não passa no Bolicho.${nemesis ? ` Ele volta no pago ${PAGO_DA_VOLTA} e aí não dá para pular.` : ''}`,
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
    cont.add(cabecalho(this, LARGURA / 2, topo + 64, 'Prenda', 48, PALETA.tinta));
    // Quem fugiu do nêmesis ainda está no pago dele, na mesa que era a dele.
    const fugiuAgora = c.tipoMesa === 'capataz' && c.nemesis?.fugiu && c.pago < c.nemesis.pago;
    const pulado = fugiuAgora ? CHEFES[c.nemesis!.id].nome.replace(/^O /, 'o ') : c.tipoMesa === 'peao' ? 'o Peão' : 'o Capataz';
    cont.add(texto(this, LARGURA / 2, topo + 118, `Você pulou ${pulado}. Escolha uma:`, 24, PALETA.cinza));
    c.prendas.forEach((p, i) => {
      const y = topo + 220 + i * 150;
      const [titulo, detalhe] =
        p.tipo === 'mala'
          ? [`${NOME_MALA[p.mala]} de graça`, 'Abra e escolha 1 de 3']
          : p.tipo === 'benzedura'
            ? [`Benzedura: ${NOME_BENZEDURA[p.alvo]}`, `Sobe para o nível ${(c.niveis[p.alvo] ?? 1) + c.passoBenzedura}`]
            : [`+${p.valor} pila`, 'Dinheiro na guaiaca'];
      cont.add(
        criarBotao(this, LARGURA / 2, y, 520, 86, titulo, p.tipo === 'pila' ? CORES.apoio : CORES.neutro, () => {
          c.escolherPrenda(i);
          salvarCorrida(c);
          cont.destroy();
          this.painel = null;
          if (c.malaAberta) mostrarMala(this, c, seguir);
          else seguir();
        }),
      );
      cont.add(texto(this, LARGURA / 2, y + 62, detalhe, letra(19), PALETA.cinza));
    });
  }

  private abrirMenu() {
    const c = this.corrida;
    const reabrir = () => this.abrirMenu();
    const itens: ItemMenu[] = [
      { rotulo: 'Continuar', cor: CORES.principal, acao: () => {} },
      { rotulo: 'Lista de cartas', acao: () => mostrarOrdemDasCartas(this, [], [], reabrir) },
      ...(c.geada ? [{ rotulo: `Regras da Geada ${c.geada}`, acao: () => mostrarListaDeBotoes(this, `Geada ${c.geada}`, [{ rotulo: 'Voltar', acao: reabrir }], textosDaGeada(c.geada).join('\n')) }] : []),
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, reabrir) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, reabrir) },
      itemReportarBug(this, reabrir),
      ...(this.sessao ? [] : [{ rotulo: 'Voltar ao início', acao: () => this.scene.start('inicio') }]),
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
