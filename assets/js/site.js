/* Verrenne — scroll choreography
   One rAF loop for every scroll-linked move. Entrances are CSS, fired once.
   Transform and opacity only, measurements cached. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var doc = document.documentElement;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* hero type rises once the first frame is painted */
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      document.body.classList.add('ready');
    });
  });

  /* ---------- entrances ---------- */
  var items = qsa('[data-reveal]');
  if (!('IntersectionObserver' in window) || reduce) {
    items.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    items.forEach(function (el) { io.observe(el); });

    /* Guarantee: anything that has reached the viewport is shown, even if the
       observer missed it (a restored scroll position, a jumped anchor). Stops
       as soon as nothing is left. */
    var pending = items.slice();
    var net = setInterval(function () {
      if (!pending.length) { clearInterval(net); return; }
      var limit = window.innerHeight * 0.96;
      for (var i = pending.length - 1; i >= 0; i--) {
        if (pending[i].getBoundingClientRect().top < limit) {
          pending[i].classList.add('is-in');
          pending.splice(i, 1);
        }
      }
    }, 180);
  }

  /* scent notes light in sequence as they cross the middle of the screen */
  var notes = qsa('.note');
  if (notes.length) {
    if (!('IntersectionObserver' in window) || reduce) {
      notes.forEach(function (n) { n.classList.add('is-on'); });
    } else {
      var noteIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { e.target.classList.toggle('is-on', e.isIntersecting); });
      }, { rootMargin: '-32% 0px -38% 0px', threshold: 0 });
      notes.forEach(function (n) { noteIo.observe(n); });
    }
  }


  /* warm the pin image before its section arrives, so entry does not hitch */
  (function () {
    var imgs = document.querySelectorAll('.pour-pin img, .rooms-pin img, .unit-pin img');
    Array.prototype.forEach.call(imgs, function (img) {
      if (!img.decode) return;
      var warm = function () { img.decode().catch(function () {}); };
      if ('IntersectionObserver' in window) {
        var wio = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { warm(); wio.disconnect(); } });
        }, { rootMargin: '150% 400%' });
        wio.observe(img);
      } else { warm(); }
    });
  })();

  /* ---------- scroll engine ---------- */
  var vh = window.innerHeight;
  var y = window.pageYOffset || doc.scrollTop || 0;
  var tracks = [];
  var raf = 0;

  function addTrack(host, mode, fn) {
    if (!host) return;
    tracks.push({ host: host, mode: mode, fn: fn, top: 0, h: 0 });
  }

  /* hero: type leaves a little slower than the page */
  var hero = document.querySelector('.hero');
  var heroTitle = document.querySelector('.hero__title');
  var heroFoot = document.querySelector('.hero__foot');
  if (hero && heroTitle) {
    addTrack(hero, 'centre', function (p) {
      var out = clamp(p, 0, 1);          /* 0 at rest, 1 when the hero has left */
      heroTitle.style.transform = 'translate3d(0,' + (out * -7).toFixed(2) + '%,0)';
      if (heroFoot) heroFoot.style.opacity = clamp(1 - out * 1.15, 0, 1).toFixed(3);
    });
  }

  /* hero band: the image travels inside its mask, the type beside it does not */
  qsa('[data-band]').forEach(function (band) {
    var img = band.querySelector('img');
    if (!img) return;
    addTrack(band, 'centre', function (p) {
      img.style.transform = 'translate3d(' + (p * 2.5).toFixed(2) + '%,' + (p * 10).toFixed(2) + '%,0) scale(1.24)';
    });
  });

  /* figures shear against the type beside them */
  qsa('[data-drift]').forEach(function (el) {
    var v = (el.getAttribute('data-drift') || '4,0').split(',');
    var dy = parseFloat(v[0]) || 0;
    var dx = parseFloat(v[1]) || 0;
    addTrack(el, 'centre', function (p) {
      el.style.transform = 'translate3d(' + (p * dx).toFixed(2) + '%,' + (p * dy).toFixed(2) + '%,0)';
    });
  });

  /* lateral travel across the three bottles */
  qsa('[data-pan]').forEach(function (el) {
    var v = (el.getAttribute('data-pan') || '6,0').split(',');
    var px = parseFloat(v[0]) || 0;
    var py = parseFloat(v[1]) || 0;
    var img = el.querySelector('img');
    if (!img) return;
    var need = 1 + (2 * Math.max(Math.abs(px), Math.abs(py)) + 3) / 100;
    addTrack(el, 'centre', function (p) {
      img.style.transform = 'translate3d(' + (p * px).toFixed(2) + '%,' + (p * py).toFixed(2) + '%,0) scale(' + need.toFixed(3) + ')';
    });
  });

  /* the scent: the liquid pushes in, one slow sheen crosses it, notes light in turn */
  var scent = document.querySelector('[data-scent]');
  var scentImg = scent && scent.querySelector('.scent__fig img');
  var sweep = scent && scent.querySelector('.sweep');
  if (scent && scentImg) {
    addTrack(scent, 'centre', function (p) {
      var t = (p + 1) / 2;                       /* 0 as it enters, 1 as it leaves */
      scentImg.style.transform = 'translate3d(0,' + (p * 7).toFixed(2) + '%,0) scale(' + (1.1 + t * 0.14).toFixed(3) + ')';
      if (sweep) {
        var s = clamp((t - 0.12) / 0.62, 0, 1);
        sweep.style.opacity = (s > 0 && s < 1 ? 0.9 : 0).toFixed(2);
        sweep.style.transform = 'translate3d(' + (-130 + s * 260).toFixed(1) + '%,0,0) rotate(8deg)';
      }
    });
  }

  /* spec rows tick in from the right, one after another */
  var specs = document.querySelector('[data-specs]');
  if (specs) {
    var rows = qsa('.spec', specs);
    if (!reduce && 'IntersectionObserver' in window) {
      var specIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          rows.forEach(function (r, i) {
            r.style.transitionDelay = (i * 55) + 'ms';
            r.classList.add('is-in');
          });
          specIo.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
      specIo.observe(specs);
      var specNet = setInterval(function () {
        if (specs.classList.contains('is-in')) { clearInterval(specNet); return; }
        if (specs.getBoundingClientRect().top < window.innerHeight * 0.96) {
          rows.forEach(function (r, i) {
            r.style.transitionDelay = (i * 55) + 'ms';
            r.classList.add('is-in');
          });
          clearInterval(specNet);
        }
      }, 180);
    }
  }

  /* ---------- pinned horizontal sequence ---------- */
  var pins = [];
  function setupPins() {
    pins = [];
    if (reduce) return;
    qsa('.rooms-pin').forEach(function (sec) {
      var track = sec.querySelector('[data-track]');
      var stage = sec.querySelector('.rooms-pin__stage');
      if (!track || !stage) return;
      track.style.transform = 'translate3d(0,0,0)';
      var travel = Math.max(0, track.scrollWidth - track.clientWidth);
      sec.style.height = travel > 0 ? (stage.offsetHeight + travel) + 'px' : '';
      var items = qsa('[data-stop]', track);
      pins.push({
        sec: sec, track: track, travel: travel, items: items,
        centres: items.map(function (el) { return el.offsetLeft + el.offsetWidth / 2; }),
        top: 0, active: -1
      });
    });
  }

  function drawPins() {
    for (var i = 0; i < pins.length; i++) {
      var pin = pins[i];
      if (!pin.travel) continue;
      if (pin.top > y + vh || pin.top + pin.travel + vh < y) continue;
      var p = clamp((y - pin.top) / pin.travel, 0, 1);
      pin.track.style.transform = 'translate3d(' + (-p * pin.travel).toFixed(2) + 'px,0,0)';
      var mid = p * pin.travel + pin.track.clientWidth / 2;
      var best = 0, bestD = Infinity;
      for (var k = 0; k < pin.centres.length; k++) {
        var d = Math.abs(pin.centres[k] - mid);
        if (d < bestD) { bestD = d; best = k; }
      }
      if (best !== pin.active) {
        pin.active = best;
        for (var j = 0; j < pin.items.length; j++) {
          pin.items[j].classList.toggle('is-on', j === best);
        }
      }
    }
  }

  function measure() {
    vh = window.innerHeight;
    for (var i = 0; i < tracks.length; i++) {
      var r = tracks[i].host.getBoundingClientRect();
      tracks[i].top = r.top + y;
      tracks[i].h = r.height;
    }
    setupPins();
    for (var k = 0; k < pins.length; k++) {
      var box = pins[k].sec.getBoundingClientRect();
      pins[k].top = box.top + y;
    }
  }

  function write() {
    for (var i = 0; i < tracks.length; i++) {
      var t = tracks[i];
      if (t.top > y + vh * 1.25 || t.top + t.h < y - vh * 0.25) continue;
      var p = clamp((y + vh - t.top) / (t.h + vh), 0, 1) * 2 - 1;
      t.fn(p);
    }
    drawPins();
    var h = doc.scrollHeight - vh;
    doc.style.setProperty('--progress', h > 0 ? clamp(y / h, 0, 1).toFixed(4) : 0);
  }

  function tick() { raf = 0; y = window.pageYOffset || doc.scrollTop || 0; write(); }
  function onScroll() { if (!raf) raf = requestAnimationFrame(tick); }

  if (!reduce) {
    measure();
    write();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { onScroll(); measure(); }, { passive: true });
    window.addEventListener('load', function () { measure(); onScroll(); });

    /* one late re-measure: fonts, images and the first layout settle after load,
       and a pin measured too early can come out with no travel at all */
    setTimeout(function () { measure(); write(); }, 400);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { measure(); onScroll(); });
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { measure(); onScroll(); }).observe(document.body);
    }
  }
})();
