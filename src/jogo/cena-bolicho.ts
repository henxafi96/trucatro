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
import { COR_RARIDADE, CORES, LARG_FUNDO, LARGURA, PAISAGEM, TELA_A, TELA_L, aoGirar, abrirPainel, criarBotao, criarFichaAmuleto, criarVagaAmuleto, encaixarRotulo, imagemDoItem, texto, cabecalho } from './desenho';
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
import { moeda, placa, recorte, tracejado } from './gravura';
import { PALETA } from './paleta';
import { itemReportarBug } from './recado';

const DESCRICAO_MALA = {
  causos: 'Abra e escolha 1 de 3 causos.',
  benzeduras: 'Abra e escolha 1 de 3 benzeduras.',
  cartas: 'Abra e escolha 1 de 3 cartas com marca para o seu baralho.',
  amuletos: 'Abra e escolha 1 de 3 amuletos.',
} as const;

export class CenaBolicho extends Phaser.Scene {
  protected corrida!: Corrida;
  protected camada!: Phaser.GameObjects.Container;
  protected painel: Phaser.GameObjects.Container | null = null;
  /** Um painel compartilhado (mala, baralho) está aberto. */
  protected ocupado = false;

  constructor(chave = 'bolicho') {
    super(chave);
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.painel = null;
    this.ocupado = false;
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
    const aviso = texto(this, PAISAGEM ? TELA_L - 30 : 336, PAISAGEM ? 70 : 38, '', PAISAGEM ? 16 : 18, PALETA.papel, { align: 'center' })
      .setOrigin(PAISAGEM ? 1 : 0.5, 0.5)
      .setDepth(20);
    const escrever = (s: SessaoDupla) => {
      const situacao = situacaoDoParceiro(s);
      // Deitada, tudo numa linha só, embaixo do menu. Em pé, no trio, uma linha para cada parceiro.
      const inteira = PAISAGEM || situacao.includes('\n');
      aviso.setScale(1).setWordWrapWidth(inteira ? null : 230).setText(PAISAGEM ? situacao.replace('\n', '  ·  ') : situacao);
      if (inteira) aviso.setScale(Math.min(1, (PAISAGEM ? 540 : 270) / aviso.width));
    };
    const sessao = acompanharDupla(this, () => escrever(sessao!));
    if (sessao) escrever(sessao);
  }

  /** Título de seção com a dica bem discreta à direita. */
  private secao(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, y: number, titulo: string, dica: string, x0 = 30, x1 = LARGURA - 30) {
    add(texto(this, x0, y, titulo, 22, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    if (dica) add(texto(this, x1, y, dica, 16, PALETA.tinta).setOrigin(1, 0.5));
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
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      this.camada.add(o);
      return o;
    };
    const c = this.corrida;
    const D = PAISAGEM;

    add(cabecalho(this, 30, 36, 'Bolicho', 44, PALETA.papel).setOrigin(0, 0.5));
    moeda(add(this.add.graphics()), TELA_L - 214, 38, 16);
    add(texto(this, TELA_L - 190, 38, String(c.pila), 32, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    add(
      criarBotao(this, TELA_L - 62, 38, 112, 54, 'Menu', CORES.neutro, () => {
        if (!this.ocupado && !this.painel) this.abrirMenu();
      }),
    );
    const prox = this.proximaMesa();
    // Se a próxima mesa é a do nêmesis, é dele que se avisa; senão, do chefe do pago.
    const nemesis = this.nemesisNaProxima();
    // Em pé, o aviso dele ocupa duas linhas: tudo sobe um pouco para não cair na borda do cabeçalho.
    add(texto(this, D ? 250 : 30, D ? 36 : nemesis ? 78 : 84, `Próxima mesa: ${prox.nome}  ·  pago ${prox.pago}  ·  meta ${prox.meta}`, 21, PALETA.cinzaClaro).setOrigin(0, 0.5));
    const chefe = nemesis ? { pago: c.pago, id: nemesis } : c.proximoChefe;
    if (chefe) {
      const def = CHEFES[chefe.id];
      add(
        // Deitada e com parceiros, o fim da linha é do que eles estão fazendo.
        texto(this, 30, D ? (c.emDupla ? 67 : 71) : nemesis ? 107 : 114, nemesis ? `Seu nêmesis. ${regraDoChefe(c, chefe.id)}` : `Chefe do pago ${chefe.pago}: ${def.nome}. ${regraDoChefe(c, chefe.id)}`, D && c.emDupla ? 15 : nemesis ? 16 : 18, PALETA.coloradoClaro, {
          wordWrap: { width: D && c.emDupla ? 640 : TELA_L - 60 },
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
    // Com a Vitrine de Feira são 8: quatro por fileira, para caber nas duas.
    const colunas = consumiveis.length > 6 ? 4 : 3;
    const largC = (largura - 12 * (colunas - 1)) / colunas;
    consumiveis.forEach(({ item, i }, k) =>
      this.desenharFicha(add, item, i, x0 + (k % colunas) * (largC + 12), yC + 16 + Math.floor(k / colunas) * (altC + 12), largC, altC, colunas > 3 ? 14 : 16),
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

    // Três botões lado a lado; sem a tranca (aula, ou antes do último Patrão), dois.
    const tranca = this.comTranca && c.podeTrancar;
    const largB = tranca ? 212 : 320;
    const xB = tranca ? [136, 360, 584] : [190, 190, 530];
    const yB = D ? 650 : 812;
    add(
      criarBotao(this, xB[0]!, yB, largB, 64, tranca ? `Trocar (${c.custoTroca})` : `Trocar mercadoria (${c.custoTroca})`, c.pila >= c.custoTroca ? CORES.neutro : CORES.apagado, () => {
        if (this.ocupado || c.pila < c.custoTroca) return;
        c.trocarMercadoria();
        this.salvarERedesenhar();
      }),
    );
    if (tranca) {
      add(
        criarBotao(this, xB[1]!, yB, largB, 64, c.trancado ? 'Destrancar' : `Trancar (${PRECO_TRANCA})`, c.trancado ? CORES.apoio : CORES.neutro, () => {
          if (this.ocupado) return;
          c.alternarTranca();
          this.salvarERedesenhar();
          if (c.trancado) avisar(this, `Bolicho trancado: esta mercadoria volta na próxima visita. Os ${PRECO_TRANCA} pila saem do próximo acerto.`, undefined, 3200);
        }),
      );
    }
    add(
      criarBotao(this, xB[2]!, yB, largB, 64, `Ver baralho (${c.baralho.length})`, CORES.neutro, () => {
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
    this.secao(add, yCausos, `Causos  ${c.causos.length}/${nCausos}`, 'toque para usar ou vender', col.x0, col.x1);
    for (let i = 0; i < nCausos; i++) {
      const x = D ? col.x0 + largCauso / 2 + i * (largCauso + 20) : nCausos <= 2 ? 190 + i * 340 : col.x0 + largCauso / 2 + i * (largCauso + 20);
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
        add(criarVagaAmuleto(this, x, yAm + 55, rAm, CORES.tinta));
        continue;
      }
      const def = definicao(a.id);
      const ficha = add(criarFichaAmuleto(this, x, yAm + 55, rAm, def.nome, def.raridade, textoDoEstado(a), a.acabamento));
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
      const nome = add(texto(this, x, yAm + 97, def.nome, nAm > 5 ? 14 : 16, PALETA.tinta, { align: 'center', wordWrap: { width: Math.min(D ? 100 : 128, passoAm - 6) } }).setOrigin(0.5, 0));
      // Nome de uma palavra só não quebra: diminui a letra para não encostar no vizinho.
      encaixarRotulo(nome, Math.min(D ? 100 : 128, passoAm - 6), 44);
    }

    const niveis = Object.entries(c.niveis)
      .filter(([, n]) => (n ?? 1) > 1)
      .map(([k, n]) => `${NOME_BENZEDURA[k as keyof typeof NOME_BENZEDURA]} ${n}`)
      .join(' · ');
    const meioCol = (col.x0 + col.x1) / 2;
    if (niveis) add(texto(this, meioCol, D ? 598 : 1150, `Benzeduras: ${niveis}`, D ? 18 : 20, PALETA.tinta, { align: 'center', wordWrap: { width: col.x1 - col.x0 } }));

    add(
      criarBotao(this, meioCol, D ? 664 : 1220, D ? 400 : 440, D ? 72 : 80, 'Seguir viagem', CORES.principal, () => {
        if (this.ocupado) return;
        c.seguir();
        salvarCorrida(c);
        this.scene.start('caminho', { corrida: c });
      }),
    );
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
  private desenharFicha(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, item: ItemBolicho, i: number, x: number, y: number, larg: number, alt: number, fonte = 16) {
    const c = this.corrida;
    const info = this.infoDoItem(item);
    const g = add(this.add.graphics());
    placa(g, item.vendido ? CORES.apagado : CORES.papel, x, y, larg, alt, 5);
    // Tarja da raridade no alto da ficha.
    if (item.tipo === 'amuleto' && info.cor !== CORES.papel) g.fillStyle(info.cor).fillRect(x + 4, y + 4, larg - 8, 8);
    const cx = x + larg / 2;
    const tam = Math.min(56, alt * 0.4);
    add(this.iconeDoItem(item, cx, y + (item.tipo === 'amuleto' ? 16 : 10) + tam / 2, item.tipo === 'amuleto' && item.acabamento ? tam * 0.8 : tam));
    if (item.tipo === 'amuleto' && item.acabamento) {
      add(texto(this, cx, y + 24 + tam, NOME_ACABAMENTO[item.acabamento], 14, PALETA.coloradoEscuro, { fontStyle: 'bold' }));
    }
    const yNome = (item.tipo === 'amuleto' && item.acabamento ? 34 : item.tipo === 'amuleto' ? 24 : 16) + tam;
    const nome = add(texto(this, cx, y + yNome, info.curto, fonte, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 12 } }).setOrigin(0.5, 0));
    // O nome não pode descer até o preço, no pé da ficha.
    encaixarRotulo(nome, larg - 12, alt - yNome - 30);
    const semVaga =
      (item.tipo === 'amuleto' && item.acabamento !== 'assombrado' && !c.cabeAmuleto) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
    const preco = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : `${item.preco} pila`;
    const corPreco = item.vendido || semVaga ? PALETA.cinza : c.pila >= item.preco ? PALETA.coloradoEscuro : PALETA.cinza;
    add(texto(this, cx, y + alt - 16, preco, 16, corPreco, { fontStyle: 'bold' }));
    const zona = add(this.add.zone(cx, y + alt / 2, larg, alt).setInteractive({ useHandCursor: true }));
    zona.on('pointerup', () => {
      if (!this.ocupado && !this.painel) this.mostrarItem(i);
    });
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
    cont.add(texto(this, LARGURA / 2, topo + 195, info.subtitulo, 22, PALETA.cinza));
    cont.add(desc.setY(topo + 226));
    const semVaga =
      (item.tipo === 'amuleto' && item.acabamento !== 'assombrado' && !c.cabeAmuleto) || (item.tipo === 'causo' && c.causos.length >= c.maxCausos) || c.malaSemVaga(item);
    const pode = c.podeComprar(i);
    const rotulo = item.vendido ? 'Comprado' : semVaga ? 'Sem vaga' : c.pila < item.preco ? `Falta pila (${item.preco})` : `Comprar · ${item.preco}`;
    cont.add(
      criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, 76, rotulo, pode ? CORES.principal : CORES.apagado, () => {
        if (!c.podeComprar(i)) return;
        c.comprar(i);
        tocar('compra');
        fechar();
        if (item.tipo === 'mala') this.abrirMala();
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2 + 140, topo + yBotoes, 250, 76, 'Fechar', CORES.neutro, fechar));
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

  /** Cartão da mala de mascate ou da benfeitoria: ícone, nome e preço; tocar abre os detalhes. */
  private desenharCartao(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, tipo: 'mala' | 'benfeitoria', x: number, y: number, larg: number, alt: number, i = -1) {
    const c = this.corrida;
    const g = add(this.add.graphics());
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
      corPreco = vendido || semVaga ? PALETA.cinza : c.pila >= item.preco ? PALETA.coloradoEscuro : PALETA.cinza;
    } else {
      const b = c.benfeitoriaAVenda;
      vendido = !b || !!b.vendida;
      rotulo = 'Benfeitoria';
      nome = b ? BENFEITORIAS[b.id].nome : 'Estância completa';
      preco = !b ? '' : b.vendida ? 'Comprada' : `${b.preco} pila`;
      corPreco = vendido ? PALETA.cinza : c.pila >= b!.preco ? PALETA.coloradoEscuro : PALETA.cinza;
    }
    placa(g, vendido ? CORES.apagado : CORES.papel, x, y, larg, alt, 5);
    add(tipo === 'mala' ? this.iconeMala(x + 52, y + alt / 2 + 4, tam) : this.iconeBenfeitoria(x + 52, y + alt / 2 + 4, tam));
    const tx = x + 100;
    add(texto(this, tx, y + 18, rotulo, 15, PALETA.cinza).setOrigin(0, 0));
    add(texto(this, tx, y + 40, nome, 20, PALETA.tinta, { fontStyle: 'bold', wordWrap: { width: larg - 112 } }).setOrigin(0, 0));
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
    const desc = texto(this, LARGURA / 2, 0, def ? def.descricao : 'Você já tem todas as benfeitorias.', 25, PALETA.tinta, { align: 'center', wordWrap: { width: 580 } }).setOrigin(0.5, 0);
    const minhas = c.benfeitorias.map((id) => BENFEITORIAS[id].nome).join(', ');
    const nota = texto(this, LARGURA / 2, 0, minhas ? `Suas benfeitorias: ${minhas}.` : 'Benfeitorias valem até o fim da corrida. Uma por visita ao Bolicho.', 19, PALETA.cinza, {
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
        criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, 76, rotulo, pode ? CORES.principal : CORES.apagado, () => {
          if (!c.podeComprarBenfeitoria()) return;
          c.comprarBenfeitoria();
          tocar('compra');
          fechar();
        }),
      );
    }
    cont.add(criarBotao(this, b ? LARGURA / 2 + 140 : LARGURA / 2, topo + yBotoes, 250, 76, 'Fechar', CORES.neutro, fechar));
  }

  private mostrarCauso(i: number) {
    const c = this.corrida;
    const id = c.causos[i];
    if (!id || this.painel) return;
    const def = CAUSOS[id];
    const desc = texto(this, LARGURA / 2, 0, def.descricao, 25, PALETA.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const onde = texto(this, LARGURA / 2, 0, ondeUsarCauso(def), 20, PALETA.cinza, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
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
      criarBotao(this, LARGURA / 2 - 140, topo + yBotoes, 250, 76, rotulo, pode ? CORES.principal : CORES.apagado, () => {
        if (!pode) return;
        const resultado = c.usarCauso(i);
        fechar();
        avisar(this, `${def.nome}: ${resultado}`);
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2 + 140, topo + yBotoes, 250, 76, `Vender · ${precoVendaCauso(id)}`, CORES.neutro, () => {
        c.venderCauso(i);
        fechar();
      }),
    );
    cont.add(criarBotao(this, LARGURA / 2, topo + yBotoes + 92, 220, 70, 'Fechar', CORES.neutro, fechar));
  }

  private mostrarAmuleto(i: number) {
    const c = this.corrida;
    const a = c.amuletos[i];
    if (!a || this.painel || this.ocupado) return;
    const def = definicao(a.id);
    const desc = texto(this, LARGURA / 2, 0, descricaoAmuleto(def.descricao, a.acabamento), 24, PALETA.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const nota = texto(this, LARGURA / 2, 0, 'A ordem importa: os amuletos valem da esquerda para a direita.', 18, PALETA.cinza, { align: 'center', wordWrap: { width: 540 } }).setOrigin(0.5, 0);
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
    cont.add(texto(this, LARGURA / 2, topo + 182, rotuloAmuleto(def.raridade, a.acabamento), 20, PALETA.cinza));
    cont.add(desc.setY(topo + 212));
    cont.add(
      criarBotao(this, LARGURA / 2 - 160, topo + yBotoes, 140, 70, 'Antes', CORES.neutro, () => {
        c.moverAmuleto(i, i - 1);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2, topo + yBotoes, 150, 70, `Vender · ${c.precoVenda(i)}`, c.podeVender(i) ? CORES.colorado : CORES.apagado, () => {
        if (!c.podeVender(i)) {
          avisar(this, 'Esvazie as vagas extras antes de vender este amuleto.');
          return;
        }
        c.vender(i);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2 + 160, topo + yBotoes, 140, 70, 'Depois', CORES.neutro, () => {
        c.moverAmuleto(i, i + 1);
        fechar();
      }),
    );
    cont.add(nota.setY(topo + yNota));
    cont.add(criarBotao(this, LARGURA / 2, topo + yFechar, 220, 70, 'Fechar', CORES.neutro, fechar));
  }
}
