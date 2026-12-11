// Testes do endpoint api/funil.js (sem rede: o fetch do Supabase é simulado).
// Uso: node --test tests/funil.api.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { validarEvento, mesmaOrigem, ambienteDoHost, ehRobo } from '../api/funil.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const bom = () => ({ e: 'lista_page_view', id: '2f70c423-993a-46d0-8ca4-ff09e4f9db67', s: 'adda3d3a0ac36cbb7d22d434', p: '/lista-escolar.html',
  us: 'meta', um: 'paid_social', uc: 'reel_lista_escolar_dez26', ut: 'monstro_da_lista', d: 'mobile', c: 'sem_escolha' });
const headersOk = (extra = {}) => ({ host: 'sartecpapelaria.com.br', origin: 'https://sartecpapelaria.com.br', 'user-agent': UA, ...extra });

function res() {
  const r = { code: null, headers: {}, ended: false };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  r.status = (c) => { r.code = c; return r; };
  r.end = () => { r.ended = true; return r; };
  return r;
}

async function chamar({ method = 'POST', headers = headersOk(), body = bom(), env = true, fetchImpl } = {}) {
  const guardado = { url: process.env.FUNIL_SUPABASE_URL, key: process.env.FUNIL_SUPABASE_ANON_KEY, fetch: globalThis.fetch };
  if (env) { process.env.FUNIL_SUPABASE_URL = 'https://exemplo.supabase.co'; process.env.FUNIL_SUPABASE_ANON_KEY = 'chave-anon-teste'; }
  else { delete process.env.FUNIL_SUPABASE_URL; delete process.env.FUNIL_SUPABASE_ANON_KEY; }
  const chamadas = [];
  globalThis.fetch = fetchImpl || (async (u, o) => { chamadas.push({ u, o }); return { ok: true, status: 200 }; });
  if (fetchImpl) { const f = fetchImpl; globalThis.fetch = async (u, o) => { chamadas.push({ u, o }); return f(u, o); }; }
  const r = res();
  try { await handler({ method, headers, body }, r); }
  finally {
    globalThis.fetch = guardado.fetch;
    if (guardado.url === undefined) delete process.env.FUNIL_SUPABASE_URL; else process.env.FUNIL_SUPABASE_URL = guardado.url;
    if (guardado.key === undefined) delete process.env.FUNIL_SUPABASE_ANON_KEY; else process.env.FUNIL_SUPABASE_ANON_KEY = guardado.key;
  }
  return { r, chamadas };
}

test('evento válido é gravado pela RPC com a chave anon e só com os campos permitidos', async () => {
  const { r, chamadas } = await chamar();
  assert.equal(r.code, 204);
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].u, 'https://exemplo.supabase.co/rest/v1/rpc/registrar_funil_evento');
  assert.equal(chamadas[0].o.headers.apikey, 'chave-anon-teste');
  const corpo = JSON.parse(chamadas[0].o.body);
  assert.deepEqual(Object.keys(corpo).sort(), ['p_ambiente', 'p_caminho', 'p_consentimento', 'p_dispositivo', 'p_evento', 'p_id', 'p_sessao',
    'p_utm_campaign', 'p_utm_content', 'p_utm_medium', 'p_utm_source']);
  assert.equal(corpo.p_ambiente, 'producao');
  assert.equal(corpo.p_utm_campaign, 'reel_lista_escolar_dez26');
  const bruto = chamadas[0].o.body + JSON.stringify(chamadas[0].o.headers);
  assert.ok(!bruto.includes('Mozilla'), 'User-Agent não é repassado');
});

test('ambiente vem do host (não do cliente)', () => {
  assert.equal(ambienteDoHost({ host: 'www.sartecpapelaria.com.br' }), 'producao');
  assert.equal(ambienteDoHost({ host: 'sartec-git-feat-funil-anonimo-suertesoys-projects.vercel.app' }), 'preview');
  assert.equal(ambienteDoHost({ host: '127.0.0.1:3000' }), 'local');
});

test('origem diferente é recusada (403) e não grava', async () => {
  const { r, chamadas } = await chamar({ headers: headersOk({ origin: 'https://outro-site.com' }) });
  assert.equal(r.code, 403);
  assert.equal(chamadas.length, 0);
  assert.equal(mesmaOrigem({ host: 'a.com' }), false);
});

test('método diferente de POST é recusado', async () => {
  const { r } = await chamar({ method: 'GET' });
  assert.equal(r.code, 405);
});

test('robô: 204 sem gravar', async () => {
  for (const ua of ['Googlebot/2.1', 'facebookexternalhit/1.1', 'Mozilla/5.0 HeadlessChrome/140', '']) {
    const { r, chamadas } = await chamar({ headers: headersOk({ 'user-agent': ua }) });
    assert.equal(r.code, 204);
    assert.equal(chamadas.length, 0, 'UA "' + ua + '"');
  }
  assert.equal(ehRobo(UA), false);
});

test('eventos e campos fora da lista fechada são descartados (204, sem gravar)', async () => {
  const ruins = [
    { ...bom(), e: 'qualquer_outro' }, { ...bom(), id: 'nao-uuid' }, { ...bom(), s: 'curta' },
    { ...bom(), p: '/lista?nome=Maria' }, { ...bom(), p: 'http://x.com/' }, { ...bom(), d: 'tablet' }, { ...bom(), c: 'talvez' },
    null, [], 'texto',
  ];
  for (const b of ruins) {
    const { r, chamadas } = await chamar({ body: b });
    assert.equal(r.code, 204);
    assert.equal(chamadas.length, 0, JSON.stringify(b));
  }
});

test('campos extras no corpo (nome, whatsapp, ip...) nunca seguem para o banco', async () => {
  const { chamadas } = await chamar({ body: { ...bom(), nome: 'Maria', whatsapp: '12999990000', ip: '1.2.3.4', cidade: 'X', itens: ['caderno'] } });
  const corpo = chamadas[0].o.body;
  for (const proibido of ['Maria', '12999990000', '1.2.3.4', 'caderno', 'cidade']) assert.ok(!corpo.includes(proibido), proibido);
});

test('utm com caracteres estranhos vira null; utm longo é descartado', () => {
  const v = validarEvento({ ...bom(), uc: '<script>x</script>', ut: 'a'.repeat(101), us: 'Meta Ads', um: null });
  assert.equal(v.p_utm_campaign, null);
  assert.equal(v.p_utm_content, null);
  assert.equal(v.p_utm_source, 'Meta Ads');
  assert.equal(v.p_utm_medium, null);
});

test('Supabase fora do ar, lento, sem config ou com erro: sempre 204', async () => {
  const cenarios = [
    { fetchImpl: async () => { throw new Error('ECONNREFUSED'); } },
    { fetchImpl: async () => ({ ok: false, status: 500 }) },
    { env: false },
  ];
  for (const c of cenarios) {
    const { r } = await chamar(c);
    assert.equal(r.code, 204);
  }
});

test('corpo como texto JSON também é aceito', async () => {
  const { r, chamadas } = await chamar({ body: JSON.stringify(bom()) });
  assert.equal(r.code, 204);
  assert.equal(chamadas.length, 1);
});
