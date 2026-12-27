/* まなびチーム / まなびノート：ビルド不要の共通スクリプト */
(function () {
  'use strict';

  var isProduction = location.protocol === 'https:' &&
    location.hostname === 'is-inn.github.io' &&
    location.pathname.startsWith('/manabi-lp/');
  var robots = document.querySelector('meta[name="robots"]');
  if (robots) {
    robots.setAttribute('content', isProduction ? 'max-image-preview:large' : 'noindex, nofollow, max-image-preview:large');
  }
  // プレビューではネットワーク読込もconfigイベントも実行しません。
  // 複数回評価されても同じGAタグを二重に読み込まないためのガードです。
  if (isProduction && !window.__manabiAnalyticsLoaded) {
    window.__manabiAnalyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', 'G-CDXJZW2D8F');
    if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
      var analytics = document.createElement('script');
      analytics.async = true;
      analytics.src = 'https://www.googletagmanager.com/gtag/js?id=G-CDXJZW2D8F';
      document.head.appendChild(analytics);
    }
  }

  // system → light → dark → system。保存拒否・プライベートモードでも利用可能。
  var root = document.documentElement;
  var modes = ['system', 'light', 'dark'];
  var names = { system: '端末設定', light: 'ライト', dark: 'ダーク' };
  var theme = 'system';
  var themeButton = document.querySelector('[data-theme-toggle]');
  try {
    var saved = localStorage.getItem('manabi-theme');
    if (modes.indexOf(saved) !== -1) theme = saved;
  } catch (error) { /* 保存機能が使えないときは端末設定に従います。 */ }

  function applyTheme() {
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    if (!themeButton) return;
    var next = modes[(modes.indexOf(theme) + 1) % modes.length];
    themeButton.textContent = '表示：' + names[theme];
    themeButton.setAttribute('aria-label', '表示テーマ：現在は' + names[theme] + '。次は' + names[next] + 'に切り替えます');
    themeButton.setAttribute('title', '次は' + names[next] + 'に切り替えます');
    themeButton.hidden = false;
  }
  applyTheme();
  if (themeButton) {
    themeButton.addEventListener('click', function () {
      theme = modes[(modes.indexOf(theme) + 1) % modes.length];
      try { localStorage.setItem('manabi-theme', theme); } catch (error) { /* セッション内では切替可能。 */ }
      applyTheme();
    });
    window.addEventListener('storage', function (event) {
      if (event.key !== 'manabi-theme') return;
      theme = modes.indexOf(event.newValue) === -1 ? 'system' : event.newValue;
      applyTheme();
    });
  }

  function sanitizeSource(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
  }
  // 原本indexと同じソース名・ストア用の短縮名を維持します。
  // 入力は固定長の英数アンダースコアだけ。ポリシーなど外部サイトへは渡しません。
  function carryAttribution() {
    try {
      var query = new URLSearchParams(location.search);
      var sourceS = sanitizeSource(query.get('s'));
      var sourceUtm = sanitizeSource(query.get('utm_source'));
      var source = sourceS || sourceUtm;
      var appleSource = source === 'instagram' || source === 'ig' ? 'ig' : source === 'twitter' || source === 'x' ? 'x' : source;
      var playSource = source === 'instagram' || source === 'ig' ? 'instagram' : source === 'twitter' || source === 'x' ? 'x' : source;
      document.querySelectorAll('a[href]').forEach(function (anchor) {
        var href = anchor.getAttribute('href');
        if (!href || href.charAt(0) === '#') return;
        var target;
        try { target = new URL(href, location.href); } catch (error) { return; }
        if (target.protocol !== 'https:' && target.protocol !== 'http:') return;
        if (target.hostname === 'apps.apple.com') {
          // 同じアプリIDと計測値のまま、日本のストアで開けるURLへ補正します。
          if (target.pathname === '/app/apple-store/id6825277216') target.pathname = '/jp/app/id6825277216';
          if (source && source !== 'lp' && target.searchParams.get('ct') === 'lp') target.searchParams.set('ct', appleSource);
        } else if (target.hostname === 'play.google.com') {
          var referrer = new URLSearchParams(target.searchParams.get('referrer') || '');
          if (source && source !== 'lp' && referrer.get('utm_source') === 'lp') {
            referrer.set('utm_source', playSource);
            target.searchParams.set('referrer', referrer.toString());
          }
        } else if (source && target.origin === location.origin && /(?:\.html|\/)$/i.test(target.pathname)) {
          if (sourceS) target.searchParams.set('s', sourceS);
          if (sourceUtm) target.searchParams.set('utm_source', sourceUtm);
          // 相対URLを維持し、GitHub Pagesのサブディレクトリにも対応します。
          anchor.setAttribute('href', target.pathname + target.search + target.hash);
          return;
        } else { return; }
        anchor.setAttribute('href', target.href);
      });
    } catch (error) { /* URL API非対応などの場合も元のリンクを使えます。 */ }
  }
  carryAttribution();

  // Web版入口 app/ へのクリックを go_app_click で計測（本番のみ・戻せる・app/本体は非改変）
  function bindAppClickTracking() {
    if (!isProduction || typeof window.gtag !== 'function') return;
    document.querySelectorAll('a[href]').forEach(function (anchor) {
      var href = anchor.getAttribute('href');
      if (!href) return;
      var target;
      try { target = new URL(href, location.href); } catch (error) { return; }
      if (target.origin !== location.origin) return;
      if (!/\/manabi-lp\/app\/?$/.test(target.pathname)) return;
      anchor.addEventListener('click', function () {
        window.gtag('event', 'go_app_click', {
          page_path: location.pathname,
          link_text: (anchor.textContent || '').trim().slice(0, 40),
          transport_type: 'beacon'
        });
      });
    });
  }
  bindAppClickTracking();

  var search = document.querySelector('[data-article-search]');
  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-article-card]'));
  var filters = Array.prototype.slice.call(document.querySelectorAll('[data-category]'));
  var resultCount = document.querySelector('[data-results-count]');
  var emptyState = document.querySelector('[data-empty-state]');
  var reset = document.querySelector('[data-reset-filters]');
  var tools = document.querySelector('[data-article-tools]');
  if (!search || !cards.length || !resultCount || !emptyState) return;
  var category = 'all';

  function normalize(value) {
    var text = String(value || '');
    if (text.normalize) text = text.normalize('NFKC');
    return text.toLowerCase().replace(/\s+/g, ' ').trim();
  }
  var searchableCards = cards.map(function (card) {
    return { element: card, category: card.getAttribute('data-article-category'), text: normalize(card.textContent) };
  });
  function filterArticles() {
    var terms = normalize(search.value).split(' ').filter(Boolean);
    var total = 0;
    searchableCards.forEach(function (card) {
      var shown = (category === 'all' || category === card.category) && terms.every(function (term) {
        return card.text.indexOf(term) !== -1;
      });
      card.element.hidden = !shown;
      if (shown) total += 1;
    });
    filters.forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-category') === category ? 'true' : 'false');
    });
    resultCount.textContent = total + '件の読みもの（全' + cards.length + '件）';
    emptyState.hidden = total !== 0;
  }
  search.addEventListener('input', filterArticles);
  search.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && search.value) {
      search.value = '';
      filterArticles();
    }
  });
  filters.forEach(function (button) {
    button.addEventListener('click', function () {
      category = button.getAttribute('data-category');
      filterArticles();
    });
  });
  if (reset) reset.addEventListener('click', function () {
    search.value = '';
    category = 'all';
    filterArticles();
    search.focus();
  });
  if (tools) tools.hidden = false;
  filterArticles();
})();
