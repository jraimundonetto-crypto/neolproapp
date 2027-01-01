/* Neol Pro — segmentos Beleza / Barbearia (protótipo aprovado).
   Aditivo: não altera agenda, notificações nem push existentes.
   Contas antigas sem segmento ficam em Beleza (visual atual). */
(function () {
  'use strict';
  var PEND = 'neol_segmento_pendente';
  var PREV = 'neol_modo_preview';
  var escolhido = null;
  var preview = null;
  var meuSegmento = null;
  var suppress = false;
  var clientPromise = null;
  var lastUserId = '__init__';
  var syncTries = 0;
  try { preview = sessionStorage.getItem(PREV); } catch (e) {}
  function valid(s) { return s === 'beleza' || s === 'barbearia'; }
  if (!valid(preview)) preview = null;

  var css = [
    '.seg-box{margin:0 0 16px}',
    '.seg-label{font-weight:700;font-size:13px;margin-bottom:8px}',
    '.seg-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.seg-opt{border:1.5px solid var(--line,#e7d6de);background:#fff;border-radius:14px;padding:14px 10px;text-align:center;cursor:pointer;font:inherit;color:inherit}',
    '.seg-opt .seg-ico{font-size:26px;display:block;margin-bottom:6px;line-height:1}',
    '.seg-opt strong{display:block;font-size:15px;margin-bottom:4px}',
    '.seg-opt .seg-desc{display:block;font-size:11.5px;line-height:1.35;opacity:.75}',
    '.seg-opt.sel{border-color:var(--wine,#7b1e4f);box-shadow:0 0 0 2px rgba(123,30,79,.18);background:#fdf3f7}',
    '.seg-erro{display:none;color:#b00020;font-size:13px;margin-top:8px;font-weight:600}',
    'body[data-segmento="barbearia"]{--wine:#2e2e34;--wine-2:#8a6d1f;--deep:#1b1b1f;--black:#121215;--accent:#c9a227;--accent-2:#e3c565;--gold:#c9a227;--rose:#45454d;--bg:#f3f0e9;--card:#fffdf6;--ink:#232327;--muted:#6f6a5e;--line:#ddd3ba}',
    'body[data-segmento="barbearia"] .hero-neol img{filter:grayscale(.45) contrast(1.08) brightness(.92)}',
    'body[data-segmento="barbearia"] .seg-opt.sel{border-color:#c9a227;box-shadow:0 0 0 2px rgba(201,162,39,.35);background:#2b2b30;color:#f5eeda}',
    '.pay-chips{display:flex !important;flex-wrap:nowrap !important;gap:8px !important}',
    '.pay-chip{flex:1 1 0 !important;text-align:center;padding:7px 2px !important;font-size:12.5px !important;white-space:nowrap;border-radius:999px !important}',
    '#mode-bar .mode-btn{flex:1 1 0;padding-left:2px;padding-right:2px;font-size:11.5px;line-height:1.2}'
  ].join('\n');
  var style = document.createElement('style');
  style.id = 'neol-segmento-css';
  style.textContent = css;
  document.head.appendChild(style);

  function ajustarTextos(seg) {
    var barb = seg === 'barbearia';
    var mapa = [
      ['proc-nome', 'placeholder', 'Ex.: Corte degradê'],
      ['pf-especialidade', 'placeholder', 'Ex.: Corte, barba e degradê'],
      ['ap-proc-hint', 'text', 'Você pode combinar: ex. corte + barba.']
    ];
    mapa.forEach(function (m) {
      var el = document.getElementById(m[0]);
      if (!el) return;
      var atual = m[1] === 'placeholder' ? el.getAttribute('placeholder') : el.textContent;
      if (el.dataset.segOrig === undefined) el.dataset.segOrig = atual || '';
      var novo = barb ? m[2] : el.dataset.segOrig;
      if (atual !== novo) {
        if (m[1] === 'placeholder') el.setAttribute('placeholder', novo);
        else el.textContent = novo;
      }
    });
  }
  function aplicar(seg) {
    if (!valid(seg)) seg = 'beleza';
    if (document.body.dataset.segmento !== seg) document.body.dataset.segmento = seg;
    ajustarTextos(seg);
  }
  function aplicarAtual() { try { var p = sessionStorage.getItem(PREV); if (valid(p)) preview = p; } catch (e) {} aplicar(preview || escolhido || meuSegmento || 'beleza'); }

  function injectSignup() {
    var form = document.getElementById('form-signup');
    if (!form || document.getElementById('seg-box')) return;
    var box = document.createElement('div');
    box.className = 'seg-box';
    box.id = 'seg-box';
    box.innerHTML =
      '<div class="seg-label">Você trabalha com o quê? *</div>' +
      '<div class="seg-grid" role="radiogroup" aria-label="Segmento">' +
      '<button type="button" class="seg-opt" data-seg="beleza" role="radio" aria-checked="false">' +
      '<span class="seg-ico">✿</span><strong>Beleza</strong>' +
      '<span class="seg-desc">Cílios, pedicure, manicure e nail designer</span></button>' +
      '<button type="button" class="seg-opt" data-seg="barbearia" role="radio" aria-checked="false">' +
      '<span class="seg-ico">✂</span><strong>Barbearia</strong>' +
      '<span class="seg-desc">Barbeiro</span></button>' +
      '</div><div class="seg-erro" id="seg-erro">Escolha Beleza ou Barbearia para criar a conta.</div>';
    var primeiro = form.querySelector('.field') || form.firstElementChild;
    if (primeiro) form.insertBefore(box, primeiro); else form.appendChild(box);
    box.querySelectorAll('.seg-opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        escolhido = btn.dataset.seg;
        box.querySelectorAll('.seg-opt').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('sel', on);
          b.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        var erro = document.getElementById('seg-erro');
        if (erro) erro.style.display = 'none';
        aplicar(escolhido);
      });
    });
  }

  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (!form || form.id !== 'form-signup') return;
    if (!valid(escolhido)) {
      ev.preventDefault();
      ev.stopPropagation();
      var erro = document.getElementById('seg-erro');
      if (erro) erro.style.display = 'block';
      var box = document.getElementById('seg-box');
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    var emailEl = form.querySelector('input[type="email"]');
    var pend = { seg: escolhido, email: emailEl ? emailEl.value.trim().toLowerCase() : '', ts: Date.now() };
    try { localStorage.setItem(PEND, JSON.stringify(pend)); } catch (e) {}
  }, true);

  function setPreview(seg) {
    preview = valid(seg) ? seg : null;
    try {
      if (preview) sessionStorage.setItem(PREV, preview);
      else sessionStorage.removeItem(PREV);
    } catch (e) {}
    aplicarAtual();
  }
  function clearBarberActive() {
    document.querySelectorAll('[data-mode="barbearia"]').forEach(function (b) { b.classList.remove('active'); });
  }
  function bindMode(btn, modo) {
    if (!btn || btn.dataset.segBound) return;
    btn.dataset.segBound = '1';
    btn.addEventListener('click', function () {
      if (suppress) return;
      clearBarberActive();
      if (modo === 'dono') setPreview(null);
      else if (modo === 'nail') setPreview('beleza');
      else if (modo === 'cliente') setPreview(preview || meuSegmento || 'beleza');
    });
  }
  function goBarbearia(nailBtn) {
    setPreview('barbearia');
    if (nailBtn) { suppress = true; nailBtn.click(); suppress = false; setPreview('barbearia'); }
    setTimeout(function () {
      if (nailBtn) nailBtn.classList.remove('active');
      document.querySelectorAll('[data-mode="barbearia"]').forEach(function (b) { b.classList.add('active'); });
    }, 0);
  }
  function injectModes() {
    var bar = document.getElementById('mode-bar');
    if (bar) {
      var dono = bar.querySelector('[data-mode="dono"]');
      var nail = bar.querySelector('[data-mode="nail"]');
      var cliente = bar.querySelector('[data-mode="cliente"]');
      if (dono && dono.textContent !== 'Modo Dono') dono.textContent = 'Modo Dono';
      if (nail && nail.textContent !== 'Modo Beleza') nail.textContent = 'Modo Beleza';
      if (cliente && cliente.textContent !== 'Página do Cliente') cliente.textContent = 'Página do Cliente';
      bindMode(dono, 'dono'); bindMode(nail, 'nail'); bindMode(cliente, 'cliente');
      if (nail && !bar.querySelector('[data-mode="barbearia"]')) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = nail.className;
        b.dataset.mode = 'barbearia';
        b.textContent = 'Modo Barbearia';
        b.addEventListener('click', function () { goBarbearia(nail); });
        nail.parentNode.insertBefore(b, nail.nextSibling);
      }
    }
    var entries = document.querySelectorAll('.owner-entry[data-mode]');
    if (entries.length) {
      var eDono = null, eNail = null, eCliente = null;
      entries.forEach(function (c) {
        if (c.dataset.mode === 'dono') eDono = c;
        if (c.dataset.mode === 'nail') eNail = c;
        if (c.dataset.mode === 'cliente') eCliente = c;
      });
      function rename(card, nome, desc) {
        if (!card) return;
        var n = card.querySelector('.entry-name');
        if (n && n.textContent !== nome) n.textContent = nome;
        var d = card.querySelector('.entry-desc');
        if (d && desc && d.textContent !== desc) d.textContent = desc;
      }
      rename(eDono, 'Modo Dono');
      rename(eNail, 'Modo Beleza', 'Agenda de beleza, vinho');
      rename(eCliente, 'Página do Cliente', 'Como o cliente vê e agenda');
      bindMode(eDono, 'dono'); bindMode(eNail, 'nail'); bindMode(eCliente, 'cliente');
      if (eNail && !document.querySelector('.owner-entry[data-mode="barbearia"]')) {
        var clone = eNail.cloneNode(true);
        clone.dataset.mode = 'barbearia';
        delete clone.dataset.segBound;
        clone.classList.remove('active');
        var ico = clone.querySelector('.entry-icon');
        if (ico) ico.textContent = '✂';
        rename(clone, 'Modo Barbearia', 'Agenda do barbeiro, grafite e dourado');
        clone.addEventListener('click', function () { goBarbearia(eNail); });
        eNail.parentNode.insertBefore(clone, eNail.nextSibling);
        var pai = eNail.parentNode;
        pai.style.display = 'grid';
        pai.style.gridTemplateColumns = '1fr 1fr';
        pai.style.gap = '10px';
      }
    }
  }

  function scan() { injectSignup(); injectModes(); aplicarAtual(); }
  var scanTimer = null;
  new MutationObserver(function () {
    if (scanTimer) return;
    scanTimer = setTimeout(function () { scanTimer = null; scan(); }, 120);
  }).observe(document.body, { childList: true, subtree: true });

  function getClient() {
    if (clientPromise) return clientPromise;
    clientPromise = (async function () {
      try {
        if (!window.supabase) return null;
        var script = document.querySelector('script[src*="segmento.js"]');
        var base = script ? script.src.replace(/segmento\.js.*$/, '') : location.href;
        var html = await (await fetch(base + 'index.html', { cache: 'no-store' })).text();
        var url = (html.match(/SUPABASE_URL\s*=\s*'([^']+)'/) || [])[1];
        var key = (html.match(/SUPABASE_KEY\s*=\s*'([^']+)'/) || [])[1];
        if (!url || !key) return null;
        return window.supabase.createClient(url, key, {
          auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
        });
      } catch (e) { return null; }
    })();
    return clientPromise;
  }

  async function sync() {
    var sb = await getClient();
    if (!sb) { aplicarAtual(); return; }
    try {
      var slug = new URLSearchParams(location.search).get('slug');
      if (slug && !preview) {
        var pub = await sb.from('nail_designers').select('segmento').eq('slug', slug).maybeSingle();
        if (pub.data) meuSegmento = valid(pub.data.segmento) ? pub.data.segmento : 'beleza';
        aplicarAtual();
        return;
      }
      var sess = await sb.auth.getSession();
      var user = sess.data && sess.data.session ? sess.data.session.user : null;
      lastUserId = user ? user.id : null;
      if (!user) { aplicarAtual(); return; }
      var res = await sb.from('nail_designers')
        .select('segmento,especialidade,formas_pagamento')
        .eq('user_id', user.id).maybeSingle();
      if (!res.data) {
        if (syncTries++ < 15) setTimeout(sync, 2000);
        aplicarAtual();
        return;
      }
      var row = res.data;
      meuSegmento = valid(row.segmento) ? row.segmento : 'beleza';
      var pend = null;
      try { pend = JSON.parse(localStorage.getItem(PEND) || 'null'); } catch (e) {}
      if (pend && valid(pend.seg) && pend.email === (user.email || '').toLowerCase()) {
        var criado = Date.parse(user.created_at || '');
        if (criado && pend.ts && criado < pend.ts - 86400000) {
          try { localStorage.removeItem(PEND); } catch (e) {}
        } else {
          var payload = { segmento: pend.seg, formas_pagamento: ['pix', 'dinheiro', 'cartao'] };
          if (pend.seg === 'barbearia' && (!row.especialidade || /nail/i.test(row.especialidade))) {
            payload.especialidade = 'Barbeiro';
          }
          var up = await sb.from('nail_designers').update(payload).eq('user_id', user.id);
          if (!up.error) {
            meuSegmento = pend.seg;
            try { localStorage.removeItem(PEND); } catch (e) {}
            try { await sb.auth.updateUser({ data: { segmento: pend.seg } }); } catch (e) {}
          }
        }
      }
      aplicarAtual();
    } catch (e) { aplicarAtual(); }
  }

  scan();
  sync();
  setInterval(async function () {
    var sb = await getClient();
    if (!sb) return;
    try {
      var sess = await sb.auth.getSession();
      var id = sess.data && sess.data.session ? sess.data.session.user.id : null;
      if (id !== lastUserId) sync();
    } catch (e) {}
  }, 4000);
})();

/* Foto da barbearia, subtítulo e pagamento em linha fina larga. */
(function () {
  var BARB = 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80';
  function fix() {
    var barb = document.body.dataset.segmento === 'barbearia';
    document.querySelectorAll('.hero-neol img').forEach(function (img) {
      if (!img.dataset.segOrigSrc) img.dataset.segOrigSrc = img.src;
      var novo = barb ? BARB : img.dataset.segOrigSrc;
      if (img.src !== novo) img.src = novo;
    });
    document.querySelectorAll('.hero-neol *').forEach(function (el) {
      if (el.children.length) return;
      var t = el.textContent || '';
      if (/NAIL DESIGNERS|BARBEIROS/.test(t)) {
        if (!el.dataset.segOrig) el.dataset.segOrig = t;
        var n = barb ? 'AGENDA PARA BARBEIROS' : el.dataset.segOrig;
        if (t !== n) el.textContent = n;
      }
    });
    document.querySelectorAll('.pay-chips').forEach(function (el) {
      if (el.parentElement) el.parentElement.style.gridColumn = '1 / -1';
    });
  }
  new MutationObserver(function () { setTimeout(fix, 60); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-segmento'] });
  fix();
})();

/* Correção: foto .art/.app-cover e tag do topo. */
(function () {
  var BARB = 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80';
  function fix() {
    var barb = document.body.dataset.segmento === 'barbearia';
    document.querySelectorAll('img.art, img.app-cover').forEach(function (img) {
      if (!img.dataset.segOrigSrc) img.dataset.segOrigSrc = img.src;
      var novo = barb ? BARB : img.dataset.segOrigSrc;
      if (img.src !== novo) img.src = novo;
    });
    document.querySelectorAll('.tag').forEach(function (el) {
      var t = el.textContent || '';
      if (/Nail Designers|Barbeiros/.test(t)) {
        if (!el.dataset.segOrig) el.dataset.segOrig = t;
        var n = barb ? '• Agenda para Barbeiros' : el.dataset.segOrig;
        if (t !== n) el.textContent = n;
      }
    });
  }
  new MutationObserver(function () { setTimeout(fix, 60); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-segmento'] });
  fix();
})();

/* Dono: quadradinhos Modo Dono / Beleza / Barbearia / Página do Cliente. */
(function () {
  var st = document.createElement('style');
  st.textContent = '.mode-bar-inner{grid-template-columns:repeat(4,minmax(0,1fr)) !important}' +
    '.mode-bar button{white-space:normal !important;font-size:11px !important;line-height:1.15;padding-left:2px;padding-right:2px}' +
    '.owner-entry{grid-template-columns:1fr 1fr !important}';
  document.head.appendChild(st);
  function setPrev(seg) {
    try { sessionStorage.setItem('neol_modo_preview', seg); } catch (e) {}
    document.body.dataset.segmento = seg;
  }
  function fix() {
    document.querySelectorAll('.owner-entry button[data-mode]').forEach(function (b) {
      var nome = { dono: 'Modo Dono', nail: 'Modo Beleza', cliente: 'Página do Cliente', barbearia: 'Modo Barbearia' }[b.dataset.mode];
      var en = b.querySelector('.entry-name'); if (nome && en && en.textContent !== nome) en.textContent = nome; else if (nome && !en && b.textContent !== nome) b.textContent = nome;
    });
    var nail = document.querySelector('.owner-entry button[data-mode="nail"]');
    if (nail && !document.querySelector('.owner-entry button[data-mode="barbearia"]')) {
      var clone = nail.cloneNode(true);
      clone.dataset.mode = 'barbearia';
      var cen = clone.querySelector('.entry-name'); if (cen) cen.textContent = 'Modo Barbearia'; var ced = clone.querySelector('.entry-desc'); if (ced) ced.textContent = 'Agenda do barbeiro, grafite e dourado'; var cei = clone.querySelector('.entry-icon'); if (cei) cei.textContent = '✂';
      clone.classList.remove('active');
      clone.addEventListener('click', function () { setPrev('barbearia'); nail.click(); setPrev('barbearia'); });
      nail.parentNode.insertBefore(clone, nail.nextSibling);
    }
    var barNail = document.querySelector('#mode-bar button[data-mode="nail"]');
    if (barNail && !document.querySelector('#mode-bar button[data-mode="barbearia"]')) {
      var bb = document.createElement('button');
      bb.type = 'button';
      bb.dataset.mode = 'barbearia';
      bb.textContent = 'Modo Barbearia';
      bb.addEventListener('click', function () { setPrev('barbearia'); barNail.click(); setPrev('barbearia'); });
      barNail.parentNode.insertBefore(bb, barNail.nextSibling);
    }
  }
  new MutationObserver(function () { setTimeout(fix, 80); })
    .observe(document.body, { childList: true, subtree: true });
  fix();
})();

/* Rodapé acompanha o segmento. */
(function () {
  function fix() {
    var barb = document.body.dataset.segmento === 'barbearia';
    document.querySelectorAll('body *').forEach(function (el) {
      if (el.children.length) return;
      var t = (el.textContent || '').trim();
      if (/AGENDA PARA (NAIL DESIGNERS|BARBEIROS)/.test(t)) {
        if (!el.dataset.segOrig) el.dataset.segOrig = el.textContent;
        var n = barb ? '• AGENDA PARA BARBEIROS' : el.dataset.segOrig;
        if (el.textContent !== n) el.textContent = n;
      }
    });
  }
  new MutationObserver(function () { setTimeout(fix, 80); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-segmento'] });
  fix();
})();

/* Topo e modo ativo acompanham a barbearia. */
(function(){function pintar(){try{var barb=document.body&&document.body.getAttribute('data-segmento')==='barbearia';if(!barb)return;var hs=document.querySelectorAll('h2');for(var i=0;i<hs.length;i++){if((hs[i].textContent||'').indexOf('Olá')<0)continue;var el=hs[i];for(var k=0;k<6&&el;k++){el=el.parentElement;if(el&&(el.textContent||'').indexOf('SAIR')>=0&&(el.textContent||'').indexOf('PLANO')>=0){el.style.setProperty('background','linear-gradient(135deg,#141417,#2e2e34 55%,#4a3a12)','important');break;}}}var bar=document.getElementById('mode-bar');if(bar){bar.style.setProperty('background','#f6efdc','important');}document.querySelectorAll('[data-mode="barbearia"]').forEach(function(b){b.setAttribute('aria-pressed','true');});document.querySelectorAll('[data-mode="nail"]').forEach(function(b){b.setAttribute('aria-pressed','false');});}catch(e){}}setInterval(pintar,700);pintar();})();

/* Grafite sobre a foto e modo ativo só na agenda. */
(function(){function fix(){try{var barb=document.body&&document.body.getAttribute('data-segmento')==='barbearia';var bar=document.getElementById('mode-bar');var barVis=!!(bar&&bar.offsetParent!==null);document.querySelectorAll('[data-mode="barbearia"]').forEach(function(b){b.setAttribute('aria-pressed',barb&&barVis?'true':'false');});if(!barb)return;var hs=document.querySelectorAll('h2');for(var i=0;i<hs.length;i++){if((hs[i].textContent||'').indexOf('Olá')<0)continue;var el=hs[i];for(var k=0;k<6&&el;k++){el=el.parentElement;if(el&&(el.textContent||'').indexOf('SAIR')>=0&&(el.textContent||'').indexOf('PLANO')>=0){el.querySelectorAll('*').forEach(function(d){try{var cs=getComputedStyle(d);if(d.tagName!=='IMG'&&d.tagName!=='BUTTON'&&cs.backgroundImage&&cs.backgroundImage.indexOf('gradient')>=0){d.style.setProperty('background-image','linear-gradient(135deg,rgba(20,20,23,.94),rgba(46,46,52,.82) 55%,rgba(74,58,18,.78))','important');}if(d.tagName==='IMG'){d.style.setProperty('filter','grayscale(70%) contrast(1.05)','important');}}catch(e){}});break;}}}}catch(e){}}setInterval(fix,800);fix();})();

/* Camada do topo e quadradinho ativo. */
(function(){var st=document.createElement('style');st.textContent='body[data-segmento="barbearia"] .neol-topo-barb,body[data-segmento="barbearia"] .neol-topo-barb *{background-color:transparent!important}body[data-segmento="barbearia"] .neol-topo-barb::before,body[data-segmento="barbearia"] .neol-topo-barb::after,body[data-segmento="barbearia"] .neol-topo-barb *::before,body[data-segmento="barbearia"] .neol-topo-barb *::after{background-image:linear-gradient(135deg,rgba(20,20,23,.95),rgba(46,46,52,.85) 55%,rgba(74,58,18,.8))!important}';document.head.appendChild(st);function fix(){try{var barb=document.body&&document.body.getAttribute('data-segmento')==='barbearia';var donoVis=false;document.querySelectorAll('h3').forEach(function(h){if((h.textContent||'').indexOf('Painel do dono')>=0&&h.offsetParent!==null)donoVis=true;});if(donoVis){document.querySelectorAll('[data-mode="barbearia"]').forEach(function(b){b.setAttribute('aria-pressed','false');});}if(!barb)return;var hs=document.querySelectorAll('h2');for(var i=0;i<hs.length;i++){if((hs[i].textContent||'').indexOf('Olá')<0)continue;var el=hs[i];for(var k=0;k<6&&el;k++){el=el.parentElement;if(el&&(el.textContent||'').indexOf('SAIR')>=0&&(el.textContent||'').indexOf('PLANO')>=0){el.classList.add('neol-topo-barb');el.style.setProperty('background','linear-gradient(135deg,#141417,#2e2e34 55%,#4a3a12)','important');break;}}}}catch(e){}}setInterval(fix,300);fix();})();

/* Topo externo grafite. */
(function(){function fix(){try{if(!document.body||document.body.getAttribute('data-segmento')!=='barbearia')return;var hs=document.querySelectorAll('h2');for(var i=0;i<hs.length;i++){if((hs[i].textContent||'').indexOf('Olá')<0)continue;var el=hs[i],cand=null;for(var k=0;k<10&&el;k++){el=el.parentElement;if(!el||el===document.body)break;var t=el.textContent||'';if(t.indexOf('SAIR')>=0&&t.indexOf('PLANO')>=0&&t.indexOf('Painel do dono')<0)cand=el;}if(cand){cand.classList.add('neol-topo-barb');cand.style.setProperty('background','linear-gradient(135deg,#141417,#2e2e34 55%,#4a3a12)','important');}}}catch(e){}}setInterval(fix,250);fix();})();

/* Véu grafite sobre as fotos da barbearia. */
(function(){var st=document.createElement('style');st.textContent='body[data-segmento="barbearia"] .cover-veil,body[data-segmento="barbearia"] .veil,body[data-segmento="barbearia"] .visual .veil,body[data-segmento="barbearia"] .welcome .veil,body[data-segmento="barbearia"] .client-hero .veil{background:linear-gradient(105deg,rgba(18,18,21,.96) 0%,rgba(46,46,52,.88) 45%,rgba(74,58,18,.45) 100%)!important}body[data-segmento="barbearia"] .mode-bar,body[data-segmento="barbearia"] .mode-bar-inner{background:#f6efdc!important}';document.head.appendChild(st);})();

/* Página do cliente da barbearia: foto, textos e pagamento dourado. */
(function(){var FOTO='https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80';var st=document.createElement('style');st.textContent='body[data-segmento="barbearia"] .pay-chip{background:#f6efdc!important;color:#8a6d1f!important;border:1px solid #e3c565!important}body[data-segmento="barbearia"] .pay-chip[aria-pressed="true"]{background:#2e2e34!important;color:#e3c565!important}';document.head.appendChild(st);function fix(){try{if(!document.body||document.body.getAttribute('data-segmento')!=='barbearia')return;if(!window.__neolFotoBarb){window.__neolFotoBarb=1;var pre=new Image();pre.src=FOTO;}document.querySelectorAll('img').forEach(function(im){var alt=im.alt||'';if(alt.indexOf('Foto de')===0)return;if(im.src&&im.src.indexOf('photo-1503951914875')<0&&(im.src.indexOf('hero-neol')>=0||im.className.indexOf('cover')>=0||im.className.indexOf('hero')>=0||im.className.indexOf('art')>=0)){if(!im.dataset.segOrig)im.dataset.segOrig=im.src;im.src=FOTO;}});var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);var n;while(n=w.nextNode()){var t=n.nodeValue;if(!t)continue;var o=t;t=t.replace(/AGENDA PARA NAIL DESIGNERS/g,'AGENDA PARA BARBEIROS').replace(/Agenda para Nail Designers/g,'Agenda para Barbeiros').replace(/BEM-VINDA/g,'BEM-VINDO').replace(/^Nail Designer$/,'Barbeiro');if(t!==o)n.nodeValue=t;}}catch(e){}}setInterval(fix,600);fix();try{var pend=false;new MutationObserver(function(){if(pend)return;pend=true;requestAnimationFrame(function(){pend=false;fix();});}).observe(document.body,{childList:true,subtree:true});}catch(e){}})();

/* Textos no masculino e contato dourado na barbearia. */
(function(){var st=document.createElement('style');st.textContent='body[data-segmento="barbearia"] [class*="contact"],body[data-segmento="barbearia"] [class*="social"]{background:#f6efdc!important}';document.head.appendChild(st);function fix(){try{if(!document.body||document.body.getAttribute('data-segmento')!=='barbearia')return;var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);var n;while(n=w.nextNode()){var t=n.nodeValue;if(!t)continue;var o=t;t=t.replace(/Bem-vinda/gi,'Bem-vindo').replace(/uma cliente/g,'um cliente').replace(/a cliente/g,'o cliente').replace(/da cliente/g,'do cliente');if(t!==o)n.nodeValue=t;}}catch(e){}}setInterval(fix,600);fix();try{var pend=false;new MutationObserver(function(){if(pend)return;pend=true;requestAnimationFrame(function(){pend=false;fix();});}).observe(document.body,{childList:true,subtree:true});}catch(e){}})();

/* Quadradinho Beleza volta ao vinho e textos revertem. */
(function(){document.addEventListener('click',function(e){try{if(!e.isTrusted)return;var b=e.target.closest?e.target.closest('[data-mode]'):null;if(!b)return;if(b.getAttribute('data-mode')==='nail')sessionStorage.setItem('neol_modo_preview','beleza');if(b.getAttribute('data-mode')==='barbearia')sessionStorage.setItem('neol_modo_preview','barbearia');}catch(x){}},true);function fix(){try{if(!document.body||document.body.getAttribute('data-segmento')!=='beleza')return;var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);var n;while(n=w.nextNode()){var t=n.nodeValue;if(!t)continue;var o=t;t=t.replace(/AGENDA PARA BARBEIROS/g,'AGENDA PARA NAIL DESIGNERS').replace(/Agenda para Barbeiros/g,'Agenda para Nail Designers').replace(/Bem-vindo/gi,'Bem-vinda');if(t!==o)n.nodeValue=t;}}catch(e){}}setInterval(fix,700);fix();try{var pend=false;new MutationObserver(function(){if(pend)return;pend=true;requestAnimationFrame(function(){pend=false;fix();});}).observe(document.body,{childList:true,subtree:true});}catch(e){}})();

/* Barbearia sem rosa: fundos rosas viram creme dourado. */
(function(){function rosa(c){var m=/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c||'');if(!m)return false;var r=+m[1],g=+m[2],b=+m[3];return r>235&&g>195&&g<245&&b>205&&r>=b&&b>g;}function fix(){try{if(!document.body||document.body.getAttribute('data-segmento')!=='barbearia')return;document.querySelectorAll('body *').forEach(function(el){try{var cs=getComputedStyle(el);if(rosa(cs.backgroundColor)){el.style.setProperty('background-color','#f6efdc','important');}if(cs.backgroundImage&&cs.backgroundImage.indexOf('gradient')>=0&&(cs.backgroundImage.indexOf('249, 232')>=0||cs.backgroundImage.indexOf('253, 231')>=0||cs.backgroundImage.indexOf('248, 220')>=0)){el.style.setProperty('background-image','linear-gradient(135deg,#f6efdc,#efe3c2)','important');}}catch(e){}});}catch(e){}}setInterval(fix,800);fix();})();
