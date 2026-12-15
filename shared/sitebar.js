// While the site bar is still on screen, fixed menus below a sticky header start lower by this much.
(function () {
  var bar = document.querySelector('.sitebar');
  if (!bar) return;
  var root = document.documentElement, last = -1;
  function upd() {
    var v = Math.max(0, Math.round(bar.getBoundingClientRect().bottom));
    if (v !== last) { last = v; root.style.setProperty('--sb-off', v + 'px'); }
  }
  upd();
  addEventListener('scroll', upd, { passive: true });
  addEventListener('resize', upd);
})();
