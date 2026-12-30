/*! Return navigation — keeps the list a reader came from, its filters, and
    its scroll offset. The site scrolls inside .page-body (not the window),
    so native history scroll restoration never fires; this module restores it.
    Keys are scoped per URL so paginated pages keep their own position. */
(function () {
  'use strict';

  var SCROLL_KEY = 'lab:list:';
  var RETURN_KEY = 'lab:return:';
  var PENDING_KEY = 'lab:pending:';
  var PENDING_TTL = 10 * 60 * 1000;
  var body = document.querySelector('.page-body');
  var isList = !!document.querySelector('.lab-list-page, [data-hub-grid]');

  function pathKey() {
    return location.pathname + location.search;
  }

  function read(key) {
    try {
      var raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function store(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage unavailable */ }
  }

  function drop(key) {
    try {
      sessionStorage.removeItem(key);
    } catch (e) { /* noop */ }
  }

  function scrollTop() {
    return body ? body.scrollTop : window.scrollY || document.documentElement.scrollTop;
  }

  function scrollTo(y) {
    if (body) body.scrollTop = y;
    else window.scrollTo(0, y);
  }

  /* Snapshot of the hub filter UI: query, selects, and the active client page. */
  function hubState() {
    var header = document.querySelector('.lab-list-header--hub');
    if (!header) return null;
    var search = header.querySelector('.filter-search');
    var selects = header.querySelectorAll('.lab-filter-select');
    var current = document.querySelector(
      '[data-hub-client-nav] .lab-pagination-link[aria-current="page"]'
    );
    return {
      search: search ? search.value : '',
      selects: Array.prototype.map.call(selects, function (sel) { return sel.value; }),
      page: current ? parseInt(current.textContent, 10) || 1 : 1
    };
  }

  function saveState() {
    if (!isList) return;
    store(SCROLL_KEY + pathKey(), { y: scrollTop(), filters: hubState(), t: Date.now() });
  }

  var saveTimer = 0;
  function scheduleSave() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () {
      saveTimer = 0;
      saveState();
    }, 150);
  }

  /* Deferred peers (hub search) bind their listeners before DOMContentLoaded. */
  function afterScripts(fn) {
    if (document.readyState === 'loading' || document.readyState === 'interactive') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
      setTimeout(fn, 0);
    }
  }

  function applyFilters(state) {
    var header = document.querySelector('.lab-list-header--hub');
    if (!state || !header) return;
    var search = header.querySelector('.filter-search');
    var selects = header.querySelectorAll('.lab-filter-select');
    if (search && state.search && search.value !== state.search) {
      search.value = state.search;
      search.dispatchEvent(new Event('input', { bubbles: true }));
    }
    (state.selects || []).forEach(function (value, i) {
      if (selects[i] && value && selects[i].value !== value) {
        selects[i].value = value;
        selects[i].dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    if (state.page > 1) restorePage(state.page);
  }

  /* The hub re-renders its client pagination after the debounced filter run,
     so wait for the page button to exist, then activate it. */
  function restorePage(page) {
    var tries = 0;
    var timer = setInterval(function () {
      var links = document.querySelectorAll(
        '[data-hub-client-nav] .lab-pagination-link'
      );
      var target = null;
      Array.prototype.forEach.call(links, function (btn) {
        if (btn.textContent.trim() === String(page)) target = btn;
      });
      if (target) {
        target.click();
        clearInterval(timer);
      } else if (++tries > 30) {
        clearInterval(timer);
      }
    }, 100);
  }

  if (isList) {
    (body || window).addEventListener('scroll', scheduleSave, { passive: true });
    document.addEventListener('input', function (e) {
      if (e.target.closest && e.target.closest('.filter-search')) scheduleSave();
    }, true);
    document.addEventListener('change', function (e) {
      if (e.target.closest && e.target.closest('.lab-filter-select')) scheduleSave();
    }, true);
    window.addEventListener('pagehide', saveState);

    var pending = read(PENDING_KEY + pathKey());
    if (pending && Date.now() - (pending.t || 0) < PENDING_TTL) {
      var saved = read(SCROLL_KEY + pathKey());
      if (saved) {
        afterScripts(function () { applyFilters(saved.filters); });
        [60, 250, 700, 1200].forEach(function (ms) {
          setTimeout(function () { scrollTo(saved.y); }, ms);
        });
      }
      drop(PENDING_KEY + pathKey());
    }

    /* bfcache restores the DOM and scroll itself — drop the reload flag. */
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) drop(PENDING_KEY + pathKey());
    });
  }

  /* Leaving a list for a detail page: remember the source and its position. */
  document.addEventListener('click', function (e) {
    if (!isList || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var link = e.target.closest && e.target.closest('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    if (!link.closest('.lab-list-item')) return;
    var url;
    try {
      url = new URL(link.href, location.href);
    } catch (err) {
      return;
    }
    if (url.origin !== location.origin || url.pathname === location.pathname) return;
    saveState();
    store(RETURN_KEY + url.pathname, {
      from: location.pathname + location.search + location.hash,
      y: scrollTop(),
      t: Date.now()
    });
    store(PENDING_KEY + pathKey(), { t: Date.now() });
  }, true);

  /* The in-page back pill returns through history when the reader came from
     the recorded source, so filters and position survive. */
  var pill = document.querySelector('a.lab-back-pill[data-lab-back]');
  if (pill) {
    var record = read(RETURN_KEY + location.pathname);
    if (record && record.from) {
      pill.setAttribute('href', record.from);
      pill.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        var fromSameOrigin = false;
        try {
          fromSameOrigin = !!document.referrer && new URL(document.referrer).origin === location.origin;
        } catch (err) { /* ignore malformed referrer */ }
        if (fromSameOrigin && history.length > 1) {
          e.preventDefault();
          history.back();
        } else {
          store(PENDING_KEY + record.from.split('#')[0], { t: Date.now() });
        }
      });
    }
  }
})();
