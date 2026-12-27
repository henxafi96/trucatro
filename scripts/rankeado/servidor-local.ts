// Servidor do rankeado de mentira, para testar no navegador sem internet: o `Servidor` de verdade
// com o banco na memória, e um canal de avisos que fala o protocolo do Realtime do Supabase.
// Rode com: npx tsx scripts/rankeado/servidor-local.ts [porta]
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { BancoNaMemoria } from '../../src/rankeado/banco-memoria';
import { Recusa, Servidor } from '../../src/rankeado/servidor';

interface Soquete {
  on(ev: 'message' | 'close', f: (d: { toString(): string }) => void): void;
  send(t: string): void;
}
const { WebSocketServer } = createRequire(import.meta.url)('ws') as { WebSocketServer: new (o: object) => { on(ev: 'connection', f: (s: Soquete) => void): void } };

const porta = Number(process.argv[2] ?? 9300);
const ouvintes = new Map<string, Set<Soquete>>();
const banco = new BancoNaMemoria();
/** Atraso a mais no relógio, para testar o tempo esgotado sem esperar. */
let adiantado = 0;

const servidor = new Servidor({
  banco,
  agora: () => Date.now() + adiantado,
  sortear: () => randomInt(2 ** 32) / 2 ** 32,
  novoId: randomUUID,
  resumir: async (t) => createHash('sha256').update(t).digest('hex'),
  async avisar(canal, aviso) {
    for (const s of ouvintes.get(canal) ?? []) s.send(JSON.stringify([null, null, `realtime:${canal}`, 'broadcast', { type: 'broadcast', event: 'aviso', payload: aviso }]));
  },
});

const http = createServer((req, res) => {
  const responder = (corpo: unknown, status = 200) => {
    res.writeHead(status, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, apikey', 'Content-Type': 'application/json' });
    res.end(JSON.stringify(corpo));
  };
  if (req.method === 'OPTIONS') return responder({});
  let corpo = '';
  req.on('data', (d) => (corpo += d));
  req.on('end', () => {
    if (req.url === '/teste/adiantar') return (adiantado += Number(corpo)), responder({});
    if (req.url === '/teste/recados') return responder(banco.recados);
    if (req.url === '/teste/uso') return responder({ contagens: banco.contagens, erros: [...banco.erros.values()] });
    servidor.atender(JSON.parse(corpo), 'teste').then(responder, (e: Error) => {
      if (e instanceof Recusa) responder({ erro: e.codigo, mensagem: e.message }, 400);
      else {
        console.error(e);
        responder({ erro: 'servidor', mensagem: 'Tropeçou.' }, 500);
      }
    });
  });
});

new WebSocketServer({ server: http }).on('connection', (s) => {
  const meus = new Set<string>();
  s.on('message', (d) => {
    const m = JSON.parse(d.toString()) as [string, string, string, string, unknown];
    const [junta, ref, topico, evento] = m;
    if (evento === 'phx_join') {
      const canal = topico.replace('realtime:', '');
      meus.add(canal);
      ouvintes.set(canal, (ouvintes.get(canal) ?? new Set()).add(s));
    }
    s.send(JSON.stringify([junta, ref, topico, 'phx_reply', { status: 'ok', response: { postgres_changes: [] } }]));
  });
  s.on('close', () => {
    for (const c of meus) ouvintes.get(c)?.delete(s);
  });
});
http.listen(porta, () => console.log(`Servidor de teste em http://localhost:${porta}`));
