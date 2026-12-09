/* Fase B — UX mobile da revisão + responsividade + screenshots.
   Carregado por tests/lista-escolar.e2e.mjs (não rodar direto). */
import path from 'node:path';

const VIEWPORTS = [
  { w: 375, h: 812, mobile: true },
  { w: 390, h: 844, mobile: true },
  { w: 430, h: 932, mobile: true },
  { w: 768, h: 1024, mobile: true },
  { w: 1024, h: 768, mobile: false },
  { w: 1440, h: 900, mobile: false },
];

export async function faseMobile(ctx) {
  const { browser, base, teste, igual, ok, abrir, preencherResponsavel, fixture, SHOTS, RESPOSTA_OK } = ctx;
  console.log('\n# Fase B — UX mobile, responsividade e screenshots');

  const shot = (page, w, nome, opts = {}) => page.screenshot({ path: path.join(SHOTS, `${w}-${nome}.png`), ...opts });
  const overflowH = (page) => page.evaluate(() => {
    const larg = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= larg + 1) return null;
    const culpado = [...document.querySelectorAll('body *')].find(e => e.getBoundingClientRect().right > larg + 1 && getComputedStyle(e).position !== 'fixed');
    return `scrollWidth ${document.documentElement.scrollWidth} > ${larg}; ex.: <${culpado?.tagName.toLowerCase()} class="${culpado?.className}">`;
  });
  const rolarPara = async (page, sel, bloco = 'start') => {
    await page.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ block: b }), [sel, bloco]);
    await page.waitForTimeout(220);
  };

  async function ateResultado(s, w) {
    const { page } = s;
    await preencherResponsavel(page);
    await page.setInputFiles('#arquivo', [fixture('b1.png', 3000)]);
    await page.setInputFiles('#arquivo', [fixture('b2.png', 3100)]);
    await page.click('#btn-analisar');
    await page.waitForSelector('#estado-resultado.ativo');
    await page.waitForTimeout(300);
  }

  // ------------------------------------------------------------------
  // Responsividade + screenshots, em todas as larguras pedidas
  // ------------------------------------------------------------------
  for (const v of VIEWPORTS) {
    await teste(`B1 ${v.w}px: sem scroll horizontal em upload, páginas, revisão, final e sucesso (+ screenshots)`, async () => {
      const s = await abrir(browser, base, { viewport: { width: v.w, height: v.h }, mobile: v.mobile });
      const { page } = s;
      const estados = [];
      estados.push(['upload', await overflowH(page)]);
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '01-upload-vazio');
      await page.evaluate(() => window.scrollTo(0, document.querySelector('.le-upload-mascote').getBoundingClientRect().top + scrollY - 130));
      await page.waitForTimeout(250);
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '02-upload-vermelho');

      await preencherResponsavel(page);
      await page.setInputFiles('#arquivo', [fixture('v1.png', 3000)]);
      await page.setInputFiles('#arquivo', [fixture('v2.png', 3100)]);
      await rolarPara(page, '#grupo-arquivos', 'center');
      estados.push(['upload-com-paginas', await overflowH(page)]);
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '03-upload-com-paginas');

      await page.click('#btn-analisar');
      await page.waitForSelector('#estado-resultado.ativo');
      await page.waitForTimeout(350);
      await page.evaluate(() => window.scrollTo(0, 0));
      await rolarPara(page, '#le-revisao-topo', 'start');
      estados.push(['revisao-topo', await overflowH(page)]);
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '04-revisao-etapa-1');

      await rolarPara(page, '#le-etapa-2', 'start');
      estados.push(['etapa-2', await overflowH(page)]);
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '05-revisao-etapa-2');

      await rolarPara(page, '#bloco-preferencia', 'start');
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '06-criterio-orcamento');

      await rolarPara(page, '#le-etapa-3', 'start');
      estados.push(['etapa-3', await overflowH(page)]);
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '07-revisao-etapa-3-itens');

      await rolarPara(page, '#le-etapa-4', 'start');
      estados.push(['etapa-4', await overflowH(page)]);
      if (v.w <= 430 || v.w === 1440) await shot(page, v.w, '08-revisao-etapa-4-envio');

      if (v.w <= 430) {
        await page.evaluate(() => document.querySelector('.le-depois-det')?.setAttribute('open', ''));
        await rolarPara(page, '.le-depois', 'start');
        await shot(page, v.w, '09-depois-do-envio-aberto');
        estados.push(['depois-aberto', await overflowH(page)]);
        await page.evaluate(() => document.querySelector('.le-depois-det')?.removeAttribute('open'));
      }
      if (v.w === 390) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(200);
        await shot(page, v.w, '10-revisao-pagina-inteira', { fullPage: true });
      }

      // Sucesso (clique válido no CTA do WhatsApp; abre popup que ignoramos)
      await page.fill('#aluno-nome', 'Aluno Teste');
      await page.fill('#aluno-cor', 'qualquer cor');
      await page.evaluate(() => { document.getElementById('btn-enviar').removeAttribute('target'); document.getElementById('btn-enviar').addEventListener('click', e => e.preventDefault(), true); });
      await page.click('#btn-enviar', { force: true });
      await page.waitForSelector('#estado-sucesso.ativo');
      await page.waitForTimeout(700);
      estados.push(['sucesso', await overflowH(page)]);
      if (v.w <= 430) await shot(page, v.w, '11-sucesso');

      const falhas = estados.filter(([, e]) => e);
      ok(falhas.length === 0, 'scroll horizontal em: ' + falhas.map(([n, e]) => `${n} (${e})`).join('; '));
      igual(s.erros, [], 'erros de JS na página');
      await s.ctx.close();
    });
  }

  // ------------------------------------------------------------------
  // Comportamento mobile (390)
  // ------------------------------------------------------------------
  await teste('B2 mobile: etapa 1 mostra resumo e só abre os 4 campos em "Editar" (ids preservados)', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    igual(await page.locator('#meta-resumo-escola').innerText(), 'Centro Educacional Azim', 'escola');
    igual(await page.locator('#meta-resumo-detalhe').innerText(), 'Infantil I · Educação Infantil · 2026', 'detalhe');
    ok(await page.locator('#meta-escola').isHidden(), 'campos escondidos');
    igual(await page.locator('#meta-editar').getAttribute('aria-expanded'), 'false', 'aria-expanded fechado');
    await page.click('#meta-editar');
    for (const id of ['meta-escola', 'meta-anoSerie', 'meta-segmento', 'meta-anoLetivo']) ok(await page.locator('#' + id).isVisible(), id + ' visível');
    igual(await page.locator('#meta-editar').getAttribute('aria-expanded'), 'true', 'aria-expanded aberto');
    await page.fill('#meta-anoLetivo', '2027');
    igual(await page.locator('#meta-resumo-detalhe').innerText(), 'Infantil I · Educação Infantil · 2027', 'resumo acompanha a edição');
    igual(await page.evaluate(() => estado.rascunho.metadados.anoLetivo), '2027', 'estado atualizado');
    await page.click('#meta-editar');
    ok(await page.locator('#meta-escola').isHidden(), 'fecha de novo');
    await s.ctx.close();
  });

  await teste('B3 desktop (1440): etapa 1 continua com os 4 inputs visíveis, sem resumo nem barra compacta', async () => {
    const s = await abrir(browser, base, { viewport: { width: 1440, height: 900 } });
    const { page } = s;
    await ateResultado(s);
    for (const id of ['meta-escola', 'meta-anoSerie', 'meta-segmento', 'meta-anoLetivo']) ok(await page.locator('#' + id).isVisible(), id + ' visível');
    ok(await page.locator('.meta-resumo').isHidden(), 'resumo escondido no desktop');
    ok(await page.locator('#le-barra').isHidden(), 'barra compacta escondida no desktop');
    igual(await page.evaluate(() => getComputedStyle(document.querySelector('.acoes-finais')).position), 'sticky', 'barra final segue sticky no desktop');
    igual(await page.locator('.le-etapas li').count(), 4, '4 etapas');
    ok(await page.locator('.le-etapas-txt').first().isVisible(), 'cards de etapas com texto no desktop');
    ok(await page.locator('.le-guia-corpo').isVisible(), 'guia completo no desktop');
    ok(await page.locator('.le-guia-mob').isHidden(), 'guia curto escondido no desktop');
    ok(await page.locator('.le-depois-desk').isVisible() && await page.locator('.le-depois-mob').isHidden(), 'depois do envio: 4 cards no desktop');
    ok((await page.locator('#aluno-nome').evaluate(e => e.closest('label').innerText)).includes('Nome da criança/aluno'), 'rótulo longo no desktop');
    await s.ctx.close();
  });

  await teste('B4 mobile: copy curta da criança + critério só informativo, mensagem com "Mais econômico"', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    igual(await page.locator('#le-et2-t').innerText(), 'Sobre a criança', 'título etapa 2');
    const rotulos = await page.locator('#bloco-aluno label').evaluateAll(ls => ls.map(l => l.innerText.replace(/\s+/g, ' ').trim()));
    ok(rotulos[0].startsWith('Nome'), 'rótulo nome: ' + rotulos[0]);
    ok(rotulos[1].startsWith('O que ela gosta?'), 'rótulo gosto: ' + rotulos[1]);
    ok(rotulos[1].includes('Opcional'), 'preferência geral opcional');
    ok(rotulos[2].includes('Alguma observação?') && rotulos[2].includes('Opcional'), 'obs opcional');
    // critério do orçamento: só informativo, sem seletor; mensagem mantém "Mais econômico"
    igual(await page.locator('.preferencia-option, #bloco-preferencia button').count(), 0, 'sem seletor de critério');
    ok((await page.locator('#bloco-preferencia').innerText()).includes('opções econômicas disponíveis'), 'texto informativo');
    igual(await page.evaluate(() => estado.rascunho.preferenciaGeral), 'economico', 'valor interno');
    await page.fill('#aluno-nome', 'Aluno');
    await page.fill('#aluno-cor', 'azul');
    const href = decodeURIComponent(await page.locator('#btn-enviar').getAttribute('href'));
    ok(href.includes('Critério para o orçamento: Mais econômico'), 'contrato do CRM preservado');
    const alturas = [Math.round(await page.locator('#bloco-preferencia').evaluate(e => e.getBoundingClientRect().height))];
    console.log('       altura do bloco informativo do critério (390px):', alturas.join(', '));
    await s.ctx.close();
  });

  await teste('B5 cards: nome, especificações, marca indicada, "O que é este item?", quantidade e Quero comprar/Já tenho', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    const textoGrid = await page.locator('#itens-grid').innerText();
    ok(!/não informada/i.test(textoGrid), 'texto negativo ainda aparece');
    const comMarca = await page.locator('.item-card .marca-sugerida').count();
    igual(comMarca, ITENS_COM_MARCA, 'cards com marca indicada');
    ok((await page.locator('.item-card .marca-sugerida').first().innerText()).includes('Tilibra'), 'marca indicada na lista aparece');
    // sem personalização individual: nenhum campo, link ou seletor extra no card
    igual(await page.locator('.item-card input, .item-card select, .item-card textarea').count(), 0, 'sem campos no card');
    igual(await page.locator('.item-card .marca-preferencia-toggle, .item-card .marca-preferencia-input').count(), 0, 'personalização removida');
    igual(await page.locator('.item-card a').count(), 8, 'só o link de ajuda em cada card');
    igual(await page.locator('.item-card .item-img-buscar').first().innerText(), 'O que é este item?', 'link "O que é este item?" restaurado');
    ok((await page.locator('.item-card .item-img-buscar').first().getAttribute('href')).startsWith('https://www.google.com/search?tbm=isch&q='), 'busca de imagens');
    igual(await page.locator('.item-card').first().locator('button').allInnerTexts(), ['−', '+', 'Quero comprar', 'Já tenho'], 'controles do card');
    await page.locator('.item-card [data-acao="mais"]').first().click();
    igual(await page.evaluate(() => estado.rascunho.itens[0].qty), 5, 'quantidade');
    await page.locator('.item-card [data-acao="excluir"]').first().click();
    igual(await page.locator('.item-card [data-acao="excluir"]').first().getAttribute('aria-pressed'), 'true', 'aria-pressed Já tenho');
    igual(await page.locator('#counter-tem').innerText(), '1 já tenho', 'contador');
    igual(await page.locator('#le-barra-itens').innerText(), '7 itens', 'barra compacta acompanha');
    igual(await page.locator('#btn-marcar-todos-tem').innerText(), 'Marcar todos como "Já tenho"', 'rótulo do "marcar todos" (ainda há inclusos)');
    await page.click('#btn-marcar-todos-tem');
    igual(await page.locator('#btn-marcar-todos-tem').innerText(), 'Marcar todos como "Quero comprar"', 'rótulo sincronizado');
    igual(await page.locator('#le-barra-itens').innerText(), '0 itens', 'barra com 0');
    await s.ctx.close();
  });

  await teste('B6 mobile: guia curto da etapa 3 (Azul + chips) no lugar do texto longo', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    ok(await page.locator('.le-guia-corpo').isHidden(), 'texto longo escondido');
    igual(await page.locator('.le-guia-mob-titulo').innerText(), 'Só ajuste o que precisar.', 'título curto');
    igual(await page.locator('.le-chips li').allInnerTexts(), ['Quero comprar', 'Já tenho', 'Quantidade'], 'chips');
    ok(await page.locator('.le-guia-mascote').isVisible(), 'Azul visível');
    const h = await page.locator('.le-guia').evaluate(e => Math.round(e.getBoundingClientRect().height));
    console.log('       altura do guia (390px):', h);
    ok(h <= 110, 'guia compacto: ' + h);
    await s.ctx.close();
  });

  await teste('B7 mobile: progresso "Passo N de 4" acompanha a rolagem e as âncoras funcionam', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    const passo = () => page.locator('#le-passo-atual').innerText();
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(250);
    igual(await passo(), 'Passo 1 de 4 · Conferir a lista', 'passo 1');
    await rolarPara(page, '#le-etapa-2', 'start');
    igual(await passo(), 'Passo 2 de 4 · Dados da criança', 'passo 2');
    await rolarPara(page, '#le-etapa-3', 'start');
    igual(await passo(), 'Passo 3 de 4 · Materiais', 'passo 3');
    await rolarPara(page, '#le-etapa-4', 'start');
    ok((await passo()).startsWith('Passo 4 de 4'), 'passo 4: ' + await passo());
    igual(await page.locator('.le-etapas a[aria-current="step"]').count(), 1, 'um passo atual');
    igual(await page.locator('.le-etapas-txt').nth(1).textContent(), 'Dados e critério', 'nome acessível da âncora (texto só oculto visualmente)');
    igual(await page.locator('.le-etapas-txt').nth(1).evaluate(e => { const r = e.getBoundingClientRect(); return r.width <= 1 && r.height <= 1; }), true, 'texto da âncora oculto visualmente');
    // âncora do passo 2 navega
    await page.locator('.le-etapas a').nth(1).click();
    await page.waitForTimeout(500);
    const topo = await page.locator('#le-etapa-2').evaluate(e => Math.round(e.getBoundingClientRect().top));
    ok(topo >= 100 && topo < 400, 'âncora leva à etapa 2 sem ficar sob o header/progresso (top=' + topo + ')');
    await s.ctx.close();
  });

  await teste('B8 mobile: barra compacta ~66px, "Continuar" leva ao envio, some quando o CTA completo aparece', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
    ok(await page.locator('#le-barra').evaluate(e => e.classList.contains('visivel')), 'barra visível nos passos 1–3');
    const h = await page.locator('#le-barra').evaluate(e => Math.round(e.getBoundingClientRect().height));
    console.log('       altura da barra compacta (390px):', h);
    ok(h >= 56 && h <= 72, 'altura 56–72px: ' + h);
    igual(await page.locator('#le-barra .le-barra-btn').innerText(), 'Revisar e enviar', 'CTA da barra');
    // não duplica o CTA final: o link de WhatsApp não está na barra
    igual(await page.locator('#le-barra a').count(), 0, 'barra não tem o CTA do WhatsApp');
    await page.click('#btn-continuar');
    await page.waitForTimeout(900);
    const topo4 = await page.locator('#le-etapa-4').evaluate(e => Math.round(e.getBoundingClientRect().top));
    ok(topo4 < 300, 'foi para a etapa 4 (top=' + topo4 + ')');
    const cta = await page.locator('#btn-enviar').evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; });
    ok(cta.top >= 0 && cta.bottom <= cta.vh, 'CTA completo visível: ' + JSON.stringify(cta));
    ok(!(await page.locator('#le-barra').evaluate(e => e.classList.contains('visivel'))), 'barra compacta some no envio');
    ok(await page.locator('#btn-recomecar').isVisible() && await page.locator('#btn-adicionar-lista').isVisible(), 'ações secundárias acessíveis abaixo');
    igual(await page.locator('#btn-enviar').innerText(), 'Enviar lista para orçamento', 'CTA completo');
    igual(await page.evaluate(() => getComputedStyle(document.querySelector('.acoes-finais')).position), 'static', 'sem sticky grande no mobile');
    // limpar pedido e adicionar nova lista continuam funcionando fora da barra
    await page.click('#btn-adicionar-lista');
    await page.waitForSelector('#estado-upload.ativo');
    await s.ctx.close();
  });

  await teste('B9 mobile: a barra não cobre campo em foco (some com o teclado) e não cobre campos em nenhuma rolagem', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    await page.focus('#aluno-cor');
    ok(!(await page.locator('#le-barra').evaluate(e => getComputedStyle(e).visibility === 'visible')), 'barra oculta com campo em foco');
    await page.evaluate(() => document.activeElement.blur());
    await page.waitForTimeout(100);
    // campos centralizados (como o app faz ao validar) nunca ficam sob a barra
    for (const sel of ['#aluno-nome', '#aluno-cor', '#aluno-obs', '#meta-escola']) {
      if (sel === '#meta-escola') await page.click('#meta-editar');
      await rolarPara(page, sel, 'center');
      const r = await page.evaluate((q) => {
        const el = document.querySelector(q).getBoundingClientRect(); const b = document.getElementById('le-barra');
        const vis = b.classList.contains('visivel') && getComputedStyle(b).visibility === 'visible';
        const br = b.getBoundingClientRect();
        return { vis, cobre: vis && el.bottom > br.top && el.top < br.bottom };
      }, sel);
      ok(!r.cobre, `${sel} coberto pela barra`);
    }
    // e a rolagem nativa de foco (sem blocos explícitos) respeita o scroll-padding
    const pad = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom);
    ok(parseInt(pad) >= 80, 'scroll-padding-bottom aplicado: ' + pad);
    await s.ctx.close();
  });

  await teste('B10 mobile: "Depois do envio" com <details> acessível por teclado; desktop mostra 4 cards', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    igual(await page.locator('.le-depois-mob h2').innerText(), 'Depois do envio', 'título');
    ok((await page.locator('.le-depois-mob p').innerText()).includes('manda seu orçamento pelo WhatsApp'), 'resumo');
    ok(await page.locator('.le-depois-det li').first().isHidden(), 'passos fechados');
    await page.locator('.le-depois-det summary').focus();
    await page.keyboard.press('Enter');
    ok(await page.locator('.le-depois-det li').first().isVisible(), 'abre com Enter');
    igual(await page.locator('.le-depois-det li').count(), 4, 'quatro passos');
    await page.keyboard.press('Space');
    ok(await page.locator('.le-depois-det li').first().isHidden(), 'fecha com Espaço');
    ok(await page.locator('.le-depois-desk').isHidden(), 'cards grandes escondidos no mobile');
    await s.ctx.close();
  });

  await teste('B11 Vermelho: acima do card, sem bloquear clique, sem cobrir campos/texto e sem overflow', async () => {
    for (const v of VIEWPORTS) {
      const s = await abrir(browser, base, { viewport: { width: v.w, height: v.h }, mobile: v.mobile });
      const { page } = s;
      await rolarPara(page, '#estado-upload', 'start');
      const r = await page.evaluate(() => {
        const m = document.querySelector('.le-upload-mascote');
        const mr = m.getBoundingClientRect();
        const card = document.querySelector('#estado-upload .form-card');
        const zM = +getComputedStyle(m).zIndex, zC = +getComputedStyle(card).zIndex;
        const inter = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const alvos = ['#nome', '#whatsapp', '#upload-area', '#btn-analisar', '.form-upload-intro strong', '.form-upload-intro p'];
        const cobertos = alvos.filter(q => { const e = document.querySelector(q); return e && inter(mr, e.getBoundingClientRect()); });
        // elementFromPoint ignora pointer-events:none; se achar o mascote, ele bloquearia o clique
        const pts = [[.25, .25], [.5, .5], [.75, .75], [.5, .9], [.9, .5]].map(([fx, fy]) => document.elementFromPoint(mr.left + mr.width * fx, mr.top + mr.height * fy));
        const bloqueia = pts.some(e => e && e.closest('.le-upload-mascote'));
        return { pe: getComputedStyle(m).pointerEvents, peImg: getComputedStyle(m.querySelector('img')).pointerEvents, zM, zC, cobertos, bloqueia, top: Math.round(mr.top), bottom: Math.round(mr.bottom), cardTop: Math.round(card.getBoundingClientRect().top), esquerda: Math.round(mr.left), direita: Math.round(mr.right), vw: innerWidth };
      });
      ok(r.pe === 'none' && r.peImg === 'none', `${v.w}: pointer-events ${r.pe}/${r.peImg}`);
      ok(r.zM > r.zC, `${v.w}: z-index do Vermelho (${r.zM}) deve ficar acima do card (${r.zC})`);
      igual(r.cobertos, [], `${v.w}: Vermelho cobre elementos`);
      ok(!r.bloqueia, `${v.w}: Vermelho bloqueia clique`);
      ok(r.direita <= r.vw + 1 && r.esquerda >= -1, `${v.w}: Vermelho fora da viewport (${r.esquerda}..${r.direita} de ${r.vw})`);
      ok(await overflowH(page) === null, `${v.w}: overflow horizontal`);
      await s.ctx.close();
    }
  });

  await teste('B12 mobile: o upload continua clicável por baixo do Vermelho (abre o seletor de arquivos)', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#upload-area').tap()]);
    ok(!!chooser, 'seletor aberto');
    await s.ctx.close();
  });

  await teste('B13 mobile: faixa L A Cabral mais fina que antes e autoria preservada', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    const h = await page.locator('.le-cabral .la-cabral-compact').evaluate(e => Math.round(e.getBoundingClientRect().height));
    console.log('       altura da faixa L A Cabral (390px):', h);
    ok(h <= 42, 'faixa fina: ' + h);
    ok(/L A Cabral/i.test(await page.locator('.le-cabral').textContent()), 'autoria preservada');
    await s.ctx.close();
  });

  await teste('B14 restauração: recarregar com pedido salvo volta à revisão, com barra e progresso funcionando', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    page.on('dialog', d => d.accept());
    await ateResultado(s);
    await page.fill('#aluno-nome', 'Aluno Restaurado');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#estado-resultado.ativo');
    ok(await page.locator('#pedido-salvo-banner').isVisible(), 'banner de restauração');
    igual(await page.locator('#aluno-nome').inputValue(), 'Aluno Restaurado', 'campo restaurado');
    igual(await page.locator('#meta-resumo-escola').innerText(), 'Centro Educacional Azim', 'resumo restaurado');
    await page.evaluate(() => window.scrollTo(0, 5)); await page.waitForTimeout(300);
    ok(/^Passo \d de 4/.test(await page.locator('#le-passo-atual').innerText()), 'progresso ativo');
    ok(await page.locator('#le-barra').evaluate(e => e.classList.contains('visivel')), 'barra visível');
    igual(await page.locator('#le-barra-itens').innerText(), '8 itens', 'contagem restaurada');
    igual(await page.evaluate(() => arquivosSelecionados.length), 0, 'coleção de arquivos não é restaurada (File não persiste)');
    await shot(page, 390, '12-restaurado');
    await s.ctx.close();
  });

  await teste('B15 uma lista e múltiplas listas no mobile: faixa, troca e total do pedido', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    await page.fill('#aluno-nome', 'Criança Um');
    await page.fill('#aluno-cor', 'azul');
    await page.click('#btn-adicionar-lista');
    await page.waitForSelector('#estado-upload.ativo');
    await page.setInputFiles('#arquivo', [fixture('seg1.png', 3000)]);
    await page.click('#btn-analisar');
    await page.waitForSelector('#estado-resultado.ativo');
    igual(s.envios, [2, 1], 'a 2ª criança enviou só o próprio arquivo');
    ok(await page.locator('.lista-faixa').count() === 1, 'faixa da lista 1');
    await page.fill('#aluno-nome', 'Criança Dois');
    await page.fill('#aluno-cor', 'rosa');
    await rolarPara(page, '#le-etapa-4', 'start');
    ok(/2 listas/.test(await page.locator('#bloco-pedido-resumo').innerText()), 'resumo com 2 listas');
    igual(await overflowH(page), null, 'sem scroll horizontal com 2 listas');
    await shot(page, 390, '13-duas-listas-envio');
    // trocar de lista
    await page.locator('.lista-faixa-btn').first().click();
    await page.waitForTimeout(300);
    igual(await page.locator('#aluno-nome').inputValue(), 'Criança Um', 'lista 1 reaberta');
    // validação: nome vazio na lista 2 bloqueia o envio
    await s.ctx.close();
  });

  await teste('B16 analytics: eventos da revisão não carregam dados pessoais', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await ateResultado(s);
    await page.click('#meta-editar');
    await page.fill('#meta-escola', 'Escola Secreta XYZ');
    await page.click('#meta-editar');
    await page.fill('#aluno-nome', 'Joaquim Silveira');
    await page.fill('#aluno-cor', 'verde-limão');
    await page.fill('#aluno-obs', 'alergia a lápis XPTO');
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(100);
    await page.click('#btn-continuar');
    await page.waitForTimeout(700);
    const nomes = s.eventos.map(e => e.nome);
    ok(nomes.includes('school_list_continue_to_send'), 'evento novo da barra');
    ok(nomes.includes('school_list_upload_file_selected') && nomes.includes('school_list_analysis_completed'), 'eventos atuais preservados');
    const bruto = JSON.stringify(s.eventos);
    for (const proibido of ['Joaquim', 'Silveira', 'verde-limão', 'alergia', 'XPTO', 'Escola Secreta', 'Maria Teste', '12999998888', '99999-8888', 'b1.png', 'b2.png']) ok(!bruto.includes(proibido), `evento vazou "${proibido}"`);
    await s.ctx.close();
  });

  // ------------------------------------------------------------------
  // Simplificação da triagem (volta às aulas): sem personalização por item
  // ------------------------------------------------------------------
  // Mesma regra do parser do painel do CRM (_sslParseLooseItems / _sslField, repo do agente):
  // itens = linhas "Nx ..." de cada bloco "*Lista N · Nome*"; campos por rótulo.
  const parserPainel = (msg) => msg.split(/(?=\*Lista\s+\d+[^\n*]*\*)/i).filter(b => /^\*Lista\s+\d+/i.test(b.trim())).map(b => {
    const campo = (n) => { const m = b.match(new RegExp('\\*?' + n + '\\*?\\s*:\\*?\\s*([^\\n]+)', 'i')); return m ? m[1].trim() : ''; };
    const itens = b.split('\n').map(l => l.trim()).map(l => l.match(/^[^\d]*(\d{1,3})\s*[xX]\s+(.+)/)).filter(Boolean).map(m => `${m[1]}x ${m[2]}`);
    return { prefCor: campo('Preferência de cor'), obs: campo('Observações'), criterio: campo('Critério para o orçamento'), escola: campo('Escola'), itens };
  });
  const mensagem = async (page) => decodeURIComponent((await page.locator('#btn-enviar').getAttribute('href')).split('?text=')[1] || '');

  for (const v of [{ w: 1440, h: 900, mobile: false }, { w: 390, h: 844, mobile: true }]) {
    await teste(`B17 ${v.w}px: WhatsApp só com "Quero comprar", especificações preservadas, sem preferência por item, contrato do CRM`, async () => {
      const s = await abrir(browser, base, { viewport: { width: v.w, height: v.h }, mobile: v.mobile });
      const { page } = s;
      await ateResultado(s);
      // preferência geral opcional: envio sem ela não é bloqueado e nada é inventado
      await page.fill('#aluno-nome', 'Aluno Ficticio');
      await page.locator('.item-card [data-acao="excluir"]').nth(6).click(); // Tesoura → Já tenho
      await page.locator('.item-card [data-acao="mais"]').nth(1).click();    // Lápis grafite 6 → 7
      let msg = await mensagem(page);
      ok(msg.includes('[SITE_LISTA_ESCOLAR]'), 'marcador do CRM');
      ok(msg.includes('• 4x Caderno universitário 96 folhas (Capa dura)') && msg.includes('   Sugestão da escola: Tilibra'), 'especificação e marca da escola preservadas');
      ok(msg.includes('• 1x Caixa de lápis de cor (24 cores)'), '24 cores preservado');
      ok(msg.includes('• 7x Lápis grafite nº 2') && msg.includes('Quantidade ajustada no site. Leitura inicial: 6.'), 'quantidade ajustada');
      ok(!msg.includes('Tesoura'), '"Já tenho" fora do orçamento');
      ok(!/Preferência de cor|Observações:|\n {3}Preferência:/.test(msg), 'nenhuma preferência inventada/por item');
      ok(msg.includes('Critério para o orçamento: Mais econômico'), 'critério geral preservado');
      ok(msg.includes('opções econômicas disponíveis') && msg.includes('especificações da escola'), 'fechamento com a nova proposta');
      // preferências gerais informadas seguem como referência da lista
      await page.fill('#aluno-cor', 'azul');
      await page.fill('#aluno-obs', 'sem personagens');
      msg = await mensagem(page);
      const [bloco] = parserPainel(msg);
      igual([bloco.prefCor, bloco.obs, bloco.criterio, bloco.escola], ['azul', 'sem personagens', 'Mais econômico', 'Centro Educacional Azim'], 'campos lidos pelo painel');
      igual(bloco.itens.length, 7, 'painel lê 7 itens (8 - 1 Já tenho)');
      ok(bloco.itens.every(i => !/Preferência/.test(i)), 'sem preferência nos itens do painel');
      await rolarPara(page, '#le-etapa-3', 'start');
      await shot(page, v.w, '20-itens-simplificados');
      if (v.w === 1440) await shot(page, v.w, '21-itens-simplificados-pagina', { fullPage: true });
      // envio passa só com o nome (preferência geral opcional)
      await page.fill('#aluno-cor', '');
      await page.evaluate(() => { const b = document.getElementById('btn-enviar'); b.removeAttribute('target'); b.addEventListener('click', e => e.preventDefault(), true); });
      await page.click('#btn-enviar', { force: true });
      await page.waitForSelector('#estado-sucesso.ativo');
      ok(!s.eventos.some(e => e.nome === 'school_list_send_blocked'), 'envio não bloqueado sem preferência de cor');
      ok(s.eventos.some(e => e.nome === 'school_list_submit_whatsapp' && e.dados.items_included === 7 && e.dados.items_excluded === 1), 'evento de envio com contagens');
      igual(s.erros, [], 'erros de JS');
      await s.ctx.close();
    });
  }

  await teste('B18 pedido salvo antes da mudança: preferência por item antiga é descartada; o resto é mantido', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    const legado = {
      v: 1, ts: Date.now(), nextListNum: 2, nome: 'Responsavel Ficticio', whatsapp: '(12) 90000-0000', modoNovaLista: false, listas: [],
      rascunho: {
        num: 1, id: 'lista_1_1', arquivoNome: '',
        metadados: { escola: 'Escola Ficticia', anoSerie: '2º ano', segmento: '', anoLetivo: '2026' },
        aluno: { nome: 'Crianca Ficticia', preferenciaCor: 'verde', observacoes: '' },
        preferenciaGeral: 'custo_ben',
        itens: [
          { id: 'a', nome: 'Caderno brochura', qty: 3, qtyLida: 2, obs: 'Capa dura azul', marcaSugerida: '', incluso: true, preferenciaCliente: 'Marca Antiga Exigida' },
          { id: 'b', nome: 'Régua 30 cm', qty: 1, qtyLida: 1, obs: '', marcaSugerida: '', incluso: false, preferenciaCliente: 'estampa X' },
        ],
      },
    };
    await page.evaluate((snap) => localStorage.setItem('sartec_lista_progress', JSON.stringify(snap)), legado);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#estado-resultado.ativo');
    await page.waitForTimeout(200);
    igual(await page.evaluate(() => estado.rascunho.itens.map(i => [i.qty, i.incluso, 'preferenciaCliente' in i])), [[3, true, false], [1, false, false]], 'quantidade e escolha mantidas, preferência por item descartada');
    igual(await page.evaluate(() => [estado.rascunho.aluno.preferenciaCor, estado.rascunho.preferenciaGeral]), ['verde', 'economico'], 'preferência de cor mantida; critério antigo vira Mais econômico');
    await page.fill('#cidade-envio', 'Jacareí'); // rascunho sem cidade: só há link depois de informar
    const msg = await mensagem(page);
    ok(!msg.includes('Marca Antiga Exigida') && !msg.includes('estampa X'), 'personalização antiga não transmitida');
    ok(msg.includes('• 3x Caderno brochura (Capa dura azul)') && msg.includes('Preferência de cor: verde') && msg.includes('Critério para o orçamento: Mais econômico') && !msg.includes('custo-benefício'), 'especificação e preferências gerais transmitidas');
    ok(!msg.includes('Régua'), '"Já tenho" fora');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('B19 limite de análises (429 do Firewall): mensagem clara, botão reativado, falha registrada sem dados pessoais', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    await page.route('**/api/analisar-lista', r => r.fulfill({ status: 429, contentType: 'text/plain', body: 'Too Many Requests' }));
    await preencherResponsavel(page);
    await page.setInputFiles('#arquivo', [fixture('lim.png', 3000)]);
    await page.click('#btn-analisar');
    await page.waitForSelector('#lista-erro:not([style*="none"])');
    ok((await page.locator('#lista-erro').innerText()).includes('Aguarde alguns minutos'), 'mensagem compreensível');
    ok(await page.locator('#estado-upload').evaluate(e => e.classList.contains('ativo')), 'volta ao envio');
    ok(!(await page.locator('#btn-analisar').isDisabled()), 'pode tentar de novo');
    const falha = s.eventos.find(e => e.nome === 'school_list_analysis_failed');
    igual(falha && falha.dados.error_type, 'limite_temporario', 'tipo da falha');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('B20 rascunho expira 7 dias após a última alteração; reabrir não renova; sem data começa agora; inválido é apagado', async () => {
    const s = await abrir(browser, base, { viewport: { width: 390, height: 844 }, mobile: true });
    const { page } = s;
    page.on('dialog', d => d.accept()); // aviso de saída (beforeunload) ao recarregar com pedido em andamento
    const DIA = 24 * 60 * 60 * 1000;
    const snap = (ts) => ({
      v: 1, ...(ts === undefined ? {} : { ts }), nextListNum: 2, nome: 'Responsavel Ficticio', whatsapp: '(12) 90000-0000', modoNovaLista: false, listas: [],
      rascunho: { num: 1, id: 'lista_1_1', arquivoNome: '', metadados: { escola: '', anoSerie: '', segmento: '', anoLetivo: '' },
        aluno: { nome: 'Crianca Ficticia', preferenciaCor: '', observacoes: '' }, preferenciaGeral: 'economico',
        itens: [{ id: 'a', nome: 'Caderno', qty: 2, qtyLida: 2, obs: '', marcaSugerida: '', incluso: true }] },
    });
    const preparar = async (valor) => {
      await page.evaluate((v) => v === null ? localStorage.removeItem('sartec_lista_progress') : localStorage.setItem('sartec_lista_progress', typeof v === 'string' ? v : JSON.stringify(v)), valor);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#form-upload', { state: 'attached' }); // oculto quando o rascunho abre na revisão
      await page.waitForTimeout(250);
    };
    const salvo = () => page.evaluate(() => localStorage.getItem('sartec_lista_progress'));
    const naRevisao = () => page.locator('#estado-resultado').evaluate(e => e.classList.contains('ativo'));

    // 1. expirado (8 dias): não restaura e apaga
    await preparar(snap(Date.now() - 8 * DIA));
    ok(!(await naRevisao()), 'expirado não volta à revisão');
    igual(await salvo(), null, 'expirado apagado do navegador');
    igual(await page.locator('#nome').inputValue(), '', 'nenhum dado pessoal restaurado');

    // 2. dentro do prazo (6 dias): restaura e NÃO renova só por abrir
    const seisDias = Date.now() - 6 * DIA;
    await preparar(snap(seisDias));
    ok(await naRevisao(), 'restaurado dentro do prazo');
    igual(JSON.parse(await salvo()).ts, seisDias, 'abrir sem mudar nada não renova o prazo');
    // ...e uma alteração real renova
    await page.locator('.item-card [data-acao="mais"]').first().click();
    await page.waitForTimeout(100);
    ok(Date.now() - JSON.parse(await salvo()).ts < 60 * 1000, 'alteração renova o prazo');

    // 3. rascunho antigo sem data: o prazo começa agora
    await preparar(snap(undefined));
    ok(await naRevisao(), 'restaurado');
    ok(Date.now() - JSON.parse(await salvo()).ts < 60 * 1000, 'data definida agora');

    // 4. formato desconhecido ou corrompido: apagado
    await preparar({ v: 99, nome: 'X' });
    igual(await salvo(), null, 'versão desconhecida apagada');
    await preparar('{corrompido');
    igual(await salvo(), null, 'conteúdo corrompido apagado');

    // 5. descarte pelo usuário continua disponível
    await preparar(snap(Date.now()));
    ok(await page.locator('#pedido-salvo-banner').isVisible(), 'banner de pedido restaurado');
    ok((await page.locator('#pedido-salvo-banner').innerText()).includes('7 dias'), 'prazo informado');
    ok(await page.locator('#btn-limpar-salvo').isVisible(), 'botão "Limpar pedido" no banner');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });
}

const ITENS_COM_MARCA = 4; // Tilibra, Faber-Castell, BIC, UHU (ver fixtures de ITENS no e2e)
