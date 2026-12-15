// ==UserScript==
// @name         Le Parisien – Paywall Bypass (Googlebot)
// @namespace    https://5star.dev/leparisien
// @version      1.0.0
// @description  Affiche l'article complet du Parisien (hard-paywall inclus) en re-téléchargeant la page avec l'user-agent Googlebot.
// @author       5$TAR
// @match        https://www.leparisien.fr/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @connect      leparisien.fr
// ==/UserScript==

(function () {
  'use strict';

  const UA_GOOGLEBOT = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

  const gc = window.Fusion && window.Fusion.globalContent;
  if (!gc || !Array.isArray(gc.content_elements)) return; // pas une page article
  if (gc.type !== 'story' || !/\.php$/.test(location.pathname)) return; // garde-fou : articles uniquement

  const bodyCount = gc.content_elements.filter(function (e) {
    return e.type === 'text' || e.type === 'header';
  }).length;
  const restriction = (gc.content_restrictions && gc.content_restrictions.content_code) || '';
  const isPaywalled = bodyCount < 5 || /paywall|premium|abo/i.test(restriction);
  if (!isPaywalled) return;

  // ---------- badge ----------
  function showBadge(msg, color) {
    let b = document.getElementById('lp-bypass-badge');
    if (!b) {
      b = document.createElement('div');
      b.id = 'lp-bypass-badge';
      b.style.cssText = [
        'position:fixed', 'right:16px', 'bottom:16px', 'z-index:2147483647',
        'padding:10px 14px', 'border-radius:10px', 'font:600 13px/1.3 system-ui,sans-serif',
        'color:#fff', 'box-shadow:0 6px 24px rgba(0,0,0,.35)', 'max-width:320px'
      ].join(';');
      document.body.appendChild(b);
    }
    b.style.background = color || '#111';
    b.innerHTML = msg;
  }

  // ---------- extraction de Fusion.globalContent dans le HTML brut ----------
  function extractGlobalContent(html) {
    const marker = 'Fusion.globalContent=';
    const i = html.indexOf(marker);
    if (i < 0) return null;
    const start = html.indexOf('{', i);
    let depth = 0, inStr = false, esc = false, j = start;
    while (j < html.length) {
      const c = html[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
      } else {
        if (c === '"') inStr = true;
        else if (c === '{') depth++;
        else if (c === '}') {
          depth--;
          if (depth === 0) { j++; break; }
        }
      }
      j++;
    }
    try { return JSON.parse(html.slice(start, j)); } catch (e) { return null; }
  }

  // ---------- rendu ----------
  function render(gcFull) {
    const els = (gcFull.content_elements || []).filter(function (e) {
      return e.type === 'text' || e.type === 'header';
    });
    if (!els.length) return false;

    const section = document.querySelector('.article-section section.content') ||
                    document.querySelector('section.content');
    if (!section) return false;

    const frag = document.createDocumentFragment();
    els.forEach(function (e) {
      if (e.type === 'header') {
        const h = document.createElement('h2');
        h.className = 'lp-bypass-h2';
        h.style.cssText = 'font:700 20px/1.35 Georgia,serif;margin:28px 0 12px;';
        h.innerHTML = e.content || '';
        frag.appendChild(h);
      } else {
        const p = document.createElement('p');
        p.className = 'paragraph text_align_left lp-f-body-02';
        p.style.cssText = 'font:400 17px/1.6 Georgia,serif;margin:0 0 18px;';
        p.innerHTML = e.content || '';
        frag.appendChild(p);
      }
    });

    section.innerHTML = '';
    section.appendChild(frag);

    // vire les blocs paywall
    document.querySelectorAll('.paywall, .paywall-article-section, .buttons-container-paywall').forEach(function (n) {
      n.remove();
    });
    document.querySelectorAll('[class*="paywall"]').forEach(function (n) {
      if (n.id !== 'lp-bypass-badge') n.style.display = 'none';
    });

    // nettoie les éventuels overlays/flous
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    return true;
  }

  showBadge('⏳ Chargement de l’article complet…', '#1f6feb');

  GM_xmlhttpRequest({
    method: 'GET',
    url: location.origin + location.pathname,
    headers: { 'User-Agent': UA_GOOGLEBOT, 'Accept': 'text/html,application/xhtml+xml' },
    timeout: 20000,
    onload: function (resp) {
      const full = extractGlobalContent(resp.responseText || '');
      const ok = full && render(full);
      if (ok) {
        showBadge('✅ Article complet chargé (bypass Googlebot) — 100%', '#1a7f37');
        setTimeout(function () {
          const b = document.getElementById('lp-bypass-badge');
          if (b) b.style.opacity = '0.55';
        }, 4000);
      } else {
        fallback();
      }
    },
    onerror: fallback,
    ontimeout: fallback
  });

  function fallback() {
    showBadge(
      '⚠️ Bypass KO — <a style="color:#fff;text-decoration:underline" target="_blank" ' +
      'href="https://archive.ph/newest/' + encodeURIComponent(location.href) + '">ouvrir la version archivée</a>',
      '#b35900'
    );
  }
})();
