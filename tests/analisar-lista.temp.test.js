// Ciclo de vida dos arquivos temporários da análise. IA simulada localmente (sem chamada paga).
// Rodar: node --test tests/analisar-lista.temp.test.js
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'teste-temp-analise-'));
process.env.TMPDIR = process.env.TEMP = process.env.TMP = TMP; // os.tmpdir() passa a apontar para cá
process.env.ANTHROPIC_API_KEY = 'chave-ficticia';

// ---------- IA simulada ----------
let modoIA = 'ok';
let pastasDuranteIA = null;
let imagensRecebidasIA = 0;
const ia = http.createServer((req, res) => {
  let corpo = '';
  req.on('data', c => { corpo += c; });
  req.on('end', () => {
    // Os arquivos já foram lidos para a memória: o disco não é mais necessário durante a IA
    pastasDuranteIA = fs.readdirSync(TMP).filter(n => n.startsWith('sartec-lista-'));
    imagensRecebidasIA = (corpo.match(/"type":\s*"image"/g) || []).length;
    if (modoIA === 'erro') { res.writeHead(400, { 'content-type': 'application/json' }); return res.end('{"type":"error","error":{"type":"invalid_request_error","message":"x"}}'); }
    const texto = JSON.stringify({ metadados: {}, itens: [{ nome: 'Caderno ficticio', qty: 1, unidade: 'un', obs: '' }], validacaoConjunto: { mesmaCriancaProvavel: true, confianca: 'alta' } });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id: 'msg_teste', type: 'message', role: 'assistant', model: 'teste', stop_reason: 'end_turn', content: [{ type: 'text', text: texto }], usage: { input_tokens: 1, output_tokens: 1 } }));
  });
});
await new Promise(r => ia.listen(0, '127.0.0.1', r));
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${ia.address().port}`;

const { default: handler, limparTemporariosAntigos, mesmaOrigem } = await import('../api/analisar-lista.js');

// ---------- Servidor com os auxiliares de resposta da Vercel ----------
const site = http.createServer((req, res) => {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
  handler(req, res).catch(() => { res.statusCode = 500; res.end(); });
});
await new Promise(r => site.listen(0, '127.0.0.1', r));
const URL_API = `http://127.0.0.1:${site.address().port}/`;

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
async function enviar(arquivos, cabecalhos = { origin: URL_API.slice(0, -1) }) {
  const fd = new FormData();
  for (const [nome, buf, tipo] of arquivos) fd.append('arquivo', new Blob([buf], { type: tipo }), nome);
  const r = await fetch(URL_API, { method: 'POST', body: fd, headers: cabecalhos });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}
const sobras = () => fs.readdirSync(TMP).filter(n => n.startsWith('sartec-lista-'));
// A limpeza roda no finally, logo depois de a resposta ser enviada: espera até 2 s.
async function semSobras() {
  for (let i = 0; i < 40 && sobras().length; i++) await new Promise(r => setTimeout(r, 50));
  return sobras();
}

test.after(() => { ia.close(); site.close(); fs.rmSync(TMP, { recursive: true, force: true }); });

test('sucesso: arquivos lidos e entregues à IA, pasta apagada antes da chamada à IA', async () => {
  modoIA = 'ok';
  const r = await enviar([['lista-ficticia.png', PNG, 'image/png'], ['pagina2.png', PNG, 'image/png']]);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.ok, true);
  assert.equal(r.corpo.itens[0].nome, 'Caderno ficticio', 'extração preservada');
  assert.equal(imagensRecebidasIA, 2, 'as 2 imagens chegaram completas à IA');
  assert.deepEqual(pastasDuranteIA, [], 'nada no disco durante a chamada à IA');
  assert.deepEqual(await semSobras(), []);
});

test('erro da IA: pasta apagada', async () => {
  modoIA = 'erro';
  const r = await enviar([['lista.png', PNG, 'image/png']]);
  assert.equal(r.status, 502);
  assert.deepEqual(await semSobras(), []);
});

test('tipo não aceito: pasta apagada', async () => {
  const r = await enviar([['lista.txt', Buffer.from('texto'), 'text/plain']]);
  assert.equal(r.status, 400);
  assert.deepEqual(await semSobras(), []);
});

test('arquivo acima do limite (erro no upload): pasta apagada', async () => {
  const r = await enviar([['grande.png', Buffer.concat([PNG, Buffer.alloc(4.5 * 1024 * 1024)]), 'image/png']]);
  assert.equal(r.status, 400);
  assert.deepEqual(await semSobras(), []);
});

test('sobras de execução interrompida (timeout): varridas só depois de 5 minutos', async () => {
  const velha = path.join(TMP, 'sartec-lista-interrompida');
  const recente = path.join(TMP, 'sartec-lista-em-uso');
  const outra = path.join(TMP, 'outro-programa');
  for (const d of [velha, recente, outra]) { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'f'), 'x'); }
  const seisMin = (Date.now() - 6 * 60 * 1000) / 1000;
  fs.utimesSync(velha, seisMin, seisMin);
  fs.utimesSync(outra, seisMin, seisMin);
  assert.equal(await limparTemporariosAntigos(), 1);
  assert.ok(!fs.existsSync(velha), 'pasta antiga removida');
  assert.ok(fs.existsSync(recente), 'pasta em uso preservada');
  assert.ok(fs.existsSync(outra), 'arquivos de terceiros preservados');
  fs.rmSync(recente, { recursive: true }); fs.rmSync(outra, { recursive: true });
});

test('mesma origem: aceita o próprio site (Origin ou Referer) e recusa os demais', () => {
  assert.equal(mesmaOrigem({ host: 'www.sartecpapelaria.com.br', origin: 'https://www.sartecpapelaria.com.br' }), true);
  assert.equal(mesmaOrigem({ host: 'sartec-abc.vercel.app', referer: 'https://sartec-abc.vercel.app/lista-escolar.html' }), true, 'prévia da Vercel');
  assert.equal(mesmaOrigem({ host: 'x', 'x-forwarded-host': 'www.sartecpapelaria.com.br', origin: 'https://www.sartecpapelaria.com.br' }), true, 'host repassado pelo proxy');
  assert.equal(mesmaOrigem({ host: 'www.sartecpapelaria.com.br', origin: 'https://outro-site.com' }), false);
  assert.equal(mesmaOrigem({ host: 'www.sartecpapelaria.com.br' }), false, 'sem Origin nem Referer');
  assert.equal(mesmaOrigem({ host: 'www.sartecpapelaria.com.br', origin: 'null' }), false);
});

test('outra origem: 403 antes de gravar qualquer arquivo e sem chamar a IA', async () => {
  pastasDuranteIA = 'nao-chamada';
  const r = await enviar([['lista.png', PNG, 'image/png']], { origin: 'https://outro-site.com' });
  assert.equal(r.status, 403);
  assert.match(r.corpo.error, /Atualize a página/);
  assert.equal(pastasDuranteIA, 'nao-chamada', 'IA não foi chamada');
  assert.deepEqual(sobras(), []);
});
