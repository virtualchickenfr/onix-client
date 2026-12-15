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

  /* ---------- entrance motion (once per element) ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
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
