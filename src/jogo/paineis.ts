import Phaser from 'phaser';
import {
  AMULETOS,
  BARALHOS,
  CAUSOS,
  type Carta,
  type Corrida,
  type EscolhaMala,
  IDS_BARALHOS,
  type IdBaralho,
  NAIPES,
  MARCAS,
  NOME_MALA,
  PRECO_TIRAR_CARTA,
  carta,
  estatisticasBaralho,
  forca,
  regrasEnvidoDosAmuletos,
  lastro,
  nomeCarta,
} from '../regras';
import { CORES, LARGURA, LETRA_MIN, PAISAGEM, TELA_A, TELA_L, TOQUE_MIN, abrirPainel, foiArrasto, criarBotao, criarCarta, criarFichaAmuleto, desenharQuadro, imagemDoItem, sigla, texto, cabecalho } from './desenho';
import { DESCRICAO_MARCA, NOME_BENZEDURA, NOME_MARCA, NOME_RARIDADE, RESUMO_BENZEDURA } from './textos';
import { mostrarListaDeBotoes } from './menu';
import { contorno, recorte } from './gravura';
import { PALETA } from './paleta';

/** Mensagem curta no meio da tela que some sozinha. */
export function avisar(cena: Phaser.Scene, msg: string, y = TELA_A / 2, duracao = 2200) {
  const t = texto(cena, 0, 0, msg, 30, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 580 } });
  const larg = Math.min(660, t.width + 56);
  const alt = t.height + 32;
  const g = cena.add.graphics();
  recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
  recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
  contorno(g, 4, CORES.tinta, -larg / 2, -alt / 2, larg, alt);
  const cont = cena.add.container(TELA_L / 2, y, [g, t]).setDepth(200).setScale(0.7);
  cena.tweens.add({ targets: cont, scale: 1, duration: 180, ease: 'Back.easeOut' });
  cena.tweens.add({ targets: cont, alpha: 0, delay: duracao, duration: 400, onComplete: () => cont.destroy() });
}

/** Ficha quadrada de causo. */
export function criarFichaCauso(cena: Phaser.Scene, x: number, y: number, lado: number, nome: string): Phaser.GameObjects.Container {
  const g = cena.add.graphics();
  const id = Object.entries(CAUSOS).find(([, d]) => d.nome === nome)?.[0];
  // Visagens: moldura colorada, para se destacarem dos causos comuns.
  const visagem = !!id && !!CAUSOS[id as keyof typeof CAUSOS].visagem;
  recorte(g, visagem ? CORES.colorado : CORES.tinta, -lado / 2, -lado / 2, lado, lado);
  recorte(g, CORES.papel, -lado * 0.42, -lado * 0.42, lado * 0.84, lado * 0.84);
  const img = id ? imagemDoItem(cena, `causo_${id}`, 0, 0, lado * 0.82) : null;
  const t = img ?? texto(cena, 0, 0, sigla(nome.replace(/^Causo d[oa] /, '')), Math.round(lado * 0.42), PALETA.tinta, { fontStyle: 'bold' });
  const cont = cena.add.container(x, y, [g, t]);
  cont.setSize(lado, lado);
  return cont;
}

/** Título e descrição de uma opção de mala. */
export function descreverEscolha(corrida: Corrida, e: EscolhaMala): { titulo: string; descricao: string } {
  switch (e.tipo) {
    case 'causo':
      return { titulo: CAUSOS[e.id].visagem ? `${CAUSOS[e.id].nome} (Visagem)` : CAUSOS[e.id].nome, descricao: CAUSOS[e.id].descricao };
    case 'benzedura':
      return {
        titulo: `Benzedura: ${NOME_BENZEDURA[e.alvo]}`,
        descricao: `Sobe para o nível ${(corrida.niveis[e.alvo] ?? 1) + corrida.passoBenzedura}. Por nível: ${RESUMO_BENZEDURA[e.alvo]}`,
      };
    case 'carta':
      return {
        titulo: `${nomeCarta(e.carta)}${e.carta.marca ? ` · ${NOME_MARCA[e.carta.marca]}` : ''}`,
        descricao: `Entra no seu baralho. ${e.carta.marca ? DESCRICAO_MARCA[e.carta.marca] : ''}`,
      };
    case 'amuleto': {
      const d = AMULETOS[e.id];
      return { titulo: `${d.nome} (${NOME_RARIDADE[d.raridade]})`, descricao: d.descricao };
    }
  }
}

/** Três cartas que mostram a cara de cada baralho de saída. */
const LEQUE_DO_BARALHO: Record<IdBaralho, readonly [Carta, Carta, Carta]> = {
  normal: [carta(1, 'espadas'), carta(7, 'ouros'), carta(1, 'paus')],
  florido: [carta(5, 'copas'), carta(6, 'copas'), carta(7, 'copas')],
  miudo: [carta(4, 'ouros'), carta(5, 'espadas'), carta(6, 'paus')],
};

/**
 * Escolha do baralho de saída, antes de começar a corrida. Em pé, um baralho embaixo do outro;
 * deitada, os três lado a lado. `aviso` aparece embaixo do título; `trancados` diz como abrir os que faltam.
 */
export function mostrarEscolhaDoBaralho(cena: Phaser.Scene, aviso: string, aoEscolher: (id: IdBaralho) => void, aoVoltar: () => void = () => {}, trancados: Partial<Record<IdBaralho, string>> = {}) {
  const deitada = PAISAGEM;
  const { cont, topo, esquerda } = deitada ? abrirPainel(cena, 684, 1200) : abrirPainel(cena, 1200, LARGURA - 24);
  const meio = LARGURA / 2;
  cont.add(cabecalho(cena, meio, topo + (deitada ? 42 : 54), 'Escolha o baralho', deitada ? 36 : 42, PALETA.tinta));
  if (aviso) cont.add(texto(cena, meio, topo + (deitada ? 76 : 98), aviso, LETRA_MIN, PALETA.cinza));
  const larg = deitada ? 368 : 648;
  const alt = deitada ? 488 : 306;
  IDS_BARALHOS.forEach((id, i) => {
    const d = BARALHOS[id];
    const x = esquerda + (deitada ? 36 + i * (larg + 12) : 24);
    const y = topo + (deitada ? 98 : 128 + i * (alt + 14));
    const g = cena.add.graphics();
    desenharQuadro(g, x, y, larg, alt);
    cont.add(g);
    // Leque: em cima do texto (deitada) ou à esquerda dele (em pé).
    const lx = deitada ? x + larg / 2 : x + 106;
    const ly = deitada ? y + 76 : y + 108;
    LEQUE_DO_BARALHO[id].forEach((c, k) => {
      cont.add(criarCarta(cena, c, lx + (k - 1) * 44, ly + Math.abs(k - 1) * 6, deitada ? 72 : 82).setAngle((k - 1) * 12));
    });
    const tx = deitada ? x + 20 : x + 214;
    const tl = deitada ? larg - 40 : larg - 234;
    let ty = deitada ? y + 146 : y + 18;
    const linha = (conteudo: string, tamanho: number, cor: string, negrito = false, recuo = 0) => {
      const t = texto(cena, tx + recuo, ty, conteudo, tamanho, cor, { fontStyle: negrito ? 'bold' : 'normal', wordWrap: { width: tl - recuo } }).setOrigin(0, 0);
      cont.add(t);
      ty += t.height + 6;
      return t;
    };
    linha(d.nome, 26, PALETA.tinta, true);
    linha(d.descricao, deitada ? 19 : LETRA_MIN, PALETA.tinta);
    for (const a of d.amuletos ?? []) {
      const def = AMULETOS[a.id];
      const t = linha(`${def.nome}: ${def.descricao[0]!.toLowerCase()}${def.descricao.slice(1)}`, deitada ? 18 : LETRA_MIN, PALETA.cinza, false, 50);
      cont.add(criarFichaAmuleto(cena, tx + 20, t.y + t.height / 2, 20, def.nome, def.raridade));
    }
    const e = estatisticasBaralho(d.cartas(), regrasEnvidoDosAmuletos(d.amuletos ?? []));
    const flor = `Flor em ${Math.round(e.chanceFlor * 100)}% das mãos · ${e.manilhas} manilhas`;
    cont.add(texto(cena, deitada ? x + larg / 2 : lx, y + alt - (deitada ? 92 : 78), deitada ? flor : flor.replace(' · ', '\n').replace(' das mãos', '\ndas mãos'), deitada ? 18 : LETRA_MIN, PALETA.cinza, { align: 'center' }));
    const comoAbrir = trancados[id];
    if (comoAbrir) {
      cont.add(texto(cena, deitada ? x + larg / 2 : tx + tl / 2, y + alt - 42, comoAbrir, 20, PALETA.coloradoEscuro, { fontStyle: 'bold', align: 'center', wordWrap: { width: tl } }));
      return;
    }
    cont.add(
      criarBotao(
        cena, deitada ? x + larg / 2 : tx + tl / 2, y + alt - (deitada ? 46 : 62), deitada ? larg - 60 : tl, deitada ? 60 : TOQUE_MIN, 'Jogar com este', CORES.principal,
        () => {
          cont.destroy();
          aoEscolher(id);
        },
        [String(i + 1)],
      ),
    );
  });
  cont.add(criarBotao(cena, meio, topo + (deitada ? 634 : 1138), 240, deitada ? 60 : TOQUE_MIN, 'Voltar', CORES.neutro, () => (cont.destroy(), aoVoltar())));
}

/** Painel da mala de mascate aberta: escolha 1 de 3, ou nenhuma. */
export function mostrarMala(cena: Phaser.Scene, corrida: Corrida, aoFechar: () => void) {
  const mala = corrida.malaAberta;
  if (!mala) return aoFechar();
  // Levando carta nova, dá para conferir antes o baralho que se tem: uma linha a mais no pé.
  const temCarta = mala.opcoes.some((e) => e.tipo === 'carta');
  const { cont, topo } = abrirPainel(cena, temCarta ? 1166 : 1080);
  const fechar = () => {
    cont.destroy();
    aoFechar();
  };
  cont.add(cabecalho(cena, LARGURA / 2, topo + 60, mala.titulo ?? NOME_MALA[mala.mala], 42, PALETA.tinta));
  cont.add(texto(cena, LARGURA / 2, topo + 108, mala.trocas !== undefined ? `Escolha uma carta para levar. Você tem ${corrida.pila} pila.` : 'Escolha uma coisa para levar.', 24, PALETA.cinza));
  mala.opcoes.forEach((e, i) => {
    const y = topo + 150 + i * 270;
    const g = cena.add.graphics();
    desenharQuadro(g, 60, y, LARGURA - 120, 260);
    cont.add(g);
    const ix = 140;
    const iy = y + 110;
    if (e.tipo === 'carta') cont.add(criarCarta(cena, e.carta, ix, iy, 110));
    else if (e.tipo === 'amuleto') cont.add(criarFichaAmuleto(cena, ix, iy, 48, AMULETOS[e.id].nome, AMULETOS[e.id].raridade));
    else if (e.tipo === 'causo') cont.add(criarFichaCauso(cena, ix, iy, 92, CAUSOS[e.id].nome));
    else cont.add(imagemDoItem(cena, 'benzedura', ix, iy, 100) ?? cena.add.star(ix, iy, 5, 22, 48, CORES.apoio));
    const { titulo, descricao } = descreverEscolha(corrida, e);
    cont.add(texto(cena, 230, y + 28, titulo, 26, PALETA.tinta, { fontStyle: 'bold', wordWrap: { width: 400 } }).setOrigin(0, 0));
    cont.add(texto(cena, 230, y + 66, descricao, LETRA_MIN, PALETA.tinta, { wordWrap: { width: 400 } }).setOrigin(0, 0));
    const pode = corrida.podeEscolherDaMala(i);
    const rotulo = pode ? 'Levar' : e.tipo === 'causo' ? `Sem vaga (${corrida.maxCausos} causos)` : 'Sem vaga';
    cont.add(
      criarBotao(cena, 430, y + 200, 300, TOQUE_MIN, rotulo, pode ? CORES.principal : CORES.apagado, () => {
        if (!corrida.podeEscolherDaMala(i)) return;
        corrida.escolherDaMala(i);
        fechar();
      }),
    );
  });
  if (temCarta) {
    cont.add(
      criarBotao(cena, LARGURA / 2, topo + 996, 560, TOQUE_MIN, `Ver baralho (${corrida.baralho.length})`, CORES.neutro, () => {
        // Um painel de cada vez: deitada, os dois rolariam juntos.
        cont.destroy();
        mostrarBaralho(cena, corrida, null, () => mostrarMala(cena, corrida, aoFechar));
      }),
    );
  }
  const yPe = topo + (temCarta ? 1096 : 1000);
  const preco = corrida.precoTrocaPremio;
  if (preco !== null) {
    // Prêmio do Patrão: dá para trocar as 3 cartas, de graça na primeira vez e 1 pila a mais a cada troca.
    cont.add(
      criarBotao(cena, LARGURA / 2 - 145, yPe, 270, TOQUE_MIN, preco === 0 ? 'Trocar (grátis)' : `Trocar (${preco} pila)`, corrida.podeTrocarPremio() ? CORES.apoio : CORES.apagado, () => {
        if (!corrida.podeTrocarPremio()) return;
        corrida.trocarPremio();
        cont.destroy();
        mostrarMala(cena, corrida, aoFechar);
      }),
    );
  }
  cont.add(
    criarBotao(cena, preco !== null ? LARGURA / 2 + 145 : LARGURA / 2, yPe, preco !== null ? 270 : 320, TOQUE_MIN, 'Não levar nada', CORES.neutro, () => {
      corrida.escolherDaMala();
      fechar();
    }),
  );
}

export interface SelecaoBaralho {
  titulo: string;
  minimo: number;
  maximo: number;
  /** Texto do botão de confirmar. */
  confirmar: string;
  aoConfirmar: (indices: number[]) => void;
}

/** Ordem de exibição do baralho: por naipe e, dentro do naipe, da mais forte para a mais fraca. */
function ordemDoBaralho(baralho: readonly Carta[]): number[] {
  return baralho
    .map((_, i) => i)
    .sort((a, b) => {
      const ca = baralho[a]!;
      const cb = baralho[b]!;
      return NAIPES.indexOf(ca.naipe) - NAIPES.indexOf(cb.naipe) || forca(cb) - forca(ca);
    });
}

/**
 * Mostra o baralho do jogador. Com `selecao`, deixa escolher cartas (a ordem dos toques
 * importa: a Lavadeira usa o naipe da primeira).
 */
export function mostrarBaralho(
  cena: Phaser.Scene,
  corrida: Corrida,
  selecao: SelecaoBaralho | null,
  aoFechar: () => void,
  /** No Bolicho: tocar numa carta abre os serviços (tirar a carta, gravar marca). `aoMudar` salva. */
  servicos?: { aoMudar: () => void },
) {
  const { cont, topo } = abrirPainel(cena, 1230, LARGURA - 24);
  const escolhidas: number[] = [];
  const grade = cena.add.container(0, 0);
  cont.add(grade);
  const baralho = corrida.baralho;
  let ordem = ordemDoBaralho(baralho);
  /** Carta escolhida para um serviço. */
  let alvo: number | null = null;
  const colunas = baralho.length > 48 ? 9 : 8;
  const passoX = colunas === 9 ? 72 : 80;
  const larg = colunas === 9 ? 62 : 68;
  const linhas = Math.ceil(baralho.length / colunas);
  const passoY = Math.min(larg * 1.45 + 8, 820 / linhas);
  const escala = Math.min(1, (passoY - 6) / (larg * 1.45));
  const fechar = () => {
    cont.destroy();
    aoFechar();
  };

  const titulo = texto(cena, LARGURA / 2, topo + 40, selecao ? selecao.titulo : `Seu baralho · ${baralho.length} cartas`, selecao ? 26 : 32, PALETA.tinta, {
    fontStyle: 'bold',
    align: 'center',
    wordWrap: { width: 640 },
  });
  cont.add(titulo);
  // O que esperar de uma mão: chance de flor, envido médio e manilhas.
  const resumo = texto(cena, LARGURA / 2, topo + 80, '', LETRA_MIN, PALETA.cinza, { align: 'center', wordWrap: { width: 660 } });
  if (!selecao) cont.add(resumo);
  const atualizarResumo = () => {
    const e = estatisticasBaralho(baralho, regrasEnvidoDosAmuletos(corrida.amuletos));
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    titulo.setText(`Seu baralho · ${baralho.length} cartas`);
    resumo.setText(
      `Flor ${pct(e.chanceFlor)}  ·  envido médio ${e.mediaEnvido.toFixed(1).replace('.', ',')}  ·  ${e.manilhas} manilhas (${pct(e.chanceManilha)} das mãos)`,
    );
  };
  if (!selecao) atualizarResumo();
  const dicaInicial = servicos
    ? `Toque numa carta: tirar custa ${corrida.precoTirarCarta} pila (volta a ${PRECO_TIRAR_CARTA} ao vencer o Patrão) e gravar uma marca custa ${corrida.precoFerraria}.`
    : 'Toque numa carta com marca para ver o que ela faz.';
  const info = texto(cena, LARGURA / 2, topo + 1050, dicaInicial, LETRA_MIN, PALETA.cinza, {
    align: 'center',
    wordWrap: { width: 640 },
  });
  cont.add(info);

  const botoes = cena.add.container(0, 0);
  cont.add(botoes);

  const desenhar = () => {
    grade.removeAll(true);
    botoes.removeAll(true);
    ordem.forEach((k, pos) => {
      const c = baralho[k]!;
      const x = LARGURA / 2 + ((pos % colunas) - (colunas - 1) / 2) * passoX;
      const y = topo + 110 + larg * 0.72 * escala + Math.floor(pos / colunas) * passoY;
      const carta = criarCarta(cena, c, x, y, larg).setScale(escala);
      grade.add(carta);
      const n = escolhidas.indexOf(k);
      if (alvo === k) {
        const g = cena.add.graphics();
        contorno(g, 6, CORES.colorado, x - (larg * escala) / 2 - 3, y - (larg * 1.45 * escala) / 2 - 3, larg * escala + 6, larg * 1.45 * escala + 6);
        grade.add(g);
      }
      if (n >= 0) {
        const g = cena.add.graphics();
        contorno(g, 6, CORES.colorado, x - (larg * escala) / 2 - 3, y - (larg * 1.45 * escala) / 2 - 3, larg * escala + 6, larg * 1.45 * escala + 6);
        g.fillStyle(CORES.principal).fillCircle(x, y, 18);
        grade.add(g);
        grade.add(texto(cena, x, y, String(n + 1), 22, PALETA.papel, { fontStyle: 'bold' }));
      }
      carta.setInteractive({ useHandCursor: true });
      carta.on('pointerup', () => {
        if (foiArrasto()) return;
        if (c.marca) info.setText(`${nomeCarta(c)} · ${NOME_MARCA[c.marca]}: ${DESCRICAO_MARCA[c.marca]}`);
        else if (servicos) info.setText(nomeCarta(c));
        if (servicos && !selecao) {
          alvo = alvo === k ? null : k;
          if (alvo === null) info.setText(dicaInicial);
          desenhar();
          return;
        }
        if (!selecao) return;
        const i = escolhidas.indexOf(k);
        if (i >= 0) escolhidas.splice(i, 1);
        else if (escolhidas.length < selecao.maximo) escolhidas.push(k);
        desenhar();
      });
    });
    const yb = topo + 1150;
    if (selecao) {
      const pronto = escolhidas.length >= selecao.minimo;
      botoes.add(
        criarBotao(cena, LARGURA / 2 - 150, yb, 270, TOQUE_MIN, `${selecao.confirmar} (${escolhidas.length})`, pronto ? CORES.principal : CORES.apagado, () => {
          if (escolhidas.length < selecao.minimo) return;
          cont.destroy();
          selecao.aoConfirmar([...escolhidas]);
        }),
      );
      botoes.add(criarBotao(cena, LARGURA / 2 + 150, yb, 270, TOQUE_MIN, 'Cancelar', CORES.neutro, fechar));
    } else if (servicos && alvo !== null) {
      const k = alvo;
      const podeTirar = corrida.podeTirarCarta(k);
      botoes.add(
        criarBotao(cena, LARGURA / 2 - 220, yb, 200, TOQUE_MIN, `Tirar · ${corrida.precoTirarCarta}`, podeTirar ? CORES.colorado : CORES.apagado, () => {
          if (!podeTirar) {
            info.setText(corrida.baralho.length <= 20 ? 'O baralho não pode ficar com menos de 20 cartas.' : 'Pila insuficiente.');
            return;
          }
          corrida.tirarCarta(k);
          alvo = null;
          ordem = ordemDoBaralho(baralho);
          servicos.aoMudar();
          atualizarResumo();
          info.setText(`Carta tirada. A próxima custa ${corrida.precoTirarCarta} pila.`);
          desenhar();
        }),
      );
      const podeMarcar = corrida.pila >= corrida.precoFerraria;
      botoes.add(
        criarBotao(cena, LARGURA / 2, yb, 200, TOQUE_MIN, `Marca · ${corrida.precoFerraria}`, podeMarcar ? CORES.apoio : CORES.apagado, () => {
          if (!podeMarcar) {
            info.setText('Pila insuficiente.');
            return;
          }
          const c = baralho[k]!;
          mostrarListaDeBotoes(
            cena,
            'Ferraria',
            [
              ...MARCAS.filter((m) => m !== c.marca).map((m) => ({
                rotulo: `${NOME_MARCA[m]}`,
                acao: () => {
                  corrida.gravarMarca(k, m);
                  servicos.aoMudar();
                  info.setText(`${nomeCarta(baralho[k]!)} · ${NOME_MARCA[m]}: ${DESCRICAO_MARCA[m]}`);
                  desenhar();
                },
              })),
              { rotulo: 'Cancelar', discreto: true, acao: () => {} },
            ],
            `Escolha a marca para ${nomeCarta(c)}${c.marca ? ` (troca a ${NOME_MARCA[c.marca]})` : ''}. As marcas estão explicadas no "Como jogar".`,
          );
        }),
      );
      botoes.add(criarBotao(cena, LARGURA / 2 + 220, yb, 200, TOQUE_MIN, 'Fechar', CORES.neutro, fechar));
    } else {
      botoes.add(criarBotao(cena, LARGURA / 2, yb, 280, TOQUE_MIN, 'Fechar', CORES.neutro, fechar));
    }
  };
  desenhar();
}

const NOME_NIVEL: Record<number, string> = {
  14: 'Espadão',
  13: 'Pauzão',
  12: '7 de espadas',
  11: '7 de ouros',
  10: 'os 3',
  9: 'os 2',
  8: 'ás de copas e de ouros',
  7: 'os reis',
  6: 'os cavalos',
  5: 'as sotas',
  4: '7 de copas e de paus',
  3: 'os 6',
  2: 'os 5',
  1: 'os 4',
};

/**
 * Tabela de consulta: todas as cartas em ordem de força, da mais forte para a mais fraca.
 * As cartas de `destaque` (a sua mão) ganham borda colorada. `notas` explica regras da mesa que mudam a ordem.
 * `trucoNormal` é a lista do versus e das aulas de truco: a colocação de cada carta no lugar da força, e sem Lastro.
 */
export function mostrarOrdemDasCartas(cena: Phaser.Scene, destaque: readonly Carta[], notas: string[], aoFechar: () => void, trucoNormal = false) {
  const { cont, topo } = abrirPainel(cena, 1270, LARGURA - 24);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 40, 'Lista de cartas', 36, PALETA.tinta));
  cont.add(texto(cena, LARGURA / 2, topo + 80, `Da mais forte (em cima) para a mais fraca${trucoNormal ? '' : '\nNúmero à direita = lastro'}`, LETRA_MIN, PALETA.cinza, { align: 'center', lineSpacing: -6 }));
  const porNivel = new Map<number, Carta[]>();
  for (const naipe of NAIPES) {
    for (const numero of [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const) {
      const c = { numero, naipe };
      const f = forca(c);
      porNivel.set(f, [...(porNivel.get(f) ?? []), c]);
    }
  }
  const linhaAlt = 69;
  for (let f = 14; f >= 1; f--) {
    const y = topo + 142 + (14 - f) * linhaAlt;
    const cartas = porNivel.get(f)!;
    const g = cena.add.graphics();
    if (f % 2 === 0) g.fillStyle(CORES.papelSombra).fillRect(30, y - linhaAlt / 2, LARGURA - 60, linhaAlt);
    cont.add(g);
    cont.add(texto(cena, 62, y, trucoNormal ? `${15 - f}º` : String(f), 30, PALETA.tinta, { fontStyle: 'bold' }));
    cartas.forEach((c, i) => {
      const x = 130 + i * 52;
      const carta = criarCarta(cena, c, x, y, 43);
      cont.add(carta);
      if (destaque.some((d) => d.numero === c.numero && d.naipe === c.naipe)) {
        const b = cena.add.graphics();
        contorno(b, 4, CORES.principal, x - 25, y - 34, 50, 68);
        cont.add(b);
      }
    });
    cont.add(texto(cena, 350, y, NOME_NIVEL[f]!, 23, PALETA.tinta, { fontStyle: f >= 11 ? 'bold' : 'normal' }).setOrigin(0, 0.5));
    if (f >= 11) cont.add(texto(cena, LARGURA - (trucoNormal ? 50 : 110), y, 'manilha', LETRA_MIN, PALETA.tinta).setOrigin(1, 0.5));
    if (!trucoNormal) cont.add(texto(cena, LARGURA - 60, y, String(lastro(cartas[0]!)), 22, PALETA.cinza).setOrigin(1, 0.5));
  }
  const rodape = [destaque.length ? 'Borda vermelha: cartas na sua mão.' : '', 'Mesma força = parda (empate).', ...notas].filter(Boolean).join('  ');
  cont.add(texto(cena, LARGURA / 2, topo + 1128, rodape, LETRA_MIN, PALETA.coloradoEscuro, { align: 'center', wordWrap: { width: 640 } }));
  cont.add(
    criarBotao(cena, LARGURA / 2, topo + 1215, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => {
      cont.destroy();
      aoFechar();
    }),
  );
}
