import type Phaser from 'phaser';
import { CORES } from './desenho';
import { abrirFormulario } from './formulario';
import { type ItemMenu, mostrarListaDeBotoes } from './menu';
import { avisar } from './paineis';
import { chaveDaConta, pedir } from './servidor';

/** "Reportar bug" e "Sugerir conteúdo": o recado vai para o servidor, e o dono do jogo lê de lá. */

const CORRIDAS = ['trucatro.corrida.v1', 'trucatro.versus.torre.v1', 'trucatro.dupla.v1', 'trucatro.trio.v1'];
const MAXIMO = 55_000;

/** O que ajuda a refazer um defeito: versão, aparelho, tela e as partidas salvas. Nada de conta nem nome. */
function contexto(cena: Phaser.Scene): string {
  const dados: Record<string, unknown> = {
    versao: __VERSAO__,
    cena: cena.scene.key,
    tela: `${innerWidth}x${innerHeight} @${devicePixelRatio}`,
    aparelho: navigator.userAgent,
    instalado: matchMedia('(display-mode: standalone)').matches,
  };
  for (const k of CORRIDAS) {
    try {
      const v = localStorage.getItem(k);
      if (v && JSON.stringify(dados).length + v.length * 1.3 < MAXIMO) dados[k] = v;
    } catch {
      // sem armazenamento, vai sem a corrida
    }
  }
  return JSON.stringify(dados);
}

/** O que a pessoa escreveu e não conseguiu mandar: volta ao abrir de novo. */
const rascunho = { bug: '', ideia: '' };

export function escreverRecado(cena: Phaser.Scene, tipo: 'bug' | 'ideia', aoFechar: () => void) {
  const bug = tipo === 'bug';
  let mandou = false;
  abrirFormulario(
    cena,
    {
      titulo: bug ? 'Reportar bug' : 'Sugerir conteúdo',
      aviso: bug ? 'Vão junto a versão do jogo, o tipo do aparelho e as partidas salvas nele, para dar para repetir o defeito.' : 'Amuleto, causo, chefe, modo de jogo: vale tudo.',
      campos: [
        { id: 'texto', rotulo: bug ? 'O que aconteceu? O que você esperava?' : 'Qual é a sua ideia?', maximo: 2000, grande: true, valor: rascunho[tipo] },
        { id: 'contato', rotulo: 'Quer resposta? Deixe um contato (opcional)', maximo: 120 },
      ],
      botao: 'Mandar',
    },
    async ({ texto = '', contato }) => {
      rascunho[tipo] = texto;
      if (texto.trim().length < 5) return 'Escreva um pouco mais.';
      try {
        await pedir('recado', { tipo, texto, contato, contexto: bug ? contexto(cena) : JSON.stringify({ versao: __VERSAO__ }), chave: chaveDaConta() });
      } catch (e) {
        return (e as Error).message;
      }
      rascunho[tipo] = '';
      mandou = true;
    },
    () => {
      aoFechar();
      if (mandou) avisar(cena, bug ? 'Recebido! Obrigado por avisar.' : 'Ideia anotada. Obrigado!');
    },
  );
}

/** Item do menu de dentro do jogo. */
export const itemReportarBug = (cena: Phaser.Scene, aoFechar: () => void): ItemMenu => ({ rotulo: 'Reportar bug', acao: () => escreverRecado(cena, 'bug', aoFechar) });

/** Painel da tela inicial, com os dois. */
export function mostrarRecados(cena: Phaser.Scene) {
  mostrarListaDeBotoes(
    cena,
    'Bugs e ideias',
    [
      { rotulo: 'Reportar bug', cor: CORES.principal, acao: () => escreverRecado(cena, 'bug', () => {}) },
      { rotulo: 'Sugerir conteúdo', cor: CORES.principal, acao: () => escreverRecado(cena, 'ideia', () => {}) },
      { rotulo: 'Voltar', acao: () => {} },
    ],
    'O jogo está em construção. O que você contar ajuda a deixá-lo melhor. Ele também avisa sozinho quando dá erro e conta quantas pessoas jogam, sem guardar quem são.',
  );
}
