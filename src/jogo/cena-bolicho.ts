import Phaser from 'phaser';
import {
  AMULETOS,
  CAUSOS,
  CHEFES,
  type Corrida,
  IDS_CAUSOS,
  TOTAL_PAGOS,
  type ItemBolicho,
  METAS,
  NOME_ADVERSARIO,
  NOME_MALA,
  TIPOS_MESA,
  definicao,
  textoDoEstado,
} from '../regras';
import { COR_RARIDADE, CORES, LARG_FUNDO, LARGURA, PAISAGEM, TELA_A, TELA_L, aoGirar, abrirPainel, criarBotao, criarFichaAmuleto, imagemDoItem, texto, cabecalho } from './desenho';
import { desenharCouro, desenharMadeira, fundoFixo } from './cenario';
import { config } from './configuracoes';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, criarFichaCauso, mostrarBaralho, mostrarMala, mostrarOrdemDasCartas } from './paineis';
import { apagarCorrida, salvarCorrida } from './salvar';
import { registrarCorrida } from './registro';
import { NOME_BENZIVEL, NOME_RARIDADE } from './textos';

const DESCRICAO_MALA = {
  causos: 'Abra e escolha 1 de 3 causos.',
  benzeduras: 'Abra e escolha 1 de 3 benzeduras.',
  cartas: 'Abra e escolha 1 de 3 cartas com marca para o seu baralho.',
  amuletos: 'Abra e escolha 1 de 3 amuletos.',
} as const;

export class CenaBolicho extends Phaser.Scene {
  private corrida!: Corrida;
  private camada!: Phaser.GameObjects.Container;
  private painel: Phaser.GameObjects.Container | null = null;
  /** Um painel compartilhado (mala, baralho) está aberto. */
  private ocupado = false;

  constructor() {
    super('bolicho');
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.painel = null;
    this.ocupado = false;
  }

  create() {
    aoGirar(this, () => this.scene.restart({ corrida: this.corrida }));
    // Parede de tábuas do bolicho, com o cabeçalho de couro.
    fundoFixo(this, 'fundo-bolicho', (g) => {
      desenharMadeira(g, 0, 0, LARG_FUNDO, TELA_A, CORES.madeiraEscura, true, 80);
      desenharCouro(g, 0, 0, LARG_FUNDO, PAISAGEM ? 120 : 150, false, true);
    });
    this.camada = this.add.container(0, 0);
    this.desenhar();
    if (this.corrida.malaAberta) this.abrirMala();
  }

  /** Título de seção com linha fina e a dica bem discreta à direita. */
  private secao(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, y: number, titulo: string, dica: string, x0 = 30, x1 = LARGURA - 30) {
    const t = add(texto(this, x0, y, titulo.toUpperCase(), 17, '#e8c97a', { fontStyle: 'bold', letterSpacing: 2 }).setOrigin(0, 0.5));
    const d = add(texto(this, x1, y, dica, 15, '#a89878', { fontStyle: 'italic' }).setOrigin(1, 0.5));
    const g = add(this.add.graphics());
    g.lineStyle(1, 0xe8c97a, 0.3).lineBetween(x0 + t.width + 12, y, d.x - d.width - 12, y);
  }

  private salvarERedesenhar() {
    salvarCorrida(this.corrida);
    this.desenhar();
  }

  private abrirMala() {
    this.ocupado = true;
    mostrarMala(this, this.corrida, () => {
      this.ocupado = false;
      this.salvarERedesenhar();
    });
  }

  private desenhar() {
    this.camada.removeAll(true);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      this.camada.add(o);
      return o;
    };
    const c = this.corrida;
    const D = PAISAGEM;

    add(cabecalho(this, 30, 36, 'Bolicho', 44, '#f4ead2').setOrigin(0, 0.5));
    const moeda = add(this.add.graphics());
    moeda.fillStyle(0x8a5a08).fillCircle(TELA_L - 214, 38, 17);
    moeda.fillStyle(0xe8b923).fillCircle(TELA_L - 214, 37, 14.5);
    add(texto(this, TELA_L - 190, 38, String(c.pila), 32, '#ffd76a', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    add(
      criarBotao(this, TELA_L - 62, 38, 112, 54, 'Menu', CORES.couro, () => {
        if (!this.ocupado && !this.painel) this.abrirMenu();
      }),
    );
    const prox = this.proximaMesa();
    add(texto(this, D ? 250 : 30, D ? 36 : 84, `Próxima mesa: ${prox.nome}  ·  pago ${prox.pago}  ·  meta ${prox.meta}`, 21, '#c9b994').setOrigin(0, 0.5));
    const chefe = c.proximoChefe;
    if (chefe) {
      const def = CHEFES[chefe.id];
      add(
        texto(this, 30, D ? 88 : 120, `Chefe do pago ${chefe.pago}: ${def.nome}. ${def.regra}`, 18, '#d99a90', {
          fontStyle: 'italic',
          wordWrap: { width: TELA_L - 60 },
        }).setOrigin(0, 0.5),
      );
    }

    // Mercadoria: uma fileira de amuletos, duas de causos e benzeduras, e a mala.
    // Cada ficha mostra ícone, nome e preço; tocar abre a descrição e o botão de comprar.
    const x0 = 30;
    const largura = 660;
    const amuletosAVenda = c.oferta.map((item, i) => ({ item, i })).filter(({ item }) => item.tipo === 'amuleto');
    const consumiveis = c.oferta.map((item, i) => ({ item, i })).filter(({ item }) => item.tipo === 'causo' || item.tipo === 'benzedura');
    const yA = D ? 122 : 160;
    this.secao(add, yA, 'Amuletos', 'toque para ver', x0, x0 + largura);
    const altA = D ? 136 : 150;
    const nA = Math.max(4, amuletosAVenda.length);
    const largA = (largura - 12 * (nA - 1)) / nA;
    amuletosAVenda.forEach(({ item, i }, k) => this.desenharFicha(add, item, i, x0 + k * (largA + 12), yA + 16, largA, altA));
    const yC = yA + 16 + altA + (D ? 24 : 30);
    this.secao(add, yC, 'Causos e benzeduras', '', x0, x0 + largura);
    const altC = D ? 108 : 118;
    const largC = (largura - 24) / 3;
    consumiveis.forEach(({ item, i }, k) =>
      this.desenharFicha(add, item, i, x0 + (k % 3) * (largC + 12), yC + 16 + Math.floor(k / 3) * (altC + 12), largC, altC),
    );
    c.oferta.forEach((item, i) => {
      if (item.tipo === 'mala') D ? this.desenharMala(add, item, i, 720, 130, 530) : this.desenharMala(add, item, i, 30, 632);
    });

    add(
      criarBotao(this, 190, D ? 650 : 812, 320, 64, `Trocar mercadoria (${c.custoTroca})`, c.pila >= c.custoTroca ? CORES.bronze : CORES.couro, () => {
        if (this.ocupado || c.pila < c.custoTroca) return;
        c.trocarMercadoria();
        this.salvarERedesenhar();
      }),
    );
    add(
      criarBotao(this, 530, D ? 650 : 812, 320, 64, `Ver baralho (${c.baralho.length})`, CORES.azul, () => {
        if (this.ocupado) return;
        this.ocupado = true;
        mostrarBaralho(this, c, null, () => {
          this.ocupado = false;
          this.salvarERedesenhar();
        }, { aoMudar: () => salvarCorrida(c) });
      }),
    );

    // Causos do jogador.
    // Deitada: a mala, os causos e os amuletos vão para a coluna da direita.
    const col = D ? { x0: 720, x1: 1250 } : { x0: 30, x1: LARGURA - 30 };
    const yCausos = D ? 332 : 872;
    const largCausoBase = D ? 255 : 320;
    const nCausos = c.maxCausos;
    // Com mais vagas (Mala de Garupa), os botões ficam mais estreitos para caber na coluna.
    const largCauso = Math.min(largCausoBase, (col.x1 - col.x0 - 20 * (nCausos - 1)) / nCausos);
    this.secao(add, yCausos, `Causos  ${c.causos.length}/${nCausos}`, 'toque para usar', col.x0, col.x1);
    for (let i = 0; i < nCausos; i++) {
      const x = D ? col.x0 + largCauso / 2 + i * (largCauso + 20) : nCausos <= 2 ? 190 + i * 340 : col.x0 + largCauso / 2 + i * (largCauso + 20);
      const id = c.causos[i];
      if (!id) {
        const vazio = add(this.add.graphics());
        vazio.lineStyle(3, 0xffffff, 0.15).strokeRoundedRect(x - largCauso / 2, yCausos + 23, largCauso, 60, 14);
        continue;
      }
      add(
        criarBotao(this, x, yCausos + 53, largCauso, 60, CAUSOS[id].nome, 0x8a5a2a, () => {
          if (!this.ocupado) this.mostrarCauso(i);
        }),
      );
    }

    // Amuletos do jogador.
    const yAm = D ? 446 : 985;
    const nAm = c.maxAmuletos;
    this.secao(add, yAm, `Amuletos  ${c.amuletos.length}/${nAm}`, D ? 'toque para vender ou mover' : 'toque para vender ou mudar a ordem', col.x0, col.x1);
    // Com 5 vagas fica como sempre; com mais (Arca do Tropeiro), as fichas se apertam.
    const passoAm = Math.min(D ? 106 : 135, (col.x1 - col.x0) / nAm);
    const rAm = Math.min(36, passoAm / 2 - 3);
    for (let i = 0; i < nAm; i++) {
      const x = D ? col.x0 + passoAm / 2 + i * passoAm : nAm <= 5 ? 90 + i * 135 : col.x0 + passoAm / 2 + i * passoAm;
      const a = c.amuletos[i];
      if (!a) {
        const vazio = add(this.add.graphics());
        vazio.lineStyle(3, 0xffffff, 0.15).strokeCircle(x, yAm + 55, rAm);
        continue;
      }
      const def = definicao(a.id);
      const ficha = add(criarFichaAmuleto(this, x, yAm + 55, rAm, def.nome, def.raridade, textoDoEstado(a)));
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
      add(texto(this, x, yAm + 97, def.nome, nAm > 5 ? 14 : 16, '#e8dcb5', { align: 'center', wordWrap: { width: Math.min(D ? 100 : 128, passoAm - 6) } }).setOrigin(0.5, 0));
    }

    const niveis = Object.entries(c.niveis)
      .filter(([, n]) => (n ?? 1) > 1)
      .map(([k, n]) => `${NOME_BENZIVEL[k as keyof typeof NOME_BENZIVEL]} ${n}`)
      .join(' · ');
    const meioCol = (col.x0 + col.x1) / 2;
    if (niveis) add(texto(this, meioCol, D ? 598 : 1150, `Benzeduras: ${niveis}`, D ? 18 : 20, '#c9b994', { align: 'center', wordWrap: { width: col.x1 - col.x0 } }));

    add(
      criarBotao(this, meioCol, D ? 664 : 1220, D ? 400 : 440, D ? 72 : 80, 'Seguir viagem', CORES.erva, () => {
        if (this.ocupado) return;
        c.seguir();
        salvarCorrida(c);
        this.scene.start('caminho', { corrida: c });
      }),
    );
  }

  private abrirMenu() {
    const c = this.corrida;
    this.ocupado = true;
    const voltar = () => {
      this.ocupado = false;
      this.salvarERedesenhar();
    };
    const reabrir = () => {
      this.ocupado = false;
      this.desenhar();
      this.abrirMenu();
    };
    const itens: ItemMenu[] = [
      { rotulo: 'Continuar', cor: CORES.erva, acao: voltar },
      { rotulo: 'Lista de cartas', acao: () => mostrarOrdemDasCartas(this, [], [], reabrir) },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, reabrir) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, reabrir) },
    ];
    if (config.modoTeste) {
      itens.push(
        {
          rotulo: 'Teste: +20 pila',
          acao: () => {
            c.pila += 20;
            salvarCorrida(c);
            reabrir();
          },
        },
        {
          rotulo: 'Teste: ganhar um causo',
          acao: () => {
            if (c.causos.length < c.maxCausos) c.causos.push(IDS_CAUSOS[Math.floor(Math.random() * IDS_CAUSOS.length)]!);
            salvarCorrida(c);
            reabrir();
          },
        },
        {
          rotulo: `Teste: avançar para o pago ${Math.min(TOTAL_PAGOS, c.pago + 1)}`,
          acao: () => {
            c.pago = Math.min(TOTAL_PAGOS, c.pago + 1);
            salvarCorrida(c);
            reabrir();
          },
        },
      );
    }
    itens.push({
      rotulo: 'Abandonar corrida',
      discreto: true,
      acao: () =>
        confirmar(this, 'Abandonar esta corrida? Ela não poderá ser continuada.', 'Abandonar', () => {
          registrarCorrida(this.corrida, 'abandonada');
          apagarCorrida();
          this.scene.start('inicio');
        }, reabrir),
    });
    mostrarListaDeBotoes(this, 'Menu', itens);
  }

  private proximaMesa() {
    const c = this.corrida;
    let pago = c.pago;
    let indice = c.mesaIndice + 1;
    if (indice >= TIPOS_MESA.length) {
      indice = 0;
      pago++;
    }
    return { pago, nome: NOME_ADVERSARIO[TIPOS_MESA[indice]!], meta: METAS[pago - 1]?.[indice] ?? 0 };
  }

  private botaoComprar(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, item: ItemBolicho, i: number, x: number, y: number, larg: number) {
    const c = this.corrida;
    if (item.vendido) {
      add(texto(this, x, y, 'Comprado', 24, '#3b2616', { fontStyle: 'bold' }));
      return;
    }
    const pode = c.podeComprar(i);
    const semVaga =
      (item.tipo === 'amuleto' && c.amuletos.length >= c.maxAmuletos) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
    const rotulo = semVaga ? 'Sem vaga' : `Comprar · ${item.preco}`;
    add(
      criarBotao(this, x, y, larg, 48, rotulo, pode ? CORES.erva : 0x6b6158, () => {
        if (this.ocupado || !c.podeComprar(i)) return;
        c.comprar(i);
        this.salvarERedesenhar();
        if (item.tipo === 'mala') this.abrirMala();
      }),
    );
  }

  /** Dados de um item à venda, para a ficha e para o painel de detalhes. */
  private infoDoItem(item: ItemBolicho) {
    const c = this.corrida;
    if (item.tipo === 'amuleto') {
      const def = AMULETOS[item.id];
      return { titulo: def.nome, curto: def.nome, subtitulo: `Amuleto · ${NOME_RARIDADE[def.raridade]}`, descricao: def.descricao, cor: COR_RARIDADE[def.raridade]! };
    }
    if (item.tipo === 'causo') {
      const def = CAUSOS[item.id];
      return { titulo: def.nome, curto: def.nome.replace('Causo d', '').replace(/^[oa] /, ''), subtitulo: 'Causo · uso único', descricao: def.descricao, cor: 0x8a5a2a };
    }
    if (item.tipo === 'benzedura') {
      return {
        titulo: `Benzedura: ${NOME_BENZIVEL[item.alvo]}`,
        curto: NOME_BENZIVEL[item.alvo],
        subtitulo: `Benzedura · sobe para o nível ${(c.niveis[item.alvo] ?? 1) + 1}`,
        descricao: '+15 de Lastro e +1 de Gana por nível acima do 1, cada vez que você vencer este canto ou jogada.',
        cor: CORES.bronze,
      };
    }
    return { titulo: NOME_MALA[item.mala], curto: NOME_MALA[item.mala], subtitulo: 'Mala de mascate', descricao: DESCRICAO_MALA[item.mala], cor: 0x5a3a22 };
  }

  /** Ícone de um item à venda, centrado em (x, y). */
  private iconeDoItem(item: ItemBolicho, x: number, y: number, tam: number): Phaser.GameObjects.GameObject {
    if (item.tipo === 'amuleto') return criarFichaAmuleto(this, x, y, tam / 2, AMULETOS[item.id].nome, AMULETOS[item.id].raridade);
    if (item.tipo === 'causo') return criarFichaCauso(this, x, y, tam, CAUSOS[item.id].nome);
    return imagemDoItem(this, 'benzedura', x, y, tam) ?? this.add.star(x, y, 5, tam * 0.2, tam * 0.45, CORES.bronze);
  }

  /** Ficha compacta de um item à venda: ícone, nome e preço. */
  private desenharFicha(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, item: ItemBolicho, i: number, x: number, y: number, larg: number, alt: number) {
    const c = this.corrida;
    const info = this.infoDoItem(item);
    const g = add(this.add.graphics());
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, larg, alt, 16);
    g.fillStyle(item.vendido ? 0x8a8070 : CORES.papel).fillRoundedRect(x, y, larg, alt, 16);
    g.lineStyle(4, info.cor).strokeRoundedRect(x, y, larg, alt, 16);
    const cx = x + larg / 2;
    const tam = Math.min(56, alt * 0.4);
    add(this.iconeDoItem(item, cx, y + 10 + tam / 2, tam));
    add(texto(this, cx, y + 16 + tam, info.curto, 16, CORES.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 12 } }).setOrigin(0.5, 0));
    const semVaga =
      (item.tipo === 'amuleto' && c.amuletos.length >= c.maxAmuletos) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos);
    const preco = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : `${item.preco} pila`;
    const corPreco = item.vendido || semVaga ? '#5a4a3a' : c.pila >= item.preco ? '#2f6b2a' : '#9b2a2a';
    add(texto(this, cx, y + alt - 16, preco, 16, corPreco, { fontStyle: 'bold' }));
    const zona = add(this.add.zone(cx, y + alt / 2, larg, alt).setInteractive({ useHandCursor: true }));
    zona.on('pointerup', () => {
      if (!this.ocupado && !this.painel) this.mostrarItem(i);
    });
  }

  /** Painel com a descrição completa de um item à venda e o botão de comprar. */
  private mostrarItem(i: number) {
    const c = this.corrida;
    const item = c.oferta[i];
    if (!item) return;
    const info = this.infoDoItem(item);
    const { cont, topo } = abrirPainel(this, 520);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(this.iconeDoItem(item, LARGURA / 2, topo + 70, 84));
    cont.add(cabecalho(this, LARGURA / 2, topo + 150, info.titulo, 34, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 195, info.subtitulo, 22, '#7a5a2a', { fontStyle: 'italic' }));
    cont.add(texto(this, LARGURA / 2, topo + 230, info.descricao, 25, CORES.tinta, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0));
    const semVaga =
      (item.tipo === 'amuleto' && c.amuletos.length >= c.maxAmuletos) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
    const pode = c.podeComprar(i);
    const rotulo = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : c.pila < item.preco ? `Falta pila (${item.preco})` : `Comprar · ${item.preco}`;
    cont.add(
      criarBotao(this, LARGURA / 2 - 140, topo + 440, 250, 76, rotulo, pode ? CORES.erva : 0x6b6158, () => {
        if (!c.podeComprar(i)) return;
        c.comprar(i);
        fechar();
        if (item.tipo === 'mala') this.abrirMala();
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2 + 140, topo + 440, 250, 76, 'Fechar', CORES.couroClaro, fechar));
  }

  private desenharMala(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, item: Extract<ItemBolicho, { tipo: 'mala' }>, i: number, x: number, y: number, larg = LARGURA - 60) {
    // Estreita (deitada), a mala fica mais alta para a descrição não bater no botão.
    const alt = larg < 600 ? 170 : 140;
    const g = add(this.add.graphics());
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 4, y + 6, larg, alt, 20);
    g.fillStyle(item.vendido ? 0x8a8070 : 0xe6d3a8).fillRoundedRect(x, y, larg, alt, 20);
    g.lineStyle(4, 0x5a3a22).strokeRoundedRect(x, y, larg, alt, 20);
    // Mala de couro.
    g.fillStyle(0x6b4423).fillRoundedRect(x + 24, y + 40, 84, 64, 10);
    g.lineStyle(4, 0x3b2616).strokeRoundedRect(x + 46, y + 26, 40, 22, 8);
    g.fillStyle(CORES.ouro).fillRect(x + 60, y + 64, 12, 14);
    add(texto(this, x + 130, y + 22, `Mala de mascate · ${NOME_MALA[item.mala]}`, 22, CORES.tinta, { fontStyle: 'bold', wordWrap: { width: larg - 150 } }).setOrigin(0, 0));
    add(texto(this, x + 130, y + 56, DESCRICAO_MALA[item.mala], 18, CORES.tinta, { wordWrap: { width: 300 } }).setOrigin(0, 0));
    this.botaoComprar(add, item, i, x + larg - 120, y + alt - 40, 200);
  }

  private mostrarCauso(i: number) {
    const c = this.corrida;
    const id = c.causos[i];
    if (!id || this.painel) return;
    const def = CAUSOS[id];
    const { cont, topo } = abrirPainel(this, 520);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(criarFichaCauso(this, LARGURA / 2, topo + 70, 70, def.nome));
    cont.add(texto(this, LARGURA / 2, topo + 150, def.nome, 34, CORES.tinta, { fontStyle: 'bold' }));
    cont.add(texto(this, LARGURA / 2, topo + 230, def.descricao, 26, CORES.tinta, { align: 'center', wordWrap: { width: 560 } }));
    const pode = def.cartas > 0 ? c.baralho.length > 0 : c.podeUsarCauso(i);
    const rotulo = def.cartas > 0 ? 'Escolher cartas' : 'Usar';
    cont.add(
      criarBotao(this, LARGURA / 2 - 140, topo + 400, 250, 76, pode ? rotulo : 'Agora não dá', pode ? CORES.erva : 0x6b6158, () => {
        if (!pode) return;
        if (def.cartas === 0) {
          const resultado = c.usarCauso(i);
          fechar();
          avisar(this, `${def.nome}: ${resultado}`);
          return;
        }
        this.painel?.destroy();
        this.painel = null;
        this.ocupado = true;
        const titulo =
          id === 'lavadeira'
            ? `${def.nome}: toque primeiro na carta com o naipe que você quer (${def.minimo} a ${def.cartas} cartas)`
            : `${def.nome}: escolha ${def.minimo === def.cartas ? def.cartas : `até ${def.cartas}`} carta${def.cartas > 1 ? 's' : ''}`;
        mostrarBaralho(
          this,
          c,
          {
            titulo,
            minimo: def.minimo,
            maximo: def.cartas,
            confirmar: 'Usar',
            aoConfirmar: (indices) => {
              this.ocupado = false;
              if (!c.podeUsarCauso(i, indices)) {
                avisar(
                  this,
                  id === 'carneador'
                    ? 'O baralho não pode ficar com menos de 20 cartas.'
                    : id === 'ferreiro'
                      ? 'Essa carta já é a mais forte do naipe: o Ferreiro não tem como subir. O causo continua com você.'
                      : id === 'payador'
                        ? 'O 4 já é a carta mais fraca do naipe: o Payador não tem como descer. O causo continua com você.'
                        : 'Não dá para usar assim.',
                );
                this.salvarERedesenhar();
                return;
              }
              const resultado = c.usarCauso(i, indices);
              this.salvarERedesenhar();
              avisar(this, `${def.nome}: ${resultado}`);
            },
          },
          () => (this.ocupado = false),
        );
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2 + 140, topo + 400, 250, 76, 'Fechar', CORES.couroClaro, fechar));
  }

  private mostrarAmuleto(i: number) {
    const c = this.corrida;
    const a = c.amuletos[i];
    if (!a || this.painel || this.ocupado) return;
    const def = definicao(a.id);
    const { cont, topo } = abrirPainel(this, 560);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(criarFichaAmuleto(this, LARGURA / 2, topo + 70, 36, def.nome, def.raridade));
    cont.add(cabecalho(this, LARGURA / 2, topo + 145, def.nome, 36, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 230, def.descricao, 24, CORES.tinta, { align: 'center', wordWrap: { width: 560 } }));
    cont.add(
      criarBotao(this, LARGURA / 2 - 160, topo + 340, 140, 70, '← Mover', CORES.couro, () => {
        c.moverAmuleto(i, i - 1);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 340, 150, 70, `Vender · ${c.precoVenda(i)}`, c.podeVender(i) ? 0x9b2a2a : CORES.couro, () => {
        if (!c.podeVender(i)) {
          avisar(this, 'Esvazie as vagas extras antes de vender este amuleto.');
          return;
        }
        c.vender(i);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2 + 160, topo + 340, 140, 70, 'Mover →', CORES.couro, () => {
        c.moverAmuleto(i, i + 1);
        fechar();
      }),
    );
    cont.add(texto(this, LARGURA / 2, topo + 410, 'A ordem importa: os amuletos valem da esquerda para a direita.', 18, '#7a5a2a', { align: 'center', wordWrap: { width: 540 } }));
    cont.add(criarBotao(this, LARGURA / 2, topo + 490, 220, 70, 'Fechar', CORES.couroClaro, fechar));
  }
}
