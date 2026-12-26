// Testa a sala com código (src/rede/sala.ts) com navegadores de verdade e um servidor de
// apresentação local. Precisa do Playwright com Chromium instalado na máquina.
// Rode com: node scripts/rede/testar-sala.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const { PeerServer } = require('peer');

const PORTA_SALAS = 9123;
const PORTA_JOGO = 5199;
const URL = `http://localhost:${PORTA_JOGO}/`;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function ate(pagina, condicao, oQue, limite = 40000) {
  const fim = Date.now() + limite;
  while (Date.now() < fim) {
    if (await pagina.evaluate(condicao)) return;
    await dormir(100);
  }
  throw new Error(`Não aconteceu: ${oQue}. Estados: ${await pagina.evaluate(() => JSON.stringify([window.estados, window.recebidas]))}`);
}

/** Abre uma sala na página e guarda tudo o que acontece em `window`. */
const abrir = (pagina, opcoes) =>
  pagina.evaluate(async (o) => {
    const { Sala } = await import('/src/rede/sala.ts');
    window.estados = [];
    window.recebidas = [];
    window.sala = new Sala({
      ...o,
      aoReceber: (m) => window.recebidas.push(m),
      aoMudar: (e, motivo) => window.estados.push(motivo ? `${e}:${motivo}` : e),
    });
  }, opcoes);

(async () => {
  PeerServer({ port: PORTA_SALAS, host: '127.0.0.1', path: '/' });
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORTA_JOGO), '--strictPort'], {
    env: { ...process.env, VITE_SERVIDOR_SALAS: `localhost:${PORTA_SALAS}` },
    stdio: 'ignore',
  });
  let navegador;
  let falhou = false;
  try {
    for (let i = 0; ; i++) {
      if (await fetch(URL).then((r) => r.ok, () => false)) break;
      if (i > 100) throw new Error('O vite não subiu.');
      await dormir(200);
    }
    navegador = await chromium.launch();
    const nova = async () => {
      const ctx = await navegador.newContext();
      const p = await ctx.newPage();
      // Uma página do mesmo endereço, mas sem abrir o jogo.
      await p.goto(`${URL}icones/icone-192.png`);
      return p;
    };
    const [a, b, c] = [await nova(), await nova(), await nova()];

    await abrir(b, { modo: 'teste', codigo: '0000', anfitriao: false });
    await ate(b, () => window.estados.includes('fechada:nao_existe'), 'código errado avisa');
    console.log('ok  código que não existe');

    await abrir(a, { modo: 'teste', anfitriao: true });
    await ate(a, () => window.estados.includes('esperando'), 'sala aberta');
    const codigo = await a.evaluate(() => window.sala.codigo);
    await abrir(b, { modo: 'teste', codigo, anfitriao: false });
    await ate(a, () => window.sala.estado === 'ligada', 'anfitrião ligado');
    await ate(b, () => window.sala.estado === 'ligada', 'convidado ligado');
    await a.evaluate(() => { for (let i = 0; i < 200; i++) window.sala.enviar({ i }); });
    await b.evaluate(() => window.sala.enviar({ oi: 'ção' }));
    await ate(b, () => window.recebidas.length === 200 && window.recebidas.every((m, i) => m.i === i), '200 mensagens em ordem');
    await ate(a, () => window.recebidas[0]?.oi === 'ção', 'mensagem de volta');
    console.log('ok  mensagens em ordem nos dois sentidos');

    await b.evaluate(() => window.sala.enviar({ grande: 'ção'.repeat(30000) }));
    await ate(a, () => window.recebidas[1]?.grande === 'ção'.repeat(30000), 'mensagem maior que o limite do PeerJS');
    console.log('ok  mensagem grande vai em pedaços');

    await abrir(c, { modo: 'teste', codigo, anfitriao: false });
    await ate(c, () => window.estados.includes('fechada:cheia'), 'terceiro é recusado');
    if ((await a.evaluate(() => window.sala.estado)) !== 'ligada') throw new Error('O terceiro derrubou a sala.');
    console.log('ok  terceiro aparelho recusado');

    // O convidado fecha o jogo sem avisar e volta com o mesmo código.
    await b.reload();
    await ate(a, () => window.estados.includes('caiu'), 'anfitrião percebe a queda');
    await abrir(b, { modo: 'teste', codigo, anfitriao: false, voltando: true });
    await ate(a, () => window.sala.estado === 'ligada', 'convidado voltou');
    console.log('ok  convidado cai e volta');

    // O anfitrião fecha o jogo e reabre a mesma sala.
    await a.reload();
    await ate(b, () => window.estados.includes('caiu'), 'convidado percebe a queda');
    await dormir(4000);
    await abrir(a, { modo: 'teste', codigo, anfitriao: true, voltando: true });
    await ate(a, () => window.sala.estado === 'ligada', 'anfitrião voltou');
    await ate(b, () => window.sala.estado === 'ligada', 'convidado religou sozinho');
    await b.evaluate(() => window.sala.enviar('voltei'));
    await ate(a, () => window.recebidas.includes('voltei'), 'mensagem depois da volta');
    console.log('ok  anfitrião fecha, reabre e o convidado religa sozinho');

    await b.evaluate(() => window.sala.fechar());
    await ate(a, () => window.estados.includes('fechada:saiu'), 'saída avisada');
    console.log('ok  saída avisada ao outro');
  } catch (e) {
    falhou = true;
    console.error('FALHOU', e.message);
  } finally {
    await navegador?.close();
    vite.kill();
  }
  process.exit(falhou ? 1 : 0);
})();
