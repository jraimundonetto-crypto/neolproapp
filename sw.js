/* Neol Pro — service worker
   Notificações (Web Push) + cópia de emergência da tela inicial.
   Caso real 2026-12-28: cliente de iPhone com teste vencido abriu
   e o Safari mostrou "servidor parou de responder", sem chegar na
   tela de pagar. Agora a última tela inicial que carregou fica
   guardada no aparelho: se o servidor/rede falhar na abertura, o
   app abre pela cópia e ela entra e vê os planos. Com internet,
   sempre busca a versão nova primeiro (nada fica preso no antigo). */
var CACHE = 'neol-pro-shell4v3';
var SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './segmento.js'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL); })
      .catch(function () {})
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (nomes) {
        return Promise.all(nomes.map(function (n) {
          return n === CACHE ? null : caches.delete(n);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

/* Abertura do app: rede primeiro, cópia guardada só se falhar.
   Banco/login/pagamento nunca passam por aqui: só a tela inicial. */
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var ehTela = req.mode === 'navigate' ||
    url.pathname === new URL(self.registration.scope).pathname || url.pathname === new URL(self.registration.scope).pathname + 'index.html';
  if (!ehTela) return;
  event.respondWith(
    fetch(req)
      .then(function (resp) {
        if (resp && resp.ok) {
          var copia = resp.clone();
          caches.open(CACHE).then(function (c) {
            c.put('./index.html', copia);
          }).catch(function () {});
        }
        return resp;
      })
      .catch(function () {
        return caches.match('./index.html', { ignoreSearch: true })
          .then(function (guardada) {
            return guardada || Response.error();
          });
      })
  );
});

self.addEventListener('push', function (event) {
  var dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch (e) {
    dados = { body: event.data ? event.data.text() : '' };
  }
  var titulo = dados.title || 'Neol Pro';
  var opcoes = {
    body: dados.body || 'Você tem uma novidade no Neol Pro.',
    icon: dados.icon || './icon-192.png',
    badge: dados.badge || './icon-192.png',
    lang: 'pt-BR',
    vibrate: [120, 60, 120],
    data: { url: dados.url || self.registration.scope }
  };
  event.waitUntil(self.registration.showNotification(titulo, opcoes));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var destino = (event.notification.data && event.notification.data.url) || self.registration.scope; if (destino === '/') destino = self.registration.scope;
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (janelas) {
        for (var i = 0; i < janelas.length; i++) {
          if ('focus' in janelas[i]) return janelas[i].focus();
        }
        if (self.clients.openWindow) return self.clients.openWindow(destino);
      })
  );
});

/* O navegador pode trocar a assinatura sozinho (raro): avisa o app
   aberto para ele registrar a nova no banco. */
self.addEventListener('pushsubscriptionchange', function (event) {
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (janelas) {
        janelas.forEach(function (j) {
          j.postMessage({ tipo: 'neol-push-trocar-assinatura' });
        });
      })
  );
});
