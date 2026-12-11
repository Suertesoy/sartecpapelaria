// Contagem anônima do funil (sem cookies, sem identificar a pessoa).
//
// Recebe UM evento por chamada, valida contra listas fechadas e grava pela função
// public.registrar_funil_evento do Supabase (chave "anon": a tabela não é legível nem gravável
// diretamente). Não guarda IP, User-Agent, referrer, nem texto digitado. O User-Agent é lido só para
// descartar robôs e nunca é gravado.
//
// Regra de ouro: responde SEMPRE 204 quando a origem é válida, mesmo se o Supabase estiver fora do ar,
// sem configuração ou lento. Quem mede nunca atrapalha quem usa o site.
//
// Variáveis de ambiente (Vercel): FUNIL_SUPABASE_URL e FUNIL_SUPABASE_ANON_KEY. Sem elas, nada é gravado.

export const EVENTOS = [
  'lista_page_view',
  'lista_file_selected',
  'lista_analisar_click',
  'lista_resultado_view',
  'lista_whatsapp_click',
  'whatsapp_click_geral',
  'store_directions_click',
];
const DISPOSITIVOS = ['mobile', 'desktop'];
const CONSENTIMENTOS = ['aceitou', 'recusou', 'sem_escolha'];
const HOSTS_PRODUCAO = ['sartecpapelaria.com.br', 'www.sartecpapelaria.com.br'];

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RE_SESSAO = /^[0-9a-f]{16,32}$/;
const RE_CAMINHO = /^\/[A-Za-z0-9._\-\/]{0,99}$/;
// Valores de utm: letras, números e separadores comuns. Qualquer outra coisa descarta o valor.
const RE_UTM = /^[\p{L}\p{N}_\-. +|:]{1,100}$/u;
const RE_ROBO = /bot|crawl|spider|slurp|headless|facebookexternalhit|meta-externalagent|lighthouse|pingdom|uptime|monitor|preview|curl|wget|python-requests|node-fetch|axios|go-http/i;

function utmValido(v) {
  return typeof v === 'string' && RE_UTM.test(v.trim()) ? v.trim() : null;
}

// Mesma regra de api/analisar-lista.js: só aceita chamadas feitas pelas páginas do próprio site.
export function mesmaOrigem(headers = {}) {
  const host = String(headers['x-forwarded-host'] || headers.host || '').split(',')[0].trim().toLowerCase();
  const origem = headers.origin || headers.referer || '';
  if (!host || !origem || origem === 'null') return false;
  try { return new URL(origem).host.toLowerCase() === host; } catch { return false; }
}

export function ambienteDoHost(headers = {}) {
  const host = String(headers['x-forwarded-host'] || headers.host || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');
  if (HOSTS_PRODUCAO.includes(host)) return 'producao';
  if (host === 'localhost' || host === '127.0.0.1') return 'local';
  return 'preview';
}

// Valida e normaliza o corpo. Devolve null se algo obrigatório estiver fora da lista fechada.
// Só estes campos existem; qualquer outro é ignorado.
export function validarEvento(corpo) {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return null;
  const { e, id, s, p, us, um, uc, ut, d, c } = corpo;
  if (!EVENTOS.includes(e)) return null;
  if (typeof id !== 'string' || !RE_UUID.test(id)) return null;
  if (typeof s !== 'string' || !RE_SESSAO.test(s)) return null;
  if (typeof p !== 'string' || !RE_CAMINHO.test(p)) return null;
  if (!DISPOSITIVOS.includes(d)) return null;
  if (!CONSENTIMENTOS.includes(c)) return null;
  return {
    p_id: id.toLowerCase(),
    p_evento: e,
    p_sessao: s,
    p_caminho: p,
    p_utm_source: utmValido(us),
    p_utm_medium: utmValido(um),
    p_utm_campaign: utmValido(uc),
    p_utm_content: utmValido(ut),
    p_dispositivo: d,
    p_consentimento: c,
  };
}

export function ehRobo(userAgent) {
  const ua = String(userAgent || '');
  return !ua || RE_ROBO.test(ua);
}

function lerCorpo(req) {
  const b = req.body;
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  try { return JSON.parse(Buffer.isBuffer(b) ? b.toString('utf8') : String(b || '')); } catch { return null; }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!mesmaOrigem(req.headers)) return res.status(403).end();

  try {
    if (ehRobo(req.headers['user-agent'])) return res.status(204).end();
    const dados = validarEvento(lerCorpo(req));
    if (!dados) return res.status(204).end();

    const url = process.env.FUNIL_SUPABASE_URL;
    const chave = process.env.FUNIL_SUPABASE_ANON_KEY;
    if (!url || !chave) return res.status(204).end();

    dados.p_ambiente = ambienteDoHost(req.headers);

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      const r = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/rpc/registrar_funil_evento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: chave, Authorization: `Bearer ${chave}` },
        body: JSON.stringify(dados),
        signal: ctrl.signal,
      });
      // Só o status vai para o log: nunca o conteúdo do evento.
      if (!r.ok) console.error('[funil] gravação recusada, status', r.status);
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    console.error('[funil] falha ao gravar:', err && err.name);
  }
  return res.status(204).end();
}
