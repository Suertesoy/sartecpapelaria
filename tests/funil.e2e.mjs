/* ======================================================
   Teste e2e — Funil anônimo (Playwright + Chromium)

   Uso (na raiz do projeto):
     node tests/funil.e2e.mjs

   Garantias do próprio teste (nenhum dado de teste chega a produção):
   - /api/funil e /api/analisar-lista são simuladas aqui: nada é gravado no Supabase.
   - Toda requisição externa é bloqueada (só registrada). wa.me nunca é aberto de verdade.
   Cobre os critérios de aceite (a) a (f) + Do Not Track / Global Privacy Control.
   ====================================================== */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const UTM = '?utm_source=meta&utm_medium=paid_social&utm_campaign=reel_lista_escolar_dez26&utm_content=monstro_da_lista';
const UA_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const PII = {
  responsavel: 'Mariana Sigilosa', whatsapp: '(12) 98877-6655', cidade: 'Vilarejo Reservado',
  crianca: 'Joaquim Confidencial', cor: 'azulmarinhounico', obs: 'observacaoprivadaxyz',
  arquivo: 'lista-secreta-joaquim.png', escola: 'Colegio Particular Sigiloso',
};
const PII_BUSCA = [PII.responsavel, 'Sigilosa', PII.whatsapp, '98877-6655', '12988776655', PII.crianca, 'Joaquim', PII.cor, PII.obs, 'lista-secreta', PII.escola, 'Sigiloso', PII.cidade, 'Vilarejo',
  'Caderno universitário', 'cad_universitario', 'Tesoura', 'Tilibra'];

const RESPOSTA_OK = {
  ok: true,
  metadados: { escola: PII.escola, anoSerie: '3º ano', segmento: 'Fundamental', anoLetivo: '2027' },
  itens: [
    { id: 'cad_universitario', nome: 'Caderno universitário 96 folhas', qty: 4, obs: 'Capa dura', unidade: 'un', categoria: 'x', marcaSugerida: 'Tilibra', confianca: 'alta' },
    { id: 'tesoura', nome: 'Tesoura sem ponta', qty: 1, obs: '', unidade: 'un', categoria: 'x', marcaSugerida: '', confianca: 'alta' },
  ],
  validacaoConjunto: { mesmaCriancaProvavel: true, confianca: 'alta' },
};

function servir() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      const arq = path.join(RAIZ, url === '/' ? 'index.html' : url);
      if (!arq.startsWith(RAIZ) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(arq)] || 'application/octet-stream' });
      fs.createReadStream(arq).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve(srv));
  });
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sartec-funil-'));
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ARQ_FIXTURE = path.join(TMP, PII.arquivo);
fs.writeFileSync(ARQ_FIXTURE, Buffer.concat([PNG_1X1, Buffer.alloc(2048)]));

const resultados = [];
async function teste(nome, fn) {
  if (process.env.SO_TESTE && !nome.startsWith(process.env.SO_TESTE)) return;
  try { await fn(); resultados.push([nome, true]); console.log('  PASS', nome); }
  catch (e) { resultados.push([nome, false, e]); console.log('  FAIL', nome, '\n       ', String(e.message || e).split('\n').slice(0, 4).join('\n        ')); }
}
function ok(cond, msg) { if (!cond) throw new Error(msg); }
function igual(real, esperado, msg) {
  if (JSON.stringify(real) !== JSON.stringify(esperado)) throw new Error(`${msg}: esperado ${JSON.stringify(esperado)}, obtido ${JSON.stringify(real)}`);
}
const dormir = (ms) => new Promise(r => setTimeout(r, ms));
async function esperar(cond, ms = 8000, msg = 'condição') {
  const fim = Date.now() + ms;
  while (Date.now() < fim) { if (await cond()) return; await dormir(80); }
  throw new Error('timeout esperando ' + msg);
}
const nomes = (s) => s.funil.map(f => f.corpo.e);
const medicao = (s) => s.externos.filter(u => /googletagmanager|google-analytics|analytics\.google|doubleclick|googleadservices|posthog/.test(u));

// funil: 'ok' | 'abortar' | 'erro500' | 'pendurar' (nunca responde)
async function abrir(browser, { consent = null, funil = 'ok', gpc = false, dnt = false, device = null } = {}) {
  const ctx = await browser.newContext(device || { viewport: { width: 1440, height: 900 }, userAgent: UA_CHROME });
  const s = { ctx, externos: [], funil: [], erros: [], consoleErros: [] };
  await ctx.addInitScript(({ consent, gpc, dnt }) => {
    window.SARTEC_ANALYTICS_TEST = { POSTHOG_KEY: 'phc_teste_local_nao_existe_000000000000000', POSTHOG_HOST: 'https://us.i.posthog.com', PROD_HOSTS: ['127.0.0.1'] };
    if (gpc) Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    if (dnt) Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
    try {
      if (consent && !sessionStorage.getItem('__consent_preset')) {
        sessionStorage.setItem('__consent_preset', '1');
        localStorage.setItem('sartec_consent', JSON.stringify({ v: 1, analytics: consent.analytics, marketing: consent.marketing, ts: Date.now() }));
      }
    } catch (_) { /* origem opaca */ }
  }, { consent, gpc, dnt });
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.hostname === '127.0.0.1') {
      if (u.pathname === '/api/analisar-lista') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(RESPOSTA_OK) });
      if (u.pathname === '/api/funil') {
        let corpo = null;
        try { corpo = JSON.parse(req.postData() || 'null'); } catch (_) { /* inválido */ }
        s.funil.push({ corpo, bruto: req.postData() || '', headers: req.headers(), metodo: req.method(), url: req.url() });
        if (funil === 'abortar') return route.abort();
        if (funil === 'erro500') return route.fulfill({ status: 500, body: 'erro' });
        if (funil === 'pendurar') return; // nunca responde
        return route.fulfill({ status: 204, body: '' });
      }
      return route.continue();
    }
    s.externos.push(req.url());
    return route.abort();
  });
  const ligar = (p) => {
    p.on('pageerror', e => s.erros.push(String(e)));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) s.consoleErros.push(m.text()); });
  };
  ctx.on('page', ligar);
  s.page = await ctx.newPage();
  return s;
}

// Percorre a ferramenta inteira até o clique válido do WhatsApp (com uma tentativa bloqueada antes).
async function fluxoCompleto(s, base, { query = UTM, recusar = false, aceitar = false, tentativaBloqueada = true } = {}) {
  const { page } = s;
  await page.goto(`${base}/lista-escolar.html${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#form-upload');
  if (recusar) { await page.click('[data-consent="recusar"]'); }
  if (aceitar) { await page.click('[data-consent="aceitar"]'); }
  await page.fill('#nome', PII.responsavel);
  await page.fill('#whatsapp', PII.whatsapp);
  await page.fill('#cidade', PII.cidade);
  await page.setInputFiles('#arquivo', [ARQ_FIXTURE]);
  await page.click('#btn-analisar');
  await page.waitForSelector('#estado-resultado.ativo');
  if (tentativaBloqueada) {
    await page.click('#btn-enviar');   // sem nome da criança: bloqueado pela validação
    await dormir(1000);                 // passa o debounce de 800 ms do clique
  }
  await page.fill('#aluno-nome', PII.crianca);
  await page.fill('#aluno-cor', PII.cor);
  await page.fill('#aluno-obs', PII.obs);
  await page.click('#btn-enviar');
  await page.waitForSelector('#estado-sucesso.ativo');
}

const ESPERADOS = ['lista_page_view', 'lista_file_selected', 'lista_analisar_click', 'lista_resultado_view', 'lista_whatsapp_click', 'whatsapp_click_geral'];
const CAMPOS = ['c', 'd', 'e', 'id', 'p', 's', 'uc', 'um', 'us', 'ut'];

async function armazenamento(page) {
  return page.evaluate(() => ({
    cookies: document.cookie,
    ls: Object.keys(localStorage).sort(),
    ss: Object.keys(sessionStorage).filter(k => k !== '__consent_preset').sort(),
  }));
}

async function rodar() {
  const srv = await servir();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();

  console.log('\n# Funil anônimo — critérios de aceite');

  await teste('(a) sem aceitar cookies: eventos do funil com os UTMs corretos', async () => {
    const s = await abrir(browser);
    await fluxoCompleto(s, base);
    await esperar(() => s.funil.length >= 6, 8000, '6 eventos');
    await dormir(500);
    igual(nomes(s).slice().sort(), ESPERADOS.slice().sort(), 'eventos do funil (sem duplicação; clique bloqueado não conta)');
    igual(nomes(s)[0], 'lista_page_view', 'primeiro evento');
    for (const f of s.funil) {
      igual([f.corpo.us, f.corpo.um, f.corpo.uc, f.corpo.ut], ['meta', 'paid_social', 'reel_lista_escolar_dez26', 'monstro_da_lista'], 'UTMs do evento ' + f.corpo.e);
      igual(f.corpo.c, 'sem_escolha', 'consentimento no evento ' + f.corpo.e);
      igual(f.corpo.d, 'desktop', 'dispositivo');
      igual(f.corpo.p, '/lista-escolar.html', 'caminho');
      igual(f.metodo, 'POST', 'método');
    }
    igual(new Set(s.funil.map(f => f.corpo.id)).size, s.funil.length, 'ids de evento únicos');
    igual(new Set(s.funil.map(f => f.corpo.s)).size, 1, 'uma sessão só');
    igual(medicao(s).filter(u => !/\/gtag\/js\?id=|\/static\/array\.js/.test(u)), [], 'sem aceite só sobem os scripts em modo anônimo (detalhes em analytics-consent.e2e.mjs)');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('(b) recusando cookies: mesmo funil e GA4/PostHog continuam sem disparar', async () => {
    const s = await abrir(browser);
    await fluxoCompleto(s, base, { recusar: true });
    await esperar(() => s.funil.length >= 6, 8000, '6 eventos');
    const antes = s.funil.filter(f => f.corpo.c === 'recusou').map(f => f.corpo.e);
    ok(antes.includes('lista_whatsapp_click') && antes.includes('lista_resultado_view'), 'eventos após a recusa levam consentimento "recusou"');
    igual(nomes(s).slice().sort(), ESPERADOS.slice().sort(), 'eventos do funil');
    igual(medicao(s).filter(u => !/\/gtag\/js\?id=|\/static\/array\.js/.test(u)), [], 'após recusa segue só o modo anônimo (scripts), nada além');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('(c) aceitando: GA4 e PostHog disparam como antes e o funil registra "aceitou"', async () => {
    const s = await abrir(browser);
    await fluxoCompleto(s, base, { aceitar: true });
    await esperar(() => s.funil.length >= 6, 8000, '6 eventos');
    await esperar(() => medicao(s).some(u => /googletagmanager/.test(u)), 6000, 'script do GA4');
    ok(medicao(s).some(u => /posthog/.test(u)), 'PostHog carregado após aceite');
    ok(s.funil.filter(f => f.corpo.e !== 'lista_page_view').every(f => f.corpo.c === 'aceitou'), 'consentimento "aceitou" nos eventos após o aceite');
    igual(nomes(s).slice().sort(), ESPERADOS.slice().sort(), 'eventos do funil');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('(d)(e) nenhum cookie novo, nenhum dado pessoal nem conteúdo da lista nos payloads', async () => {
    const s = await abrir(browser);
    await fluxoCompleto(s, base);
    await esperar(() => s.funil.length >= 6, 8000, '6 eventos');
    const st = await armazenamento(s.page);
    igual(st.cookies, '', 'cookies');
    igual(st.ss, [], 'sessionStorage');
    ok(!st.ls.some(k => /funil|sessao|session|uuid/i.test(k)), 'localStorage sem chave do funil: ' + st.ls);
    for (const f of s.funil) {
      igual(Object.keys(f.corpo).sort(), CAMPOS, 'campos do evento ' + f.corpo.e);
      ok(!('cookie' in f.headers), 'requisição sem cabeçalho cookie');
      for (const p of PII_BUSCA) ok(!f.bruto.toLowerCase().includes(p.toLowerCase()), `"${p}" apareceu no evento ${f.corpo.e}`);
      ok(!/^\s*$/.test(f.corpo.s) && /^[0-9a-f]{24}$/.test(f.corpo.s), 'sessão aleatória hex');
      ok(!f.bruto.includes('?'), 'sem query string no caminho');
    }
    console.log('        exemplo de payload:', s.funil[0].bruto);
    console.log('        exemplo (resultado):', s.funil.find(f => f.corpo.e === 'lista_resultado_view').bruto);
    await s.ctx.close();
  });

  await teste('(f) com o endpoint fora do ar (abortado, 500 ou pendurado) a ferramenta funciona igual', async () => {
    for (const modo of ['abortar', 'erro500', 'pendurar']) {
      const s = await abrir(browser, { funil: modo });
      await fluxoCompleto(s, base);   // chega ao estado de sucesso com WhatsApp aberto
      const wa = await s.page.evaluate(() => document.getElementById('btn-reabrir-wpp').href);
      ok(decodeURIComponent(wa).includes('[SITE_LISTA_ESCOLAR]') && decodeURIComponent(wa).includes(PII.crianca), `mensagem do WhatsApp intacta (${modo})`);
      ok(s.funil.length >= 5, `tentou enviar os eventos (${modo})`);
      igual(s.erros, [], `erros de JS (${modo})`);
      igual(s.consoleErros, [], `erros no console (${modo})`);
      await s.ctx.close();
    }
  });

  await teste('clique de WhatsApp bloqueado pela validação não conta no funil', async () => {
    const s = await abrir(browser);
    const { page } = s;
    await page.goto(`${base}/lista-escolar.html${UTM}`, { waitUntil: 'domcontentloaded' });
    await page.fill('#nome', PII.responsavel); await page.fill('#whatsapp', PII.whatsapp); await page.fill('#cidade', PII.cidade);
    await page.setInputFiles('#arquivo', [ARQ_FIXTURE]);
    await page.click('#btn-analisar');
    await page.waitForSelector('#estado-resultado.ativo');
    await page.click('#btn-enviar');   // sem nome da criança
    await dormir(1200);
    ok(!nomes(s).includes('lista_whatsapp_click'), 'lista_whatsapp_click não deve existir');
    ok(!nomes(s).includes('whatsapp_click_geral'), 'whatsapp_click_geral não deve existir');
    await s.ctx.close();
  });

  await teste('Do Not Track e Global Privacy Control: nada é registrado', async () => {
    for (const opc of [{ gpc: true }, { dnt: true }]) {
      const s = await abrir(browser, opc);
      await fluxoCompleto(s, base, { tentativaBloqueada: false });
      await dormir(600);
      igual(s.funil.length, 0, 'eventos enviados com ' + JSON.stringify(opc));
      await s.ctx.close();
    }
  });

  await teste('outras páginas: só o clique geral do WhatsApp (e os UTMs daquela página); sem page_view da lista', async () => {
    const s = await abrir(browser);
    await s.page.goto(`${base}/index.html${UTM}`, { waitUntil: 'domcontentloaded' });
    await s.page.waitForSelector('a[href*="wa.me/"]');
    await dormir(400);
    igual(s.funil.length, 0, 'nada ao abrir a home');
    const [popup] = await Promise.all([s.page.waitForEvent('popup').catch(() => null), s.page.locator('a[href*="wa.me/"]').first().click({ force: true })]);
    if (popup) await popup.close().catch(() => {});
    await esperar(() => s.funil.length >= 1, 4000, 'whatsapp_click_geral');
    igual(nomes(s), ['whatsapp_click_geral'], 'eventos na home');
    igual(s.funil[0].corpo.p, '/index.html', 'caminho');
    igual(s.funil[0].corpo.uc, 'reel_lista_escolar_dez26', 'utm_campaign da página');
    await s.ctx.close();
  });

  await teste('mobile e UTM inválido: dispositivo "mobile"; valor com caracteres estranhos é descartado', async () => {
    const s = await abrir(browser, { device: { viewport: { width: 390, height: 844 }, userAgent: UA_CHROME } });
    await s.page.goto(`${base}/lista-escolar.html?utm_source=meta&utm_campaign=${encodeURIComponent('<script>alert(1)</script>')}`, { waitUntil: 'domcontentloaded' });
    await esperar(() => s.funil.length >= 1, 4000, 'page_view');
    igual(s.funil[0].corpo.d, 'mobile', 'dispositivo');
    igual(s.funil[0].corpo.us, 'meta', 'utm_source');
    igual(s.funil[0].corpo.uc, null, 'utm_campaign inválido descartado');
    await s.ctx.close();
  });

  await browser.close();
  srv.close();
  const falhas = resultados.filter(r => !r[1]);
  console.log(`\n${resultados.length - falhas.length}/${resultados.length} PASS`);
  if (falhas.length) process.exit(1);
}

rodar().catch((e) => { console.error(e); process.exit(1); });
