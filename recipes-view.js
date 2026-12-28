/* World Bites — draws the recipe pages and the recipe index from the data files.
   Languages: en, pt, es, fr, it. The en/pt data come from /recipes-data*.js;
   the es/fr/it data come from /recipes-data-<lang>.js (WB_DATA.langs).
   Loaded before /recipes.js, which then wires the search, the restriction
   chips, the swaps and the servings stepper. */
(function () {
  'use strict';

  var html = document.documentElement;
  var LANGS = ['en', 'pt', 'es', 'fr', 'it'];
  var NAMES = { en: 'English', pt: 'Português', es: 'Español', fr: 'Français', it: 'Italiano' };
  var HL = { en: 'en', pt: 'pt-PT', es: 'es', fr: 'fr', it: 'it' };
  var BASES = { en: '/recipes/', pt: '/pt/receitas/', es: '/es/recetas/', fr: '/fr/recettes/', it: '/it/ricette/' };
  var HOMES = { en: '/', pt: '/pt/', es: '/es/', fr: '/fr/', it: '/it/' };
  var STEPS = { en: ' simple steps', pt: ' passos simples', es: ' pasos sencillos', fr: ' étapes simples', it: ' passi semplici' };

  function detectLang() {
    var a = (html.getAttribute('lang') || 'en').toLowerCase();
    for (var i = 0; i < LANGS.length; i++) if (a.indexOf(LANGS[i]) === 0) return LANGS[i];
    return 'en';
  }
  var lang = detectLang();
  var D = window.WB_DATA;
  if (!D) return;
  var PACK = (D.langs && D.langs[lang]) || null;
  var T = PACK ? PACK.ui : (D.ui && D.ui[lang]);
  if (!T) return;
  var REST = PACK ? (PACK.rest || []).map(function (r) { return [r[0], r[1], r[2], r[2]]; }) : (D.rest || []);
  var ALL = PACK
    ? (PACK.order || []).map(function (id) { return fromPack(id, PACK.recipes[id] || {}); })
    : (D.recipes || []).map(fromBase);
  var ORIGIN = 'https://worldbites.world';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
  }
  function fill(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) {
      return vars[k] === undefined ? m : String(vars[k]);
    });
  }
  function timeLabel(m) { return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); }
  function peopleLabel(n) { return n + ' ' + (n === 1 ? T.personOne : T.personMany); }
  function stepsCount(n) { return n + (STEPS[lang] || STEPS.en); }
  function base(l) { return BASES[l] || BASES.en; }
  function home(l) { return HOMES[l] || HOMES.en; }
  function rurl(l, id) { return base(l) + id + '/'; }
  function restLabel(i) {
    if (lang === 'pt') return REST[i][3];
    if (lang === 'en') return REST[i][2];
    return REST[i][2];
  }
  function rlabel(id) {
    for (var i = 0; i < REST.length; i++) if (REST[i][0] === id) return restLabel(i);
    return id;
  }
  function rlist() {
    return REST.map(function (r, i) { return { id: r[0], emoji: r[1], label: restLabel(i) }; });
  }
  function stripPrep(s) {
    s = String(s || '');
    if (lang === 'it') return s.replace(/^(di|del|della|delle|dei|degli|d['’])\s*/i, '');
    return s.replace(/^(de|del|de la|des|du|d['’])\s*/i, '');
  }

  /* One localized recipe object for the current language. */
  function fromBase(b) {
    var i = lang === 'pt' ? 1 : 0;
    var o = { id: b.id, cc: b.cc, reg: b.reg, min: b.min, srv: b.srv, nut: b.nut, tags: b.tags || [], adapt: b.adapt || [], legacy: b.legacy };
    o.title = b.title[i]; o.desc = b.desc[i]; o.co = b.co[i]; o.rg = b.rg[i]; o.lv = b.lv[i];
    o.ing = b.ing ? b.ing[i] : null;
    o.steps = b.steps ? b.steps[i] : null;
    o.tip = b.tip ? b.tip[i] : null;
    o.swaps = null;
    if (b.swaps) {
      o.swaps = {};
      Object.keys(b.swaps).forEach(function (k) {
        o.swaps[k] = b.swaps[k].map(function (row) { return { k: row[0], from: i ? row[3] : row[1], to: i ? row[4] : row[2] }; });
      });
    }
    o.search = b.search || '';
    return o;
  }

  function fromPack(id, p) {
    var o = { id: id, cc: p.cc, reg: p.reg, min: p.min, srv: p.srv, nut: p.nut, tags: p.tags || [], adapt: p.adapt || [], legacy: p.legacy };
    o.title = p.t; o.desc = p.d; o.co = p.co; o.rg = p.rg; o.lv = p.lv;
    o.ing = p.ing || null;
    o.steps = p.st || null;
    o.tip = p.tip || null;
    o.swaps = null;
    if (p.sw) {
      o.swaps = {};
      Object.keys(p.sw).forEach(function (k) {
        o.swaps[k] = p.sw[k].map(function (row) { return { k: row[0], from: row[1], to: row[2] }; });
      });
    }
    o.search = '';
    return o;
  }

  function searchFor(o) {
    var parts = [o.title, o.desc, o.co, o.rg, o.lv];
    (o.ing || []).forEach(function (it) { parts.push(it[0], it[1]); });
    if (o.swaps) {
      Object.keys(o.swaps).forEach(function (k) {
        o.swaps[k].forEach(function (row) { parts.push(row.from, row.to); });
      });
    }
    REST.forEach(function (r, i) { parts.push(restLabel(i)); });
    return parts.join(' ').toLowerCase();
  }

  function findR(id) {
    for (var i = 0; i < ALL.length; i++) if (ALL[i].id === id) return ALL[i];
    return null;
  }
  function jsonScript(obj) { return JSON.stringify(obj).replace(/</g, '\\u003c'); }
  function addJson(id, obj, type) {
    var s = document.createElement('script');
    s.type = type || 'application/json';
    s.id = id;
    s.textContent = jsonScript(obj);
    document.body.appendChild(s);
  }

  function flagMenu(recipeId) {
    var items = LANGS.filter(function (l) { return l !== lang; }).map(function (l) {
      var href = recipeId ? rurl(l, recipeId) : base(l);
      return '<a href="' + href + '" hreflang="' + HL[l] + '" lang="' + HL[l] + '" title="' + NAMES[l] + '" aria-label="' + NAMES[l] + '"><span class="flag flag-' + l + '"></span></a>';
    }).join('\n      ');
    return '<details class="langmenu">\n    <summary aria-label="' + NAMES[lang] + '" title="' + NAMES[lang] + '"><span class="flag flag-' + lang + '"></span></summary>\n    <div class="langmenu-list">\n      ' + items + '\n    </div>\n  </details>';
  }

  function headerHtml(current, recipeId) {
    return '<header class="wrap top">\n  <a class="brand" href="' + home(lang) + '" aria-label="World Bites">\n    <img src="/assets/icon-192.png" alt="" width="42" height="42">\n    <span class="brand-name">World Bites</span>\n  </a>\n  <nav class="top-nav" aria-label="' + esc(T.menu) + '">\n    <a class="nav-pill" href="' + base(lang) + '"' + (current === 'index' ? ' aria-current="page"' : '') + '>' + esc(T.navRecipes) + '</a>\n    ' + flagMenu(recipeId) + '\n  </nav>\n</header>';
  }

  function storeHtml() {
    return '<div class="store-wrap">\n    <a class="store js-store" href="#" aria-disabled="true" data-label-live="' + esc(T.storeLabel) + '">\n      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg>\n      <span><small data-store-small>' + esc(T.storeSmall) + '</small><strong>App Store</strong></span>\n    </a>\n    <p class="store-note">' + T.storeNote + '</p>\n  </div>';
  }

  function footerHtml() {
    var links = T.legal.map(function (x) { return '<a href="' + x[1] + '">' + esc(x[0]) + '</a>'; }).join('\n      ');
    return '<footer class="wrap foot">\n  <div class="foot-in">\n    <a class="foot-brand" href="' + home(lang) + '">\n      <img src="/assets/icon-192.png" alt="" width="34" height="34">\n      <span>World Bites</span>\n    </a>\n    <nav class="foot-links" aria-label="' + esc(T.footAria) + '">\n      <a href="' + base(lang) + '">' + esc(T.navRecipes) + '</a>\n      ' + links + '\n    </nav>\n  </div>\n  <div class="foot-meta">\n    <span>© 2026 World Bites · Portugal</span>\n    <span class="foot-meta-right">\n      <a href="https://www.instagram.com/worldbites.app/">Instagram</a>\n      <a href="mailto:worldbitesco@gmail.com">worldbitesco@gmail.com</a>\n    </span>\n  </div>\n</footer>';
  }

  function chipsHtml() {
    return REST.map(function (r, i) {
      return '<button type="button" class="r-chip" data-restriction="' + r[0] + '" aria-pressed="false"><span aria-hidden="true">' + r[1] + '</span>' + esc(restLabel(i)) + '</button>';
    }).join('\n            ');
  }

  function cardHtml(r) {
    var url = rurl(lang, r.id);
    return '<article class="r-card" data-id="' + r.id + '">\n      <a class="r-card-media" href="' + url + '" tabindex="-1" aria-hidden="true"><img src="/assets/img/' + r.id + '.jpg" width="660" height="495" alt="" loading="lazy"></a>\n      <div class="r-card-body">\n        <p class="r-origin r-origin-sm"><img src="/assets/flags/' + r.cc + '.png" alt="" width="21" height="14"><span>' + esc(r.co) + ' · ' + esc(r.rg) + '</span></p>\n        <h3 class="r-card-title"><a href="' + url + '">' + esc(r.title) + '</a></h3>\n        <p class="r-card-desc">' + esc(r.desc) + '</p>\n        <p class="r-card-meta"><span>' + esc(timeLabel(r.min)) + '</span><span>' + esc(peopleLabel(r.srv)) + '</span><span>' + esc(r.lv) + '</span></p>\n        <div class="r-fitrow" hidden></div>\n        <p class="r-card-link"><a href="' + url + '">' + esc(T.seeRecipe) + '</a></p>\n      </div>\n    </article>';
  }

  /* ---------- index ---------- */
  function renderIndex(main) {
    main.innerHTML = '<section class="r-idxhead">\n    <p class="kicker">' + esc(T.indexKicker) + '</p>\n    <h1>' + esc(T.indexH1) + '</h1>\n    <p class="r-idxlead">' + esc(T.indexLead) + '</p>\n  </section>\n\n  <section class="r-searchbox" aria-label="' + esc(T.searchLabel) + '">\n    <label class="r-searchlabel" for="r-q">' + esc(T.searchLabel) + '</label>\n    <div class="r-searchfield">\n      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>\n      <input id="r-q" type="search" placeholder="' + esc(T.searchPlaceholder) + '" autocomplete="off" spellcheck="false" enterkeyhint="search">\n    </div>\n    <div class="r-filterhead">\n      <div>\n        <h2 class="r-filtertitle">' + esc(T.avoidTitle) + '</h2>\n        <p class="r-filterhint">' + esc(T.avoidHint) + '</p>\n      </div>\n      <button type="button" class="r-clear" id="r-clear" hidden>' + esc(T.clear) + '</button>\n    </div>\n    <div class="r-chips" role="group" aria-label="' + esc(T.avoidTitle) + '">\n      ' + chipsHtml() + '\n    </div>\n    <p class="r-legend">' + T.legend.map(function (line) { return '<span>' + esc(line) + '</span>'; }).join('') + '</p>\n  </section>\n\n  <p class="r-empty" id="r-empty" hidden>' + esc(T.emptyTitle) + '<span>' + esc(T.emptySub) + '</span></p>\n\n  <section class="r-results" id="r-results" aria-label="' + esc(T.navRecipes) + '">\n    <div class="r-cards r-cards-3">\n      ' + ALL.map(cardHtml).join('\n      ') + '\n    </div>\n  </section>';
    main.insertAdjacentHTML('beforebegin', headerHtml('index', null));
    main.insertAdjacentHTML('afterend', '<section class="cta">\n  <div class="wrap">\n    <p class="kicker">World Bites</p>\n    <h2>' + esc(T.ctaTitle) + '</h2>\n    <p>' + esc(T.ctaText) + '</p>\n    ' + storeHtml() + '\n  </div>\n</section>\n' + footerHtml());
    addJson('wb-index', {
      restrictions: rlist(),
      legend: { fits: T.legendFits, adapt: T.legendAdapt, check: T.legendCheck },
      recipes: ALL.map(function (r) { return { id: r.id, tags: r.tags || [], adapt: r.adapt || [], search: r.search || searchFor(r) }; }),
    });
  }

  /* ---------- recipe ---------- */
  function renderRecipe(main, r) {
    var ing = r.ing;
    var steps = r.steps;
    var sw = r.swaps || {};
    var nut = r.nut || [0, 0, 0, 0, 0];
    var alts = ing.map(function () { return []; });
    REST.forEach(function (rr) {
      (sw[rr[0]] || []).forEach(function (row) {
        var k = row.k, to = row.to;
        if (alts[k] && alts[k].indexOf(to) === -1) alts[k].push(to);
      });
    });
    var ingItems = ing.map(function (it, k) {
      var a = alts[k];
      return '<li class="r-ing">\n              <div class="r-ingrow">\n                <button type="button" class="r-ingmain" role="checkbox" aria-checked="false">\n                  <span class="r-check" aria-hidden="true"></span>\n                  <span class="r-ingtext"><span class="r-qty" data-qty="' + esc(it[0]) + '">' + esc(it[0]) + '</span> <span class="r-ingname">' + esc(it[1]) + '</span></span>\n                </button>\n                ' + (a.length ? '<button type="button" class="r-nohave" aria-expanded="false">' + esc(T.noHave) + '</button>' : '') + '\n              </div>\n              ' + (a.length ? '<p class="r-swapbubble" hidden>' + esc(T.swapInstead) + ' <b>' + esc(a.join(' · ')) + '</b></p>' : '') + '\n            </li>';
    }).join('\n            ');
    var tagsHtml = (r.tags || []).map(function (tag) {
      return '<span class="r-tag"><span aria-hidden="true">✓</span>' + esc(rlabel(tag)) + '</span>';
    }).join('');
    var related = [];
    ALL.forEach(function (x) { if (x.id !== r.id && x.reg === r.reg && related.length < 2) related.push(x); });
    ALL.forEach(function (x) { if (x.id !== r.id && related.indexOf(x) === -1 && related.length < 2) related.push(x); });
    var stats = [
      [T.stats.time, timeLabel(r.min)],
      [T.stats.people, String(r.srv)],
      [T.stats.difficulty, r.lv],
      [T.stats.serving, '≈ ' + nut[4] + ' g'],
    ].map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('\n          ');
    var bullets = T.appBullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('');
    var nutCells = [
      ['~' + nut[0], T.nutLabels.kcal],
      ['~' + nut[1] + ' g', T.nutLabels.carbs],
      ['~' + nut[2] + ' g', T.nutLabels.protein],
      ['~' + nut[3] + ' g', T.nutLabels.fiber],
    ].map(function (x) { return '<div><strong>' + esc(x[0]) + '</strong><span>' + esc(x[1]) + '</span></div>'; }).join('\n            ');

    main.innerHTML = '<a class="r-back" href="' + base(lang) + '">' + esc(T.back) + '</a>\n  <article class="r-recipe">\n    <section class="r-hero">\n      <div class="r-hero-copy">\n        <p class="r-origin"><img src="/assets/flags/' + r.cc + '.png" alt="" width="24" height="16"><span>' + esc(r.co) + ' · ' + esc(r.rg) + '</span></p>\n        <h1>' + esc(r.title) + '</h1>\n        <p class="r-desc">' + esc(r.desc) + '</p>\n        <dl class="r-stats">\n          ' + stats + '\n        </dl>\n        <p class="r-tags"><span class="r-tags-label">' + esc(T.fitsLabel) + '</span>' + tagsHtml + '</p>\n      </div>\n      <figure class="r-hero-media">\n        <img src="/assets/img/' + r.id + '.jpg" width="660" height="495" alt="' + esc(r.title + ' — ' + r.co) + '" fetchpriority="high">\n      </figure>\n    </section>\n\n    <div class="r-body">\n      <div class="r-maincol">\n        <section class="r-swapcard" aria-labelledby="swap-title">\n          <h2 id="swap-title">' + esc(T.swapTitle) + '</h2>\n          <p class="r-hint">' + esc(T.swapHint) + '</p>\n          <div class="r-chips" role="group" aria-label="' + esc(T.swapTitle) + '">\n            ' + chipsHtml() + '\n          </div>\n          <div class="r-swapresult" id="r-swapresult" aria-live="polite"></div>\n          <p class="r-swapnote">' + esc(T.swapNote) + '</p>\n        </section>\n\n        <section aria-labelledby="ing-title">\n          <div class="r-sechead">\n            <h2 id="ing-title">' + esc(T.ingTitle) + '</h2>\n            <div class="r-stepper" role="group" aria-label="' + esc(T.stepper) + '">\n              <button type="button" class="r-stepbtn" id="r-minus" aria-label="' + esc(T.lessPeople) + '">−</button>\n              <span class="r-stepval" id="r-servings" aria-live="polite">' + r.srv + '</span>\n              <button type="button" class="r-stepbtn" id="r-plus" aria-label="' + esc(T.morePeople) + '">+</button>\n            </div>\n          </div>\n          <p class="r-sectionsub" id="r-forpeople">' + esc(fill(T.forPeople, { count: r.srv, people: T.personMany })) + '</p>\n          <ul class="r-inglist">\n            ' + ingItems + '\n          </ul>\n        </section>\n\n        <section aria-labelledby="steps-title">\n          <h2 id="steps-title">' + esc(T.stepsTitle) + '</h2>\n          <p class="r-sectionsub">' + esc(stepsCount(steps.length)) + '</p>\n          <ol class="r-steplist">\n            ' + steps.map(function (s, i) { return '<li><span class="r-stepnum" aria-hidden="true">' + (i + 1) + '</span><p>' + esc(s) + '</p></li>'; }).join('\n            ') + '\n          </ol>\n        </section>\n\n        <aside class="r-tip">\n          <h2>' + esc(T.tipTitle) + '</h2>\n          <p>' + esc(r.tip) + '</p>\n        </aside>\n\n        <p class="r-warning"><span aria-hidden="true">⚠️</span><span><strong>' + esc(T.warnTitle) + '.</strong> ' + esc(T.warnText) + '</span></p>\n      </div>\n\n      <aside class="r-side">\n        <section class="r-nutrition" aria-labelledby="nut-title">\n          <div class="r-nuthead"><h2 id="nut-title">' + esc(T.nutTitle) + '</h2><span>' + esc(T.nutSub) + '</span></div>\n          <div class="r-nutgrid">\n            ' + nutCells + '\n          </div>\n          <p class="r-nutnote">' + esc(T.nutNote) + '</p>\n        </section>\n\n        <section class="r-app">\n          <p class="r-app-kicker">' + esc(T.appKicker) + '</p>\n          <h2>' + esc(T.appTitle) + '</h2>\n          <p class="r-app-lead">' + esc(T.appLead) + '</p>\n          <ul>' + bullets + '</ul>\n          ' + storeHtml() + '\n        </section>\n      </aside>\n    </div>\n\n    <section class="r-more" aria-labelledby="more-title">\n      <h2 id="more-title">' + esc(T.moreTitle) + '</h2>\n      <div class="r-cards r-cards-2">\n        ' + related.map(cardHtml).join('\n        ') + '\n      </div>\n    </section>\n  </article>';
    main.insertAdjacentHTML('beforebegin', headerHtml('recipe', r.id));
    main.insertAdjacentHTML('afterend', footerHtml());

    var swaps = {};
    Object.keys(sw).forEach(function (k) {
      swaps[k] = sw[k].map(function (row) { return { from: row.from, to: row.to }; });
    });
    addJson('wb-recipe', {
      restrictions: rlist(),
      recipe: { id: r.id, servings: r.srv, tags: r.tags || [], swaps: swaps },
      strings: { fitsAll: T.fitsAll, fitsThis: T.fitsThis, noSwap: T.noSwap, forPeople: T.forPeople, personOne: T.personOne, personMany: T.personMany },
    });
    addJson('wb-ld', {
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: r.title,
      image: [ORIGIN + '/assets/img/' + r.id + '.jpg'],
      description: r.desc,
      recipeCuisine: r.co,
      totalTime: 'PT' + r.min + 'M',
      recipeYield: String(r.srv),
      recipeIngredient: ing.map(function (it) { return (it[0] + ' ' + it[1]).trim(); }),
      recipeInstructions: steps.map(function (s) { return { '@type': 'HowToStep', text: s }; }),
      inLanguage: HL[lang] || 'en',
      author: { '@type': 'Organization', name: 'World Bites', url: ORIGIN + '/' },
    }, 'application/ld+json');
  }

  var idxMain = document.getElementById('r-index');
  if (idxMain) renderIndex(idxMain);
  var recMain = document.getElementById('r-recipe');
  if (recMain) {
    var r = findR(recMain.getAttribute('data-recipe'));
    if (r && r.ing) renderRecipe(recMain, r);
  }
})();
