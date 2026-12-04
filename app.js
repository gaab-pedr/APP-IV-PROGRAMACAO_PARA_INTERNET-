(function () {
  const $ = (s) => document.querySelector(s);
  const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const estado = { cat: 'Todos', q: '', ordem: 'destaques', sacola: {} };
  try { estado.sacola = JSON.parse(localStorage.getItem('amabile-sacola')) || {}; } catch (e) {}
  const salvar = () => { try { localStorage.setItem('amabile-sacola', JSON.stringify(estado.sacola)); } catch (e) {} };
  const normalizeProduct = (p) => ({ ...p, id: Number(p.id), nome: p.name ?? p.nome, categoria: p.category ?? p.categoria, preco: Number(p.price ?? p.preco), descricao: p.description ?? p.descricao, imagem: p.image ?? p.imagem ?? '', selo: p.badge ?? p.selo ?? '', destaque: Number(p.featured ?? p.destaque ?? 0), ingredientes: p.ingredients ?? p.ingredientes ?? '', alergens: p.allergens ?? p.alergens ?? '', peso: p.weight ?? p.peso ?? '', estoque: Number(p.stock ?? p.estoque ?? 0) });

  async function carregarCatalogoDoServidor() {
    try {
      const resposta = await fetch('/api/products');
      if (!resposta.ok) return;
      const dados = await resposta.json();
      if (Array.isArray(dados.products)) { PRODUTOS = dados.products.map(normalizeProduct); categorias(); catalogo(); sacola(); }
    } catch (erro) { /* fallback para produtos.js quando aberto sem servidor */ }
  }

  const menu = $('#menu'), menuBtn = $('#menuBtn');
  menuBtn.addEventListener('click', () => { const aberto = menu.classList.toggle('aberto'); menuBtn.setAttribute('aria-expanded', aberto); });
  menu.addEventListener('click', (e) => { if (e.target.tagName === 'A') { menu.classList.remove('aberto'); menuBtn.setAttribute('aria-expanded', false); } });

  function categorias() {
    const cats = ['Todos', ...new Set(PRODUTOS.map((p) => p.categoria))];
    $('#filtros').innerHTML = cats.map((c) => `<button type="button" data-cat="${c}" aria-pressed="${c === 'Todos'}">${c}</button>`).join('');
  }
  categorias();
  $('#filtros').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; estado.cat = b.dataset.cat; document.querySelectorAll('#filtros button').forEach((x) => x.setAttribute('aria-pressed', x === b)); catalogo(); });
  $('#busca').addEventListener('input', (e) => { estado.q = norm(e.target.value); catalogo(); });
  $('#ordem').addEventListener('change', (e) => { estado.ordem = e.target.value; catalogo(); });

  function catalogo() {
    let lista = PRODUTOS.filter((p) => (estado.cat === 'Todos' || p.categoria === estado.cat) && norm(`${p.nome} ${p.descricao}`).includes(estado.q));
    if (estado.ordem === 'menor') lista.sort((a, b) => a.preco - b.preco); else if (estado.ordem === 'maior') lista.sort((a, b) => b.preco - a.preco); else lista.sort((a, b) => a.destaque - b.destaque);
    $('#total').textContent = `${lista.length} ${lista.length === 1 ? 'produto encontrado' : 'produtos encontrados'}`;
    $('#grade').innerHTML = lista.length ? lista.map((p) => `<article class="card"><div class="thumb" data-c="${p.categoria}">${p.imagem ? `<img src="${p.imagem}" alt="${p.nome}" loading="lazy">` : `<span class="thumb-fallback">${p.nome[0]}</span>`}${p.selo ? `<span class="selo">${p.selo}</span>` : ''}</div><div class="linha"><span>${p.categoria}</span><span>${brl(p.preco)}</span></div><h3>${p.nome}</h3><p>${p.descricao}</p><div class="acoes-card"><button type="button" data-add="${p.id}">Adicionar à encomenda</button><button type="button" data-det="${p.id}">Ver detalhes</button></div></article>`).join('') : '<p class="vazio">Nenhum produto encontrado.</p>';
  }
  $('#grade').addEventListener('click', (e) => { const id = e.target.dataset.add; if (!id) return; estado.sacola[id] = (estado.sacola[id] || 0) + 1; salvar(); sacola(); e.target.textContent = 'Adicionado'; setTimeout(() => (e.target.textContent = 'Adicionar à encomenda'), 1200); });

  function sacola() {
    const ids = Object.keys(estado.sacola).filter((id) => estado.sacola[id] > 0);
    let sub = 0, qtd = 0;
    $('#itens').innerHTML = ids.length ? ids.map((id) => { const p = PRODUTOS.find((x) => x.id == id); if (!p) return ''; const n = estado.sacola[id]; sub += p.preco * n; qtd += n; return `<li><strong>${p.nome}</strong> <span>${brl(p.preco * n)}</span><div class="qtd"><button type="button" data-dec="${id}">−</button><span>${n}</span><button type="button" data-inc="${id}">+</button><button type="button" class="rem" data-rem="${id}">Remover</button></div></li>`; }).join('') : '<li>Sua sacola está vazia. Escolha produtos no catálogo.</li>';
    $('#subtotal').textContent = brl(sub); $('#contador').textContent = qtd;
  }
  $('#itens').addEventListener('click', (e) => { const d = e.target.dataset; if (d.inc) estado.sacola[d.inc]++; if (d.dec) estado.sacola[d.dec] = Math.max(0, estado.sacola[d.dec] - 1); if (d.rem) delete estado.sacola[d.rem]; salvar(); sacola(); });
  const gaveta = $('#gaveta'), fundo = $('#fundo');
  function abrir(sim) { gaveta.classList.toggle('aberta', sim); fundo.hidden = !sim; gaveta.setAttribute('aria-hidden', !sim); if (sim) $('#fecharSacola').focus(); else $('#abrirSacola').focus(); }
  $('#abrirSacola').addEventListener('click', () => abrir(true)); $('#fecharSacola').addEventListener('click', () => abrir(false)); fundo.addEventListener('click', () => abrir(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && gaveta.classList.contains('aberta')) abrir(false); });
  $('#levar').addEventListener('click', () => { const linhas = Object.keys(estado.sacola).filter((id) => estado.sacola[id] > 0).map((id) => { const p = PRODUTOS.find((x) => x.id == id); return `${estado.sacola[id]}x ${p.nome} (${brl(p.preco * estado.sacola[id])})`; }); if (linhas.length) { $('#assunto').value = 'Encomenda'; $('#mensagem').value = 'Gostaria de encomendar:\n' + linhas.join('\n') + '\nSubtotal: ' + $('#subtotal').textContent; } abrir(false); $('#contato').scrollIntoView(); $('#nome').focus(); });

  $('#grade').addEventListener('click', (e) => { const id = e.target.dataset.det; if (!id) return; const p = PRODUTOS.find((x) => x.id == id); $('#detalheConteudo').innerHTML = `<img class="detalhe-foto" src="${p.imagem}" alt="${p.nome}"><p class="linha"><span>${p.categoria}</span><span>${brl(p.preco)}</span></p><h3>${p.nome}</h3><p>${p.descricao}</p><dl class="detalhes-produto"><dt>Peso</dt><dd>${p.peso || 'Consulte a disponibilidade'}</dd><dt>Ingredientes</dt><dd>${p.ingredientes || 'Confirmar com a Amabile'}</dd><dt>Alérgenos</dt><dd>${p.alergens || 'Confirmar com a Amabile'}</dd></dl><p class="aviso">Disponibilidade, prazo, frete e pagamento são confirmados pela equipe.</p><button class="btn" type="button" data-add="${p.id}">Adicionar à encomenda</button>`; $('#detalhe').showModal(); });
  $('#detalhe').addEventListener('click', (e) => { const id = e.target.dataset.add; if (!id) return; estado.sacola[id] = (estado.sacola[id] || 0) + 1; salvar(); sacola(); $('#detalhe').close(); });

  const cfg = typeof CONFIG !== 'undefined' ? CONFIG : { whatsapp: '', antecedenciaDias: 2 };
  const dataMinDate = new Date(); dataMinDate.setDate(dataMinDate.getDate() + cfg.antecedenciaDias);
  const dataMin = [dataMinDate.getFullYear(), String(dataMinDate.getMonth() + 1).padStart(2, '0'), String(dataMinDate.getDate()).padStart(2, '0')].join('-'); $('#data').min = dataMin;
  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault(); const v = (c) => $('#' + c).value.trim(); const tel = v('telefone').replace(/\D/g, '');
    const erros = { nome: v('nome') ? '' : 'Informe seu nome.', telefone: tel.length === 10 || tel.length === 11 ? '' : 'Informe o telefone com DDD.', assunto: v('assunto') ? '' : 'Selecione um assunto.', data: !v('data') || v('data') >= dataMin ? '' : 'Escolha uma data com pelo menos ' + cfg.antecedenciaDias + ' dias de antecedência.', mensagem: v('mensagem') ? '' : 'Escreva sua mensagem.' };
    let valido = true; for (const c in erros) { $('#e-' + c).textContent = erros[c]; if (erros[c]) valido = false; } $('#ok').textContent = ''; $('#zap').hidden = true; if (!valido) return;
    const itens = Object.keys(estado.sacola).filter((id) => estado.sacola[id] > 0).map((id) => ({ product_id: Number(id), quantity: Number(estado.sacola[id]) }));
    const data = v('data') ? '\nData desejada: ' + v('data').split('-').reverse().join('/') : '';
    let protocolo = '';
    try {
      const resposta = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_name: v('nome'), phone: v('telefone'), subject: v('assunto'), desired_date: v('data'), message: v('mensagem'), items: itens.length ? itens : [{ product_id: PRODUTOS[0].id, quantity: 1 }] }) });
      const dados = await resposta.json(); if (!resposta.ok) throw new Error(dados.error || 'Falha ao registrar.'); protocolo = dados.protocol; $('#ok').textContent = 'Encomenda registrada no servidor com o protocolo ' + protocolo + '. A equipe confirmará disponibilidade, prazo e pagamento.';
    } catch (erro) {
      let n = 0; try { n = +localStorage.getItem('amabile-seq') || 0; localStorage.setItem('amabile-seq', ++n); } catch (err) { n = 1; } protocolo = 'ENC-' + new Date().getFullYear() + '-' + String(n).padStart(3, '0'); const resumo = `Olá, Amabile! Protocolo ${protocolo}\nNome: ${v('nome')}\nTelefone: ${v('telefone')}\nAssunto: ${v('assunto')}${data}\n\n${v('mensagem')}`; if (cfg.whatsapp) { $('#zap').href = 'https://wa.me/' + cfg.whatsapp + '?text=' + encodeURIComponent(resumo); $('#zap').hidden = false; } $('#ok').textContent = 'Servidor indisponível. O resumo foi preparado com o protocolo ' + protocolo + '; encaminhe pelo WhatsApp.';
    }
    if (v('assunto') === 'Encomenda') { estado.sacola = {}; salvar(); sacola(); } $('#form').reset();
  });

  categorias(); catalogo(); sacola(); carregarCatalogoDoServidor();
})();
