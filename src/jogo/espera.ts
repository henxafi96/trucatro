import type Phaser from 'phaser';
import type { CenaRapida } from './cena-rapida';
import { fecharFormulario } from './formulario';
import { escutar, naConta } from './servidor';

/** Aviso de "ainda estou aqui". O servidor esquece quem fica 45 s sem avisar. */
const VIVO_MS = 20_000;

/**
 * A espera por um adversário, na fila ou com a sala aberta para um amigo. Vive fora das cenas, para
 * dar para jogar contra a máquina enquanto isso; voltar à tela inicial encerra.
 */
export class Espera {
  readonly desde = Date.now();
  codigo: string | null = null;
  erro: string | null = null;
  private readonly calar: () => void;
  private readonly relogio: ReturnType<typeof setInterval>;
  private acabou = false;

  constructor(
    readonly tipo: 'fila' | 'sala',
    canal: string,
    private readonly aoMudar: () => void,
    private readonly aoAchar: (partida: string) => void,
  ) {
    this.calar = escutar(canal, (a) => a.t === 'partida' && this.achou(a.id), () => void this.avisar());
    this.relogio = setInterval(() => void this.avisar(), VIVO_MS);
    void this.avisar();
  }

  parar(): void {
    this.terminar();
    void naConta('sair_da_espera').catch(() => {});
  }

  private terminar() {
    this.acabou = true;
    this.calar();
    clearInterval(this.relogio);
    if (atual === this) atual = null;
  }

  private achou(partida: string) {
    if (this.acabou) return;
    this.terminar();
    this.aoAchar(partida);
  }

  private async avisar() {
    try {
      const r = await naConta<{ partida: string | null; codigo?: string }>(this.tipo === 'fila' ? 'fila' : 'abrir_sala');
      if (this.acabou) return;
      if (r.partida) return this.achou(r.partida);
      this.codigo = r.codigo ?? null;
      this.erro = null;
    } catch (e) {
      if (this.acabou) return;
      this.erro = (e as Error).message;
    }
    this.aoMudar();
  }
}

let atual: Espera | null = null;
export const esperaAtual = () => atual;

/**
 * Começa a esperar. Quando aparecer alguém, quem está na tela de espera vai direto para a partida;
 * quem está fazendo outra coisa (o jogo rápido) recebe o aviso por cima e escolhe.
 */
export function esperar(jogo: Phaser.Game, tipo: 'fila' | 'sala', canal: string, aoMudar: () => void): Espera {
  atual?.parar();
  atual = new Espera(tipo, canal, aoMudar, (partida) => chamar(jogo, partida, tipo));
  return atual;
}

function chamar(jogo: Phaser.Game, partida: string, origem: 'fila' | 'sala') {
  fecharFormulario();
  const cenas = jogo.scene.getScenes(true).filter((c) => !['carga', 'chamada'].includes(c.scene.key));
  // Entre uma tela e outra pode não haver nenhuma: espera um instante.
  if (!cenas[0]) return void setTimeout(() => chamar(jogo, partida, origem), 100);
  const rapida = cenas.find((c) => c.scene.key === 'rapida') as CenaRapida | undefined;
  if (rapida?.aguardando) {
    rapida.input.enabled = true;
    rapida.scene.start('rapida', { partida, origem });
    return;
  }
  for (const c of cenas) c.scene.pause();
  // O recado de uma recusa anterior ainda pode estar na tela: sem fechá-lo, o aviso não abriria.
  cenas[0].scene.stop('chamada');
  cenas[0].scene.launch('chamada', { partida, origem, pausadas: cenas.map((c) => c.scene.key) });
  cenas[0].scene.bringToTop('chamada');
}
