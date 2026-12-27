/**
 * Sons e vibração. Os arquivos ficam em `public/sons/` (feitos por `npm run sons`) e tocam pelo
 * Web Audio: no iPhone, o som só começa depois do primeiro toque na tela, e a chave do silencioso
 * cala o jogo. `vibrar` só existe no Android; o toque curto do iPhone fica em `toque-iphone.ts`.
 */
import type { Carta, Evento } from '../regras';
import { ehManilha } from '../regras';
import { config } from './configuracoes';

/** Quantas variações cada som tem. Na conta da Glória, elas vão subindo de nota. */
export const SONS = { toque: 1, dar: 3, carta: 3, manilha: 1, envido: 1, truco: 1, vale4: 1, quero: 1, naoquero: 1, vaza: 1, conta: 7, ponto: 4, fecho: 1, meta: 1, derrota: 1, compra: 1, chefe: 1, fogo: 1, fundo: 1 } as const;
export type NomeSom = keyof typeof SONS;
/** Segundos de cada volta do som de fundo (o arquivo tem uma sobra no fim, para a emenda). */
export const VOLTA_FUNDO = 16;
const VOLUME_FUNDO = 0.32;

/** Assombrações: cada uma fala com a sua voz, uma gravação com filtros (`scripts/sons/filtros.ts`). */
export const VOZES_ASSOMBRADAS = ['boitata', 'teiniagua', 'lobisomem', 'mula_sem_cabeca', 'noiva_da_serra', 'fantasma_tropeiro', 'baile_dos_enforcados', 'mae_dagua', 'porca_dos_sete_leitoes'] as const;
/** Todas as vozes (`npm run vozes`): as gravadas (1 a 4 de mulher, 5 de homem); a dos adversários homens, feita com filtro até chegar uma gravada; e as assombradas. */
export const VOZES = ['1', '2', '3', '4', '5', 'homem', ...VOZES_ASSOMBRADAS] as const;
export type Voz = (typeof VOZES)[number];
/** As duas vozes do jogador, que escolhe em Configurações. Ninguém mais fala com elas. */
export const VOZ_DO_JOGADOR = { feminina: '2', masculina: '5' } as const satisfies Record<string, Voz>;
export const GRITOS = ['truco', 'retruco', 'vale_quatro', 'quis', 'nao_quis', 'envido', 'real_envido', 'falta_envido', 'flor', 'contraflor', 'contraflor_resto', 'baralho'] as const;
export type NomeVoz = (typeof GRITOS)[number];
/** Cada voz tem uma gravação de cada grito, menos nestes casos. Sem nenhuma, toca só o som. */
const FORA_DA_CONTA: Partial<Record<`${Voz}-${NomeVoz}`, number>> = { '1-flor': 2, '1-baralho': 0, '4-baralho': 2 };
const quantas = (voz: Voz, grito: NomeVoz) => FORA_DA_CONTA[`${voz}-${grito}`] ?? 1;
/** Quem fala com voz gravada, pelo retrato: as mais velhas com a 1, as mais moças com a 3 e a 4. Os outros têm a voz de homem. */
const MULHERES: Record<string, Voz> = { benzedeira: '1', comadre: '1', lavadeira: '1', prenda: '3', professora: '3', campeira: '4', tropeira: '4' };
/** Com a voz por cima, a batida ou a gaita do canto recua. */
const VOLUME_SOB_A_VOZ = 0.45;

const arquivos = new Map<string, AudioBuffer>();
const vez = new Map<string, number>();
let ctx: AudioContext | null = null;
let saida: AudioNode;
let querFundo = false;
let fundo: { fonte: AudioBufferSourceNode; volume: GainNode } | null = null;

/** Baixa os sons e fica à espera do primeiro toque. Chamado uma vez, quando o jogo abre. */
export function prepararSom() {
  if (!('AudioContext' in window)) return;
  // Fora da captura de um toque, o navegador não deixa o som começar (nem voltar de uma ligação).
  for (const ev of ['pointerup', 'touchend', 'keydown']) window.addEventListener(ev, acordar, true);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
  });
}

/** Todos os arquivos, sem o `.mp3`: primeiro os sons, depois as vozes. */
export function arquivosDeSom(): string[] {
  const varios = (nome: string, n: number) => Array.from({ length: n }, (_, i) => `${nome}-${i}`);
  return [
    ...Object.entries(SONS).flatMap(([nome, n]) => varios(`sons/${nome}`, n)),
    ...VOZES.flatMap((voz) => GRITOS.flatMap((g) => varios(`vozes/${voz}-${g}`, quantas(voz, g)))),
  ];
}

/** Chamada depois que a arte chegou: os sons não disputam a internet com a abertura. */
export async function baixarSons() {
  if (!('AudioContext' in window)) return;
  const decodificador = new OfflineAudioContext(1, 1, 44100);
  const fila = arquivosDeSom();
  const buscar = async () => {
    for (let nome = fila.shift(); nome; nome = fila.shift()) {
      try {
        const r = await fetch(`${nome}.mp3`);
        if (r.ok) arquivos.set(nome, await decodificador.decodeAudioData(await r.arrayBuffer()));
      } catch {
        // sem este som, o jogo segue mudo neste momento
      }
    }
  };
  await Promise.all([buscar(), buscar(), buscar(), buscar()]);
  acertarFundo();
}

function acordar() {
  if (!config.sons) return;
  if (!ctx) {
    // Não interrompe a música que o jogador já estiver ouvindo no celular.
    const sessao = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (sessao) sessao.type = 'ambient';
    ctx = new AudioContext();
    // Segura os picos quando vários sons caem juntos.
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -8;
    limite.ratio.value = 8;
    limite.attack.value = 0.002;
    limite.release.value = 0.12;
    limite.connect(ctx.destination);
    saida = limite;
    acertarFundo();
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}

/** Toca um som, `atraso` milissegundos depois. Sem `qual`, as variações se revezam. */
export function tocar(nome: Exclude<NomeSom, 'fundo'>, { atraso = 0, qual, volume = 1 }: { atraso?: number; qual?: number; volume?: number } = {}) {
  soltarSom(`sons/${nome}`, SONS[nome], { atraso, qual, volume });
}

/** Solta uma das `n` variações de um arquivo. Devolve se tocou. */
function soltarSom(nome: string, n: number, { atraso = 0, qual, volume = 1 }: { atraso?: number; qual?: number; volume?: number }): boolean {
  if (!config.sons || ctx?.state !== 'running') return false;
  const i = qual ?? (vez.get(nome) ?? 0) % n;
  if (qual === undefined) vez.set(nome, i + 1);
  const som = arquivos.get(`${nome}-${i}`);
  if (!som) return false;
  const fonte = ctx.createBufferSource();
  fonte.buffer = som;
  if (volume === 1) fonte.connect(saida);
  else {
    const g = ctx.createGain();
    g.gain.value = volume;
    fonte.connect(g).connect(saida);
  }
  fonte.start(ctx.currentTime + atraso / 1000);
  return true;
}

/** A voz de um personagem, pelo retrato (`comadre` ou `retrato-comadre`). */
export function vozDoRetrato(retrato: string | null): Voz {
  const id = (retrato ?? '').replace('retrato-', '');
  return VOZES_ASSOMBRADAS.find((v) => v === id) ?? MULHERES[id] ?? 'homem';
}

/** O grito gravado por cima do som do canto. Com as vozes desligadas, só o som, cheio. */
function gritar(grito: NomeVoz, som: Exclude<NomeSom, 'fundo'>, voz: Voz) {
  const n = quantas(voz, grito);
  const falou = config.vozes && n > 0 && soltarSom(`vozes/${voz}-${grito}`, n, {});
  tocar(som, { volume: falou ? VOLUME_SOB_A_VOZ : 1 });
}

/** Amostra da voz escolhida em Configurações. */
export function ouvirMinhaVoz() {
  gritar('truco', 'truco', VOZ_DO_JOGADOR[config.minhaVoz]);
}

/** Liga o som de fundo enquanto a cena da mesa estiver aberta. */
export function fundoDaMesa(cena: { events: { once(ev: string, f: () => void): unknown } }) {
  querFundo = true;
  acertarFundo();
  cena.events.once('shutdown', () => {
    querFundo = false;
    acertarFundo();
  });
}

/** Deixa o fundo como as configurações e a tela pedem. */
export function acertarFundo() {
  if (!ctx) return;
  const som = arquivos.get('sons/fundo-0');
  const ligar = querFundo && config.sons && config.somDeFundo && !!som;
  if (ligar && !fundo) {
    const fonte = ctx.createBufferSource();
    const volume = ctx.createGain();
    fonte.buffer = som;
    fonte.loop = true;
    fonte.loopStart = 0.1;
    fonte.loopEnd = 0.1 + VOLTA_FUNDO;
    volume.gain.value = 0;
    volume.gain.setTargetAtTime(VOLUME_FUNDO, ctx.currentTime, 0.6);
    fonte.connect(volume).connect(saida);
    fonte.start();
    fundo = { fonte, volume };
  } else if (!ligar && fundo) {
    fundo.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    fundo.fonte.stop(ctx.currentTime + 1.2);
    fundo = null;
  }
}

/** O iPhone fica de fora mesmo que diga que vibra: lá, quem dá o toque é o `toque-iphone.ts`. */
export const podeVibrar = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !/iPhone|iPad/.test(navigator.userAgent) && navigator.maxTouchPoints > 0;

export function vibrar(padrao: number | number[]) {
  if (!config.vibrar || !podeVibrar()) return;
  try {
    navigator.vibrate(padrao);
  } catch {
    // aparelho que diz que vibra e não vibra: o jogo segue sem isso
  }
}

/** Som de cada canto: a família do envido e da flor usa a gaita; o vale quatro é o truco em dobro. */
export function somDoCanto(canto: Extract<Evento, { tipo: 'cantou' }>['canto']): 'envido' | 'truco' | 'vale4' {
  if (canto === 'vale_quatro') return 'vale4';
  return canto === 'truco' || canto === 'retruco' ? 'truco' : 'envido';
}

/** A carta leva um instante para chegar à mesa. */
const CHEGADA = 130;

/**
 * O som (e a vibração) do que acabou de acontecer na mão. `meu`: foi este jogador quem fez.
 * `retrato`: o de quem fez, quando não é este jogador; dá a voz do personagem.
 * Um erro aqui nunca pode parar a mesa: o lance já valeu e a tela ainda vai ser redesenhada.
 */
export function somDoEvento(e: Evento, meu: boolean, retrato: string | null = null) {
  try {
    tocarEvento(e, meu, meu ? VOZ_DO_JOGADOR[config.minhaVoz] : vozDoRetrato(retrato));
  } catch (erro) {
    console.error(erro);
  }
}

function tocarEvento(e: Evento, meu: boolean, voz: Voz) {
  switch (e.tipo) {
    case 'cantou': {
      const som = somDoCanto(e.canto);
      gritar(e.canto, som, voz);
      if (!meu) vibrar(som === 'envido' ? 40 : [60, 40, 120]);
      break;
    }
    case 'quis':
      gritar('quis', 'quero', voz);
      break;
    case 'nao_quis':
      gritar('nao_quis', 'naoquero', voz);
      break;
    case 'foi_ao_baralho':
      gritar('baralho', 'naoquero', voz);
      break;
    case 'jogou':
      somDaCarta(e.carta);
      if (meu) vibrar(12);
      break;
    case 'saci':
      somDaCarta(e.entra);
      break;
    case 'vaza':
      // Junto com a moldura que acende na carta que ganhou.
      if (meu) tocar('vaza', { atraso: 380 });
      break;
    default:
      break;
  }
}

function somDaCarta(c: Carta) {
  tocar(ehManilha(c) ? 'manilha' : 'carta', { atraso: CHEGADA });
}
