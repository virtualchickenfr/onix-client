/* Pailworks — small, dependency-free behaviour: entrance motion, nav, theme, request form. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- year ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- headline: words rise in one after another ---------- */
  document.querySelectorAll('[data-split]').forEach(function (h) {
    var i = 0;
    Array.prototype.slice.call(h.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var w = document.createElement('span');
          w.className = 'w';
          w.style.setProperty('--w', i++);
          w.textContent = part;
          frag.appendChild(w);
        });
        h.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        var wrap = document.createElement('span');
        wrap.className = 'w';
        wrap.style.setProperty('--w', i++);
        h.replaceChild(wrap, node);
        wrap.appendChild(node);
      }
    });
  });

  /* ---------- mobile menu ---------- */
  var menuBtn = document.querySelector('.menu-btn');
  var menu = document.getElementById('menu');
  if (menuBtn && menu) {
    var setMenu = function (open) {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.hidden = !open;
    };
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    window.matchMedia('(min-width: 821px)').addEventListener('change', function () { setMenu(false); });
  }

  /* ---------- run something once, when an element comes into view ---------- */
  var hasIO = 'IntersectionObserver' in window;
  function onSeen(el, fn, margin) {
    if (!hasIO || reduceMotion) { fn(el); return; }
    var o = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); fn(e.target); } });
    }, { rootMargin: margin || '0px 0px -8% 0px', threshold: 0.08 });
    o.observe(el);
  }
  var introDelay = root.classList.contains('play-intro') ? 820 : 0;

  /* ---------- entrance motion (once per element) ---------- */
  document.querySelectorAll('.reveal').forEach(function (el) {
    onSeen(el, function () {
      el.classList.add('is-in');
      if (el.classList.contains('draw')) el.classList.add('drawn');
      // once it has arrived, drop the entrance styles so hover effects react without delay
      var done = function (ev) {
        if (ev && ev.target !== el) return;
        el.classList.remove('reveal', 'is-in');
        el.classList.add('seen');
        el.removeEventListener('transitionend', done);
      };
      if (reduceMotion) done(); else el.addEventListener('transitionend', done);
    });
  });
  document.querySelectorAll('[data-split]').forEach(function (h) {
    onSeen(h, function () { h.classList.add('is-split'); }, '0px 0px -4% 0px');
  });

  /* ---------- the loading screen removes itself when it is done ---------- */
  var loader = document.querySelector('.loader');
  if (loader && introDelay) setTimeout(function () { loader.remove(); }, 1300);

  /* ---------- the example editor types its config line by line ---------- */
  var editor = document.querySelector('.stage .editor');
  function typeLines(start, speed) {
    if (!editor || reduceMotion) return;
    editor.classList.remove('is-typing');
    void editor.offsetWidth; // restart the animation
    var at = start;
    editor.querySelectorAll('.ln').forEach(function (ln) {
      var n = Math.max(1, ln.textContent.length);
      var dur = Math.max(80, n * speed);
      ln.style.setProperty('--n', n);
      ln.style.setProperty('--d', at + 'ms');
      ln.style.setProperty('--dur', dur + 'ms');
      at += dur + 40;
    });
    editor.style.setProperty('--end', (at + 150) + 'ms');
    editor.classList.add('is-typing');
  }
  typeLines(introDelay + 550, 18);

  /* ---------- numbers count up (prices when they come into view, and on change) ---------- */
  function countTo(el, target, from) {
    if (reduceMotion) { el.textContent = String(target); return; }
    from = from || 0;
    var start = performance.now(), dur = 500 + Math.min(Math.abs(target - from), 100) * 4;
    requestAnimationFrame(function step(now) {
      var p = Math.min(1, Math.max(0, (now - start) / dur));
      el.textContent = String(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    });
  }
  document.querySelectorAll('[data-count]').forEach(function (el) {
    var target = Number(el.dataset.count);
    if (!target || reduceMotion) return;
    el.textContent = '0';
    onSeen(el, function () { setTimeout(function () { countTo(el, target, 0); }, 150); });
  });

  /* ---------- packages: one list for the example quotes and the package finder ---------- */
  var PACKAGES = {
    Fix: { price: 3, delivery: '1–2 days', fixes: 'Not included' },
    Command: { price: 7, delivery: '1–2 days', fixes: '14 days' },
    Feature: { price: 15, delivery: '3–5 days', fixes: '21 days' },
    System: { price: 35, delivery: '3–5 days', fixes: '30 days' },
    Advanced: { price: 59, delivery: '1–2 weeks', fixes: '45 days' },
    Network: { price: 79, delivery: '1–2 weeks', fixes: '60 days' }
  };

  /* ---------- home: switch between example plugins and their files ---------- */
  // the code is written here, by us: it is safe to put it in as HTML
  function k(t) { return '<span class="k">' + t + '</span>'; }
  function s(t) { return '<span class="s">' + t + '</span>'; }
  function n(t) { return '<span class="n">' + t + '</span>'; }
  function c(t) { return '<span class="c">' + t + '</span>'; }
  var EXAMPLES = {
    auction: {
      title: 'Auction house', pkg: 'System', jar: 'AuctionHouse-1.0.0.jar', status: 'Compiles for Paper 1.21 · Folia-safe',
      files: [
        ['config.yml', [
          c('# AuctionHouse · every value can be changed'),
          k('auction') + ':',
          '  ' + k('max-listings-per-player') + ': ' + n('5'),
          '  ' + k('duration') + ': ' + s('48h'),
          '  ' + k('tax-percent') + ': ' + n('2.5'),
          k('messages') + ':',
          '  ' + k('sold') + ': ' + s('"&lt;gold&gt;&lt;buyer&gt; bought your &lt;item&gt;!"')
        ]],
        ['plugin.yml', [
          k('name') + ': ' + s('AuctionHouse'),
          k('version') + ': ' + s('1.0.0'),
          k('main') + ': ' + s('dev.pailworks.auction.AuctionHouse'),
          k('api-version') + ': ' + s("'1.21'"),
          k('folia-supported') + ': ' + n('true'),
          k('depend') + ': [' + s('Vault') + ']',
          k('commands') + ':',
          '  ' + k('ah') + ': { ' + k('permission') + ': ' + s('auction.use') + ' }'
        ]]
      ]
    },
    kits: {
      title: 'Kits', pkg: 'Feature', jar: 'Kits-1.0.0.jar', status: 'Compiles for Paper 1.21 · GUI included',
      files: [
        ['config.yml', [
          c('# Kits · a menu, cooldowns and items per kit'),
          k('kits') + ':',
          '  ' + k('starter') + ':',
          '    ' + k('cooldown') + ': ' + s('24h'),
          '    ' + k('items') + ': [' + s('STONE_SWORD') + ', ' + s('BREAD:16') + ']',
          '  ' + k('vip') + ':',
          '    ' + k('permission') + ': ' + s('kits.vip'),
          k('messages') + ':',
          '  ' + k('claimed') + ': ' + s('"&lt;green&gt;You claimed &lt;kit&gt;!"')
        ]],
        ['plugin.yml', [
          k('name') + ': ' + s('Kits'),
          k('version') + ': ' + s('1.0.0'),
          k('main') + ': ' + s('dev.pailworks.kits.Kits'),
          k('api-version') + ': ' + s("'1.21'"),
          k('commands') + ':',
          '  ' + k('kit') + ': { ' + k('permission') + ': ' + s('kits.use') + ' }'
        ]]
      ]
    },
    command: {
      title: 'Discord command', pkg: 'Command', jar: 'DiscordLink-1.0.0.jar', status: 'Compiles for Paper and Spigot 1.21',
      files: [
        ['config.yml', [
          c('# /discord · shows the link to your server'),
          k('command') + ': ' + s('discord'),
          k('aliases') + ': [' + s('dc') + ', ' + s('invite') + ']',
          k('cooldown-seconds') + ': ' + n('10'),
          k('message') + ':',
          '  - ' + s('"&lt;aqua&gt;Join our Discord:"'),
          '  - ' + s('"&lt;u&gt;discord.gg/yourserver"')
        ]],
        ['plugin.yml', [
          k('name') + ': ' + s('DiscordLink'),
          k('version') + ': ' + s('1.0.0'),
          k('main') + ': ' + s('dev.pailworks.discord.DiscordLink'),
          k('api-version') + ': ' + s("'1.21'"),
          k('commands') + ':',
          '  ' + k('discord') + ': { ' + k('aliases') + ': [' + s('dc') + '] }'
        ]]
      ]
    },
    network: {
      title: 'Network chat', pkg: 'Network', jar: 'NetworkChat-1.0.0.jar', status: 'Compiles for Velocity 3.4 · Redis sync',
      files: [
        ['config.yml', [
          c('# NetworkChat · one chat across every server'),
          k('servers') + ': [' + s('lobby') + ', ' + s('survival') + ', ' + s('skyblock') + ']',
          k('channels') + ':',
          '  ' + k('global') + ':',
          '    ' + k('format') + ': ' + s('"&lt;gray&gt;[&lt;server&gt;] &lt;player&gt;: &lt;msg&gt;"'),
          '  ' + k('staff') + ':',
          '    ' + k('permission') + ': ' + s('chat.staff'),
          k('redis') + ':',
          '  ' + k('host') + ': ' + s('127.0.0.1')
        ]],
        ['velocity-plugin.json', [
          '{',
          '  ' + s('"id"') + ': ' + s('"networkchat"') + ',',
          '  ' + s('"name"') + ': ' + s('"NetworkChat"') + ',',
          '  ' + s('"version"') + ': ' + s('"1.0.0"') + ',',
          '  ' + s('"main"') + ': ' + s('"dev.pailworks.chat.NetworkChat"'),
          '}'
        ]]
      ]
    }
  };

  var picker = document.querySelector('.picker');
  var quote = document.querySelector('.stage .quote');
  if (picker && editor && quote) {
    var codeEl = editor.querySelector('.code code');
    var tabs = editor.querySelectorAll('.tab');
    var q = function (name) { return quote.querySelector('[data-q="' + name + '"]'); };
    var state = { ex: 'auction', file: 0 };
    var swapFlip = false;

    var showFile = function () {
      var lines = EXAMPLES[state.ex].files[state.file][1];
      codeEl.innerHTML = lines.map(function (l) { return '<span class="ln">' + l + '</span>'; }).join('');
      typeLines(60, 9);
    };
    var showExample = function (id) {
      var ex = EXAMPLES[id], pkg = PACKAGES[ex.pkg];
      var oldPrice = Number(q('price').textContent) || 0;
      state.ex = id;
      state.file = 0;
      picker.querySelectorAll('.pick').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.example === id)); });
      tabs.forEach(function (t, i) {
        t.textContent = ex.files[i][0];
        t.classList.toggle('is-active', i === 0);
        t.setAttribute('aria-pressed', String(i === 0));
      });
      editor.querySelector('.st-done').textContent = ex.status;
      editor.querySelector('.jar').textContent = ex.jar;
      showFile();
      q('title').textContent = ex.title;
      q('package').textContent = ex.pkg;
      q('delivery').textContent = pkg.delivery;
      q('fixes').textContent = pkg.fixes;
      q('link').setAttribute('href', '/request?package=' + ex.pkg);
      countTo(q('price'), pkg.price, oldPrice);
      // the rows slide in again: two identical animations, so it restarts every time
      swapFlip = !swapFlip;
      quote.classList.remove('swap-a', 'swap-b');
      quote.classList.add(swapFlip ? 'swap-a' : 'swap-b');
    };

    picker.addEventListener('click', function (e) {
      var b = e.target.closest('.pick');
      if (b && b.dataset.example !== state.ex) showExample(b.dataset.example);
    });
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        if (state.file === i) return;
        state.file = i;
        tabs.forEach(function (o, j) {
          o.classList.toggle('is-active', i === j);
          o.setAttribute('aria-pressed', String(i === j));
        });
        showFile();
      });
    });
  }

  /* ---------- pricing: the package finder ---------- */
  var finder = document.querySelector('.finder');
  if (finder) {
    var boxes = finder.querySelectorAll('input[data-q]');
    var r = function (name) { return finder.querySelector('[data-r="' + name + '"]'); };
    var plans = document.querySelectorAll('.plan[data-plan]');
    var shown = 'Command';
    var pick = function () {
      var on = {};
      boxes.forEach(function (b) { on[b.dataset.q] = b.checked; });
      var name = on.fix ? 'Fix' : on.network ? 'Network' : on.db ? 'Advanced' : on.system ? 'System' : on.gui ? 'Feature' : 'Command';
      finder.classList.toggle('is-fix', !!on.fix);
      return name;
    };
    var update = function (first) {
      var name = pick(), pkg = PACKAGES[name];
      plans.forEach(function (p) { p.classList.toggle('is-match', !first && p.dataset.plan === name); });
      // on phones the plans are a swipeable row: bring the matching one into view
      var row = document.querySelector('.plans');
      var match = document.querySelector('.plan[data-plan="' + name + '"]');
      if (!first && row && match && row.scrollWidth > row.clientWidth + 4) {
        var left = row.scrollLeft + match.getBoundingClientRect().left - row.getBoundingClientRect().left - 16;
        row.scrollTo({ left: Math.min(left, row.scrollWidth - row.clientWidth), behavior: reduceMotion ? 'auto' : 'smooth' });
      }
      if (name === shown) return;
      var price = r('price');
      countTo(price, pkg.price, Number(price.textContent) || 0);
      r('name').textContent = name;
      r('name2').textContent = 'Choose ' + name;
      r('delivery').textContent = pkg.delivery;
      r('fixes').textContent = pkg.fixes;
      r('link').setAttribute('href', '/request?package=' + name);
      shown = name;
      var res = finder.querySelector('.finder-result');
      res.classList.remove('bump');
      void res.offsetWidth;
      res.classList.add('bump');
    };
    boxes.forEach(function (b) { b.addEventListener('change', function () { update(false); }); });
    update(true);
  }

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- a soft light follows the pointer over cards ---------- */
  if (finePointer) {
    document.querySelectorAll('.tile, .card, .plan, .list-card, .price-chip').forEach(function (el) {
      el.classList.add('spot');
      var queued = null;
      el.addEventListener('pointermove', function (e) {
        // at most one update per frame, however fast the pointer moves
        if (!queued) requestAnimationFrame(function () {
          var r = el.getBoundingClientRect();
          el.style.setProperty('--mx', (queued.clientX - r.left) + 'px');
          el.style.setProperty('--my', (queued.clientY - r.top) + 'px');
          queued = null;
        });
        queued = e;
      });
    });
  }

  /* ---------- nav: a pill slides to the link under the pointer ---------- */
  var links = document.querySelector('.nav-links');
  if (links && finePointer) {
    var pill = document.createElement('span');
    pill.className = 'nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    links.insertBefore(pill, links.firstChild);
    links.classList.add('has-pill');
    var current = links.querySelector('[aria-current="page"]');
    var moveTo = function (a, instant) {
      if (!a) { pill.style.opacity = '0'; return; }
      if (instant) pill.style.transition = 'none';
      pill.style.width = a.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + a.offsetLeft + 'px)';
      pill.style.opacity = '1';
      if (instant) { void pill.offsetWidth; pill.style.transition = ''; }
    };
    moveTo(current, true);
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('pointerenter', function () { moveTo(a); });
    });
    links.addEventListener('pointerleave', function () { moveTo(current); });
  }

  /* ---------- nav hairline after scrolling ---------- */
  var nav = document.getElementById('nav');
  if (nav) {
    var onScroll = function () { nav.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- theme: system / light / dark, switched instantly ---------- */
  var themeButtons = document.querySelectorAll('[data-theme-choice]');
  function currentChoice() {
    try { return localStorage.getItem('theme') || 'system'; } catch (e) { return 'system'; }
  }
  function applyTheme(choice) {
    root.classList.add('theme-switching');
    if (choice === 'light' || choice === 'dark') root.dataset.theme = choice;
    else delete root.dataset.theme;
    try {
      if (choice === 'system') localStorage.removeItem('theme');
      else localStorage.setItem('theme', choice);
    } catch (e) {}
    themeButtons.forEach(function (b) {
      b.setAttribute('aria-checked', String(b.dataset.themeChoice === choice));
    });
    // let the new colours paint, then allow transitions again
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { root.classList.remove('theme-switching'); });
    });
  }
  themeButtons.forEach(function (b) {
    b.setAttribute('aria-checked', String(b.dataset.themeChoice === currentChoice()));
    b.addEventListener('click', function () { applyTheme(b.dataset.themeChoice); });
  });

  /* ---------- request form ---------- */
  var form = document.getElementById('request-form');
  if (!form) return;

  var submit = document.getElementById('submit');
  var formError = document.getElementById('form-error');
  var sent = document.getElementById('sent');
  var desc = document.getElementById('f-desc');
  var count = document.getElementById('desc-count');
  var packageSelect = document.getElementById('f-package');
  var DESC_MAX = 3000;
  var DESC_MIN = 20;

  // "Choose …" on the pricing page links here with ?package=Name: pre-select it
  var wanted = new URLSearchParams(location.search).get('package');
  if (wanted) {
    for (var i = 0; i < packageSelect.options.length; i++) {
      if (packageSelect.options[i].value.split(' (')[0].toLowerCase() === wanted.toLowerCase()) packageSelect.selectedIndex = i;
    }
  }

  // the "What we build" tiles link here with ?topic=…: start the description for them
  var TOPICS = {
    economy: 'An economy feature: ',
    menus: 'A menu (GUI) for ',
    minigames: 'A minigame where ',
    networks: 'A network plugin for Velocity/BungeeCord that ',
    staff: 'A staff tool that ',
    mechanics: 'A custom mechanic: '
  };
  var topic = TOPICS[new URLSearchParams(location.search).get('topic')];
  if (topic && !desc.value) desc.value = topic;

  // character count
  function updateCount() {
    var n = desc.value.length;
    count.textContent = n + ' / ' + DESC_MAX;
    count.classList.toggle('is-low', n > DESC_MAX - 200);
  }
  desc.addEventListener('input', updateCount);
  updateCount();

  // be forgiving with what people type: "1.21.4 " → "1.21.4", "€ 45" → "45"
  function clean(v) { return (v || '').replace(/\s+/g, ' ').trim(); }

  var rules = {
    name: function (f) {
      return clean(f.name.value).length >= 2 ? '' : 'Please tell us your name.';
    },
    discord: function (f) {
      var d = clean(f.discord.value).replace(/^@/, '');
      var e = clean(f.email.value);
      if (!d && !e) return 'Add a Discord username or an email, so we can reply.';
      if (d && !/^[a-z0-9_.]{2,32}$/i.test(d)) return 'Discord usernames use letters, numbers, _ and . (2–32 characters).';
      return '';
    },
    email: function (f) {
      var e = clean(f.email.value);
      if (!e) return '';
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? '' : 'This email doesn’t look right.';
    },
    version: function (f) {
      var v = clean(f.version.value).replace(/^v/i, '');
      if (!v) return 'Which Minecraft version does your server run?';
      return /^1\.\d{1,2}(\.\d{1,2})?(\s*[-–]\s*1\.\d{1,2}(\.\d{1,2})?)?(\+)?$/.test(v) ? '' : 'Use a version like 1.21.4 (or a range like 1.20–1.21).';
    },
    description: function (f) {
      var n = clean(f.description.value).length;
      if (n === 0) return 'Describe what the plugin should do.';
      if (n < DESC_MIN) return 'A little more detail, please (at least ' + DESC_MIN + ' characters).';
      return '';
    },
    consent: function (f) {
      return f.consent.checked ? '' : 'Please agree so we can answer your request.';
    }
  };

  function showError(name, message) {
    var hint = form.querySelector('[data-error-for="' + name + '"]');
    var input = form.elements[name];
    var wrap = name === 'consent' ? form.querySelector('.consent') : input && input.closest('.field');
    if (hint) {
      if (message) hint.textContent = message;
      hint.classList.toggle('is-shown', !!message);
    }
    if (wrap) wrap.classList.toggle('is-invalid', !!message);
    if (input && input.setAttribute) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        if (hint) { hint.id = hint.id || 'err-' + name; input.setAttribute('aria-describedby', hint.id); }
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    }
  }

  function validate(name) {
    var msg = rules[name](form);
    showError(name, msg);
    // the Discord rule also covers "no contact at all": clear it when email fixes it
    return msg;
  }

  // validate a field when the visitor leaves it; once it has shown an error, re-check while typing
  Object.keys(rules).forEach(function (name) {
    var el = form.elements[name];
    if (!el) return;
    var touched = false;
    el.addEventListener('blur', function () {
      if (name === 'consent') return;
      if (clean(el.value) === '' && !touched) return; // don't scold an empty field the visitor only tabbed through
      touched = true;
      validate(name);
    });
    el.addEventListener(name === 'consent' ? 'change' : 'input', function () {
      var hint = form.querySelector('[data-error-for="' + name + '"]');
      if (hint && hint.classList.contains('is-shown')) validate(name);
      if (name === 'email' || name === 'discord') {
        var other = form.querySelector('[data-error-for="discord"]');
        if (other && other.classList.contains('is-shown')) validate('discord');
      }
    });
  });

  function shake(el) {
    if (reduceMotion) return;
    el.classList.remove('shake');
    void el.offsetWidth; // restart the animation
    el.classList.add('shake');
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    formError.textContent = '';

    var firstInvalid = null;
    ['name', 'discord', 'email', 'version', 'description', 'consent'].forEach(function (name) {
      if (validate(name) && !firstInvalid) firstInvalid = form.elements[name];
    });
    if (firstInvalid) {
      shake(submit);
      firstInvalid.focus({ preventScroll: true });
      firstInvalid.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      return;
    }

    var data = {
      name: clean(form.name.value),
      discord: clean(form.discord.value).replace(/^@/, ''),
      email: clean(form.email.value),
      package: form.package.value,
      software: (form.querySelector('input[name="software"]:checked') || {}).value || '',
      version: clean(form.version.value).replace(/^v/i, ''),
      budget: clean(form.budget.value).replace(/[€\s]/g, '').replace(',', '.'),
      deadline: form.deadline.value,
      description: form.description.value.trim(),
      website: form.website.value // spam trap, must stay empty
    };

    submit.classList.add('is-loading');
    submit.setAttribute('aria-busy', 'true');
    var started = Date.now();

    fetch('/api/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok || !body.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
        });
      })
      .then(function () {
        // keep the spinner visible for a moment, so success never looks like a flicker
        var wait = Math.max(0, 450 - (Date.now() - started));
        setTimeout(function () {
          form.hidden = true;
          sent.hidden = false;
          requestAnimationFrame(function () { sent.classList.add('is-in'); });
          sent.focus({ preventScroll: true });
        }, wait);
      })
      .catch(function (err) {
        formError.textContent = err && err.message ? err.message : 'Something went wrong. Please try again.';
        shake(submit);
      })
      .then(function () {
        setTimeout(function () {
          submit.classList.remove('is-loading');
          submit.removeAttribute('aria-busy');
        }, 450);
      });
  });

  document.getElementById('send-another').addEventListener('click', function () {
    form.reset();
    updateCount();
    sent.classList.remove('is-in');
    sent.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
  });
})();
