// Calculadora Gamezera: parcelamento com taxas InfinitePay e cálculo de troca com volta.

// Taxas InfinitePay, recebimento em 1 dia útil. Índice 0 = débito, 1..12 = crédito em Nx.
// Fonte: infinitepay.io/taxas (nov/2026).
//  - Bronze = faixa "Até R$ 20 mil/mês" (entrada)
//  - Prata  = faixa "Acima de R$ 20 mil/mês"
//  - Ouro   = faixa "Acima de R$ 40 mil/mês"
// O link de pagamento tem a mesma taxa para todas as bandeiras e não aceita débito (índice 0 sem uso).
const TAXAS_PADRAO = {
  bronze: {
    visa: [1.37, 3.15, 5.39, 6.12, 6.85, 7.57, 8.28, 8.99, 9.69, 10.38, 11.06, 11.74, 12.40],
    elo:  [2.58, 4.91, 6.47, 7.20, 7.92, 8.63, 9.33, 10.03, 10.72, 11.41, 12.08, 12.75, 13.41],
    link: [0, 4.20, 6.09, 7.01, 7.91, 8.80, 9.67, 12.59, 13.42, 14.25, 15.06, 15.87, 16.66],
  },
  prata: {
    visa: [0.85, 2.89, 4.22, 4.83, 5.44, 6.05, 6.64, 7.24, 7.82, 8.41, 8.98, 9.56, 10.12],
    elo:  [2.08, 4.65, 6.09, 6.69, 7.28, 7.87, 8.46, 9.05, 9.63, 10.20, 10.76, 11.33, 11.88],
    link: [0, 2.89, 3.68, 3.68, 3.68, 3.68, 3.68, 5.89, 5.89, 5.89, 5.89, 5.89, 5.89],
  },
  ouro: {
    visa: [0.79, 2.79, 4.08, 4.65, 5.21, 5.77, 6.32, 6.87, 7.42, 7.96, 8.49, 9.03, 9.56],
    elo:  [1.98, 4.56, 5.95, 6.50, 7.05, 7.60, 8.15, 8.69, 9.23, 9.76, 10.29, 10.81, 11.33],
    link: [0, 2.79, 3.53, 3.53, 3.53, 3.53, 3.53, 5.74, 5.74, 5.74, 5.74, 5.74, 5.74],
  },
};
const PLANOS = { bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro' };
// Os preços para o cliente são SEMPRE calculados pela tabela Bronze. Se o plano real for Prata ou Ouro,
// a calculadora mostra quanto digitar na maquininha (com juros para o cliente) para as parcelas
// continuarem iguais às da Bronze — a diferença de taxa fica com a loja.
const CHAVE = 'gamezera-calc-v1';

// No PC o programa abre o index.html direto do disco (file://); no celular é o app instalado (https).
const NO_PC = location.protocol === 'file:';
if (!NO_PC) document.documentElement.classList.add('cel');

const $ = (s) => document.querySelector(s);
const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// Só o número ("2.872,96"), para colar no valor da maquininha ou do link
const numBR = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';

function lerEstado() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch {}
}
const estado = Object.assign({ taxas: structuredClone(TAXAS_PADRAO), plano: 'bronze', bandeira: 'visa', modo: 'maq',
  editPlano: 'bronze', editando: 'visa', aba: 'parcelas', mostrarTotal: true }, lerEstado());
(function migrarTaxas() {
  const t = estado.taxas || {};
  const ok = (a) => Array.isArray(a) && a.length === 13;
  // Formato antigo: { visa, elo, link } = só a tabela Bronze
  if (ok(t.visa)) estado.taxas = { bronze: { visa: t.visa, elo: t.elo, link: t.link } };
  for (const plano of Object.keys(PLANOS)) {
    estado.taxas[plano] ||= {};
    for (const meio of ['visa', 'elo', 'link']) {
      if (!ok(estado.taxas[plano][meio])) estado.taxas[plano][meio] = [...TAXAS_PADRAO[plano][meio]];
    }
  }
})();
const taxasCliente = (meio) => estado.taxas.bronze[meio];       // preço que o cliente vê
const taxasReais = (meio) => estado.taxas[estado.plano][meio];  // o que a InfinitePay cobra de mim
if (!PLANOS[estado.plano]) estado.plano = 'bronze';
if (!PLANOS[estado.editPlano]) estado.editPlano = 'bronze';
const naPrata = () => estado.plano !== 'bronze';      // plano acima da Bronze (Prata ou Ouro)
const nomePlano = () => PLANOS[estado.plano];

// "1.234,56", "1234.56", "1234,5" -> número
function num(txt) {
  let s = String(txt || '').replace(/[^\d.,-]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}
const cent = (v) => Math.round(v * 100) / 100;
const subirCent = (v) => Math.ceil(cent(v * 100) ) / 100; // arredonda para cima no centavo

// Quanto cobrar para receber `liquido` limpo com a taxa t%: parcela arredondada para cima.
function cobrar(liquido, t, n) {
  const bruto = liquido / (1 - t / 100);
  const parcela = subirCent(bruto / n);
  return { parcela, total: cent(parcela * n) };
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 1600);
}
function copiar(txt, msg = 'Copiado!') {
  const reserva = () => {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    toast(ok ? msg : 'Não consegui copiar');
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => toast(msg), reserva);
  else reserva();
}

const ICONE_COPIAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z"/></svg>';

// ---------- Abas ----------
function abrirAba(aba) {
  estado.aba = aba; salvar();
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === aba));
  document.querySelectorAll('.tab').forEach((s) => (s.hidden = s.id !== 'tab-' + aba));
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => abrirAba(b.dataset.tab)));

// Seletor de botões (data-v) ligado a um campo do estado.
function marcarSeg(el, campo) {
  el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.v === estado[campo]));
}
function seg(el, campo, onChange) {
  marcarSeg(el, campo);
  el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    estado[campo] = b.dataset.v; salvar();
    marcarSeg(el, campo);
    onChange();
  }));
}

// ---------- Parcelas ----------
// Texto copiado de cada linha: "Valor à vista : R$ x", "1x de R$ y", "2x de R$ y" + " (total R$ z)" se o toggle estiver ligado
function renderTabela() {
  const v = num($('#avista').value);
  const link = estado.modo === 'link';
  const meio = link ? 'link' : estado.bandeira;
  const tx = taxasCliente(meio);
  const real = taxasReais(meio);
  $('#bandeira').hidden = link;
  $('#aviso-plano').hidden = !naPrata();
  $('#aviso-plano-nome').textContent = nomePlano();
  $('#aviso-link').hidden = !link;
  const el = $('#tabela');
  const btnTodas = $('#copiar-todas');
  const opcTotal = $('#opc-total');
  if (v <= 0) { el.innerHTML = '<div class="empty">Digite o valor à vista para ver as parcelas.</div>'; btnTodas.hidden = opcTotal.hidden = true; return; }
  const linhas = [];
  linhas.push({ n: 'Pix', sub: 'à vista', parcela: v, total: v, pix: true, todas: true, copia: `Valor à vista : ${brl(v)}` });
  const d = cobrar(v, tx[0], 1);
  if (!link) linhas.push({ n: 'Déb', sub: pct(tx[0]), i: 0, parcela: d.parcela, total: d.total, copia: `Débito : ${brl(d.total)}` });
  for (let n = 1; n <= 12; n++) {
    const c = cobrar(v, tx[n], n);
    linhas.push({ n: n + 'x', sub: pct(tx[n]), i: n, nx: n, parcela: c.parcela, total: c.total, todas: true,
      copia: n === 1 ? `1x de ${brl(c.total)}` : `${n}x de ${brl(c.parcela)}${estado.mostrarTotal ? ` (total ${brl(c.total)})` : ''}` });
  }
  // Plano Prata/Ouro: valor a digitar (com juros para o cliente) = o que eu recebo com a taxa real,
  // cobrando do cliente o mesmo total da tabela Bronze.
  if (naPrata()) linhas.forEach((l) => {
    if (l.pix) return;
    l.real = real[l.i];
    l.digitar = cent(l.total * (1 - l.real / 100));
    l.ganho = cent(l.digitar - v);
  });
  const ondeDigitar = link ? 'Valor no link' : 'Digite na maquininha';
  el.innerHTML = linhas.map((l, i) => `
    <div class="row${l.pix ? ' pix' : ''}">
      <div class="n">${l.n}<small>${l.sub}</small></div>
      <div class="parc">${l.nx > 1 ? `<small>${l.nx}x </small>` : ''}${brl(l.parcela)}</div>
      <div class="tot">total<b>${brl(l.total)}</b></div>
      <button class="copy" data-i="${i}" title="Copiar" aria-label="Copiar ${l.n}">${ICONE_COPIAR}</button>
      ${l.digitar !== undefined ? `<div class="maq">
        <div><div>${ondeDigitar} <b>${brl(l.digitar)}</b></div><span>taxa real ${pct(l.real)} · você ganha +${brl(l.ganho)}</span></div>
        <button class="copy copy-maq" data-m="${i}" title="Copiar valor" aria-label="Copiar valor para digitar">${ICONE_COPIAR}</button>
      </div>` : ''}
    </div>`).join('');
  el.querySelectorAll('.copy[data-i]').forEach((b) => b.addEventListener('click', () => copiar(linhas[b.dataset.i].copia)));
  el.querySelectorAll('.copy-maq').forEach((b) => b.addEventListener('click', () => copiar(numBR(linhas[b.dataset.m].digitar), 'Valor copiado!')));
  btnTodas.hidden = opcTotal.hidden = false;
  btnTodas.onclick = () => copiar(linhas.filter((l) => l.todas).map((l) => l.copia).join('\n'), 'Todas as parcelas copiadas!');
}
$('#avista').addEventListener('input', renderTabela);
$('#mostrar-total').checked = estado.mostrarTotal;
$('#mostrar-total').addEventListener('change', (e) => { estado.mostrarTotal = e.target.checked; salvar(); renderTabela(); });
seg($('#modo'), 'modo', renderTabela);
seg($('#bandeira'), 'bandeira', () => { renderTabela(); renderTroca(); });

// ---------- Troca ----------
const formas = [['pix', 'Pix / dinheiro'], ['deb', 'Débito']];
for (let n = 1; n <= 12; n++) formas.push([String(n), n === 1 ? 'Crédito à vista' : `Crédito ${n}x`]);
$('#t-forma').innerHTML = formas.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');

const camposTroca = ['t-custo', 't-volta', 't-forma', 't-repassa', 't-revenda', 't-extra'];
(estado.troca && camposTroca.forEach((id) => {
  const el = $('#' + id), val = estado.troca[id];
  if (val === undefined) return;
  if (el.type === 'checkbox') el.checked = val; else el.value = val;
}));

function renderTroca() {
  estado.troca = {};
  camposTroca.forEach((id) => { const el = $('#' + id); estado.troca[id] = el.type === 'checkbox' ? el.checked : el.value; });
  salvar();

  const custo = num($('#t-custo').value);
  const volta = num($('#t-volta').value);
  const revenda = num($('#t-revenda').value);
  const extra = num($('#t-extra').value);
  const forma = $('#t-forma').value;
  const repassa = $('#t-repassa').checked;
  const tx = taxasCliente(estado.bandeira);   // taxa usada no preço do cliente (Bronze)
  const txReal = taxasReais(estado.bandeira); // taxa que a InfinitePay me cobra de verdade

  // Taxa da volta no cartão
  let taxa = 0, taxaReal = 0, nParc = 1;
  if (forma === 'deb') { taxa = tx[0]; taxaReal = txReal[0]; }
  else if (forma !== 'pix') { nParc = +forma; taxa = tx[nParc]; taxaReal = txReal[nParc]; }

  let recebe = volta, info = '';
  const cartao = $('#t-cartao');
  if (taxa > 0 && volta > 0) {
    if (repassa) {
      const c = cobrar(volta, taxa, nParc);
      recebe = naPrata() ? cent(c.total * (1 - taxaReal / 100)) : volta;
      info = `Cliente paga: <b>${nParc > 1 ? `${nParc}x de ${brl(c.parcela)} = ` : ''}${brl(c.total)}</b>`;
      info += naPrata()
        ? `<br>Digite na maquininha <b>${brl(recebe)}</b> <button class="copy copy-inline" id="copiar-maq-troca" title="Copiar valor" aria-label="Copiar valor para digitar">${ICONE_COPIAR}</button> (com juros para o cliente).<br>Taxa real ${pct(taxaReal)}: você recebe ${brl(recebe)}, +${brl(cent(recebe - volta))} a mais.`
        : `<br>Taxa ${pct(taxa)} paga pelo cliente — você recebe ${brl(volta)} limpo.`;
    } else {
      recebe = cent(volta * (1 - taxaReal / 100));
      info = `Passe no cartão: <b>${brl(volta)}</b>${nParc > 1 ? ` (${nParc}x de ${brl(cent(volta / nParc))})` : ''}<br>Taxa ${pct(taxaReal)} por sua conta — você recebe ${brl(recebe)}.`;
    }
    cartao.innerHTML = info; cartao.hidden = false;
    const btnMaq = $('#copiar-maq-troca');
    if (btnMaq) btnMaq.onclick = () => copiar(numBR(recebe), 'Valor copiado!');
  } else cartao.hidden = true;

  const el = $('#t-result');
  if (!custo && !volta && !revenda) {
    el.innerHTML = '<div class="empty">Preencha o custo do seu item, a volta e por quanto vai vender o item que entrou.</div>';
    return;
  }
  const taxaPerdida = cent(volta - recebe);
  const lucro = cent(recebe + revenda - custo - extra);
  const investido = custo + extra;
  const margem = investido > 0 ? (lucro / investido) * 100 : 0;
  // Quanto o item que entrou "me custou" de fato
  const custoEntrada = cent(custo - recebe);

  el.innerHTML = `
    <div class="lucro">Lucro total da troca</div>
    <div class="valor ${lucro >= 0 ? 'pos' : 'neg'}">${brl(lucro)}</div>
    <div class="sub">${investido > 0 ? `${pct(margem)} sobre o que você investiu · ` : ''}item que entrou te custa ${brl(Math.max(custoEntrada, 0))}${custoEntrada < 0 ? ` (e ainda sobra ${brl(-custoEntrada)} no bolso)` : ''}</div>
    <table>
      <tr><td>Volta recebida</td><td class="mais">+ ${brl(volta)}</td></tr>
      ${taxaPerdida > 0 ? `<tr><td>Taxa do cartão</td><td class="menos">− ${brl(taxaPerdida)}</td></tr>` : ''}
      ${taxaPerdida < 0 ? `<tr><td>Sobra da taxa (plano ${nomePlano()})</td><td class="mais">+ ${brl(-taxaPerdida)}</td></tr>` : ''}
      <tr><td>Venda do item que entrou</td><td class="mais">+ ${brl(revenda)}</td></tr>
      <tr><td>Custo do meu item</td><td class="menos">− ${brl(custo)}</td></tr>
      ${extra > 0 ? `<tr><td>Gastos extras</td><td class="menos">− ${brl(extra)}</td></tr>` : ''}
      <tr class="total"><td>Lucro</td><td class="${lucro >= 0 ? 'mais' : 'menos'}">${brl(lucro)}</td></tr>
    </table>`;
}
camposTroca.forEach((id) => $('#' + id).addEventListener(id === 't-forma' || id === 't-repassa' ? 'change' : 'input', renderTroca));
$('#t-limpar').addEventListener('click', () => {
  ['t-custo', 't-volta', 't-revenda', 't-extra'].forEach((id) => ($('#' + id).value = ''));
  $('#t-forma').value = 'pix'; $('#t-repassa').checked = true;
  renderTroca();
});

// ---------- Editor de taxas ----------
function renderEditor() {
  const tx = estado.taxas[estado.editPlano][estado.editando];
  const nomes = ['Débito', 'Crédito à vista'];
  for (let n = 2; n <= 12; n++) nomes.push(`Crédito ${n}x`);
  $('#editor').innerHTML = nomes.map((nome, i) => (estado.editando === 'link' && i === 0) ? '' : `
    <div class="taxa-row"><label for="tx${i}">${nome}</label>
      <div class="pct"><input id="tx${i}" data-i="${i}" inputmode="decimal" value="${String(tx[i]).replace('.', ',')}"><span>%</span></div></div>`).join('');
  $('#editor').querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => {
    const v = num(inp.value);
    if (v >= 0 && v < 100) { estado.taxas[estado.editPlano][estado.editando][+inp.dataset.i] = v; salvar(); renderTabela(); renderTroca(); }
  }));
}
seg($('#bandeira-taxas'), 'editando', renderEditor);
seg($('#plano-edit'), 'editPlano', renderEditor);
seg($('#plano'), 'plano', () => { renderTabela(); renderTroca(); });
$('#restaurar').addEventListener('click', () => {
  if (!confirm('Voltar as tabelas Bronze, Prata e Ouro para o padrão InfinitePay?')) return;
  estado.taxas = structuredClone(TAXAS_PADRAO); salvar();
  renderEditor(); renderTabela(); renderTroca(); toast('Taxas restauradas');
});

// ---------- Entrega: custo de combustível da viagem ----------
const camposEntrega = ['e-preco', 'e-kml', 'e-km', 'e-volta'];
(estado.entrega && camposEntrega.forEach((id) => {
  const el = $('#' + id), val = estado.entrega[id];
  if (val === undefined) return;
  if (el.type === 'checkbox') el.checked = val; else el.value = val;
}));

function renderEntrega() {
  estado.entrega = {};
  camposEntrega.forEach((id) => { const el = $('#' + id); estado.entrega[id] = el.type === 'checkbox' ? el.checked : el.value; });
  salvar();

  const preco = num($('#e-preco').value);
  const kml = num($('#e-kml').value);
  const kmViagem = num($('#e-km').value);
  const km = $('#e-volta').checked ? kmViagem * 2 : kmViagem;
  const el = $('#e-result');
  if (!(preco > 0 && kml > 0 && km > 0)) {
    el.innerHTML = '<div class="empty">Preencha o preço da gasolina, o consumo do veículo e os km da viagem.</div>';
    return;
  }
  const litros = km / kml;
  const taxa = subirCent(litros * preco); // arredonda para cima no centavo
  const fmt = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  el.innerHTML = `
    <div class="lucro">Taxa de entrega (combustível)</div>
    <div class="valor-linha">
      <div class="valor pos">${brl(taxa)}</div>
      <button class="copy" id="e-copiar" title="Copiar" aria-label="Copiar taxa de entrega">${ICONE_COPIAR}</button>
    </div>
    <div class="sub">${fmt(km, km % 1 ? 1 : 0)} km${$('#e-volta').checked ? ' (ida e volta)' : ''} ÷ ${fmt(kml, kml % 1 ? 1 : 0)} km/l × ${brl(preco)}/l</div>
    <table>
      <tr><td>Combustível gasto</td><td>${fmt(litros, 2)} litros</td></tr>
      <tr><td>Custo por km</td><td>${brl(preco / kml)}</td></tr>
      <tr class="total"><td>Total</td><td class="mais">${brl(taxa)}</td></tr>
    </table>`;
  $('#e-copiar').onclick = () => copiar(`Taxa de entrega: ${brl(taxa)}`);
}
camposEntrega.forEach((id) => $('#' + id).addEventListener(id === 'e-volta' ? 'change' : 'input', renderEntrega));

// ---------- Botão "X" para apagar o valor de uma vez ----------
document.querySelectorAll('.money input').forEach((inp) => {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'limpar'; btn.title = 'Apagar'; btn.setAttribute('aria-label', 'Apagar valor');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  // Se o campo tem unidade depois (km, km/l), o X fica depois da unidade
  const unid = inp.nextElementSibling?.classList.contains('unid') ? inp.nextElementSibling : null;
  (unid || inp).after(btn);
  const atualizar = () => (btn.hidden = !inp.value);
  inp.addEventListener('input', atualizar);
  // pointerdown + preventDefault: não tira o foco do campo (no celular o teclado continua aberto)
  btn.addEventListener('pointerdown', (e) => e.preventDefault());
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    inp.value = '';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.focus();
  });
  atualizar();
});

// ---------- Início ----------
abrirAba(estado.aba || 'parcelas');
renderTabela(); renderTroca(); renderEntrega(); renderEditor();

if (NO_PC) $('#avista').focus();
else if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
