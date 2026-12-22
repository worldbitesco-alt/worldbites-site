/* World Bites — monitorização de erros (Sentry)
 * O DSN é público por desenho; nunca coloques aqui a chave secreta.
 */
(function () {
  'use strict';
  if (!window.Sentry) return;

  var host = window.location.hostname;
  var isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  var isPreview = isLocal || /\.(style\.dev|pages\.dev|freebuff\.page)$/i.test(host);

  function scrubUrl(value) {
    if (typeof value !== 'string' || !value) return value;
    try {
      var url = new URL(value, window.location.origin);
      return url.origin + url.pathname;
    } catch (error) {
      return value.split('?')[0];
    }
  }

  window.Sentry.init({
    dsn: 'https://27bcf0b0e635cca39b2e6fa97a921317@o4512437300428800.ingest.de.sentry.io/4512441154666576',
    enabled: !isLocal,
    environment: isPreview ? 'preview' : 'production',
    sendDefaultPii: false,
    tracesSampleRate: 0,
    maxBreadcrumbs: 20,
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications.'
    ],
    beforeSend: function (event) {
      if (event.request) {
        if (event.request.url) event.request.url = scrubUrl(event.request.url);
        delete event.request.query_string;
        delete event.request.cookies;
      }
      return event;
    },
    beforeBreadcrumb: function (breadcrumb) {
      if (breadcrumb && breadcrumb.data) {
        ['url', 'from', 'to'].forEach(function (key) {
          if (breadcrumb.data[key]) breadcrumb.data[key] = scrubUrl(breadcrumb.data[key]);
        });
      }
      return breadcrumb;
    },
    initialScope: {
      tags: {
        app: 'world-bites',
        surface: 'pwa'
      }
    }
  });
})();
