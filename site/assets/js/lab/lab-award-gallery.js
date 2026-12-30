/*! Award photo page — thumbnail switcher + click-to-zoom lightbox.
   Loaded only on /award/<slug>/ (layouts/award/single.html). */
(function () {
  'use strict';

  var gallery = document.querySelector('[data-lab-award-gallery]');
  if (!gallery) return;

  var mainBtn = gallery.querySelector('[data-award-photo-main]');
  var mainImg = mainBtn ? mainBtn.querySelector('.lab-award-photo') : null;
  var thumbs = Array.prototype.slice.call(gallery.querySelectorAll('[data-award-thumb]'));

  thumbs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = btn.getAttribute('data-src');
      if (!src || !mainImg) return;
      mainImg.src = src;
      thumbs.forEach(function (t) {
        var on = t === btn;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  });

  var box = null;
  var boxImg = null;
  var boxClose = null;

  function build() {
    if (box) return;
    var closeLabel = gallery.getAttribute('data-lb-close') || 'Close';
    box = document.createElement('div');
    box.className = 'lab-award-lightbox';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', closeLabel);
    box.innerHTML =
      '<div class="lab-award-lightbox-backdrop" data-lb-dismiss></div>' +
      '<button type="button" class="lab-award-lightbox-close" data-lb-dismiss aria-label="' + closeLabel + '">' +
      '  <span aria-hidden="true">&times;</span>' +
      '</button>' +
      '<div class="lab-award-lightbox-stage">' +
      '  <img class="lab-award-lightbox-img" alt="">' +
      '</div>';
    document.body.appendChild(box);

    boxImg = box.querySelector('.lab-award-lightbox-img');
    boxClose = box.querySelector('.lab-award-lightbox-close');

    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-lb-dismiss]')) {
        close();
        return;
      }
      if (e.target === boxImg) {
        box.classList.toggle('is-actual');
      }
    });
  }

  function open(src) {
    build();
    boxImg.src = src;
    boxImg.alt = mainImg ? (mainImg.alt || '') : '';
    box.classList.remove('is-actual');
    box.hidden = false;
    document.body.classList.add('lab-award-lightbox-open');
    boxClose.focus();
    document.addEventListener('keydown', onKey);
  }

  function close() {
    if (!box) return;
    box.hidden = true;
    box.classList.remove('is-actual');
    boxImg.removeAttribute('src');
    document.body.classList.remove('lab-award-lightbox-open');
    document.removeEventListener('keydown', onKey);
    if (mainBtn) mainBtn.focus();
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }

  if (mainBtn && mainImg) {
    mainBtn.addEventListener('click', function () {
      open(mainImg.getAttribute('src'));
    });
  }
})();
