/**
 * A folga da barra do relógio no iPhone, com o jogo instalado na tela de início. O iOS 26 e o 27 às
 * vezes dizem que ela é zero (`safe-area-inset-top`) e mesmo assim cobrem o alto da página, e a
 * página ainda cresce logo depois de abrir, sem avisar. Aqui a folga que falta é deduzida.
 */
export interface MedidasDaTela {
  deitada: boolean;
  /** Altura da página inteira e do aparelho, em pontos. */
  pagina: number;
  aparelho: number;
  /** O que o sistema diz que está coberto em cima e embaixo. */
  topo: number;
  pe: number;
}

/** Barra do relógio dos iPhones com e sem recorte, quando nada diz o tamanho dela. */
const BARRA_COM_RECORTE = 59;
const BARRA_SEM_RECORTE = 20;

/** Folga que a tela precisa em cima. `barraVista` é a altura da barra já conhecida nesta sessão (0 se nenhuma). */
export function folgaDoTopo(m: MedidasDaTela, barraVista: number): number {
  if (m.deitada || m.topo > 0) return m.topo;
  // Página menor que o aparelho: ela já começa embaixo da barra.
  if (m.pagina < m.aparelho - 5) return 0;
  return barraVista || (m.pe > 0 ? BARRA_COM_RECORTE : BARRA_SEM_RECORTE);
}

/** A altura da barra, se estas medidas a mostram: o sistema disse, ou é o que falta à página para encher o aparelho. */
export function barraNasMedidas(m: MedidasDaTela): number {
  if (m.deitada) return 0;
  if (m.topo > 0) return m.topo;
  const falta = m.aparelho - m.pagina;
  return falta >= 20 && falta <= 70 ? falta : 0;
}

/** Chama `aoMudar` sempre que a caixa do jogo muda de tamanho, já com a folga certa em cima. */
export function vigiarFolga(aoMudar: () => void) {
  const tela = document.getElementById('tela')!;
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)';
  document.body.append(sonda);
  const instalado = (navigator as { standalone?: boolean }).standalone === true;
  let barraVista = 0;
  const medir = () => {
    if (!instalado) return;
    const s = getComputedStyle(sonda);
    const m: MedidasDaTela = {
      deitada: window.innerWidth > window.innerHeight,
      pagina: tela.getBoundingClientRect().height,
      aparelho: Math.max(screen.width, screen.height),
      topo: parseFloat(s.paddingTop) || 0,
      pe: parseFloat(s.paddingBottom) || 0,
    };
    barraVista = barraNasMedidas(m) || barraVista;
    document.documentElement.style.setProperty('--folga-topo', `${folgaDoTopo(m, barraVista)}px`);
  };
  medir();
  if (typeof ResizeObserver === 'undefined') return;
  const olho = new ResizeObserver(() => {
    medir();
    aoMudar();
  });
  for (const caixa of [tela, sonda, document.getElementById('jogo')!]) olho.observe(caixa, { box: 'border-box' });
}
