/* Fase C — cidade do pedido, aviso de frete e mensagem do WhatsApp.
   Carregado por tests/lista-escolar.e2e.mjs (não rodar direto). */
import path from 'node:path';

const AVISO = 'Frete grátis em São José dos Campos para compras acima de R$ 100,00.';
const ERRO = 'Digite o nome da sua cidade.';

const ACEITAS = [
  'São José dos Campos', 'sao jose dos campos', 'SÃO JOSÉ DOS CAMPOS', '  São   José  dos   Campos  ',
  'São-José-dos-Campos', 'São José dos Campos SP', 'São José dos Campos - SP', 'São José dos Campos/SP',
  'São José dos Campos, SP', 'S. José dos Campos', 'S José dos Campos', 'S. J. dos Campos', 'S.J. dos Campos',
  'SJ Campos', 'sj campos sp', 'SJC', 'sjc', 'S.J.C.', 'SJC - SP', 'SJC S.P.', '*SJC*',
];
const RECUSADAS = [
  'São José', 'S. José', 'SJ', 'Campos', 'São José do Rio Preto', 'S. J. do Rio Preto', 'São José dos Pinhais',
  'Campos do Jordão', 'São José dos Campos do Jordão', 'Jacareí', 'Caçapava', 'SP', 'SJCampinas', '',
];

export async function faseCidade(ctx) {
  const { browser, base, teste, igual, ok, abrir, preencherResponsavel, fixture, SHOTS } = ctx;
  console.log('\n# Fase C — cidade do pedido e aviso de frete');

  const href = (page) => page.locator('#btn-enviar').getAttribute('href');
  const mensagem = async (page) => decodeURIComponent((await href(page) || '').split('?text=')[1] || '');
  const linhasCidade = (msg) => msg.split('\n').filter(l => l.startsWith('*Cidade:*'));
  const salvo = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sartec_lista_progress') || 'null'));
  const aviso = (page, id) => page.locator(id).textContent();
  // "Tudo certo" da etapa "Enviar". Vale mesmo com a etapa fora da tela: o bloco não pode estar com
  // display:none. Com a etapa "Enviar" aberta, ele também precisa estar de fato renderizado (tamanho
  // real, sem visibility/opacity que o escondam). `hidden` + display:flex no CSS foi o risco aqui.
  const tudoCerto = (page) => page.locator('.le-enviar-msg').evaluate(e => {
    if (getComputedStyle(e).display === 'none') return false;
    if (!document.getElementById('estado-resultado')?.classList.contains('ativo')) return true;
    const cs = getComputedStyle(e);
    return e.offsetWidth > 0 && e.offsetHeight > 0 && cs.visibility === 'visible' && Number(cs.opacity) > 0;
  });
  const focado = (page) => page.evaluate(() => document.activeElement.id);
  const atributos = (page, sel) => page.locator(sel).evaluate(e => [e.getAttribute('aria-invalid'), e.getAttribute('aria-describedby')]);

  async function sessao(opcoes) {
    const s = await abrir(browser, base, opcoes);
    s.page.on('dialog', d => d.accept()); // aviso de saída ao recarregar
    s.abas = [];
    s.ctx.on('page', p => s.abas.push(p));
    return s;
  }
  async function analisar(page, nome = 'c.png') {
    await page.setInputFiles('#arquivo', [fixture(nome, 3000)]);
    await page.click('#btn-analisar');
    await page.waitForSelector('#estado-resultado.ativo');
  }
  async function ateResultado(s, cidade = 'Jacareí') {
    await preencherResponsavel(s.page);
    await s.page.fill('#cidade', cidade);
    await analisar(s.page);
    await s.page.fill('#aluno-nome', 'Aluno Ficticio');
  }
  // Clique válido sem abrir o WhatsApp
  const enviar = async (page) => {
    await page.evaluate(() => document.getElementById('btn-enviar').addEventListener('click', e => e.preventDefault(), { capture: true, once: true }));
    await page.click('#btn-enviar');
  };

  // Pedido salvo antes desta mudança: sem o campo "cidade"
  const antigo = (extra = {}) => ({
    v: 1, ts: Date.now(), nextListNum: 2, nome: 'Responsavel Ficticio', whatsapp: '(12) 90000-0000', modoNovaLista: false, listas: [],
    rascunho: {
      num: 1, id: 'lista_1_1', arquivoNome: '', metadados: { escola: 'Escola Ficticia', anoSerie: '2º ano', segmento: '', anoLetivo: '2027' },
      aluno: { nome: 'Crianca Ficticia', preferenciaCor: '', observacoes: '' }, preferenciaGeral: 'economico',
      itens: [{ id: 'a', nome: 'Caderno brochura', qty: 2, qtyLida: 2, obs: '', marcaSugerida: '', incluso: true }],
    },
    ...extra,
  });
  async function carregar(page, snap) {
    await page.evaluate((v) => localStorage.setItem('sartec_lista_progress', JSON.stringify(v)), snap);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#form-upload', { state: 'attached' });
  }

  await teste('C1 grafias de São José dos Campos aceitas e recusadas; texto de outras cidades é saneado', async () => {
    const s = await sessao();
    const { page } = s;
    const r = await page.evaluate(([a, n]) => ({
      aceitas: a.filter(t => cidadeParaMensagem(t) !== 'São José dos Campos'),
      recusadas: n.filter(t => ehCidadeFrete(t)),
      saneadas: ['  Jacareí  ', '*Taubaté*', '[SITE_LISTA_ESCOLAR] Caçapava', 'Monteiro\n\nLobato', 'São José do Rio Preto'].map(cidadeParaMensagem),
      vazias: ['', '   ', '***', '[ ]', ' * [] * '].map(cidadeParaMensagem),
    }), [ACEITAS, RECUSADAS]);
    igual(r.aceitas, [], 'grafias que deveriam ser aceitas');
    igual(r.recusadas, [], 'grafias que deveriam ser recusadas');
    igual(r.saneadas, ['Jacareí', 'Taubaté', 'SITE_LISTA_ESCOLAR Caçapava', 'Monteiro Lobato', 'São José do Rio Preto'], 'saneamento');
    igual(r.vazias, ['', '', '', '', ''], 'só marcadores = não preenchida');
    await s.ctx.close();
  });

  await teste('C2 campo depois do WhatsApp, com label; aviso em role="status" aparece só para SJC e some', async () => {
    const s = await sessao();
    const { page } = s;
    igual(await page.locator('.campos-responsavel input').evaluateAll(is => is.map(i => i.id)), ['nome', 'whatsapp', 'cidade'], 'ordem dos campos');
    igual(await page.locator('#cidade').evaluate(e => [e.type, e.autocomplete, e.maxLength, e.getAttribute('aria-required'), e.labels[0].textContent]),
      ['text', 'address-level2', 60, 'true', 'Em qual cidade você está?'], 'atributos do campo');
    igual(await page.locator('#cidade-frete').getAttribute('role'), 'status', 'região já presente');
    igual(await aviso(page, '#cidade-frete'), '', 'sem aviso no início');
    await page.fill('#cidade', 'sjc');
    igual(await aviso(page, '#cidade-frete'), AVISO, 'aviso para SJC');
    ok(await page.locator('#cidade-frete').isVisible(), 'aviso visível');
    await page.fill('#cidade', 'Jacareí');
    igual(await aviso(page, '#cidade-frete'), '', 'some ao mudar a cidade');
    await page.fill('#cidade', 'São José do Rio Preto');
    igual(await aviso(page, '#cidade-frete'), '', 'outra São José');
    await s.ctx.close();
  });

  await teste('C3 sem cidade não analisa: erro junto ao campo, foco, aria; digitar limpa', async () => {
    const s = await sessao();
    const { page } = s;
    await preencherResponsavel(page);
    await page.fill('#cidade', '');
    await page.setInputFiles('#arquivo', [fixture('c3.png', 3000)]);
    for (const vazio of ['', '    ', '**[]']) {
      await page.fill('#cidade', vazio);
      await page.click('#btn-analisar');
      igual(s.envios, [], `sem chamada à API com "${vazio}"`);
      ok(await page.locator('#cidade-erro').isVisible(), 'erro visível');
      igual(await page.locator('#cidade-erro').textContent(), ERRO, 'texto do erro');
      igual(await focado(page), 'cidade', 'foco no campo');
      igual(await atributos(page, '#cidade'), ['true', 'cidade-erro'], 'aria no campo');
    }
    ok(s.eventos.some(e => e.nome === 'school_list_form_error' && e.dados.reason === 'cidade_ausente'), 'motivo registrado');
    await page.fill('#cidade', 'Jacareí');
    ok(await page.locator('#cidade-erro').isHidden(), 'erro some');
    igual(await atributos(page, '#cidade'), [null, null], 'aria limpo');
    await page.press('#cidade', 'Enter'); // envio pelo teclado
    await page.waitForSelector('#estado-resultado.ativo');
    igual(s.envios, [1], 'analisou');
    await s.ctx.close();
  });

  await teste('C4 mensagem: uma linha de cidade logo após o WhatsApp; contrato do CRM; cidade fora da API e dos eventos', async () => {
    const s = await sessao();
    const { page } = s;
    await ateResultado(s, 'Vilarejo Reservado');
    let msg = await mensagem(page);
    ok(msg.includes('[SITE_LISTA_ESCOLAR]\n*WhatsApp:* (12) 99999-8888\n*Cidade:* Vilarejo Reservado\n\n*Lista 1 · Aluno Ficticio*\n'), 'posição da linha:\n' + msg);
    ok(msg.endsWith('— Enviado pela ferramenta de lista escolar do site da Sartec'), 'assinatura');
    igual(linhasCidade(msg).length, 1, 'uma linha');
    await page.click('#le-cidade-alterar');
    await page.fill('#cidade-envio', 's. j. dos campos - sp');
    msg = await mensagem(page);
    igual(linhasCidade(msg), ['*Cidade:* São José dos Campos'], 'nome por extenso');
    await page.fill('#cidade-envio', ' *Vilarejo*  [Reservado] ');
    igual(linhasCidade(await mensagem(page)), ['*Cidade:* Vilarejo Reservado'], 'sem asteriscos nem colchetes');
    ok(s.corpos.length === 1 && s.corpos[0].partes.every(p => p.campo === 'arquivo'), 'API só recebe arquivos');
    await enviar(page);
    await page.waitForSelector('#estado-sucesso.ativo');
    ok(!/Vilarejo|Reservado|São José/i.test(JSON.stringify(s.eventos)), 'cidade não aparece em eventos');
    igual(await page.locator('#cidade, #cidade-envio, #le-cidade-valor').evaluateAll(es => es.map(e => !!e.closest('.ph-no-capture'))), [true, true, true], 'ph-no-capture');
    await s.ctx.close();
  });

  await teste('C5 etapa "Enviar": resumo, "Alterar" atualiza primeiro campo, rascunho, aviso e mensagem; teclado', async () => {
    const s = await sessao();
    const { page } = s;
    await ateResultado(s, 'Jacareí');
    ok(await page.locator('#le-cidade-resumo').isVisible(), 'resumo visível');
    ok((await page.locator('#le-cidade-resumo p').innerText()).includes('Cidade: Jacareí'), 'Cidade: X');
    ok(await page.locator('#cidade-envio').isHidden(), 'campo fechado');
    igual(await aviso(page, '#cidade-envio-frete'), '', 'sem aviso para outra cidade');
    await page.focus('#le-cidade-alterar');
    await page.keyboard.press('Enter');
    igual(await focado(page), 'cidade-envio', 'foco no campo');
    igual(await page.locator('#le-cidade-alterar').getAttribute('aria-expanded'), 'true', 'aria-expanded');
    await page.fill('#cidade-envio', 'SJ Campos');
    igual(await aviso(page, '#cidade-envio-frete'), AVISO, 'aviso na revisão');
    igual(await page.locator('#cidade').inputValue(), 'SJ Campos', 'primeiro campo');
    igual((await salvo(page)).cidade, 'SJ Campos', 'rascunho');
    igual((await salvo(page)).v, 1, 'versão mantida');
    igual(linhasCidade(await mensagem(page)), ['*Cidade:* São José dos Campos'], 'mensagem');
    await page.keyboard.press('Enter');
    ok(await page.locator('#cidade-envio').isHidden(), 'Enter conclui');
    igual(await focado(page), 'le-cidade-alterar', 'foco volta ao botão');
    ok((await page.locator('#le-cidade-resumo p').innerText()).includes('Cidade: São José dos Campos'), 'resumo atualizado');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#estado-resultado.ativo');
    igual(await page.locator('#cidade-envio').inputValue(), 'SJ Campos', 'restaurada');
    igual(await aviso(page, '#cidade-envio-frete'), AVISO, 'aviso restaurado');
    ok(await tudoCerto(page), '"Tudo certo" em rascunho restaurado com cidade');
    await s.ctx.close();
  });

  await teste('C6 cidade apagada na revisão: sem link (nem nova aba), envio bloqueado por clique e teclado', async () => {
    const s = await sessao();
    const { page } = s;
    await ateResultado(s, 'Jacareí');
    ok(await tudoCerto(page), '"Tudo certo" com cidade');
    await page.click('#le-cidade-alterar');
    await page.fill('#cidade-envio', '  ');
    ok(!(await tudoCerto(page)), 'sem "Tudo certo" ao apagar a cidade');
    igual(await href(page), null, 'sem href');
    igual(await page.locator('#btn-enviar').getAttribute('tabindex'), '0', 'alcançável por teclado');
    await page.click('#le-cidade-alterar'); // "Concluir" sem cidade
    ok(await page.locator('#cidade-envio').isVisible(), 'continua aberto');
    ok(await page.locator('#cidade-envio-erro').isVisible(), 'erro ao concluir');
    await page.focus('#btn-enviar');
    await page.keyboard.press('Enter');
    igual(await focado(page), 'cidade-envio', 'Enter no botão leva ao campo');
    await page.click('#btn-enviar');
    igual(await focado(page), 'cidade-envio', 'clique leva ao campo');
    // nova aba: Ctrl+clique e botão do meio (este por último: sem link, o Chrome entra em rolagem automática)
    await page.click('#btn-enviar', { modifiers: ['Control'] });
    await page.click('#btn-enviar', { button: 'middle' });
    await page.waitForTimeout(500);
    igual(s.abas.length, 0, 'nenhuma aba aberta');
    ok(await page.locator('#estado-resultado.ativo').count() === 1, 'não foi para o sucesso');
    igual(await atributos(page, '#cidade-envio'), ['true', 'cidade-envio-erro'], 'aria no campo');
    ok(s.eventos.some(e => e.nome === 'school_list_send_blocked' && e.dados.reason === 'cidade_ausente'), 'motivo registrado');
    ok(!s.eventos.some(e => e.nome === 'whatsapp_click' || e.nome === 'school_list_submit_whatsapp'), 'nenhum envio contado');
    ok(!(await tudoCerto(page)), 'erro visível sem "Tudo certo"');
    await page.fill('#cidade-envio', 'Caçapava');
    ok(await tudoCerto(page), '"Tudo certo" volta');
    ok((await href(page)).startsWith('https://wa.me/'), 'link volta');
    igual(await page.locator('#btn-enviar').getAttribute('tabindex'), null, 'tabindex removido');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('C7 rascunho antigo sem cidade: restaura, campo aberto, envio bloqueado até preencher; "abrir de novo" leva a cidade', async () => {
    const s = await sessao();
    const { page } = s;
    const snap = antigo({ ts: Date.now() - 3 * 24 * 60 * 60 * 1000 });
    await carregar(page, snap);
    await page.waitForSelector('#estado-resultado.ativo');
    igual((await salvo(page)).ts, snap.ts, 'abrir não renova o prazo');
    igual(await page.locator('#aluno-nome').inputValue(), 'Crianca Ficticia', 'restaurado');
    ok(await page.locator('#cidade-envio').isVisible(), 'campo já aberto');
    ok(await page.locator('#le-cidade-resumo').isHidden(), 'sem resumo vazio');
    ok(!(await tudoCerto(page)), 'rascunho sem cidade: sem "Tudo certo"');
    igual(await href(page), null, 'sem link');
    igual(await page.locator('#btn-reabrir-wpp').getAttribute('href'), null, 'sem "abrir de novo"');
    await page.click('#btn-enviar');
    ok(await page.locator('#cidade-envio-erro').isVisible(), 'erro');
    igual(await focado(page), 'cidade-envio', 'foco');
    await page.locator('#cidade-envio').pressSequentially('Jacareí');
    ok(await page.locator('#cidade-envio').isVisible(), 'campo não some enquanto digita');
    ok(await tudoCerto(page), '"Tudo certo" ao preencher');
    await enviar(page);
    await page.waitForSelector('#estado-sucesso.ativo');
    igual(linhasCidade(decodeURIComponent(await page.locator('#btn-reabrir-wpp').getAttribute('href'))), ['*Cidade:* Jacareí'], '"abrir de novo"');
    await page.click('#btn-voltar-lista');
    ok(await page.locator('#le-cidade-resumo').isVisible() && await page.locator('#cidade-envio').isHidden(), 'volta como resumo');
    igual(s.abas.length, 0, 'nenhuma aba aberta');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('C8 rascunho antigo em "nova lista": campo oculto não trava a análise; cidade é cobrada no envio', async () => {
    const s = await sessao();
    const { page } = s;
    const { rascunho } = antigo();
    await carregar(page, antigo({ modoNovaLista: true, listas: [rascunho], rascunho: null }));
    await page.waitForSelector('#estado-upload.ativo');
    ok(await page.locator('#cidade').isHidden(), 'não pergunta no upload');
    await analisar(page, 'c8.png');
    igual(s.envios, [1], 'analisou');
    await page.fill('#aluno-nome', 'Segunda Crianca');
    ok(await page.locator('#cidade-envio').isVisible(), 'campo aberto na revisão');
    igual(await href(page), null, 'sem link');
    await page.fill('#cidade-envio', 'SJC');
    const msg = await mensagem(page);
    igual(linhasCidade(msg), ['*Cidade:* São José dos Campos'], 'uma linha com duas listas');
    ok(msg.includes('*Lista 1 · Crianca Ficticia*') && msg.includes('*Lista 2 · Segunda Crianca*'), 'as duas listas');
    igual(s.erros, [], 'erros de JS');
    await s.ctx.close();
  });

  await teste('C9 "+ Adicionar nova lista" mantém a cidade e não pergunta de novo', async () => {
    const s = await sessao();
    const { page } = s;
    await ateResultado(s, 'Jacareí');
    await page.click('#btn-adicionar-lista');
    await page.waitForSelector('#estado-upload.ativo');
    ok(await page.locator('#cidade').isHidden(), 'campo oculto');
    await analisar(page, 'c9.png');
    await page.fill('#aluno-nome', 'Segunda Crianca');
    ok((await page.locator('#le-cidade-resumo p').innerText()).includes('Cidade: Jacareí'), 'resumo');
    const msg = await mensagem(page);
    igual(linhasCidade(msg), ['*Cidade:* Jacareí'], 'uma linha');
    ok(msg.indexOf('*Cidade:*') < msg.indexOf('*Lista 1') && msg.includes('*Lista 2 · Segunda Crianca*'), 'antes das listas');
    await s.ctx.close();
  });

  for (const caminho of ['Limpar pedido', 'Começar uma nova lista']) {
    await teste(`C10 "${caminho}" apaga a cidade (campos, resumo, aviso, rascunho e links)`, async () => {
      const s = await sessao();
      const { page } = s;
      await ateResultado(s, 'SJC');
      if (caminho === 'Limpar pedido') {
        await page.click('#btn-recomecar');
        await page.click('#le-modal-confirmar');
      } else {
        await enviar(page);
        await page.waitForSelector('#estado-sucesso.ativo');
        await page.click('#btn-nova-lista-sucesso');
      }
      await page.waitForSelector('#estado-upload.ativo');
      igual(await page.locator('#cidade, #cidade-envio').evaluateAll(es => es.map(e => e.value)), ['', ''], 'campos');
      igual([await aviso(page, '#cidade-frete'), await aviso(page, '#cidade-envio-frete')], ['', ''], 'avisos');
      igual(await page.evaluate(() => estado.cidade), '', 'estado');
      ok(!(await tudoCerto(page)), '"Tudo certo" escondido ao limpar');
      igual((await salvo(page))?.cidade || '', '', 'rascunho');
      igual([await href(page), await page.locator('#btn-reabrir-wpp').getAttribute('href')], [null, null], 'links');
      await preencherResponsavel(page);
      await page.fill('#cidade', '');
      await page.setInputFiles('#arquivo', [fixture('c10.png', 3000)]);
      await page.click('#btn-analisar');
      igual(s.envios, [1], 'novo pedido exige a cidade');
      await page.fill('#cidade', 'Jacareí');
      await page.click('#btn-analisar');
      await page.waitForSelector('#estado-resultado.ativo');
      ok(await tudoCerto(page), '"Tudo certo" volta no pedido seguinte');
      await s.ctx.close();
    });
  }

  // C12: visibilidade real do "Tudo certo" no navegador (locator.isVisible + área renderizada),
  // com e sem cidade, depois de editar, de restaurar o rascunho e de limpar o pedido.
  for (const v of [{ w: 360, h: 780, mobile: true }, { w: 1440, h: 900, mobile: false }]) {
    await teste(`C12 ${v.w}px: "Tudo certo" só aparece com cidade válida (editar, restaurar, limpar)`, async () => {
      const s = await sessao({ viewport: { width: v.w, height: v.h }, mobile: v.mobile });
      const { page } = s;
      const bloco = page.locator('.le-enviar-msg');
      const real = async () => (await bloco.isVisible()) && (await bloco.boundingBox())?.height > 0;
      const foto = async (nome) => {
        await page.evaluate(() => document.querySelector('.le-cidade').scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(SHOTS, `${v.w}-enviar-${nome}.png`) });
      };
      await ateResultado(s, 'Jacareí');
      ok(await real(), 'com cidade: bloco visível');
      ok((await bloco.innerText()).includes('Tudo certo'), 'texto "Tudo certo"');
      ok(await page.locator('#btn-enviar').isVisible(), 'botão de envio visível');
      await foto('1-com-cidade');

      await page.click('#le-cidade-alterar');
      await page.fill('#cidade-envio', '   ');
      ok(!(await real()), 'cidade apagada na edição: bloco some de verdade');
      igual(await page.locator('#le-enviar-msg').getAttribute('hidden') !== null, true, 'atributo hidden aplicado');
      await foto('2-sem-cidade');

      await page.fill('#cidade-envio', 'Taubaté');
      ok(await real(), 'cidade digitada: bloco volta');
      await page.keyboard.press('Enter'); // Concluir
      ok(await real(), 'depois de concluir a edição: continua visível');

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#estado-resultado.ativo');
      ok(await real(), 'rascunho restaurado com cidade: bloco visível');

      await page.click('#le-cidade-alterar');
      await page.fill('#cidade-envio', '');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#estado-resultado.ativo');
      ok(!(await real()), 'rascunho restaurado sem cidade: bloco oculto');
      await foto('3-restaurado-sem-cidade');
      await page.fill('#cidade-envio', 'Jacareí');
      ok(await real(), 'preencher depois de restaurar: bloco volta');

      await page.click('#btn-recomecar');
      await page.click('#le-modal-confirmar');
      await page.waitForSelector('#estado-upload.ativo');
      ok(!(await bloco.isVisible()), 'pedido limpo: bloco oculto');
      igual(await page.locator('#le-enviar-msg').evaluate(e => getComputedStyle(e).display), 'none', 'display none ao limpar');
      igual(s.erros, [], 'erros de JS');
      igual(s.abas.length, 0, 'nenhuma aba (WhatsApp) aberta');
      await s.ctx.close();
    });
  }

  for (const v of [{ w: 360, h: 780, mobile: true }, { w: 1440, h: 900, mobile: false }]) {
    await teste(`C11${v.w}px: campo, aviso, resumo, edição e erro sem rolagem horizontal (+ screenshots)`, async () => {
      const s = await sessao({ viewport: { width: v.w, height: v.h }, mobile: v.mobile });
      const { page } = s;
      const foto = async (sel, nome) => {
        await page.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'center' }), sel);
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(SHOTS, `${v.w}-cidade-${nome}.png`) });
        ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'rolagem horizontal em ' + nome);
      };
      await preencherResponsavel(page);
      await page.fill('#cidade', '');
      await page.click('#btn-analisar');
      await foto('#cidade', '1-erro-upload');
      await page.fill('#cidade', 'S. José dos Campos');
      await foto('#cidade', '2-aviso-upload');
      await analisar(page);
      await page.fill('#aluno-nome', 'Aluno Ficticio');
      await foto('.le-cidade', '3-resumo');
      await page.click('#le-cidade-alterar');
      await foto('.le-cidade', '4-edicao');
      await page.fill('#cidade-envio', '');
      await page.click('#btn-enviar');
      await page.waitForTimeout(500);
      await foto('.le-cidade', '5-erro-envio');
      await page.fill('#cidade-envio', 'Santa Rita do Passa Quatro das Palmeiras Imperiais do Vale');
      await page.click('#le-cidade-alterar');
      await foto('.le-cidade', '6-nome-longo');
      igual(s.erros, [], 'erros de JS');
      await s.ctx.close();
    });
  }
}
