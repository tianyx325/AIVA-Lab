/*! Awards hub ↔ award photo page: remember search / year / page / scroll when
   leaving for a row's "获奖图片" page and restore them on return. */
(function () {
  'use strict';

  var KEY = 'labAwardReturnState';
  var root = document.querySelector('.lab-list-page--awards');
  if (!root) return;

  var search = root.querySelector('.lab-list-filters .filter-search');
  var select = root.querySelector('.lab-list-filters .lab-filter-select');
  var store = null;
  try { store = window.sessionStorage; } catch (e) { store = null; }

  function currentPage() {
    var cur = root.querySelector('.lab-pagination-link.is-current');
    return cur ? (parseInt(cur.textContent, 10) || 1) : 1;
  }

  root.addEventListener('click', function (e) {
    var link = e.target.closest('a[data-award-photo]');
    if (!link || !store) return;
    var scroller = document.querySelector('.page-body');
    var state = {
      q: search ? search.value : '',
      year: select ? select.value : '',
      page: currentPage(),
      scrollY: window.pageYOffset || document.documentElement.scrollTop || 0,
      scrollerTop: scroller ? scroller.scrollTop : 0
    };
    try { store.setItem(KEY, JSON.stringify(state)); } catch (err) { /* ignore */ }
  });

  var raw = null;
  try { raw = store ? store.getItem(KEY) : null; } catch (e) { raw = null; }
  if (!raw) return;

  var state = null;
  try { state = JSON.parse(raw); } catch (e) { state = null; }
  try { store.removeItem(KEY); } catch (e) { /* ignore */ }
  if (!state) return;

  if (search && typeof state.q === 'string' && state.q !== '') {
    search.value = state.q;
    search.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (select && state.year) {
    var exists = Array.prototype.some.call(select.options, function (o) {
      return o.value === state.year;
    });
    if (exists && select.value !== state.year) {
      select.value = state.year;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function restoreScroll() {
    var scroller = document.querySelector('.page-body');
    if (scroller && state.scrollerTop) scroller.scrollTop = state.scrollerTop;
    if (state.scrollY) window.scrollTo(0, state.scrollY);
  }

  // The search input is debounced (200ms) — wait for the engine to re-render.
  window.setTimeout(function () {
    var target = parseInt(state.page, 10) || 1;
    if (target > 1) {
      var buttons = Array.prototype.slice.call(root.querySelectorAll('.lab-pagination-link'));
      var btn = buttons.filter(function (b) {
        return !b.disabled && b.textContent.trim() === String(target);
      })[0];
      if (btn) btn.click();
      // The engine's page change starts a smooth scroll-to-top; re-apply the
      // saved position until that animation has settled.
      restoreScroll();
      [120, 320, 600, 900].forEach(function (ms) {
        window.setTimeout(restoreScroll, ms);
      });
    } else {
      restoreScroll();
      window.setTimeout(restoreScroll, 80);
    }
  }, 280);
})();
