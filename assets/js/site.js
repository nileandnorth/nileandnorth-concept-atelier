(function () {
  var doc = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) doc.classList.add('reduced');

  // hero type rises once the first frame is painted
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      document.body.classList.add('ready');
    });
  });

  // scroll reveals
  var items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window) || reduced) {
    for (var i = 0; i < items.length; i++) items[i].classList.add('is-in');
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -2% 0px', threshold: 0.01 });
    for (var j = 0; j < items.length; j++) io.observe(items[j]);
  }

  // scroll progress hairline
  var ticking = false;
  function frame() {
    ticking = false;
    var y = window.pageYOffset || doc.scrollTop;
    var h = doc.scrollHeight - window.innerHeight;
    doc.style.setProperty('--progress', h > 0 ? Math.min(1, y / h).toFixed(4) : 0);
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();
})();
