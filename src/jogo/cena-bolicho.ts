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
  type IdAmuleto,
  fatorDaMeta,
  METAS,
  NOME_ADVERSARIO,
  NOME_ACABAMENTO,
  NOME_MALA,
  PRECO_TRANCA,
  TIPOS_MESA,
  definicao,
  precoVendaCauso,
  textoDoEstado,
} from '../regras';
import { COR_RARIDADE, CORES, LARGURA, LETRA_MIN, PAISAGEM, TELA_A, TELA_L, TOQUE_MIN, aoGirar, abrirPainel, criarBotao, criarFichaAmuleto, criarVagaAmuleto, encaixarRotulo, imagemDoItem, texto, cabecalho } from './desenho';
import { efeitoNaFicha } from './efeitos-curtos';
import { tocar } from './som';
import { fundoFixo } from './cenario';
import { config } from './configuracoes';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, criarFichaCauso, mostrarBaralho, mostrarMala, mostrarOrdemDasCartas } from './paineis';
import { acompanharDupla, itemSairDaDupla, situacaoDoParceiro } from './dupla';
import { apagarCorrida, salvarCorrida } from './salvar';
import type { SessaoDupla } from '../rede/sessao-dupla';
import { registrarCorrida } from './registro';
import { NOME_BENZEDURA, descricaoAmuleto, descricaoBenzedura, ondeUsarCauso, rotuloAmuleto, regraDoChefe } from './textos';
import { contorno, corDaLetra, moeda, placa, recorte, tracejado } from './gravura';
import { PALETA } from './paleta';
import { itemReportarBug } from './recado';

const DESCRICAO_MALA = {
  causos: 'Abra e escolha 1 de 3 causos.',
  benzeduras: 'Abra e escolha 1 de 3 benzeduras.',
  cartas: 'Abra e escolha 1 de 3 cartas com marca para o seu baralho.',
  amuletos: 'Abra e escolha 1 de 3 amuletos.',
} as const;

export interface Area {
  x: number;
  y: number;
  larg: number;
  alt: number;
}

/** Onde cada parte da loja ficou: a aula do Bolicho aponta para elas. */
export interface AreasDoBolicho {
  pila: Area;
  menu: Area;
  venda: Area;
  consumiveis: Area;
  mala: Area;
  seguir: Area;
  /** Fichas à venda, pela posição na oferta. */
  itens: Record<number, Area>;
}

type Somar = <T extends Phaser.GameObjects.GameObject>(o: T) => T;

/** Ficha já com os textos medidos: diz a altura de que precisa e depois se desenha. */
interface FichaMedida {
  alt: number;
  desenhar: (x: number, y: number, larg: number, alt: number) => void;
}

/** Margem e largura úteis em pé. */
const M = 22;
const L = LARGURA - 2 * M;

export class CenaBolicho extends Phaser.Scene {
  protected corrida!: Corrida;
  protected camada!: Phaser.GameObjects.Container;
  protected painel: Phaser.GameObjects.Container | null = null;
  /** Um painel compartilhado (mala, baralho) está aberto. */
  protected ocupado = false;
  protected areas!: AreasDoBolicho;
  /** Em pé: o aviso do parceiro tem lugar no cabeçalho. */
  private avisoParceiro: Phaser.GameObjects.Text | null = null;
  private yParceiro = 0;

  constructor(chave = 'bolicho') {
    super(chave);
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.painel = null;
    this.ocupado = false;
    this.avisoParceiro = null;
  }

  create() {
    aoGirar(this, () => this.scene.restart({ corrida: this.corrida }));
    // Parede de tábuas do bolicho, com o cabeçalho de noite.
    fundoFixo(this, 'bolicho');
    this.camada = this.add.container(0, 0);
    this.desenhar();
    if (this.corrida.emDupla) this.mostrarParceiro();
    if (this.corrida.malaAberta) this.abrirMala();
  }

  /** Em dupla: um aviso no cabeçalho com o que o parceiro está fazendo. */
  private mostrarParceiro() {
    const aviso = texto(this, PAISAGEM ? TELA_L - 30 : LARGURA / 2, PAISAGEM ? 82 : this.yParceiro, '', PAISAGEM ? 18 : LETRA_MIN, PALETA.papel, { align: 'center' })
      .setOrigin(PAISAGEM ? 1 : 0.5, PAISAGEM ? 0.5 : 0)
      .setDepth(20);
    if (!PAISAGEM) this.avisoParceiro = aviso;
    const escrever = (s: SessaoDupla) => {
      const situacao = situacaoDoParceiro(s);
      // Deitada, tudo numa linha só, embaixo do menu. Em pé, uma linha para cada parceiro.
      aviso.setScale(1).setWordWrapWidth(PAISAGEM ? null : L).setText(PAISAGEM ? situacao.replace('\n', '  ·  ') : situacao);
      if (PAISAGEM) aviso.setScale(Math.min(1, 540 / aviso.width));
    };
    const sessao = acompanharDupla(this, () => escrever(sessao!));
    if (sessao) escrever(sessao);
  }

  /** Título de seção com a dica bem discreta à direita. */
  private secao(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, y: number, titulo: string, dica: string, x0 = 30, x1 = LARGURA - 30) {
    add(texto(this, x0, y, titulo, 22, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    if (dica) add(texto(this, x1, y, dica, 18, PALETA.tinta).setOrigin(1, 0.5));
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

  /** A aula não fala de tranca (veja `CenaAulaBolicho`). */
  protected get comTranca(): boolean {
    return true;
  }

  /** Só a corrida solo tem "Voltar ao início" no menu (a aula não, veja `CenaAulaBolicho`). */
  protected get comVoltarAoInicio(): boolean {
    return !this.corrida.emDupla;
  }

  protected desenhar() {
    this.camada.removeAll(true);
    const add: Somar = (o) => {
      this.camada.add(o);
      return o;
    };
    if (PAISAGEM) this.desenharDeitado(add);
    else this.desenharEmPe(add);
  }

  private trocar() {
    const c = this.corrida;
    if (this.ocupado || c.pila < c.custoTroca) return;
    c.trocarMercadoria();
    this.salvarERedesenhar();
  }

  private trancar() {
    const c = this.corrida;
    if (this.ocupado) return;
    c.alternarTranca();
    this.salvarERedesenhar();
    if (c.trancado) avisar(this, `Bolicho trancado: esta mercadoria volta na próxima visita. Os ${PRECO_TRANCA} pila saem do próximo acerto.`, undefined, 3200);
  }

  private verBaralho() {
    const c = this.corrida;
    if (this.ocupado) return;
    this.ocupado = true;
    mostrarBaralho(this, c, null, () => {
      this.ocupado = false;
      this.salvarERedesenhar();
    }, { aoMudar: () => salvarCorrida(c) });
  }

  private seguirViagem() {
    const c = this.corrida;
    if (this.ocupado) return;
    c.seguir();
    salvarCorrida(c);
    this.scene.start('caminho', { corrida: c });
  }

  private niveisDasBenzeduras() {
    const niveis = Object.entries(this.corrida.niveis)
      .filter(([, n]) => (n ?? 1) > 1)
      .map(([k, n]) => `${NOME_BENZEDURA[k as keyof typeof NOME_BENZEDURA]} ${n}`)
      .join(' · ');
    return niveis && `Benzeduras: ${niveis}`;
  }

  /** Em pé: tudo empilhado, com as alturas acompanhando a altura da tela. */
  private desenharEmPe(add: Somar) {
    const c = this.corrida;
    const prox = this.proximaMesa();
    const nemesis = this.nemesisNaProxima();
    const chefe = nemesis ? { pago: c.pago, id: nemesis } : c.proximoChefe;

    // Cabeçalho de noite, do tamanho do que se escreve nele.
    const noite = add(this.add.graphics());
    add(cabecalho(this, M + 8, 52, 'Bolicho', 53, PALETA.papel).setOrigin(0, 0.5));
    const tPila = add(texto(this, 0, 52, String(c.pila), 46, PALETA.papel, { fontStyle: 'bold' }).setOrigin(1, 0.5)).setX(532);
    moeda(add(this.add.graphics()), tPila.x - tPila.width - 28, 52, 20);
    add(
      criarBotao(this, LARGURA - M - 72, 52, 144, TOQUE_MIN, 'Menu', CORES.neutro, () => {
        if (!this.ocupado && !this.painel) this.abrirMenu();
      }),
    );
    let yCab = 100;
    const linha = (conteudo: string, cor: string) => {
      const t = add(texto(this, M + 8, yCab, conteudo, 25, cor, { wordWrap: { width: L - 16 }, lineSpacing: -4 }).setOrigin(0, 0));
      // Passando de duas linhas, diminui até a menor letra.
      if (t.height > 66) t.setFontSize(LETRA_MIN);
      yCab += t.height;
    };
    linha(`Próxima mesa: ${prox.nome}, pago ${prox.pago}, meta ${prox.meta}`, PALETA.cinzaClaro);
    if (chefe) linha(`${nemesis ? 'Seu nêmesis. ' : `${CHEFES[chefe.id].nome}: `}${regraDoChefe(c, chefe.id)}`, PALETA.coloradoClaro);
    if (c.emDupla) {
      this.yParceiro = yCab;
      this.avisoParceiro?.setY(yCab);
      yCab += (c.pessoas - 1) * 28;
    }
    const altCab = yCab + 8;
    noite.fillStyle(CORES.tinta).fillRect(0, 0, LARGURA, altCab);

    const comIndice = c.oferta.map((item, i) => ({ item, i }));
    const amuletos = comIndice.filter(({ item }) => item.tipo === 'amuleto').map(({ item, i }) => this.medirFicha(add, item as Extract<ItemBolicho, { tipo: 'amuleto' }>, i));
    const consumiveis = comIndice.filter(({ item }) => item.tipo === 'causo' || item.tipo === 'benzedura');
    const linhasA = Math.max(2, Math.ceil(amuletos.length / 2));
    const linhasC = Math.max(1, Math.ceil(consumiveis.length / 3));
    const textoNiveis = this.niveisDasBenzeduras();
    const tNiveis = textoNiveis ? add(texto(this, LARGURA / 2, 0, textoNiveis, LETRA_MIN, PALETA.tinta, { align: 'center', wordWrap: { width: L }, lineSpacing: -4 }).setOrigin(0.5, 0)) : null;
    const altNiveis = tNiveis ? tNiveis.height + 4 : 0;
    const fichas = this.disporFichas();

    // Cada bloco tem a altura menor (tela de 1280) e a folgada; a tela diz o quanto anda de uma à outra.
    // Cada fileira de amuletos pede a altura da ficha mais cheia dela.
    const fileiras = Array.from({ length: linhasA }, (_, n) => {
      const min = Math.max(100, ...amuletos.slice(2 * n, 2 * n + 2).map((f) => f.alt));
      return [min, Math.max(min, linhasA > 2 ? 140 : 168)] as const;
    });
    const somaFileiras = (k: 0 | 1) => fileiras.reduce((s, f) => s + f[k], 0);
    const CAUSO = [80, 104] as const;
    const MALA = [80, 106] as const;
    const BOTAO = [TOQUE_MIN, 88] as const;
    const SEGUIR = [72, 114] as const;
    const VAO = [4, 14] as const;
    const PE = 24;
    const alturas = (k: 0 | 1, titulo: number) =>
      altCab + 2 * titulo + somaFileiras(k) + (linhasA - 1) * 8 + linhasC * CAUSO[k] + (linhasC - 1) * 8 + altNiveis + MALA[k] + 36 + fichas.alt + BOTAO[k] + SEGUIR[k] + 7 * VAO[k] + PE;
    // Sem espaço (muitas vagas em tela curta), os dois títulos da loja saem: as fichas se explicam.
    const titulo = alturas(0, 34) > TELA_A ? 0 : 34;
    const [curta, folgada] = [alturas(0, titulo), alturas(1, titulo)];
    const t = Phaser.Math.Clamp((TELA_A - curta) / Math.max(1, folgada - curta), 0, 1);
    const medida = ([a, b]: readonly [number, number]) => Math.floor(a + (b - a) * t);
    let sobra = Math.max(0, TELA_A - folgada);
    const maisCarta = Math.min(20, Math.floor(sobra / linhasA));
    sobra -= maisCarta * linhasA;
    const maisSeguir = Math.min(14, sobra);
    sobra -= maisSeguir;
    const vao = medida(VAO) + Math.floor(sobra / 7);
    const altCartas = fileiras.map((f) => medida(f) + maisCarta);
    const altCausa = medida(CAUSO);
    const altMala = medida(MALA);
    const altBotao = medida(BOTAO);
    const altSeguir = medida(SEGUIR) + maisSeguir;

    const secao = (y: number, nome: string, x = M + 6, origem = 0) => add(texto(this, x, y + 17, nome, 27, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(origem, 0.5));
    let y = altCab + vao;
    const itens: Record<number, Area> = {};
    const topoVenda = y;
    if (titulo) secao(y, 'Amuletos');
    y += titulo;
    const largA = (L - 12) / 2;
    let k = 0;
    for (const { item, i } of comIndice) {
      if (item.tipo !== 'amuleto') continue;
      const fileira = Math.floor(k / 2);
      const x = M + (k % 2) * (largA + 12);
      const yy = y + altCartas.slice(0, fileira).reduce((s, a) => s + a + 8, 0);
      amuletos[k]!.desenhar(x, yy, largA, altCartas[fileira]!);
      itens[i] = { x, y: yy, larg: largA, alt: altCartas[fileira]! };
      k++;
    }
    y += altCartas.reduce((s, a) => s + a, 0) + (linhasA - 1) * 8;
    const venda = { x: M - 8, y: topoVenda - 4, larg: L + 16, alt: y - topoVenda + 12 };

    y += vao;
    const topoConsumiveis = y;
    if (titulo) secao(y, 'Causos e benzeduras');
    y += titulo;
    const largC = (L - 2 * 12) / 3;
    consumiveis.forEach(({ item, i }, n) => {
      const x = M + (n % 3) * (largC + 12);
      const yy = y + Math.floor(n / 3) * (altCausa + 8);
      this.desenharConsumivel(add, item, i, x, yy, largC, altCausa);
      itens[i] = { x, y: yy, larg: largC, alt: altCausa };
    });
    y += linhasC * altCausa + (linhasC - 1) * 8;
    tNiveis?.setY(y + 4);
    y += altNiveis;
    const areaConsumiveis = { x: M - 8, y: topoConsumiveis - 4, larg: L + 16, alt: y - topoConsumiveis + 12 };

    y += vao;
    const largM = (L - 12) / 2;
    c.oferta.forEach((item, i) => {
      if (item.tipo !== 'mala') return;
      this.desenharCartaoEmPe(add, 'mala', M, y, largM, altMala, i);
      itens[i] = { x: M, y, larg: largM, alt: altMala };
    });
    this.desenharCartaoEmPe(add, 'benfeitoria', M + largM + 12, y, largM, altMala);
    const mala = { x: M - 8, y: y - 8, larg: L + 16, alt: altMala + 16 };
    y += altMala + vao;

    secao(y, `Seus amuletos ${c.vagasUsadas}/${c.maxAmuletos}`);
    secao(y, `Causos ${c.causos.length}/${c.maxCausos}`, LARGURA - M - 6, 1);
    y += 36;
    fichas.desenhar(add, y);
    y += fichas.alt + vao;

    // Os botões de baixo ficam presos ao pé da tela.
    const ySeguir = TELA_A - PE + 6 - altSeguir / 2;
    const yB = Math.max(y + altBotao / 2, ySeguir - altSeguir / 2 - vao - 6 - altBotao / 2);
    // Três botões lado a lado; sem a tranca (aula, ou antes do último Patrão), dois.
    const tranca = this.comTranca && c.podeTrancar;
    const largB = tranca ? (L - 24) / 3 : (L - 12) / 2;
    const xB = (n: number) => M + largB / 2 + n * (largB + 12);
    // Rótulo com letra própria: a do botão comum quebraria "Ver baralho" em duas linhas.
    const botao = (x: number, yy: number, larg: number, alt: number, rotulo: string, letra: number, cor: number, acao: () => void, teclas: string[] = []) => {
      const b = add(criarBotao(this, x, yy, larg, alt, '', cor, acao, teclas));
      const tl = texto(this, 0, 0, rotulo, letra, corDaLetra(cor), { fontStyle: 'bold' });
      for (let tam = letra - 1; tl.width > larg - 14 && tam >= LETRA_MIN; tam--) tl.setFontSize(tam);
      b.add(tl);
    };
    botao(xB(0), yB, largB, altBotao, `Trocar (${c.custoTroca} pila)`, 29, c.pila >= c.custoTroca ? CORES.neutro : CORES.apagado, () => this.trocar());
    if (tranca) botao(xB(1), yB, largB, altBotao, c.trancado ? 'Destrancar' : `Trancar (${PRECO_TRANCA})`, 29, c.trancado ? CORES.apoio : CORES.neutro, () => this.trancar());
    botao(xB(tranca ? 2 : 1), yB, largB, altBotao, `Ver baralho (${c.baralho.length})`, 29, CORES.neutro, () => this.verBaralho());
    botao(LARGURA / 2, ySeguir, L, altSeguir, 'Seguir viagem', 40, CORES.principal, () => this.seguirViagem(), ['enter']);

    this.areas = {
      pila: { x: tPila.x - tPila.width - 56, y: 18, larg: tPila.width + 66, alt: 68 },
      menu: { x: LARGURA - M - 144, y: 12, larg: 144, alt: TOQUE_MIN },
      venda,
      consumiveis: areaConsumiveis,
      mala,
      seguir: { x: M - 8, y: ySeguir - altSeguir / 2 - 8, larg: L + 16, alt: altSeguir + 16 },
      itens,
    };
  }

  /** Ficha do amuleto à venda em pé: ícone e preço à esquerda, nome e efeito à direita. */
  private medirFicha(add: Somar, item: Extract<ItemBolicho, { tipo: 'amuleto' }>, i: number): FichaMedida {
    const c = this.corrida;
    const def = AMULETOS[item.id as IdAmuleto];
    const larg = (L - 12) / 2;
    // A coluna do ícone tem a largura de "Sem vaga".
    const col = 106;
    // Folga à direita: a borda da placa é irregular e entra um pouco.
    const lt = larg - col - 12;
    const nome = add(texto(this, 0, 0, def.nome, 25, PALETA.tinta, { fontStyle: 'bold', lineSpacing: -6 }).setOrigin(0, 0));
    for (let tam = 24; nome.width > lt && tam >= LETRA_MIN; tam--) nome.setFontSize(tam);
    nome.setWordWrapWidth(lt);
    const nomeEmLinhas = nome.getWrappedText().length;
    const acab = item.acabamento
      ? add(texto(this, 0, 0, NOME_ACABAMENTO[item.acabamento], LETRA_MIN, PALETA.coloradoEscuro, { fontStyle: 'bold' }).setOrigin(0, 0))
      : null;
    // O acabamento vai ao lado do nome; sem lugar, na linha de baixo.
    const aoLado = !!acab && nomeEmLinhas === 1 && nome.width + 8 + acab.width <= lt;
    // Comprado, o efeito dá lugar ao aviso.
    const efeito = add(
      texto(this, 0, 0, item.vendido ? 'Comprado' : efeitoNaFicha(item.id), LETRA_MIN, item.vendido ? PALETA.tinta : PALETA.cinza, {
        fontStyle: item.vendido ? 'bold' : 'normal',
        wordWrap: { width: lt },
        lineSpacing: -5,
      }).setOrigin(0, 0),
    );
    const yAcab = nome.height - 4;
    const yEfeito = acab && !aoLado ? yAcab + acab.height - 4 : nome.height - 2;
    const semVaga = item.acabamento !== 'assombrado' && !c.cabeAmuleto;
    const alt = Math.ceil(yEfeito + efeito.height) + 12;
    return {
      alt,
      desenhar: (x, y, w, h) => {
        const g = add(this.add.graphics());
        placa(g, item.vendido ? CORES.apagado : CORES.papel, x, y, w, h, 5);
        const cor = COR_RARIDADE[def.raridade]!;
        if (cor !== CORES.papel) g.fillStyle(cor).fillRect(x + 4, y + 4, w - 8, 6);
        const topo = y + Math.max(10, Math.floor((h - alt + 12) / 2));
        for (const o of [nome, acab, efeito]) if (o) this.camada.bringToTop(o);
        nome.setPosition(x + col, topo);
        if (acab) acab.setPosition(aoLado ? x + col + nome.width + 8 : x + col, aoLado ? topo + nome.height - acab.height - 1 : topo + yAcab);
        efeito.setPosition(x + col, topo + yEfeito);
        // Ficha baixa: o ícone encolhe para o preço não cair em cima dele.
        const raio = Math.min(item.acabamento ? 33 : 37, Math.floor((h - (item.acabamento ? 60 : 52)) / 2));
        const yIcone = y + 18 + raio + (item.acabamento ? 4 : 0);
        add(criarFichaAmuleto(this, x + col / 2, yIcone, raio, def.nome, def.raridade, '', item.acabamento));
        if (!item.vendido) {
          const corPreco = !semVaga && c.pila >= item.preco ? PALETA.coloradoEscuro : PALETA.cinza;
          const yPreco = Math.min(y + h - 19, yIcone + raio + 24);
          add(texto(this, x + col / 2, yPreco, semVaga ? 'Sem vaga' : `${item.preco} pila`, semVaga ? LETRA_MIN : 26, corPreco, { fontStyle: 'bold' }));
        }
        this.zonaDoItem(add, i, x, y, w, h);
      },
    };
  }

  private zonaDoItem(add: Somar, i: number, x: number, y: number, larg: number, alt: number) {
    const zona = add(this.add.zone(x + larg / 2, y + alt / 2, larg, alt).setInteractive({ useHandCursor: true }));
    zona.on('pointerup', () => {
      if (!this.ocupado && !this.painel) this.mostrarItem(i);
    });
  }

  /** Causo ou benzedura à venda em pé: ícone à esquerda, nome e preço. */
  private desenharConsumivel(add: Somar, item: ItemBolicho, i: number, x: number, y: number, larg: number, alt: number) {
    const c = this.corrida;
    const g = add(this.add.graphics());
    placa(g, item.vendido ? CORES.apagado : CORES.papel, x, y, larg, alt, 5);
    add(this.iconeDoItem(item, x + 31, y + alt / 2, 50));
    const semVaga = item.tipo === 'causo' && c.causos.length >= c.maxCausos;
    const preco = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : `${item.preco} pila`;
    const corPreco = item.vendido ? PALETA.tinta : !semVaga && c.pila >= item.preco ? PALETA.coloradoEscuro : PALETA.cinza;
    this.nomeEPreco(add, this.infoDoItem(item).curto, preco, corPreco, x + 60, y + alt / 2, larg - 72);
    this.zonaDoItem(add, i, x, y, larg, alt);
  }

  /** Nome (até duas linhas) com o preço embaixo, os dois centrados na altura `yMeio`. */
  private nomeEPreco(add: Somar, nome: string, preco: string, corPreco: string, x: number, yMeio: number, larg: number) {
    const n = add(texto(this, x, 0, nome, 25, PALETA.tinta, { fontStyle: 'bold', lineSpacing: -8 }).setOrigin(0, 0));
    for (let tam = 24; n.width > larg && tam >= LETRA_MIN; tam--) n.setFontSize(tam);
    n.setWordWrapWidth(larg);
    const p = preco ? add(texto(this, x, 0, preco, 24, corPreco, { fontStyle: 'bold' }).setOrigin(0, 0)) : null;
    const alt = n.height + (p ? p.height - 6 : 0);
    n.setY(yMeio - alt / 2);
    p?.setY(n.y + n.height - 6);
  }

  /** Mala de mascate ou benfeitoria em pé. */
  private desenharCartaoEmPe(add: Somar, tipo: 'mala' | 'benfeitoria', x: number, y: number, larg: number, alt: number, i = -1) {
    const d = this.dadosDoCartao(tipo, i);
    const g = add(this.add.graphics());
    placa(g, d.vendido ? CORES.apagado : CORES.papel, x, y, larg, alt, 5);
    add(tipo === 'mala' ? this.iconeMala(x + 45, y + alt / 2 + 2, 62) : this.iconeBenfeitoria(x + 45, y + alt / 2 + 2, 58));
    this.nomeEPreco(add, d.nome, d.preco, d.vendido ? PALETA.tinta : d.corPreco, x + 86, y + alt / 2, larg - 98);
    this.zonaDoCartao(add, tipo, x, y, larg, alt, i);
  }

  /**
   * Seus amuletos em círculos e seus causos em quadrados, na mesma faixa; com muitas vagas,
   * os causos e o que sobrar dos amuletos descem para uma segunda fileira.
   */
  private disporFichas() {
    const c = this.corrida;
    // Assombrados não ocupam vaga: ganham uma ficha a mais.
    const nAm = c.maxAmuletos + (c.amuletos.length - c.vagasUsadas);
    const nC = c.maxCausos;
    const largCausos = nC * 80 + (nC - 1) * 6;
    const umaFileira = 81 + (nAm - 1) * 82 + 12 + largCausos <= L;
    const naPrimeira = umaFileira ? nAm : Math.min(8, nAm);
    const livre = umaFileira ? L - largCausos - 12 : L;
    const passo = Math.min(94, (livre - 81) / Math.max(1, naPrimeira - 1));
    const alt = umaFileira ? 88 : 170;
    const desenhar = (add: Somar, y: number) => {
      for (let i = 0; i < nAm; i++) {
        const linha = i < naPrimeira ? 0 : 1;
        const x = M + 41 + (linha ? i - naPrimeira : i) * passo;
        const yy = y + 43 + linha * 84;
        const a = c.amuletos[i];
        if (!a) {
          add(criarVagaAmuleto(this, x, yy, 38, CORES.tinta));
          continue;
        }
        const def = definicao(a.id);
        add(criarFichaAmuleto(this, x, yy, a.acabamento ? 35 : 39, def.nome, def.raridade, '', a.acabamento));
        const estado = textoDoEstado(a);
        if (estado) {
          const t = texto(this, x + 14, yy + 30, estado, LETRA_MIN, PALETA.papel, { fontStyle: 'bold' });
          add(this.add.rectangle(t.x, t.y, t.width + 6, t.height - 4, CORES.tinta));
          add(t);
        }
        add(this.add.zone(x, yy, Math.min(passo, 84), 88).setInteractive({ useHandCursor: true })).on('pointerup', () => this.mostrarAmuleto(i));
      }
      const yc = y + 43 + (umaFileira ? 0 : 84);
      for (let i = 0; i < nC; i++) {
        const x = LARGURA - M - largCausos + 40 + i * 86;
        const id = c.causos[i];
        if (!id) {
          tracejado(add(this.add.graphics()), CORES.tinta, x - 39, yc - 42, 78, 84);
          continue;
        }
        const ficha = add(
          criarBotao(this, x, yc, 80, 86, '', CORES.neutro, () => {
            if (!this.ocupado) this.mostrarCauso(i);
          }),
        );
        const icone = imagemDoItem(this, `causo_${id}`, 0, 0, 60) ?? criarFichaCauso(this, 0, 0, 60, CAUSOS[id].nome);
        ficha.add(icone);
        // Visagem leva moldura colorada.
        if (CAUSOS[id].visagem) {
          const g = this.add.graphics();
          contorno(g, 4, CORES.colorado, -34, -37, 68, 74);
          ficha.add(g);
        }
      }
    };
    return { alt, desenhar };
  }

  /** Deitada: a mercadoria à esquerda; a mala e o que você carrega na coluna da direita. */
  private desenharDeitado(add: Somar) {
    const c = this.corrida;
    add(cabecalho(this, 30, 36, 'Bolicho', 44, PALETA.papel).setOrigin(0, 0.5));
    moeda(add(this.add.graphics()), TELA_L - 214, 38, 16);
    const tPila = add(texto(this, TELA_L - 190, 38, String(c.pila), 32, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    add(
      criarBotao(this, TELA_L - 62, 38, 112, 60, 'Menu', CORES.neutro, () => {
        if (!this.ocupado && !this.painel) this.abrirMenu();
      }),
    );
    const prox = this.proximaMesa();
    // Se a próxima mesa é a do nêmesis, é dele que se avisa; senão, do chefe do pago.
    const nemesis = this.nemesisNaProxima();
    add(texto(this, 250, 36, `Próxima mesa: ${prox.nome}  ·  pago ${prox.pago}  ·  meta ${prox.meta}`, 21, PALETA.cinzaClaro).setOrigin(0, 0.5));
    const chefe = nemesis ? { pago: c.pago, id: nemesis } : c.proximoChefe;
    if (chefe) {
      const def = CHEFES[chefe.id];
      add(
        // Com parceiros, o fim da linha é do que eles estão fazendo.
        texto(this, 30, c.emDupla ? 69 : 72, nemesis ? `Seu nêmesis. ${regraDoChefe(c, chefe.id)}` : `Chefe do pago ${chefe.pago}: ${def.nome}. ${regraDoChefe(c, chefe.id)}`, 18, PALETA.coloradoClaro, {
          wordWrap: { width: c.emDupla ? 660 : TELA_L - 60 },
          lineSpacing: -4,
        }).setOrigin(0, 0.5),
      );
    }

    // Mercadoria: uma fileira de amuletos, duas de causos e benzeduras, e a mala.
    // Cada ficha mostra ícone, nome e preço; tocar abre a descrição e o botão de comprar.
    const x0 = 30;
    const largura = 660;
    const itens: Record<number, Area> = {};
    const amuletosAVenda = c.oferta.map((item, i) => ({ item, i })).filter(({ item }) => item.tipo === 'amuleto');
    const consumiveis = c.oferta.map((item, i) => ({ item, i })).filter(({ item }) => item.tipo === 'causo' || item.tipo === 'benzedura');
    const yA = 122;
    this.secao(add, yA, 'Amuletos', 'toque para ver', x0, x0 + largura);
    const altA = 136;
    const nA = Math.max(4, amuletosAVenda.length);
    const largA = (largura - 12 * (nA - 1)) / nA;
    amuletosAVenda.forEach(({ item, i }, k) => {
      itens[i] = { x: x0 + k * (largA + 12), y: yA + 16, larg: largA, alt: altA };
      this.desenharFicha(add, item, i, x0 + k * (largA + 12), yA + 16, largA, altA);
    });
    const yC = yA + 16 + altA + 24;
    this.secao(add, yC, 'Causos e benzeduras', '', x0, x0 + largura);
    const altC = 108;
    // Com a Vitrine de Feira são 8: quatro por fileira, para caber nas duas.
    const colunas = consumiveis.length > 6 ? 4 : 3;
    const largC = (largura - 12 * (colunas - 1)) / colunas;
    consumiveis.forEach(({ item, i }, k) => {
      itens[i] = { x: x0 + (k % colunas) * (largC + 12), y: yC + 16 + Math.floor(k / colunas) * (altC + 12), larg: largC, alt: altC };
      this.desenharFicha(add, item, i, itens[i]!.x, itens[i]!.y, largC, altC);
    });
    // Mala de mascate e benfeitoria, lado a lado.
    const yM = 130;
    const xM = 720;
    const largM = 259;
    const altM = 150;
    c.oferta.forEach((item, i) => {
      if (item.tipo !== 'mala') return;
      itens[i] = { x: xM, y: yM, larg: largM, alt: altM };
      this.desenharCartao(add, 'mala', xM, yM, largM, altM, i);
    });
    this.desenharCartao(add, 'benfeitoria', xM + largM + 12, yM, largM, altM);

    // Três botões lado a lado; sem a tranca (aula, ou antes do último Patrão), dois.
    const tranca = this.comTranca && c.podeTrancar;
    const largB = tranca ? 212 : 320;
    const xB = tranca ? [136, 360, 584] : [190, 190, 530];
    const yB = 650;
    add(criarBotao(this, xB[0]!, yB, largB, 64, tranca ? `Trocar (${c.custoTroca})` : `Trocar mercadoria (${c.custoTroca})`, c.pila >= c.custoTroca ? CORES.neutro : CORES.apagado, () => this.trocar()));
    if (tranca) add(criarBotao(this, xB[1]!, yB, largB, 64, c.trancado ? 'Destrancar' : `Trancar (${PRECO_TRANCA})`, c.trancado ? CORES.apoio : CORES.neutro, () => this.trancar()));
    add(criarBotao(this, xB[2]!, yB, largB, 64, `Ver baralho (${c.baralho.length})`, CORES.neutro, () => this.verBaralho()));

    // Causos do jogador, na coluna da direita.
    const col = { x0: 720, x1: 1250 };
    const yCausos = 332;
    const nCausos = c.maxCausos;
    // Com mais vagas (Mala de Garupa), os botões ficam mais estreitos para caber na coluna.
    const largCauso = Math.min(255, (col.x1 - col.x0 - 20 * (nCausos - 1)) / nCausos);
    this.secao(add, yCausos, `Causos  ${c.causos.length}/${nCausos}`, 'toque para usar ou vender', col.x0, col.x1);
    for (let i = 0; i < nCausos; i++) {
      const x = col.x0 + largCauso / 2 + i * (largCauso + 20);
      const id = c.causos[i];
      if (!id) {
        tracejado(add(this.add.graphics()), CORES.tinta, x - largCauso / 2, yCausos + 23, largCauso, 60);
        continue;
      }
      add(
        criarBotao(this, x, yCausos + 53, largCauso, 60, CAUSOS[id].nome, CORES.neutro, () => {
          if (!this.ocupado) this.mostrarCauso(i);
        }),
      );
    }

    // Amuletos do jogador.
    const yAm = 446;
    // Assombrados não ocupam vaga: ganham uma ficha a mais na fileira.
    const nAm = c.maxAmuletos + (c.amuletos.length - c.vagasUsadas);
    this.secao(add, yAm, `Amuletos  ${c.vagasUsadas}/${c.maxAmuletos}`, 'toque para vender ou mover', col.x0, col.x1);
    // Com 5 vagas fica como sempre; com mais (Arca do Tropeiro), as fichas se apertam.
    const passoAm = Math.min(106, (col.x1 - col.x0) / nAm);
    const rAm = Math.min(36, passoAm / 2 - 3);
    for (let i = 0; i < nAm; i++) {
      const x = col.x0 + passoAm / 2 + i * passoAm;
      const a = c.amuletos[i];
      if (!a) {
        add(criarVagaAmuleto(this, x, yAm + 55, rAm, CORES.tinta));
        continue;
      }
      const def = definicao(a.id);
      const ficha = add(criarFichaAmuleto(this, x, yAm + 55, rAm, def.nome, def.raridade, textoDoEstado(a), a.acabamento));
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
      // Com muitas vagas os nomes não cabem lado a lado: ficam para o toque.
      if (nAm > 6) continue;
      const nome = add(texto(this, x, yAm + 97, def.nome, 18, PALETA.tinta, { align: 'center', wordWrap: { width: Math.min(100, passoAm - 4) }, lineSpacing: -4 }).setOrigin(0.5, 0));
      // Nome de uma palavra só não quebra: diminui a letra para não encostar no vizinho.
      encaixarRotulo(nome, Math.min(100, passoAm - 4), 56);
    }

    const niveis = this.niveisDasBenzeduras();
    const meioCol = (col.x0 + col.x1) / 2;
    if (niveis) add(texto(this, meioCol, 598, niveis, 18, PALETA.tinta, { align: 'center', wordWrap: { width: col.x1 - col.x0 } }));

    add(criarBotao(this, meioCol, 664, 400, 72, 'Seguir viagem', CORES.principal, () => this.seguirViagem()));

    this.areas = {
      pila: { x: TELA_L - 242, y: 10, larg: 116, alt: 56 },
      menu: { x: TELA_L - 118, y: 8, larg: 112, alt: 60 },
      venda: { x: 22, y: 104, larg: 676, alt: 180 },
      consumiveis: { x: 22, y: 280, larg: 676, alt: 262 },
      mala: { x: 712, y: 122, larg: 546, alt: 166 },
      seguir: { x: 780, y: 622, larg: 414, alt: 88 },
      itens,
    };
  }

  protected abrirMenu() {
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
      { rotulo: 'Continuar', cor: CORES.principal, acao: voltar },
      { rotulo: 'Lista de cartas', acao: () => mostrarOrdemDasCartas(this, [], [], reabrir) },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, reabrir) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, reabrir) },
      itemReportarBug(this, reabrir),
      ...(this.comVoltarAoInicio ? [{ rotulo: 'Voltar ao início', acao: () => this.scene.start('inicio') }] : []),
    ];
    if (config.ferramentasDeTeste && !c.emDupla) {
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

  private nemesisNaProxima() {
    const c = this.corrida;
    const indice = c.mesaIndice + 1;
    return TIPOS_MESA[indice] === 'capataz' ? c.infoMesa(indice).chefe : null;
  }

  private proximaMesa() {
    const c = this.corrida;
    const indice = c.mesaIndice + 1;
    if (indice < TIPOS_MESA.length) {
      const nemesis = this.nemesisNaProxima();
      return { pago: c.pago, nome: nemesis ? CHEFES[nemesis].nome : NOME_ADVERSARIO[TIPOS_MESA[indice]!], meta: c.infoMesa(indice).meta };
    }
    const pago = c.pago + 1;
    return { pago, nome: NOME_ADVERSARIO[TIPOS_MESA[0]!], meta: Math.round((METAS[pago - 1]?.[0] ?? 0) * fatorDaMeta(c.pessoas, pago) * c.fatorMetaDaConta(pago)) };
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
      return { titulo: def.nome, curto: def.nome.replace('Causo d', '').replace(/^[oa] /, ''), subtitulo: def.visagem ? 'Visagem · uso único' : 'Causo · uso único', descricao: `${def.descricao}\n${ondeUsarCauso(def)}`, cor: CORES.neutro };
    }
    if (item.tipo === 'benzedura') {
      return {
        titulo: `Benzedura: ${NOME_BENZEDURA[item.alvo]}`,
        curto: NOME_BENZEDURA[item.alvo],
        subtitulo: `Benzedura · sobe para o nível ${(c.niveis[item.alvo] ?? 1) + c.passoBenzedura}`,
        descricao: descricaoBenzedura(item.alvo),
        cor: CORES.apoio,
      };
    }
    return { titulo: NOME_MALA[item.mala], curto: NOME_MALA[item.mala], subtitulo: 'Mala de mascate', descricao: DESCRICAO_MALA[item.mala], cor: CORES.tinta };
  }

  /** Ícone de um item à venda, centrado em (x, y). */
  private iconeDoItem(item: ItemBolicho, x: number, y: number, tam: number): Phaser.GameObjects.GameObject {
    if (item.tipo === 'amuleto') return criarFichaAmuleto(this, x, y, tam / 2, AMULETOS[item.id].nome, AMULETOS[item.id].raridade, '', item.acabamento);
    if (item.tipo === 'causo') return criarFichaCauso(this, x, y, tam, CAUSOS[item.id].nome);
    if (item.tipo === 'mala') return this.iconeMala(x, y, tam);
    return imagemDoItem(this, 'benzedura', x, y, tam) ?? this.add.star(x, y, 5, tam * 0.2, tam * 0.45, CORES.apoio);
  }

  /** Ficha compacta de um item à venda: ícone, nome e preço. */
  private desenharFicha(add: Somar, item: ItemBolicho, i: number, x: number, y: number, larg: number, alt: number) {
    const c = this.corrida;
    const info = this.infoDoItem(item);
    const g = add(this.add.graphics());
    placa(g, item.vendido ? CORES.apagado : CORES.papel, x, y, larg, alt, 5);
    // Tarja da raridade no alto da ficha.
    if (item.tipo === 'amuleto' && info.cor !== CORES.papel) g.fillStyle(info.cor).fillRect(x + 4, y + 4, larg - 8, 8);
    const cx = x + larg / 2;
    const tam = item.tipo === 'amuleto' && item.acabamento ? 40 : Math.min(46, alt * 0.38);
    add(this.iconeDoItem(item, cx, y + (item.tipo === 'amuleto' ? 16 : 10) + tam / 2, item.tipo === 'amuleto' && item.acabamento ? tam * 0.8 : tam));
    if (item.tipo === 'amuleto' && item.acabamento) {
      add(texto(this, cx, y + 24 + tam, NOME_ACABAMENTO[item.acabamento], 18, PALETA.coloradoEscuro, { fontStyle: 'bold' }));
    }
    const yNome = (item.tipo === 'amuleto' && item.acabamento ? 34 : item.tipo === 'amuleto' ? 24 : 16) + tam;
    const nome = add(texto(this, cx, y + yNome, info.curto, 18, PALETA.tinta, { fontStyle: 'bold', align: 'center', lineSpacing: -5, wordWrap: { width: larg - 8 } }).setOrigin(0.5, 0));
    // O nome não pode descer até o preço, no pé da ficha.
    for (let tam = 17; (nome.height > alt - yNome - 23 || nome.width > larg - 8) && tam >= 14; tam--) nome.setFontSize(tam);
    const semVaga =
      (item.tipo === 'amuleto' && item.acabamento !== 'assombrado' && !c.cabeAmuleto) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
    const preco = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : `${item.preco} pila`;
    const corPreco = item.vendido || semVaga ? PALETA.cinza : c.pila >= item.preco ? PALETA.coloradoEscuro : PALETA.cinza;
    add(texto(this, cx, y + alt - 16, preco, 18, corPreco, { fontStyle: 'bold' }));
    this.zonaDoItem(add, i, x, y, larg, alt);
  }

  /** Painel com a descrição completa de um item à venda e o botão de comprar. */
  protected mostrarItem(i: number) {
    const c = this.corrida;
    const item = c.oferta[i];
    if (!item) return;
    const info = this.infoDoItem(item);
    // Descrição longa empurra os botões para baixo (e o painel cresce).
    const desc = texto(this, LARGURA / 2, 0, info.descricao, 25, PALETA.tinta, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0);
    const yBotoes = 230 + Math.max(170, desc.height + 60);
    const { cont, topo } = abrirPainel(this, yBotoes + 80);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(this.iconeDoItem(item, LARGURA / 2, topo + 70, 84));
    cont.add(cabecalho(this, LARGURA / 2, topo + 150, info.titulo, 34, PALETA.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 195, info.subtitulo, 23, PALETA.cinza));
    cont.add(desc.setY(topo + 226));
    const semVaga =
      (item.tipo === 'amuleto' && item.acabamento !== 'assombrado' && !c.cabeAmuleto) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
    const pode = c.podeComprar(i);
    const rotulo = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : c.pila < item.preco ? `Falta pila (${item.preco})` : `Comprar · ${item.preco}`;
    cont.add(
      criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, TOQUE_MIN, rotulo, pode ? CORES.principal : CORES.apagado, () => {
        if (!c.podeComprar(i)) return;
        c.comprar(i);
        tocar('compra');
        fechar();
        if (item.tipo === 'mala') this.abrirMala();
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2 + 140, topo + yBotoes, 250, TOQUE_MIN, 'Fechar', CORES.neutro, fechar));
  }

  /** Mala de mascate desenhada, centrada em (x, y). */
  private iconeMala(x: number, y: number, tam: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    const k = tam / 84;
    g.lineStyle(7 * k, CORES.tinta).strokeRect(-18 * k, -36 * k, 36 * k, 20 * k);
    recorte(g, CORES.tinta, -42 * k, -22 * k, 84 * k, 60 * k);
    g.lineStyle(2.5 * k, CORES.papel).lineBetween(-38 * k, 0, 38 * k, 0);
    for (const px of [-26, 26]) g.lineBetween(px * k, -18 * k, px * k, 34 * k);
    g.fillStyle(CORES.colorado).fillRect(-7 * k, -5 * k, 14 * k, 14 * k);
    return g;
  }

  /** Casinha de estância com cerca: o ícone das benfeitorias. */
  private iconeBenfeitoria(x: number, y: number, tam: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    const k = tam / 84;
    g.lineStyle(3 * k, CORES.tinta).lineBetween(-46 * k, 24 * k, 46 * k, 24 * k);
    for (const px of [-44, -36, 36, 44]) g.lineBetween(px * k, 14 * k, px * k, 36 * k);
    recorte(g, CORES.tinta, -31 * k, -6 * k, 62 * k, 42 * k);
    g.fillStyle(CORES.papel).fillRect(-8 * k, 10 * k, 16 * k, 26 * k).fillRect(14 * k, 6 * k, 11 * k, 11 * k).fillRect(-25 * k, 6 * k, 11 * k, 11 * k);
    g.fillStyle(CORES.tinta).fillTriangle(-46 * k, -2 * k, 46 * k, -2 * k, 0, -42 * k);
    g.fillStyle(CORES.colorado).fillTriangle(-34 * k, -7 * k, 34 * k, -7 * k, 0, -36 * k);
    return g;
  }

  /** O que o cartão da mala ou da benfeitoria diz. */
  private dadosDoCartao(tipo: 'mala' | 'benfeitoria', i: number) {
    const c = this.corrida;
    if (tipo === 'mala') {
      const item = c.oferta[i] as Extract<ItemBolicho, { tipo: 'mala' }>;
      const vendido = !!item.vendido;
      const semVaga = c.malaSemVaga(item);
      const preco = vendido ? 'Comprada' : semVaga ? 'Sem vaga' : `${item.preco} pila`;
      const corPreco: string = vendido || semVaga ? PALETA.cinza : c.pila >= item.preco ? PALETA.coloradoEscuro : PALETA.cinza;
      return { rotulo: 'Mala de mascate', nome: NOME_MALA[item.mala], preco, corPreco, vendido };
    }
    const b = c.benfeitoriaAVenda;
    const vendido = !b || !!b.vendida;
    const nome = b ? BENFEITORIAS[b.id].nome : 'Estância completa';
    const preco = !b ? '' : b.vendida ? 'Comprada' : `${b.preco} pila`;
    const corPreco: string = vendido ? PALETA.cinza : c.pila >= b!.preco ? PALETA.coloradoEscuro : PALETA.cinza;
    return { rotulo: 'Benfeitoria', nome, preco, corPreco, vendido };
  }

  /** Cartão da mala de mascate ou da benfeitoria, deitada: ícone, nome e preço; tocar abre os detalhes. */
  private desenharCartao(add: Somar, tipo: 'mala' | 'benfeitoria', x: number, y: number, larg: number, alt: number, i = -1) {
    const d = this.dadosDoCartao(tipo, i);
    const g = add(this.add.graphics());
    const tam = 68;
    placa(g, d.vendido ? CORES.apagado : CORES.papel, x, y, larg, alt, 5);
    add(tipo === 'mala' ? this.iconeMala(x + 52, y + alt / 2 + 4, tam) : this.iconeBenfeitoria(x + 52, y + alt / 2 + 4, tam));
    const tx = x + 100;
    add(texto(this, tx, y + 16, d.rotulo, 18, PALETA.cinza).setOrigin(0, 0));
    add(texto(this, tx, y + 44, d.nome, 20, PALETA.tinta, { fontStyle: 'bold', wordWrap: { width: larg - 108 } }).setOrigin(0, 0));
    if (d.preco) add(texto(this, tx, y + alt - 18, d.preco, 18, d.corPreco, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    this.zonaDoCartao(add, tipo, x, y, larg, alt, i);
  }

  private zonaDoCartao(add: Somar, tipo: 'mala' | 'benfeitoria', x: number, y: number, larg: number, alt: number, i: number) {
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
    const desc = texto(this, LARGURA / 2, 0, def ? def.descricao : 'Você já tem todas as benfeitorias.', 25, PALETA.tinta, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0);
    const minhas = c.benfeitorias.map((id) => BENFEITORIAS[id].nome).join(', ');
    const nota = texto(this, LARGURA / 2, 0, minhas ? `Suas benfeitorias: ${minhas}.` : 'Benfeitorias valem até o fim da corrida. Uma por visita ao Bolicho.', LETRA_MIN, PALETA.cinza, {
      align: 'center',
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
    cont.add(cabecalho(this, LARGURA / 2, topo + 150, def ? def.nome : 'Estância completa', 34, PALETA.tinta));
    if (def) {
      cont.add(texto(this, LARGURA / 2, topo + 192, def.requer ? `Benfeitoria · melhora ${BENFEITORIAS[def.requer].nome}` : 'Benfeitoria · para sempre', 22, PALETA.cinza));
    }
    cont.add(desc.setY(topo + 226));
    cont.add(nota.setY(topo + yNota));
    if (b) {
      const pode = c.podeComprarBenfeitoria();
      const rotulo = b.vendida ? 'Comprada' : c.pila < b.preco ? `Falta pila (${b.preco})` : `Comprar · ${b.preco}`;
      cont.add(
        criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, TOQUE_MIN, rotulo, pode ? CORES.principal : CORES.apagado, () => {
          if (!c.podeComprarBenfeitoria()) return;
          c.comprarBenfeitoria();
          tocar('compra');
          fechar();
        }),
      );
    }
    cont.add(criarBotao(this, b ? LARGURA / 2 + 140 : LARGURA / 2, topo + yBotoes, 250, TOQUE_MIN, 'Fechar', CORES.neutro, fechar));
  }

  private mostrarCauso(i: number) {
    const c = this.corrida;
    const id = c.causos[i];
    if (!id || this.painel) return;
    const def = CAUSOS[id];
    const desc = texto(this, LARGURA / 2, 0, def.descricao, 25, PALETA.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const onde = texto(this, LARGURA / 2, 0, ondeUsarCauso(def), LETRA_MIN, PALETA.cinza, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const yOnde = 194 + desc.height + 18;
    const yBotoes = Math.max(400, yOnde + onde.height + 60);
    const { cont, topo } = abrirPainel(this, yBotoes + 170);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(criarFichaCauso(this, LARGURA / 2, topo + 70, 70, def.nome));
    cont.add(texto(this, LARGURA / 2, topo + 150, def.nome, 34, PALETA.tinta, { fontStyle: 'bold' }));
    cont.add(desc.setY(topo + 194));
    cont.add(onde.setY(topo + yOnde));
    const pode = def.uso === 'livre' && c.podeUsarCauso(i);
    const rotulo = def.uso !== 'livre' ? 'Só na mesa' : pode ? 'Usar' : 'Agora não dá';
    cont.add(
      criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, TOQUE_MIN, rotulo, pode ? CORES.principal : CORES.apagado, () => {
        if (!pode) return;
        const resultado = c.usarCauso(i);
        fechar();
        avisar(this, `${def.nome}: ${resultado}`);
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2 + 140, topo + yBotoes, 250, TOQUE_MIN, `Vender · ${precoVendaCauso(id)}`, CORES.neutro, () => {
        c.venderCauso(i);
        fechar();
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2, topo + yBotoes + 92, 220, TOQUE_MIN, 'Fechar', CORES.neutro, fechar));
  }

  private mostrarAmuleto(i: number) {
    const c = this.corrida;
    const a = c.amuletos[i];
    if (!a || this.painel || this.ocupado) return;
    const def = definicao(a.id);
    const desc = texto(this, LARGURA / 2, 0, descricaoAmuleto(def.descricao, a.acabamento), 24, PALETA.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const nota = texto(this, LARGURA / 2, 0, 'A ordem importa: os amuletos valem da esquerda para a direita.', LETRA_MIN, PALETA.cinza, { align: 'center', wordWrap: { width: 540 } }).setOrigin(0.5, 0);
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
    cont.add(cabecalho(this, LARGURA / 2, topo + 145, def.nome, 36, PALETA.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 182, rotuloAmuleto(def.raridade, a.acabamento), LETRA_MIN, PALETA.cinza));
    cont.add(desc.setY(topo + 212));
    cont.add(
      criarBotao(this, LARGURA / 2 - 160, topo + yBotoes, 140, TOQUE_MIN, 'Antes', CORES.neutro, () => {
        c.moverAmuleto(i, i - 1);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2, topo + yBotoes, 150, TOQUE_MIN, `Vender · ${c.precoVenda(i)}`, c.podeVender(i) ? CORES.colorado : CORES.apagado, () => {
        if (!c.podeVender(i)) {
          avisar(this, 'Esvazie as vagas extras antes de vender este amuleto.');
          return;
        }
        c.vender(i);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2 + 160, topo + yBotoes, 140, TOQUE_MIN, 'Depois', CORES.neutro, () => {
        c.moverAmuleto(i, i + 1);
        fechar();
      }),
    );
    cont.add(nota.setY(topo + yNota));
    cont.add(criarBotao(this, LARGURA / 2, topo + yFechar, 220, TOQUE_MIN, 'Fechar', CORES.neutro, fechar));
  }
}
