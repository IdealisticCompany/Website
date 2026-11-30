(function () {
  'use strict';

  const nav = document.getElementById('nav');

  if (!nav) {
    return;
  }
  const COMPACT_AFTER = 80;
  let ticking = false;

  // where the name ends and how much the theme button takes on the right, for the hint in the shortened bar
  function measureHint() {
    const brand = nav.querySelector('.brand');
    const toggle = nav.querySelector('.theme-toggle');

    if (!brand || !toggle) {
      return;
    }
    const style = getComputedStyle(nav);
    nav.style.setProperty('--brand-end', (parseFloat(style.paddingLeft) + brand.offsetWidth) + 'px');
    nav.style.setProperty('--toggle-w', (parseFloat(style.paddingRight) + toggle.offsetWidth) + 'px');
  }

  const phone = window.matchMedia('(max-width: 820px)');

  function update() {
    ticking = false;
    measureHint();
    // once the page is scrolled the island shrinks to a small pill, on wide screens with the Dock at the bottom only:
    // phones keep the whole bar (it's as small as it gets there), and so does the island holding the Dock
    const dockTop = document.documentElement.getAttribute('data-dock') === 'top';
    nav.classList.toggle('is-compact', window.scrollY > COMPACT_AFTER && !phone.matches && !dockTop);
  }

  update();

  // the Dock moving into the island or back, and a resized window, change how far it can shrink
  new MutationObserver(function () {
    requestAnimationFrame(update);
  }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-dock']});
  window.addEventListener('resize', function () {
    requestAnimationFrame(update);
  });

  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, {passive: true});
})();
