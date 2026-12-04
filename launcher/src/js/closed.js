'use strict';

/*
 * Onix Client is closed. The launcher shows only where to go now (OneClient) and lets you open your Onix folders,
 * so worlds, servers and settings can be taken along. Minecraft is no longer started from here (main.js refuses too).
 */
const ONIX_CLOSED = true;
const ONECLIENT_PAGE = 'polyfrost.org/projects/oneclient';

function showClosed() {
  if (document.querySelector('.closed-screen')) return;
  try {
    if (typeof Scenes !== 'undefined' && Scenes.active) Scenes.active(false);
  } catch {
    // the scene only saves power here
  }
  const android = document.documentElement.classList.contains('android');
  const card = el('div', { class: 'closed-card' }, [
    el('img', { class: 'closed-logo', src: 'assets/logo.png', alt: '' }),
    el('h1', { text: 'Onix Client is closed' }),
    el('p', { text: 'Onix Client is no longer developed and does not start Minecraft any more. Thank you for playing with Onix!' }),
    el('p', { text: android ? 'Switch to OneClient – it is available for Windows, Mac and Linux.' : 'Switch to OneClient – free, open source and made for exactly this.' }),
    el('div', { class: 'closed-actions' }, [
      el('button', { class: 'btn primary', onclick: () => api.openOneClient() }, [icon('arrow'), 'Get OneClient']),
      android ? null : el('button', { class: 'btn', onclick: () => api.openFolder('game') }, ['Open my Onix folders']),
    ]),
    el('p', { class: 'closed-hint', 'data-no-i18n': true, text: ONECLIENT_PAGE }),
    android ? null : el('p', { class: 'closed-hint', text: 'Your worlds, servers and settings stay in your Onix folders – copy them into OneClient whenever you like.' }),
  ]);
  const close = android ? null : el('button', { class: 'icon-btn closed-close', title: 'Close', onclick: () => api.close() }, [icon('x')]);
  document.body.append(el('div', { class: 'closed-screen', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Onix Client is closed' }, [close, card]));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showClosed);
else showClosed();
