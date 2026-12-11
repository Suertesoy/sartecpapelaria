/* ======================================================
   SARTEC — JS comum (header, footer, FAB)
   Site sempre em light mode — dark mode removido.
   ====================================================== */

window.SARTEC = {
  WPP_PRINCIPAL: '5512981594959',
  WPP_COPIAS:    '551239341666',
  ENDERECO: 'Av. Andrômeda, 1805 — Jardim Satélite, São José dos Campos/SP',
  CEP: '12230-000',
  CNPJ: '06.241.041/0001-56',
  HORARIO:  'Seg a Sex: 8h30 às 18h30 • Sáb: 9h às 14h',
  TELEFONE_DISPLAY: '(12) 98159-4959',
  TELEFONE_FIXO: '551239341666',
  TELEFONE_FIXO_DISPLAY: '(12) 3934-1666',
  EMAIL: 'sartecpapelaria@uol.com.br'
};

function montarWpp(numero, mensagem) {
  const texto = mensagem ? '?text=' + encodeURIComponent(mensagem) : '';
  return `https://wa.me/${numero}${texto}`;
}

/* =========================================================
   ANALYTICS — camada global de tracking
   Compatível com GA4 (window.gtag) e Vercel Analytics (window.va).
   Nunca lança erro caso nenhuma ferramenta esteja instalada e
   nunca envia dados pessoais (nome, telefone, e-mail, arquivos etc.).
   ========================================================= */

/**
 * Envia um evento de analytics para todas as ferramentas disponíveis.
 * Sempre inclui page_path e page_title; o restante vem de `params`.
 * Nunca lança erro, mesmo sem GA4/Clarity/Vercel Analytics instalados.
 */
function trackEvent(nome, params = {}, opcoes = {}) {
  const payload = Object.assign(
    {
      page_path: window.location.pathname,
      page_title: document.title,
      origin_page: window.SARTEC_PAGE || document.title,
    },
    params
  );

  // Consentimento (assets/consent.js): eventos personalizados só vão ao GA4 com autorização de medição
  // (nem ficam na fila do dataLayer para sair depois). O PostHog, antes do aceite, roda anônimo em
  // memória (sem cookie nem storage) e recebe só a lista fechada de eventos.
  const medicaoPermitida = !!(window.SartecConsent && window.SartecConsent.analyticsPermitido());

  try {
    if (medicaoPermitida && typeof window.gtag === 'function') {
      window.gtag('event', nome, payload);
    }
  } catch (_) { /* GA4 ausente ou com erro — ignorar silenciosamente */ }

  try {
    // PostHog recebe só eventos e propriedades de uma lista fechada (ver EVENTOS em consent.js).
    if (window.SartecConsent) window.SartecConsent.capturar(nome, params, opcoes);
  } catch (_) { /* PostHog ausente ou com erro — ignorar silenciosamente */ }

  try {
    if (typeof window.va === 'function') {
      window.va('event', { name: nome, data: payload });
    } else if (window.va && typeof window.va.track === 'function') {
      window.va.track(nome, payload);
    }
  } catch (_) { /* Vercel Analytics ausente ou com erro — ignorar silenciosamente */ }

  // Contagem anônima do funil (independe do aceite; ver bloco FUNIL ANÔNIMO abaixo).
  try { funilDeTrackEvent(nome, opcoes); } catch (_) { /* nunca quebra a página */ }

  try {
    if (window.SARTEC_DEBUG_ANALYTICS) {
      console.debug('[Sartec Analytics]', nome, payload);
    }
  } catch (_) { /* console indisponível — ignorar */ }
}

function trackWhatsappClick(origem, tipo, url, opcoes) {
  trackEvent('whatsapp_click', {
    origin_page: origem,
    event_category: 'whatsapp',
    event_label: tipo,
    target_url: url,
  }, opcoes);
}

function trackCtaClick(origem, label, url) {
  trackEvent('cta_click', {
    origin_page: origem,
    event_category: 'cta',
    event_label: label,
    target_url: url,
  });
}

function trackFaqOpen(origem, pergunta) {
  trackEvent('faq_open', {
    origin_page: origem,
    event_category: 'faq',
    event_label: pergunta,
    question_text: pergunta,
  });
}

function trackStoreDirectionsClick(origem, provedor, url) {
  trackEvent('store_directions_click', {
    origin_page: origem,
    event_category: 'store',
    event_label: provedor,
    target_url: url,
  });
}

function trackExternalClick(origem, label, url) {
  trackEvent('external_click', {
    origin_page: origem,
    event_category: 'external_link',
    event_label: label,
    target_url: url,
  });
}

window.trackEvent = trackEvent;
window.trackWhatsappClick = trackWhatsappClick;
window.trackCtaClick = trackCtaClick;
window.trackFaqOpen = trackFaqOpen;
window.trackExternalClick = trackExternalClick;
window.trackStoreDirectionsClick = trackStoreDirectionsClick;

/* =========================================================
   FUNIL ANÔNIMO — contagem sem cookies e sem identificar a pessoa
   Roda para todos os visitantes, aceitem ou não o aviso de cookies; GA4 e PostHog seguem só com aceite.
   - Uma linha por evento, enviada ao próprio site (/api/funil). Nunca vai a terceiros.
   - Sem cookie, sem localStorage/sessionStorage, sem fingerprint. O id de sessão e os UTMs vivem
     só em memória (somem ao recarregar ou fechar a página).
   - Só lista fechada de eventos e campos: nome do evento, caminho da página, UTMs da URL desta página,
     tipo de aparelho, estado do consentimento e um id de evento para deduplicar. Nada digitado,
     enviado ou lido da lista entra aqui.
   - Do Not Track / Global Privacy Control ligados: nada é registrado.
   - Falha de envio é ignorada: nunca quebra a página nem a ferramenta da lista.
   ========================================================= */
const FUNIL_ENDPOINT = '/api/funil';
// evento do trackEvent -> evento do funil
const FUNIL_MAPA = {
  school_list_upload_file_selected: 'lista_file_selected',
  school_list_form_attempt: 'lista_analisar_click',
  school_list_analysis_completed: 'lista_resultado_view',
  school_list_submit_whatsapp: 'lista_whatsapp_click',
  whatsapp_click: 'whatsapp_click_geral',
  store_directions_click: 'store_directions_click',
};
let _funilSessao = null;
let _funilUtms = null;

function funilBloqueadoPeloNavegador() {
  try {
    return navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  } catch (_) { return false; }
}

function funilAleatorio(bytes) {
  const buf = new Uint8Array(bytes);
  (window.crypto || window.msCrypto).getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

function funilUuid() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
  const h = funilAleatorio(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function funilUtms() {
  if (_funilUtms) return _funilUtms;
  const u = { us: null, um: null, uc: null, ut: null };
  try {
    const q = new URLSearchParams(window.location.search);
    const ler = (k) => {
      const v = (q.get(k) || '').trim();
      return /^[\p{L}\p{N}_\-. +|:]{1,100}$/u.test(v) ? v : null;
    };
    u.us = ler('utm_source'); u.um = ler('utm_medium'); u.uc = ler('utm_campaign'); u.ut = ler('utm_content');
  } catch (_) { /* sem UTMs */ }
  _funilUtms = u;
  return u;
}

function funilConsentimento() {
  const c = window.SartecConsent;
  if (!c || typeof c.escolhaFeita !== 'function') return 'sem_escolha';
  if (!c.escolhaFeita()) return 'sem_escolha';
  return c.analyticsPermitido() ? 'aceitou' : 'recusou';
}

function funilRegistrar(evento) {
  try {
    if (funilBloqueadoPeloNavegador()) return;
    if (!_funilSessao) _funilSessao = funilAleatorio(12);
    const u = funilUtms();
    const corpo = JSON.stringify({
      e: evento,
      id: funilUuid(),
      s: _funilSessao,
      p: window.location.pathname,
      us: u.us, um: u.um, uc: u.uc, ut: u.ut,
      d: window.innerWidth < 768 ? 'mobile' : 'desktop',
      c: funilConsentimento(),
    });
    // credentials: 'omit' — nenhum cookie acompanha o envio. keepalive deixa o envio terminar
    // mesmo se a página for fechada logo em seguida (ex.: clique que abre o WhatsApp).
    const p = fetch(FUNIL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpo,
      keepalive: true,
      credentials: 'omit',
      cache: 'no-store',
    });
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) { /* nunca quebra a página */ }
}

function funilDeTrackEvent(nome, opcoes) {
  const evento = FUNIL_MAPA[nome];
  if (!evento) return;
  // Clique impedido pela validação (ex.: sem nome da criança ou sem cidade): não conta.
  if (nome === 'whatsapp_click' && opcoes && opcoes.bloqueado) return;
  funilRegistrar(evento);
}

function funilPaginaDaLista() {
  return /^\/lista-escolar(\.html)?\/?$/.test(window.location.pathname);
}

/* ---- Debounce simples por elemento, evita evento duplicado em cliques
        repetidos muito rápidos (ex: duplo clique acidental). ---- */
const _trackLastFired = new WeakMap();
function _trackDebounced(el, windowMs = 800) {
  const now = Date.now();
  const last = _trackLastFired.get(el) || 0;
  if (now - last < windowMs) return false;
  _trackLastFired.set(el, now);
  return true;
}

/* ---- Cliques: WhatsApp, Maps, Waze, L A Cabral e CTAs internos ---- */
function initAutoTracking() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!href) return;
    if (!_trackDebounced(a)) return;

    const origem = window.SARTEC_PAGE || document.title;

    if (href.includes('wa.me/')) {
      const tipo = href.includes(SARTEC.WPP_COPIAS) ? 'whatsapp_copias' : 'whatsapp_principal';
      // remove a query string (?text=...) antes de enviar para analytics: em páginas como a
      // lista escolar, a mensagem pode conter nome/WhatsApp digitados pelo usuário, e o valor
      // também pode passar do limite de 255 caracteres aceito pela Vercel Analytics.
      const targetUrl = href.split('?')[0];
      // defaultPrevented: a validação da página impediu a abertura do WhatsApp (ex.: lista escolar
      // sem nome da criança). O GA4 segue recebendo como antes; o PostHog descarta esse clique.
      trackWhatsappClick(origem, tipo, targetUrl, { bloqueado: e.defaultPrevented });
      return;
    }
    if (href.includes('google.com/maps') || href.includes('goo.gl/maps')) {
      trackStoreDirectionsClick(origem, 'maps', href);
      trackExternalClick(origem, 'maps', href);
      return;
    }
    if (href.includes('waze.com')) {
      trackStoreDirectionsClick(origem, 'waze', href);
      trackExternalClick(origem, 'waze', href);
      return;
    }
    if (href.includes('lacabral.vercel.app')) {
      trackExternalClick(origem, 'la_cabral', href);
      return;
    }

    const arquivo = href.split('?')[0].split('#')[0].split('/').pop();
    const ctaPorArquivo = {
      'lista-escolar.html': 'cta_lista_escolar',
      'produtos.html': 'cta_produtos',
      'empresas.html': 'cta_empresas',
      'escolas.html': 'cta_escolas',
      'copias.html': 'cta_copias',
    };
    if (ctaPorArquivo[arquivo]) {
      trackCtaClick(origem, ctaPorArquivo[arquivo], href);
    }
  });
}

/* ---- FAQs (details.faq-item) — "toggle" não borbulha, por isso captura ---- */
function initFaqTracking() {
  document.addEventListener('toggle', (e) => {
    const details = e.target;
    if (!details || details.tagName !== 'DETAILS') return;
    if (!details.classList.contains('faq-item')) return;
    if (!details.open) return;
    const pergunta = details.querySelector('summary')?.textContent.trim() || '';
    trackFaqOpen(window.SARTEC_PAGE || document.title, pergunta);
  }, true);
}

/* ---- Tempo de sessão por página ---- */
function initPageEngagementTracking() {
  const inicio = Date.now();
  let enviado = false;
  function enviar() {
    if (enviado) return;
    const segundos = Math.round((Date.now() - inicio) / 1000);
    if (segundos < 3) return;
    enviado = true;
    trackEvent('page_engagement_time', { engagement_seconds: segundos });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') enviar();
  });
  window.addEventListener('pagehide', enviar);
}

/* ---- Profundidade de scroll (25/50/75/90%), uma vez por página ---- */
function initScrollDepthTracking() {
  const marcos = [25, 50, 75, 90];
  const disparados = new Set();
  let ticking = false;

  function checar() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const alturaUtil = document.documentElement.scrollHeight - window.innerHeight;
    if (alturaUtil <= 0) return;
    const pct = (scrollTop / alturaUtil) * 100;
    marcos.forEach((m) => {
      if (pct >= m && !disparados.has(m)) {
        disparados.add(m);
        trackEvent('scroll_depth', { percent: m });
      }
    });
  }

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { checar(); ticking = false; });
  }, { passive: true });

  checar();
}

/* =========================================================
   HEADER
   ========================================================= */
let _menuListenersAdded = false;

function renderHeader(active) {
  window.SARTEC_PAGE = active || window.SARTEC_PAGE;
  const lk = (slug) => active === slug ? 'class="active"' : '';
  const wppSVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>`;

  const html = `
    <header class="site-header">
      <div class="container">
        <a href="index.html" class="brand">
          <img src="assets/logo-sartec-header.png" alt="Sartec Papelaria" />
        </a>
        <nav class="main-nav" id="main-nav">
          <a href="index.html" ${lk('home')}>Início</a>
          <a href="produtos.html" ${lk('produtos')}>Produtos</a>
          <a href="lista-escolar.html" ${lk('lista')}>Lista Escolar</a>
          <a href="empresas.html" ${lk('empresas')}>Empresas</a>
          <a href="escolas.html" ${lk('escolas')}>Escolas Parceiras</a>
          <a href="copias.html" ${lk('copias')}>Cópias e Impressão</a>
        </nav>
        <div class="header-actions">
          <a href="${montarWpp(SARTEC.WPP_PRINCIPAL, 'Olá! Vim pelo site da Sartec.')}"
             target="_blank" rel="noopener" class="btn-wpp-header">
            ${wppSVG}<span><span class="wpp-pre">Falar no </span>WhatsApp</span>
          </a>
          <button class="menu-toggle" id="menu-toggle" onclick="toggleMenu()" aria-label="Menu">
            <svg width="22" height="27" viewBox="0 0 24 29" fill="none" stroke="currentColor" stroke-width="2.5">
              <line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
              <polyline points="9,22 12,26 15,22" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    </header>
  `;
  document.getElementById('header-mount')?.insertAdjacentHTML('afterbegin', html);

  document.querySelectorAll('#main-nav a').forEach(a =>
    a.addEventListener('click', closeMenu)
  );

  if (!_menuListenersAdded) {
    document.addEventListener('click', e => {
      if (!document.querySelector('.site-header')?.contains(e.target)) closeMenu();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeMenu();
    });
    _menuListenersAdded = true;
  }
}

function closeMenu() {
  document.getElementById('main-nav')?.classList.remove('open');
}

function toggleMenu() {
  const nav = document.getElementById('main-nav');
  if (nav) nav.classList.toggle('open');
}

/* =========================================================
   FAIXA ENTREGA GRÁTIS (MARQUEE — home, após hero)
   ========================================================= */
function renderDeliveryFaixa() {
  const mount = document.getElementById('delivery-faixa-mount');
  if (!mount) return;

  const wpp = 'https://wa.me/5512981594959?text=Ol%C3%A1!%20Vim%20pelo%20site%20da%20Sartec%20e%20quero%20fazer%20um%20pedido.';

  const msg = 'Entrega grátis acima de R$ 100,00 em São José dos Campos';
  const items = [
    { ico: '🚚', texto: msg },
    { ico: '🚚', texto: msg },
    { ico: '🚚', texto: msg },
    { ico: '🚚', texto: msg },
    { ico: '🚚', texto: msg },
  ];

  const pills = items.map(i => `
    <a href="${wpp}" target="_blank" rel="noopener" class="escola-pill" tabindex="-1" aria-hidden="true">
      <span class="badge">${i.ico}</span>
      <span>${i.texto}</span>
    </a>
  `).join('');

  mount.innerHTML = `
    <a href="${wpp}" target="_blank" rel="noopener" class="escolas-faixa-link" aria-label="Entrega grátis em São José dos Campos para compras acima de R$ 100">
      <div class="escolas-faixa">
        <div class="faixa-track">
          ${pills}${pills}${pills}${pills}
        </div>
      </div>
    </a>
  `;
}

/* =========================================================
   FAIXA DE PARCERIA COM ESCOLAS (MARQUEE)
   ========================================================= */
const ESCOLAS_PARCEIRAS = [
  { slug: 'aster', nome: 'Colégio Aster' },
  { slug: 'azimute', nome: 'Centro Educacional Azimute' },
  { slug: 'castelinho-novo', nome: 'Escola Castelinho Novo' },
  { slug: 'catavento', nome: 'Colégio Catavento' },
  { slug: 'cesc', nome: 'CESC – Centro Educacional Sonho de Criança' },
  { slug: 'ciclo', nome: 'Colégio Ciclo' },
  { slug: 'colegio-evoluti', nome: 'Colégio Evoluti' },
  { slug: 'escola-crista-batista', nome: 'Escola Cristã Batista' },
  { slug: 'espaco-do-saber', nome: 'Escola Espaço do Saber' },
  { slug: 'espaco-natural', nome: 'Escola Espaço Natural' },
  // Só o símbolo (sem logotipo completo): o nome entra como legenda no cartão. Ver .parceira-legenda.
  { slug: 'estrelinha-magica', nome: 'E.E.I Estrelinha Mágica', legenda: true },
  { slug: 'jesus-eucaristico', nome: 'Educandário Jesus Eucarístico' },
  { slug: 'maria-das-dores', nome: 'Maria das Dores – Escola de Educação Infantil' },
  { slug: 'moppe', nome: 'Moppe' },
  { slug: 'pindorama', nome: 'Escola Pindorama' },
  { slug: 'serra-e-mar', nome: 'Serra&Mar' },
  { slug: 'teofilo-rezende', nome: 'Teófilo Rezende' },
  { slug: 'vale-magico', nome: 'Escola Infantil Vale Mágico' },
  { slug: 'vera-magaldi', nome: 'Centro Educacional Vera Magaldi' },
];

function renderEscolasFaixa() {
  const mount = document.getElementById('escolas-faixa-mount');
  if (!mount) return;

  const nomeHtml = (e) => e.nome.replace(/&/g, '&amp;');
  const img = (e, decorativa) => {
    const alt = decorativa ? '' : (e.legenda ? 'Símbolo da ' : 'Logomarca ') + nomeHtml(e);
    return `<img src="assets/escolas-parceiras/${e.slug}.webp" alt="${alt}" width="600" height="400" loading="lazy" decoding="async" />`;
  };
  // Legenda só para quem não tem logotipo completo; aria-hidden porque o alt do símbolo já traz o nome
  const item = (e, decorativa) => `<li class="parceiras-faixa-item${e.legenda ? ' parceira-com-legenda' : ''}">${img(e, decorativa)}${e.legenda ? `<span class="parceira-legenda" aria-hidden="true">${nomeHtml(e)}</span>` : ''}</li>`;
  // A segunda cópia existe só para o loop visual; fica oculta para tecnologias assistivas.
  const lista = (decorativa) => `
    <ul class="parceiras-faixa-set" role="list"${decorativa ? ' aria-hidden="true"' : ''}>
      ${ESCOLAS_PARCEIRAS.map(e => item(e, decorativa)).join('')}
    </ul>`;

  mount.innerHTML = `
    <section class="parceiras-faixa" id="parceiras" aria-labelledby="parceiras-faixa-titulo" style="--faixa-n:${ESCOLAS_PARCEIRAS.length}">
      <div class="parceiras-faixa-head">
        <div class="parceiras-faixa-copy">
          <h2 id="parceiras-faixa-titulo"><span class="parceiras-faixa-num">${ESCOLAS_PARCEIRAS.length}</span> escolas já são parceiras da Sartec</h2>
          <p>As famílias dessas escolas contam com desconto diferenciado nas listas escolares.</p>
        </div>
        <a class="parceiras-faixa-cta" href="escolas.html">Conheça a parceria <span aria-hidden="true">→</span></a>
      </div>
      <div class="parceiras-faixa-viewport">
        <div class="parceiras-faixa-track">
          ${lista(false)}${lista(true)}
        </div>
      </div>
    </section>
  `;
}

/* =========================================================
   FOOTER
   ========================================================= */
function renderFooter() {
  const html = `
    <footer class="site-footer">
      <div class="footer-accent-bar"></div>
      <div class="container footer-container">
        <div class="footer-grid">
          <div class="footer-brand">
            <div class="footer-logo-seal">
              <img src="assets/logo-sartec.png" alt="Sartec Papelaria" />
            </div>
            <p>Papelaria, informática, cópias e impressão. Atendimento personalizado e tudo organizado pra você.</p>
          </div>
          <div class="footer-col">
            <h4>Navegação</h4>
            <a href="index.html">Início</a>
            <a href="produtos.html">Produtos</a>
            <a href="lista-escolar.html">Lista Escolar</a>
            <a href="copias.html">Cópias e Impressão</a>
            <a href="empresas.html">Empresas</a>
            <a href="escolas.html">Escolas Parceiras</a>
          </div>
          <div class="footer-col">
            <h4>Loja e contato</h4>
            <p>${SARTEC.ENDERECO}</p>
            <p>CEP: ${SARTEC.CEP}</p>
            <p>${SARTEC.HORARIO}</p>
            <a href="tel:+${SARTEC.WPP_PRINCIPAL}">${SARTEC.TELEFONE_DISPLAY}</a>
            <a href="tel:+${SARTEC.TELEFONE_FIXO}">${SARTEC.TELEFONE_FIXO_DISPLAY}</a>
            <a href="mailto:${SARTEC.EMAIL}">${SARTEC.EMAIL}</a>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <div class="container footer-bottom-inner">
          <span>© 2026 Sartec Papelaria e Informática &nbsp;·&nbsp; CNPJ: ${SARTEC.CNPJ}</span>
          <span>Implementado pela <a href="https://lacabral.vercel.app/" target="_blank" rel="noopener" class="footer-partner-link">L A Cabral</a></span>
          <span><button type="button" class="footer-privacy-link" data-abrir-privacidade>Preferências de privacidade</button></span>
          <span class="footer-ai-note">Algumas imagens deste site foram geradas ou editadas com inteligência artificial para fins ilustrativos.</span>
        </div>
      </div>
    </footer>
  `;
  document.getElementById('footer-mount')?.insertAdjacentHTML('beforeend', html);
}

/* =========================================================
   FAB
   ========================================================= */
function renderFab(modo) {
  const isCopias = modo === 'copias';
  const numero = isCopias ? SARTEC.WPP_COPIAS : SARTEC.WPP_PRINCIPAL;
  const msg = isCopias
    ? 'Olá! Vim pelo site da Sartec e quero falar com o setor de cópias e impressão.'
    : 'Olá! Vim pelo site da Sartec.';
  const cls = isCopias ? 'fab-wpp copias' : 'fab-wpp';
  const label = isCopias ? 'WhatsApp Cópias' : 'Falar no WhatsApp';
  const sub = isCopias ? '<span class="sub">Setor de impressão</span>' : '';
  const html = `
    <a href="${montarWpp(numero, msg)}" target="_blank" rel="noopener" class="${cls}" aria-label="${label}">
      <svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
      </svg>
      <span class="label">${label}${sub}</span>
    </a>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
}

/* =========================================================
   PAGE TRANSITIONS (page-transition)
   ========================================================= */
function initPageTransitions() {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      document.body.classList.remove('is-leaving');
    }
  });

  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a');
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    const target = anchor.getAttribute('target');

    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    if (!href || 
        target === '_blank' || 
        e.defaultPrevented ||
        href.startsWith('#') || 
        href.startsWith('mailto:') || 
        href.startsWith('tel:') || 
        href.startsWith('javascript:') || 
        href.includes('wa.me') ||
        (href.includes('//') && !href.includes(window.location.host))) {
      return;
    }

    e.preventDefault();
    document.body.classList.add('is-leaving');

    setTimeout(() => {
      window.location.href = href;
    }, 150);
  });
}

/* =========================================================
   HOME — ANIMATED LIST PREVIEW
   ========================================================= */
function initHomeListPreview() {
  const panel       = document.getElementById('home-list-preview');
  if (!panel) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const uploadArea  = document.getElementById('hlp-upload-area');
  const analisarBtn = document.getElementById('hlp-analisar-btn');
  const analysisRow = document.getElementById('hlp-analysis-row');
  const itemsArea   = document.getElementById('hlp-items-area');
  const footerEl    = document.getElementById('hlp-footer');

  const qty3        = document.getElementById('hlp-qty-3');
  const inc4        = document.getElementById('hlp-inc-4');
  const exc4        = document.getElementById('hlp-exc-4');
  const counter     = document.getElementById('hlp-footer-count');

  const summaryEl   = document.getElementById('hlp-summary');
  const summarySend = document.getElementById('hlp-summary-send');
  const wappEl      = document.getElementById('hlp-wapp');
  const wappBubble  = document.getElementById('hlp-wapp-bubble');
  const wappInput   = document.getElementById('hlp-wapp-input');
  const wappSend    = document.getElementById('hlp-wapp-send');
  const confirmEl   = document.getElementById('hlp-confirm');
  const allCards    = panel.querySelectorAll('.hlp-card');

  function clearActive() { allCards.forEach(c => c.classList.remove('hlp-is-active')); }
  function activate(id)  { clearActive(); const c = document.getElementById(id); if (c) c.classList.add('hlp-is-active'); }

  function clickFx(el, cb) {
    if (el) {
      el.classList.add('hlp-clicking');
      setTimeout(() => el.classList.remove('hlp-clicking'), 160);
    }
    setTimeout(cb, 180);
  }

  function stepQtyFast(el, target, gap, cycleId, cb) {
    if (!el) { if (cb) cb(); return; }
    const current = parseInt(el.textContent, 10);
    if (current === target) { if (cb) cb(); return; }
    const dir = target > current ? 1 : -1;
    const wrap = el.closest('.hlp-qty');
    const btns = wrap ? wrap.querySelectorAll('.hlp-qty-btn') : [];
    const btn  = btns.length ? (dir > 0 ? btns[btns.length - 1] : btns[0]) : null;
    if (btn) { btn.classList.add('hlp-clicking'); setTimeout(() => btn.classList.remove('hlp-clicking'), 70); }
    el.textContent = String(current + dir);
    setTimeout(() => {
      if (cycleId !== activeCycle) return;
      stepQtyFast(el, target, gap, cycleId, cb);
    }, gap);
  }

  function reset() {
    if (uploadArea)  uploadArea.style.display  = '';
    if (itemsArea)   itemsArea.style.display   = '';
    if (footerEl)    footerEl.style.display    = '';
    if (summaryEl)   summaryEl.classList.remove('hlp-summary-visible');
    if (wappEl)      wappEl.classList.remove('hlp-wapp-visible');
    if (wappBubble)  wappBubble.classList.remove('hlp-wapp-bubble-visible');
    if (wappInput)   wappInput.style.visibility = '';
    if (confirmEl)   confirmEl.classList.remove('hlp-confirm-visible');
    if (analisarBtn) {
      analisarBtn.textContent = 'Analisar lista';
      analisarBtn.classList.remove('hlp-analisando');
      analisarBtn.style.display = '';
    }
    if (analysisRow) analysisRow.style.display = '';
    allCards.forEach(c => c.classList.remove('hlp-card-in', 'hlp-is-active', 'hlp-excluido'));
    if (qty3)    qty3.textContent = '8';
    if (inc4)    inc4.classList.add('hlp-ativo');
    if (exc4)    exc4.classList.remove('hlp-ativo');
    if (counter) counter.textContent = '5 itens para comprar';
  }

  let activeCycle = 0;

  function cascadeCards(cycleId, cb) {
    const cards = Array.from(allCards);
    function addNext(i) {
      if (cycleId !== activeCycle) return;
      if (i >= cards.length) { if (cb) setTimeout(cb, 160); return; }
      cards[i].classList.add('hlp-card-in');
      setTimeout(() => addNext(i + 1), 100);
    }
    addNext(0);
  }

  function cycle(cycleId) {
    if (cycleId !== activeCycle) return;
    reset();

    // Fase 0 — PDF selecionado (450ms)
    setTimeout(() => {
      if (cycleId !== activeCycle) return;

      // Fase 1 — clicar "Analisar lista"
      clickFx(analisarBtn, () => {
        if (cycleId !== activeCycle) return;
        if (analisarBtn) { analisarBtn.textContent = 'Analisando...'; analisarBtn.classList.add('hlp-analisando'); }

        // Fase 2 — análise com spinner
        setTimeout(() => {
          if (cycleId !== activeCycle) return;
          if (analisarBtn) analisarBtn.style.display = 'none';
          if (analysisRow) analysisRow.style.display = 'flex';

          setTimeout(() => {
            if (cycleId !== activeCycle) return;

            // Fase 3 — itens em cascata
            if (uploadArea) uploadArea.style.display = 'none';
            if (itemsArea)  itemsArea.style.display  = 'block';
            if (footerEl)   footerEl.style.display   = 'flex';

            cascadeCards(cycleId, () => {
              if (cycleId !== activeCycle) return;

              // Fase 4 — Lápis grafite: 8 → 3 (sem personalização por item; as especificações já vêm da lista)
                          setTimeout(() => {
                            if (cycleId !== activeCycle) return;
                            activate('hlpc-3');
                            stepQtyFast(qty3, 3, 110, cycleId, () => {

                              // Fase 5 — Tesoura: Já tenho
                              setTimeout(() => {
                                if (cycleId !== activeCycle) return;
                                clearActive();
                                activate('hlpc-4');
                                setTimeout(() => {
                                  if (cycleId !== activeCycle) return;
                                  clickFx(exc4, () => {
                                    if (cycleId !== activeCycle) return;
                                    const card4 = document.getElementById('hlpc-4');
                                    if (card4) card4.classList.add('hlp-excluido');
                                    if (inc4)  inc4.classList.remove('hlp-ativo');
                                    if (exc4)  exc4.classList.add('hlp-ativo');
                                    if (counter) counter.textContent = '4 itens para comprar';

                                    // Fase 6 — Resumo
                                    setTimeout(() => {
                                      if (cycleId !== activeCycle) return;
                                      clearActive();
                                      if (summaryEl) summaryEl.classList.add('hlp-summary-visible');

                                      // Fase 6b — Clicar "Enviar lista para orçamento"
                                      setTimeout(() => {
                                        if (cycleId !== activeCycle) return;
                                        clickFx(summarySend, () => {
                                          if (cycleId !== activeCycle) return;
                                          if (summaryEl) summaryEl.classList.remove('hlp-summary-visible');

                                          // Fase 7 — WhatsApp
                                          setTimeout(() => {
                                            if (cycleId !== activeCycle) return;
                                            if (wappEl) wappEl.classList.add('hlp-wapp-visible');

                                            // Fase 7b — Clicar "Enviar" no WhatsApp
                                            setTimeout(() => {
                                              if (cycleId !== activeCycle) return;
                                              clickFx(wappSend, () => {
                                                if (cycleId !== activeCycle) return;
                                                if (wappInput) wappInput.style.visibility = 'hidden';
                                                if (wappBubble) {
                                                  wappBubble.offsetHeight;
                                                  wappBubble.classList.add('hlp-wapp-bubble-visible');
                                                }

                                                // Fase 8 — Confirmação
                                                setTimeout(() => {
                                                  if (cycleId !== activeCycle) return;
                                                  if (wappEl)    wappEl.classList.remove('hlp-wapp-visible');
                                                  if (confirmEl) confirmEl.classList.add('hlp-confirm-visible');

                                                  setTimeout(() => {
                                                    if (cycleId !== activeCycle) return;
                                                    setTimeout(() => cycle(cycleId), 350);
                                                  }, 2500);
                                                }, 750);
                                              });
                                            }, 950);
                                          }, 240);
                                        });
                                      }, 950);
                                    }, 480);
                                  });
                                }, 360);
                              }, 230);
                            });
                          }, 450);
            });

          }, 900);
        }, 210);
      });
    }, 450);
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = ++activeCycle;
        setTimeout(() => cycle(id), 500);
      } else {
        activeCycle++;
        reset();
      }
    });
  }, { threshold: 0.3 });

  io.observe(panel);
}

/* =========================================================
   FAIXA L A CABRAL COMPACTA (páginas internas)
   ========================================================= */
function renderLaCabralCompact() {
  const mount = document.getElementById('la-cabral-compact-mount');
  if (!mount) return;
  mount.innerHTML = `
    <div class="la-cabral-compact">
      <div class="la-cabral-compact-inner">
        <div class="la-cabral-compact-copy">
          <span class="la-cabral-compact-label">L A Cabral</span>
          <span class="la-cabral-compact-sep"></span>
          <span class="la-cabral-compact-text">Experiência digital desenvolvida pela L A Cabral — automação e organização de operações para pequenos negócios.</span>
        </div>
        <a href="https://lacabral.vercel.app/" target="_blank" rel="noopener" class="la-cabral-compact-btn">
          Conhecer
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </a>
      </div>
    </div>
  `;
}

/* =========================================================
   INIT
   ========================================================= */
window.SartecInit = function ({ active, fab }) {
  document.addEventListener('DOMContentLoaded', () => {
    renderHeader(active);
    renderDeliveryFaixa();
    renderEscolasFaixa();
    renderLaCabralCompact();
    renderFooter();
    renderFab(fab || 'principal');
    initPageTransitions();
    initHomeListPreview();

    // Analytics — iniciado depois de header, footer e FAB estarem no DOM
    initAutoTracking();
    if (funilPaginaDaLista()) funilRegistrar('lista_page_view');
    initFaqTracking();
    initPageEngagementTracking();
    initScrollDepthTracking();
  });
};
