import Phaser from 'phaser';
import {
  AMULETOS,
  BENFEITORIAS,
  CAUSOS,
  CHEFES,
  type Corrida,
  IDS_CAUSOS,
  TOTAL_PAGOS,
  type ItemBolicho,
  FATOR_META_DUPLA,
  METAS,
  NOME_ADVERSARIO,
  NOME_ACABAMENTO,
  NOME_MALA,
  TIPOS_MESA,
  definicao,
  textoDoEstado,
} from '../regras';
import { COR_ACABAMENTO, COR_RARIDADE, CORES, LARG_FUNDO, LARGURA, PAISAGEM, TELA_A, TELA_L, aoGirar, abrirPainel, criarBotao, criarFichaAmuleto, encaixarRotulo, imagemDoItem, texto, cabecalho } from './desenho';
import { desenharCouro, desenharMadeira, fundoFixo } from './cenario';
import { config } from './configuracoes';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, criarFichaCauso, mostrarBaralho, mostrarMala, mostrarOrdemDasCartas } from './paineis';
import { acompanharDupla, itemSairDaDupla, situacaoDoParceiro } from './dupla';
import { apagarCorrida, salvarCorrida } from './salvar';
import { registrarCorrida } from './registro';
import { NOME_BENZIVEL, descricaoAmuleto, ondeUsarCauso, rotuloAmuleto } from './textos';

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
    if (this.corrida.emDupla) this.mostrarParceiro();
    if (this.corrida.malaAberta) this.abrirMala();
  }

  /** Em dupla: um aviso no cabeçalho com o que o parceiro está fazendo. */
  private mostrarParceiro() {
    const aviso = texto(this, PAISAGEM ? TELA_L - 30 : 345, PAISAGEM ? 84 : 38, '', 18, '#ffd76a', { fontStyle: 'italic', align: PAISAGEM ? 'right' : 'center', wordWrap: { width: PAISAGEM ? 420 : 230 } })
      .setOrigin(PAISAGEM ? 1 : 0.5, 0.5)
      .setDepth(20);
    const sessao = acompanharDupla(this, () => aviso.setText(situacaoDoParceiro(sessao!)));
    if (sessao) aviso.setText(situacaoDoParceiro(sessao));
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
    amuletosAVenda.forEach(({ item, i }, k) => this.desenharFicha(add, item, i, x0 + k * (largA + 12), yA + 16, largA, altA, nA > 4 ? 14 : 16));
    const yC = yA + 16 + altA + (D ? 24 : 30);
    this.secao(add, yC, 'Causos e benzeduras', '', x0, x0 + largura);
    const altC = D ? 108 : 118;
    const largC = (largura - 24) / 3;
    consumiveis.forEach(({ item, i }, k) =>
      this.desenharFicha(add, item, i, x0 + (k % 3) * (largC + 12), yC + 16 + Math.floor(k / 3) * (altC + 12), largC, altC),
    );
    // Mala de mascate e benfeitoria, lado a lado.
    const yM = D ? 130 : 632;
    const xM = D ? 720 : 30;
    const largM = D ? 259 : 324;
    const altM = D ? 150 : 140;
    c.oferta.forEach((item, i) => {
      if (item.tipo === 'mala') this.desenharCartao(add, 'mala', xM, yM, largM, altM, i);
    });
    this.desenharCartao(add, 'benfeitoria', xM + largM + 12, yM, largM, altM);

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
    // Assombrados não ocupam vaga: ganham uma ficha a mais na fileira.
    const nAm = c.maxAmuletos + (c.amuletos.length - c.vagasUsadas);
    this.secao(add, yAm, `Amuletos  ${c.vagasUsadas}/${c.maxAmuletos}`, D ? 'toque para vender ou mover' : 'toque para vender ou mudar a ordem', col.x0, col.x1);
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
      const ficha = add(criarFichaAmuleto(this, x, yAm + 55, rAm, def.nome, def.raridade, textoDoEstado(a), a.acabamento));
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
      const nome = add(texto(this, x, yAm + 97, def.nome, nAm > 5 ? 14 : 16, '#e8dcb5', { align: 'center', wordWrap: { width: Math.min(D ? 100 : 128, passoAm - 6) } }).setOrigin(0.5, 0));
      // Nome de uma palavra só não quebra: diminui a letra para não encostar no vizinho.
      encaixarRotulo(nome, Math.min(D ? 100 : 128, passoAm - 6), 44);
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
    if (config.modoTeste && !c.emDupla) {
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
    itens.push(c.emDupla ? itemSairDaDupla(this) : {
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
    return { pago, nome: NOME_ADVERSARIO[TIPOS_MESA[indice]!], meta: Math.round((METAS[pago - 1]?.[indice] ?? 0) * (c.emDupla ? FATOR_META_DUPLA[pago - 1]! : 1)) };
  }

  /** Dados de um item à venda, para a ficha e para o painel de detalhes. */
  private infoDoItem(item: ItemBolicho) {
    const c = this.corrida;
    if (item.tipo === 'amuleto') {
      const def = AMULETOS[item.id];
      return {
        titulo: def.nome,
        curto: def.nome,
        subtitulo: `Amuleto · ${rotuloAmuleto(def.raridade, item.acabamento)}`,
        descricao: descricaoAmuleto(def.descricao, item.acabamento),
        cor: COR_RARIDADE[def.raridade]!,
      };
    }
    if (item.tipo === 'causo') {
      const def = CAUSOS[item.id];
      return { titulo: def.nome, curto: def.nome.replace('Causo d', '').replace(/^[oa] /, ''), subtitulo: def.visagem ? 'Visagem · uso único' : 'Causo · uso único', descricao: `${def.descricao}\n${ondeUsarCauso(def)}`, cor: 0x8a5a2a };
    }
    if (item.tipo === 'benzedura') {
      return {
        titulo: `Benzedura: ${NOME_BENZIVEL[item.alvo]}`,
        curto: NOME_BENZIVEL[item.alvo],
        subtitulo: `Benzedura · sobe para o nível ${(c.niveis[item.alvo] ?? 1) + c.passoBenzedura}`,
        descricao: '+15 de Lastro e +1 de Gana por nível acima do 1, cada vez que você vencer este canto ou jogada.',
        cor: CORES.bronze,
      };
    }
    return { titulo: NOME_MALA[item.mala], curto: NOME_MALA[item.mala], subtitulo: 'Mala de mascate', descricao: DESCRICAO_MALA[item.mala], cor: 0x5a3a22 };
  }

  /** Ícone de um item à venda, centrado em (x, y). */
  private iconeDoItem(item: ItemBolicho, x: number, y: number, tam: number): Phaser.GameObjects.GameObject {
    if (item.tipo === 'amuleto') return criarFichaAmuleto(this, x, y, tam / 2, AMULETOS[item.id].nome, AMULETOS[item.id].raridade, '', item.acabamento);
    if (item.tipo === 'causo') return criarFichaCauso(this, x, y, tam, CAUSOS[item.id].nome);
    if (item.tipo === 'mala') return this.iconeMala(x, y, tam);
    return imagemDoItem(this, 'benzedura', x, y, tam) ?? this.add.star(x, y, 5, tam * 0.2, tam * 0.45, CORES.bronze);
  }

  /** Ficha compacta de um item à venda: ícone, nome e preço. */
  private desenharFicha(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, item: ItemBolicho, i: number, x: number, y: number, larg: number, alt: number, fonte = 16) {
    const c = this.corrida;
    const info = this.infoDoItem(item);
    const g = add(this.add.graphics());
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 3, y + 5, larg, alt, 16);
    g.fillStyle(item.vendido ? 0x8a8070 : CORES.papel).fillRoundedRect(x, y, larg, alt, 16);
    g.lineStyle(4, info.cor).strokeRoundedRect(x, y, larg, alt, 16);
    const cx = x + larg / 2;
    const tam = Math.min(56, alt * 0.4);
    add(this.iconeDoItem(item, cx, y + 10 + tam / 2, tam));
    if (item.tipo === 'amuleto' && item.acabamento) {
      const cor = '#' + COR_ACABAMENTO[item.acabamento]!.toString(16).padStart(6, '0');
      add(texto(this, cx, y + 6 + tam, NOME_ACABAMENTO[item.acabamento], 13, cor, { fontStyle: 'bold', stroke: '#2a1a0e', strokeThickness: 4 }));
    }
    const yNome = (item.tipo === 'amuleto' && item.acabamento ? 20 : 16) + tam;
    const nome = add(texto(this, cx, y + yNome, info.curto, fonte, CORES.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 12 } }).setOrigin(0.5, 0));
    // O nome não pode descer até o preço, no pé da ficha.
    encaixarRotulo(nome, larg - 12, alt - yNome - 30);
    const semVaga =
      (item.tipo === 'amuleto' && item.acabamento !== 'assombrado' && !c.cabeAmuleto) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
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
    // Descrição longa empurra os botões para baixo (e o painel cresce).
    const desc = texto(this, LARGURA / 2, 0, info.descricao, 25, CORES.tinta, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0);
    const yBotoes = 230 + Math.max(170, desc.height + 60);
    const { cont, topo } = abrirPainel(this, yBotoes + 80);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(this.iconeDoItem(item, LARGURA / 2, topo + 70, 84));
    cont.add(cabecalho(this, LARGURA / 2, topo + 150, info.titulo, 34, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 195, info.subtitulo, 22, '#7a5a2a', { fontStyle: 'italic' }));
    cont.add(desc.setY(topo + 226));
    const semVaga =
      (item.tipo === 'amuleto' && item.acabamento !== 'assombrado' && !c.cabeAmuleto) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
    const pode = c.podeComprar(i);
    const rotulo = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : c.pila < item.preco ? `Falta pila (${item.preco})` : `Comprar · ${item.preco}`;
    cont.add(
      criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, 76, rotulo, pode ? CORES.erva : 0x6b6158, () => {
        if (!c.podeComprar(i)) return;
        c.comprar(i);
        fechar();
        if (item.tipo === 'mala') this.abrirMala();
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2 + 140, topo + yBotoes, 250, 76, 'Fechar', CORES.couroClaro, fechar));
  }

  /** Mala de couro desenhada, centrada em (x, y). */
  private iconeMala(x: number, y: number, tam: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    const k = tam / 84;
    g.fillStyle(0x6b4423).fillRoundedRect(-42 * k, -22 * k, 84 * k, 64 * k, 10 * k);
    g.lineStyle(4 * k, 0x3b2616).strokeRoundedRect(-20 * k, -36 * k, 40 * k, 22 * k, 8 * k);
    g.fillStyle(CORES.ouro).fillRect(-6 * k, 2 * k, 12 * k, 14 * k);
    return g;
  }

  /** Casinha de estância com cerca: o ícone das benfeitorias. */
  private iconeBenfeitoria(x: number, y: number, tam: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    const k = tam / 84;
    g.fillStyle(0xe6d3a8).fillRect(-30 * k, -6 * k, 60 * k, 40 * k);
    g.lineStyle(3 * k, 0x3b2616).strokeRect(-30 * k, -6 * k, 60 * k, 40 * k);
    g.fillStyle(0x9b3a2a).fillTriangle(-40 * k, -4 * k, 40 * k, -4 * k, 0, -38 * k);
    g.lineStyle(3 * k, 0x3b2616).strokeTriangle(-40 * k, -4 * k, 40 * k, -4 * k, 0, -38 * k);
    g.fillStyle(0x6b4423).fillRect(-8 * k, 10 * k, 16 * k, 24 * k);
    g.fillStyle(0x4d7fa8).fillRect(14 * k, 4 * k, 10 * k, 10 * k);
    g.lineStyle(3 * k, 0x8a6a42).lineBetween(-46 * k, 28 * k, 46 * k, 28 * k);
    for (const px of [-44, -36, 36, 44]) g.lineBetween(px * k, 18 * k, px * k, 36 * k);
    return g;
  }

  /** Cartão da mala de mascate ou da benfeitoria: ícone, nome e preço; tocar abre os detalhes. */
  private desenharCartao(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, tipo: 'mala' | 'benfeitoria', x: number, y: number, larg: number, alt: number, i = -1) {
    const c = this.corrida;
    const g = add(this.add.graphics());
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 4, y + 6, larg, alt, 18);
    let rotulo: string;
    let nome: string;
    let preco: string;
    let corPreco: string;
    let vendido = false;
    const tam = 68;
    if (tipo === 'mala') {
      const item = c.oferta[i] as Extract<ItemBolicho, { tipo: 'mala' }>;
      vendido = !!item.vendido;
      rotulo = 'Mala de mascate';
      nome = NOME_MALA[item.mala];
      const semVaga = c.malaSemVaga(item);
      preco = vendido ? 'Comprada' : semVaga ? 'Sem vaga' : `${item.preco} pila`;
      corPreco = vendido || semVaga ? '#5a4a3a' : c.pila >= item.preco ? '#2f6b2a' : '#9b2a2a';
    } else {
      const b = c.benfeitoriaAVenda;
      vendido = !b || !!b.vendida;
      rotulo = 'Benfeitoria';
      nome = b ? BENFEITORIAS[b.id].nome : 'Estância completa';
      preco = !b ? '' : b.vendida ? 'Comprada' : `${b.preco} pila`;
      corPreco = vendido ? '#5a4a3a' : c.pila >= b!.preco ? '#2f6b2a' : '#9b2a2a';
    }
    g.fillStyle(vendido ? 0x8a8070 : 0xe6d3a8).fillRoundedRect(x, y, larg, alt, 18);
    g.lineStyle(4, tipo === 'mala' ? 0x5a3a22 : 0x2f6b2a).strokeRoundedRect(x, y, larg, alt, 18);
    add(tipo === 'mala' ? this.iconeMala(x + 52, y + alt / 2 + 4, tam) : this.iconeBenfeitoria(x + 52, y + alt / 2 + 4, tam));
    const tx = x + 100;
    add(texto(this, tx, y + 18, rotulo, 15, '#7a5a2a', { fontStyle: 'italic' }).setOrigin(0, 0));
    add(texto(this, tx, y + 40, nome, 20, CORES.tinta, { fontStyle: 'bold', wordWrap: { width: larg - 112 } }).setOrigin(0, 0));
    if (preco) add(texto(this, tx, y + alt - 18, preco, 17, corPreco, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    const zona = add(this.add.zone(x + larg / 2, y + alt / 2, larg, alt).setInteractive({ useHandCursor: true }));
    zona.on('pointerup', () => {
      if (this.ocupado || this.painel) return;
      if (tipo === 'mala') this.mostrarItem(i);
      else this.mostrarBenfeitoria();
    });
  }

  /** Painel da benfeitoria à venda, com as que você já tem. */
  private mostrarBenfeitoria() {
    const c = this.corrida;
    const b = c.benfeitoriaAVenda;
    const def = b ? BENFEITORIAS[b.id] : null;
    // Textos medidos antes: o painel cresce com a descrição e a nota.
    const desc = texto(this, LARGURA / 2, 0, def ? def.descricao : 'Você já tem todas as benfeitorias.', 25, CORES.tinta, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0);
    const minhas = c.benfeitorias.map((id) => BENFEITORIAS[id].nome).join(', ');
    const nota = texto(this, LARGURA / 2, 0, minhas ? `Suas benfeitorias: ${minhas}.` : 'Benfeitorias valem até o fim da corrida. Uma por visita ao Bolicho.', 19, '#5a4a3a', {
      align: 'center',
      fontStyle: 'italic',
      wordWrap: { width: 580 },
    }).setOrigin(0.5, 0);
    const yNota = 226 + Math.max(80, desc.height + 18);
    const yBotoes = yNota + Math.max(90, nota.height + 60);
    const { cont, topo } = abrirPainel(this, yBotoes + 80);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(this.iconeBenfeitoria(LARGURA / 2, topo + 74, 96));
    cont.add(cabecalho(this, LARGURA / 2, topo + 150, def ? def.nome : 'Estância completa', 34, CORES.tinta));
    if (def) {
      cont.add(texto(this, LARGURA / 2, topo + 192, def.requer ? `Benfeitoria · melhora ${BENFEITORIAS[def.requer].nome}` : 'Benfeitoria · para sempre', 22, '#7a5a2a', { fontStyle: 'italic' }));
    }
    cont.add(desc.setY(topo + 226));
    cont.add(nota.setY(topo + yNota));
    if (b) {
      const pode = c.podeComprarBenfeitoria();
      const rotulo = b.vendida ? 'Comprada' : c.pila < b.preco ? `Falta pila (${b.preco})` : `Comprar · ${b.preco}`;
      cont.add(
        criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, 76, rotulo, pode ? CORES.erva : 0x6b6158, () => {
          if (!c.podeComprarBenfeitoria()) return;
          c.comprarBenfeitoria();
          fechar();
        }),
      );
    }
    cont.add(criarBotao(this, b ? LARGURA / 2 + 140 : LARGURA / 2, topo + yBotoes, 250, 76, 'Fechar', CORES.couroClaro, fechar));
  }

  private mostrarCauso(i: number) {
    const c = this.corrida;
    const id = c.causos[i];
    if (!id || this.painel) return;
    const def = CAUSOS[id];
    const desc = texto(this, LARGURA / 2, 0, def.descricao, 25, CORES.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const onde = texto(this, LARGURA / 2, 0, ondeUsarCauso(def), 20, '#7a5a2a', { fontStyle: 'italic', align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const yOnde = 194 + desc.height + 18;
    const yBotoes = Math.max(400, yOnde + onde.height + 60);
    const { cont, topo } = abrirPainel(this, yBotoes + 120);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(criarFichaCauso(this, LARGURA / 2, topo + 70, 70, def.nome));
    cont.add(texto(this, LARGURA / 2, topo + 150, def.nome, 34, CORES.tinta, { fontStyle: 'bold' }));
    cont.add(desc.setY(topo + 194));
    cont.add(onde.setY(topo + yOnde));
    const pode = def.uso === 'livre' && c.podeUsarCauso(i);
    const rotulo = def.uso !== 'livre' ? 'Só na mesa' : pode ? 'Usar' : 'Agora não dá';
    cont.add(
      criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, 76, rotulo, pode ? CORES.erva : 0x6b6158, () => {
        if (!pode) return;
        const resultado = c.usarCauso(i);
        fechar();
        avisar(this, `${def.nome}: ${resultado}`);
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2 + 140, topo + yBotoes, 250, 76, 'Fechar', CORES.couroClaro, fechar));
  }

  private mostrarAmuleto(i: number) {
    const c = this.corrida;
    const a = c.amuletos[i];
    if (!a || this.painel || this.ocupado) return;
    const def = definicao(a.id);
    const desc = texto(this, LARGURA / 2, 0, descricaoAmuleto(def.descricao, a.acabamento), 24, CORES.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const nota = texto(this, LARGURA / 2, 0, 'A ordem importa: os amuletos valem da esquerda para a direita.', 18, '#7a5a2a', { align: 'center', wordWrap: { width: 540 } }).setOrigin(0.5, 0);
    const yBotoes = 212 + desc.height + 62;
    const yNota = yBotoes + 50;
    const yFechar = yNota + nota.height + 60;
    const { cont, topo } = abrirPainel(this, yFechar + 70);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(criarFichaAmuleto(this, LARGURA / 2, topo + 70, 36, def.nome, def.raridade, '', a.acabamento));
    cont.add(cabecalho(this, LARGURA / 2, topo + 145, def.nome, 36, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 182, rotuloAmuleto(def.raridade, a.acabamento), 20, '#7a5a2a', { fontStyle: 'italic' }));
    cont.add(desc.setY(topo + 212));
    cont.add(
      criarBotao(this, LARGURA / 2 - 160, topo + yBotoes, 140, 70, '← Mover', CORES.couro, () => {
        c.moverAmuleto(i, i - 1);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2, topo + yBotoes, 150, 70, `Vender · ${c.precoVenda(i)}`, c.podeVender(i) ? 0x9b2a2a : CORES.couro, () => {
        if (!c.podeVender(i)) {
          avisar(this, 'Esvazie as vagas extras antes de vender este amuleto.');
          return;
        }
        c.vender(i);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2 + 160, topo + yBotoes, 140, 70, 'Mover →', CORES.couro, () => {
        c.moverAmuleto(i, i + 1);
        fechar();
      }),
    );
    cont.add(nota.setY(topo + yNota));
    cont.add(criarBotao(this, LARGURA / 2, topo + yFechar, 220, 70, 'Fechar', CORES.couroClaro, fechar));
  }
}
