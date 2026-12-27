import Phaser from 'phaser';
import {
  AMULETOS, BARALHOS, GEADAS, IDS_BARALHOS, type IdBaralho, MAIOR_GEADA, type PassoDaTrilha, TRILHA, baralhosAbertos, geadaAberta, nomesDosAmuletos,
} from '../regras';
import { CORES, LARGURA, PAISAGEM, abrirPainel, cabecalho, criarBotao, criarFichaAmuleto, desenharQuadro, texto } from './desenho';
import { contorno, recorte } from './gravura';
import { mostrarEscolhaDoBaralho } from './paineis';
import { PALETA } from './paleta';
import { trilha } from './salvar-trilha';
import { NOME_RARIDADE } from './textos';

const minuscula = (s: string) => s[0]!.toLowerCase() + s.slice(1);

/** O que um passo abre, em uma linha. */
function oQueAbre(t: PassoDaTrilha): string {
  return [t.baralho && BARALHOS[t.baralho].nome, t.amuletos.length ? nomesDosAmuletos(t.amuletos) : '', t.geada && `Geada ${t.geada}`].filter(Boolean).join(', ');
}

/** Começo de uma corrida: escolhe o baralho e, com a Geada 1 aberta, a dificuldade. */
export function escolherSaida(cena: Phaser.Scene, aviso: string, aoEscolher: (baralho: IdBaralho, geada: number) => void) {
  const p = trilha();
  const abertos = baralhosAbertos(p);
  const trancados: Partial<Record<IdBaralho, string>> = {};
  for (const id of IDS_BARALHOS) if (!abertos.includes(id)) trancados[id] = `Para abrir: ${minuscula(TRILHA.find((t) => t.baralho === id)!.feito)}.`;
  mostrarEscolhaDoBaralho(
    cena, aviso,
    (id) => (geadaAberta(p) ? escolherGeada(cena, id, (g) => aoEscolher(id, g), () => escolherSaida(cena, aviso, aoEscolher)) : aoEscolher(id, 0)),
    () => {},
    trancados,
  );
}

/** As nove dificuldades: em pé, uma por linha; deitada, em três colunas. */
function escolherGeada(cena: Phaser.Scene, baralho: IdBaralho, aoEscolher: (geada: number) => void, aoVoltar: () => void) {
  const D = PAISAGEM;
  const p = trilha();
  const aberta = geadaAberta(p);
  const vencida = p.vencidas[baralho];
  const { cont, topo, esquerda } = D ? abrirPainel(cena, 684, 1200) : abrirPainel(cena, 1200, LARGURA - 24);
  const meio = LARGURA / 2;
  cont.add(cabecalho(cena, meio, topo + (D ? 42 : 54), 'Escolha a Geada', D ? 36 : 42, PALETA.tinta));
  const recorde = vencida === undefined ? 'ainda sem vitória' : vencida ? `já venceu a Geada ${vencida}` : 'já venceu sem Geada';
  cont.add(texto(cena, meio, topo + (D ? 80 : 100), `As regras se somam. ${BARALHOS[baralho].nome}: ${recorde}.`, D ? 20 : 22, PALETA.cinza));
  const larg = D ? 368 : 648;
  const alt = D ? 160 : 102;
  for (let g = 0; g <= MAIOR_GEADA; g++) {
    const x = esquerda + (D ? 36 + (g % 3) * (larg + 12) : 24);
    const y = topo + (D ? 106 + Math.floor(g / 3) * (alt + 10) : 130 + g * (alt + 6));
    const pode = g <= aberta;
    const quadro = cena.add.graphics();
    desenharQuadro(quadro, x, y, larg, alt);
    cont.add(quadro);
    const nome = g ? `Geada ${g}` : 'Sem Geada';
    const regra = !g ? 'O jogo como ele é.' : pode ? GEADAS[g - 1]! : `Vença ${g > 1 ? `a Geada ${g - 1}` : 'uma corrida'} para abrir.`;
    const [bx, by] = D ? [x + larg / 2, y + 44] : [x + 116, y + alt / 2];
    if (pode) {
      cont.add(
        criarBotao(cena, bx, by, D ? larg - 60 : 200, D ? 60 : 80, nome, g === aberta ? CORES.principal : CORES.neutro, () => {
          cont.destroy();
          aoEscolher(g);
        }, [String(g)]),
      );
    } else cont.add(texto(cena, bx, by, nome, 24, PALETA.cinza, { fontStyle: 'bold' }));
    const t = texto(cena, D ? x + larg / 2 : x + 236, D ? y + 84 : y + alt / 2, regra, D ? 19 : 22, pode ? PALETA.tinta : PALETA.cinza, {
      align: D ? 'center' : 'left',
      wordWrap: { width: D ? larg - 40 : larg - 256 },
    });
    cont.add(D ? t.setOrigin(0.5, 0) : t.setOrigin(0, 0.5));
  }
  cont.add(criarBotao(cena, meio, topo + (D ? 646 : 1144), 240, D ? 60 : 80, 'Voltar', CORES.neutro, () => (cont.destroy(), aoVoltar())));
}

/** Tela "A trilha": cada passo, o que ele abre e o que já foi cumprido. */
export function mostrarTrilha(cena: Phaser.Scene) {
  const p = trilha();
  const { cont, topo } = abrirPainel(cena, 1200, LARGURA - 24);
  const meio = LARGURA / 2;
  const feitos = TRILHA.filter((t) => p.passos.includes(t.id)).length;
  cont.add(cabecalho(cena, meio, topo + 50, 'A trilha', 42, PALETA.tinta));
  cont.add(texto(cena, meio, topo + 92, `${feitos} de ${TRILHA.length} passos${p.tudoAberto ? ' · tudo aberto nos Ajustes' : ''} · conta só a corrida sozinho`, 19, PALETA.cinza));
  let y = topo + 118;
  const g = cena.add.graphics();
  cont.add(g);
  for (const t of TRILHA) {
    const feito = p.passos.includes(t.id);
    const titulo = texto(cena, 92, y + 8, t.feito, 21, feito ? PALETA.cinza : PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0);
    const abre = texto(cena, 92, y + 35, oQueAbre(t), 17, PALETA.cinza, { wordWrap: { width: LARGURA - 140 } }).setOrigin(0, 0);
    cont.add([titulo, abre]);
    const alt = 35 + abre.height + 9;
    contorno(g, 3, CORES.tinta, 42, y + 14, 32, 32);
    if (feito) {
      recorte(g, CORES.colorado, 42, y + 14, 32, 32);
      g.lineStyle(5, CORES.papel).beginPath().moveTo(49, y + 30).lineTo(56, y + 38).lineTo(67, y + 22).strokePath();
    }
    y += alt;
    g.lineStyle(2, CORES.papelSombra).lineBetween(42, y, LARGURA - 42, y);
  }
  cont.add(criarBotao(cena, meio, topo + 1148, 240, 80, 'Fechar', CORES.neutro, () => cont.destroy()));
}

/** Painel do que a corrida acabou de abrir. */
export function mostrarAbertos(cena: Phaser.Scene, novos: readonly PassoDaTrilha[], aoFechar: () => void): Phaser.GameObjects.Container {
  const LINHA = 104;
  const alturaDe = (t: PassoDaTrilha) => 44 + (t.amuletos.length + (t.baralho ? 1 : 0) + (t.geada ? 1 : 0)) * LINHA;
  const alt = 250 + novos.reduce((s, t) => s + alturaDe(t), 0);
  const { cont, topo } = abrirPainel(cena, alt);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, 'Abriu na trilha!', 42, PALETA.tinta));
  let y = topo + 100;
  const linha = (titulo: string, descricao: string) => {
    cont.add(texto(cena, 170, y + 4, titulo, 23, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0));
    cont.add(texto(cena, 170, y + 34, descricao, 18, PALETA.tinta, { wordWrap: { width: LARGURA - 250 } }).setOrigin(0, 0));
    y += LINHA;
  };
  for (const t of novos) {
    cont.add(texto(cena, 80, y + 16, t.feito, 20, PALETA.coloradoEscuro, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    y += 44;
    const selo = (rotulo: string) => {
      const g = cena.add.graphics();
      recorte(g, CORES.colorado, 84, y + 8, 66, 66);
      cont.add([g, cabecalho(cena, 117, y + 41, rotulo, 34, PALETA.papel)]);
    };
    if (t.baralho) {
      selo(BARALHOS[t.baralho].nome.replace('Baralho ', '')[0]!);
      linha(BARALHOS[t.baralho].nome, BARALHOS[t.baralho].descricao);
    }
    for (const id of t.amuletos) {
      const d = AMULETOS[id];
      cont.add(criarFichaAmuleto(cena, 117, y + 42, 34, d.nome, d.raridade));
      linha(`${d.nome} (${NOME_RARIDADE[d.raridade]})`, d.descricao);
    }
    if (t.geada) {
      selo(String(t.geada));
      linha(`Geada ${t.geada}`, `Um jogo mais duro, para escolher na próxima corrida. ${GEADAS[t.geada - 1]}`);
    }
  }
  if (novos.some((t) => t.amuletos.length)) cont.add(texto(cena, LARGURA / 2, y + 20, 'Os amuletos começam a aparecer na próxima corrida.', 19, PALETA.cinza));
  cont.add(
    criarBotao(cena, LARGURA / 2, topo + alt - 62, 280, 76, 'Que beleza!', CORES.principal, () => {
      cont.destroy();
      aoFechar();
    }),
  );
  return cont;
}
