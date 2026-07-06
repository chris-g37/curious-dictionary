// Curious Dictionary v2 — content.js
// Three ways to look up a word:
//   1. Floating 📖 button (bottom-right) → opens search overlay
//   2. Highlight any word → small icon appears → click for definition
//   3. Toolbar popup (popup.html) → type-to-search

(function () {
  'use strict';

  // ── State ────────────────────────────────────────────────────────
  let highlightIcon = null;
  let inlinePopup   = null;
  let floatingBtn   = null;
  let searchOverlay = null;
  let debounceTimer = null;
  let dragState = {
    isDragging: false,
    startX: 0,
    startY: 0,
    initialLeft: 0,
    initialTop: 0,
    dragDistance: 0
  };

  // ── Boot ─────────────────────────────────────────────────────────
  init();

  async function init() {
    await injectFloatingButton();
    document.addEventListener('mouseup',   handleTextSelection);
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown',   (e) => { if (e.key === 'Escape') closeAll(); });
    chrome.runtime.onMessage.addListener((request) => {
      if (request.action === 'openSearch') {
        openSearchOverlay();
      }
    });
  }

  // ── Floating button (bottom-right corner) ────────────────────────
  async function shouldShowFloatingIcon() {
    const { showFloatingIcon = false } = await chrome.storage.local.get('showFloatingIcon');
    return showFloatingIcon;
  }

  async function injectFloatingButton() {
    const show = await shouldShowFloatingIcon();
    if (!show) return;
    floatingBtn = document.createElement('div');
    floatingBtn.className = 'curious-float-btn';
    floatingBtn.setAttribute('aria-label', 'Curious Dictionary — click to search');
    floatingBtn.innerHTML = `
      <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" width="22" height="22">
        <rect x="5"  y="6" width="11" height="22" rx="2" fill="#fdfcf9" opacity="0.95"/>
        <rect x="18" y="6" width="11" height="22" rx="2" fill="#fdfcf9" opacity="0.80"/>
        <line x1="16.5" y1="5" x2="16.5" y2="29" stroke="#1c1b18" stroke-width="1.5"/>
        <line x1="8"  y1="12" x2="14" y2="12" stroke="#c8c2b8" stroke-width="1.2"/>
        <line x1="8"  y1="16" x2="14" y2="16" stroke="#c8c2b8" stroke-width="1.2"/>
        <line x1="8"  y1="20" x2="12" y2="20" stroke="#c8c2b8" stroke-width="1.2"/>
        <line x1="20" y1="12" x2="26" y2="12" stroke="#c8c2b8" stroke-width="1.2"/>
        <line x1="20" y1="16" x2="26" y2="16" stroke="#c8c2b8" stroke-width="1.2"/>
        <circle cx="26" cy="9"  r="5" fill="#b86a3a"/>
        <line x1="26" y1="4.5" x2="26" y2="2.5" stroke="#b86a3a" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="29.5" y1="6" x2="31"  y2="4.5" stroke="#b86a3a" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="30.5" y1="9" x2="32.5" y2="9" stroke="#b86a3a" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    `;
    document.body.appendChild(floatingBtn);

    chrome.storage.local.get('floatingBtnPosition', (result) => {
      const pos = result.floatingBtnPosition || { bottom: 24, right: 24 };
      applyFloatingBtnPosition(pos);
    });

    floatingBtn.addEventListener('mousedown', startFloatingBtnDrag);
    floatingBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (dragState.dragDistance < 4) {
        toggleSearchOverlay();
      }
    });
  }

  function applyFloatingBtnPosition(pos) {
    floatingBtn.style.top    = 'auto';
    floatingBtn.style.left   = 'auto';
    floatingBtn.style.right  = 'auto';
    floatingBtn.style.bottom = 'auto';
    if (pos.top    !== undefined) floatingBtn.style.top    = `${pos.top}px`;
    if (pos.left   !== undefined) floatingBtn.style.left   = `${pos.left}px`;
    if (pos.right  !== undefined) floatingBtn.style.right  = `${pos.right}px`;
    if (pos.bottom !== undefined) floatingBtn.style.bottom = `${pos.bottom}px`;
  }

  function startFloatingBtnDrag(e) {
    dragState.isDragging = true;
    dragState.startX = e.clientX;
    dragState.startY = e.clientY;
    dragState.dragDistance = 0;
    const btnRect = floatingBtn.getBoundingClientRect();
    dragState.initialLeft = btnRect.left;
    dragState.initialTop  = btnRect.top;
    floatingBtn.style.transition = 'none';
    document.addEventListener('mousemove', moveFloatingBtnDrag);
    document.addEventListener('mouseup', endFloatingBtnDrag);
  }

  function moveFloatingBtnDrag(e) {
    if (!dragState.isDragging) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    dragState.dragDistance = Math.sqrt(dx * dx + dy * dy);

    const newLeft = dragState.initialLeft + dx;
    const newTop  = dragState.initialTop  + dy;

    floatingBtn.style.left   = `${newLeft}px`;
    floatingBtn.style.top    = `${newTop}px`;
    floatingBtn.style.right  = 'auto';
    floatingBtn.style.bottom = 'auto';
  }

  function endFloatingBtnDrag(e) {
    dragState.isDragging = false;
    document.removeEventListener('mousemove', moveFloatingBtnDrag);
    document.removeEventListener('mouseup', endFloatingBtnDrag);

    const rect = floatingBtn.getBoundingClientRect();
    const btnCenterX = rect.left + rect.width / 2;
    const btnCenterY = rect.top + rect.height / 2;

    const distToLeft = btnCenterX;
    const distToRight = window.innerWidth - btnCenterX;
    const distToTop = btnCenterY;
    const distToBottom = window.innerHeight - btnCenterY;

    const minDist = Math.min(distToLeft, distToRight, distToTop, distToBottom);
    let snappedPos = {};

    floatingBtn.style.transition = 'all 0.2s ease';

    if (minDist === distToLeft) {
      snappedPos = { left: 12, top: Math.max(12, Math.min(rect.top, window.innerHeight - rect.height - 12)) };
    } else if (minDist === distToRight) {
      snappedPos = { right: 12, top: Math.max(12, Math.min(rect.top, window.innerHeight - rect.height - 12)) };
    } else if (minDist === distToTop) {
      snappedPos = { top: 12, left: Math.max(12, Math.min(rect.left, window.innerWidth - rect.width - 12)) };
    } else {
      snappedPos = { bottom: 12, left: Math.max(12, Math.min(rect.left, window.innerWidth - rect.width - 12)) };
    }

    applyFloatingBtnPosition(snappedPos);
    chrome.storage.local.set({ floatingBtnPosition: snappedPos });
  }

  // ── Search overlay (slides in from top on float-btn click) ───────
  function toggleSearchOverlay() {
    searchOverlay ? closeSearchOverlay() : openSearchOverlay();
  }

  function openSearchOverlay() {
    closeAll();

    searchOverlay = document.createElement('div');
    searchOverlay.className = 'curious-overlay';
    searchOverlay.innerHTML = `
      <div class="co-card">
        <div class="co-bar">
          <div class="co-book-icon">
            <svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
              <rect x="3"  y="2" width="7.5" height="16" rx="1.5" fill="#1c1b18" opacity="0.85"/>
              <rect x="11.5" y="2" width="7.5" height="16" rx="1.5" fill="#1c1b18" opacity="0.6"/>
              <circle cx="18" cy="5" r="3.5" fill="#b86a3a"/>
            </svg>
          </div>
          <input
            class="co-input"
            type="text"
            placeholder="What word are you curious about?"
            autocomplete="off"
            spellcheck="false"
          />
          <button class="co-close" aria-label="Close">×</button>
        </div>
        <div class="co-results"></div>
      </div>
    `;

    document.body.appendChild(searchOverlay);

    const input   = searchOverlay.querySelector('.co-input');
    const results = searchOverlay.querySelector('.co-results');
    const closeBtn = searchOverlay.querySelector('.co-close');

    setTimeout(() => input.focus(), 60);

    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      const word = input.value.trim();
      if (!word) { results.innerHTML = ''; return; }
      results.innerHTML = '<div class="co-loading">Looking up…</div>';
      debounceTimer = setTimeout(() => lookupAndRenderOverlay(word, results), 380);
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeSearchOverlay(); return; }
      if (e.key === 'Enter') {
        clearTimeout(debounceTimer);
        const word = input.value.trim();
        if (word) {
          results.innerHTML = '<div class="co-loading">Looking up…</div>';
          lookupAndRenderOverlay(word, results);
        }
      }
    });

    closeBtn.addEventListener('click', closeSearchOverlay);
  }

  function closeSearchOverlay() {
    if (searchOverlay) { searchOverlay.remove(); searchOverlay = null; }
  }

  async function lookupAndRenderOverlay(word, container) {
    const entries = await fetchDefinition(word);
    if (!entries) {
      container.innerHTML = `<div class="co-empty">Couldn't reach the dictionary. Check your connection.</div>`;
      return;
    }

    // MW returns an array of strings when it has no match — spelling suggestions
    if (!entries.length || typeof entries[0] === 'string') {
      const suggestions = typeof entries[0] === 'string' ? entries.slice(0, 6) : [];
      container.innerHTML = `
        <div class="co-empty">
          No exact match for <strong>${esc(word)}</strong>.
          ${suggestions.length ? `<div class="co-suggestions">
            ${suggestions.map(s => `<button class="co-suggest">${esc(s)}</button>`).join('')}
          </div>` : ''}
        </div>`;
      container.querySelectorAll('.co-suggest').forEach(btn => {
        btn.addEventListener('click', () => {
          container.closest('.co-card').querySelector('.co-input').value = btn.textContent;
          container.innerHTML = '<div class="co-loading">Looking up…</div>';
          lookupAndRenderOverlay(btn.textContent, container);
        });
      });
      return;
    }

    let html = '';
    for (const entry of entries.slice(0, 3)) {
      const p = parseMW(entry, word);
      if (!p) continue;
      html += `
        <div class="co-entry">
          <div class="co-entry-head">
            <span class="co-word">${esc(p.word)}</span>
            ${p.partOfSpeech ? `<span class="co-pos">${esc(p.partOfSpeech)}</span>` : ''}
            ${p.phonetic ? `<span class="co-phonetic">${esc(p.phonetic)}</span>` : ''}
            ${p.audioUrl ? `<button class="cd-audio" data-audio="${esc(p.audioUrl)}" aria-label="Pronounce">🔊</button>` : ''}
          </div>
          ${p.definitions.length ? `<ol class="co-defs">${p.definitions.slice(0, 3).map(d => `<li>${esc(d)}</li>`).join('')}</ol>` : ''}
          ${p.examples.length ? `<div class="co-example">"${esc(p.examples[0])}"</div>` : ''}
          <button class="co-save cd-save" data-word="${esc(p.word)}" data-def="${esc(p.definitions[0] || '')}">Save word</button>
        </div>`;
    }

    container.innerHTML = html;

    container.querySelectorAll('.cd-audio').forEach(btn => {
      btn.addEventListener('click', () => new Audio(btn.dataset.audio).play().catch(() => {}));
    });

    container.querySelectorAll('.cd-save').forEach(btn => {
      btn.addEventListener('click', () => saveWordDirect(btn.dataset.word, btn.dataset.def, btn));
    });
  }

  // ── Highlight → icon → inline popup ──────────────────────────────
  function handleTextSelection() {
    setTimeout(() => {
      const sel  = window.getSelection();
      const text = sel?.toString().trim();
      if (!text || text.split(/\s+/).length > 3 || !/^[a-zA-Z][a-zA-Z\s'-]*$/.test(text)) {
        removeHighlightIcon();
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      showHighlightIcon(rect, text);
    }, 10);
  }

  function handleOutsideClick(e) {
    const inPopup   = inlinePopup   && inlinePopup.contains(e.target);
    const inIcon    = highlightIcon && highlightIcon.contains(e.target);
    const inOverlay = searchOverlay && searchOverlay.contains(e.target);
    const inFloat   = floatingBtn   && floatingBtn.contains(e.target);
    if (inOverlay) {
      const inCard = searchOverlay.querySelector('.co-card')?.contains(e.target);
      if (!inCard) closeSearchOverlay();
      return;
    }
    if (!inPopup && !inIcon && !inFloat) {
      removeHighlightIcon();
      removeInlinePopup();
    }
  }

  function showHighlightIcon(rect, word) {
    removeHighlightIcon();
    const icon = document.createElement('div');
    icon.className = 'curious-dict-icon';
    icon.textContent = '📖';
    icon.title = `Look up "${word}"`;
    icon.style.top  = `${rect.bottom + window.scrollY + 4}px`;
    icon.style.left = `${rect.left + window.scrollX}px`;
    icon.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });
    icon.addEventListener('click', e => { e.stopPropagation(); lookupInline(word, rect); });
    document.body.appendChild(icon);
    highlightIcon = icon;
  }

  function removeHighlightIcon() {
    if (highlightIcon) { highlightIcon.remove(); highlightIcon = null; }
  }

  function removeInlinePopup() {
    if (inlinePopup) { inlinePopup.remove(); inlinePopup = null; }
  }

  function closeAll() {
    removeHighlightIcon();
    removeInlinePopup();
    closeSearchOverlay();
  }

  async function lookupInline(word, rect) {
    removeHighlightIcon();
    renderInlinePopup(rect, word, null, true);
    const entries = await fetchDefinition(word);
    renderInlinePopup(rect, word, entries, false);
  }

  function renderInlinePopup(rect, word, entries, loading) {
    removeInlinePopup();
    const popup = document.createElement('div');
    popup.className = 'curious-dict-popup';
    popup.style.visibility = 'hidden';
    popup.style.left = `${rect.left + window.scrollX}px`;

    if (loading) {
      popup.innerHTML = `
        <div class="cd-header">
          <span class="cd-word">${esc(word)}</span>
          <button class="cd-close">×</button>
        </div>
        <div class="cd-status">Looking up…</div>`;
    } else if (!entries || !entries.length || typeof entries[0] === 'string') {
      popup.innerHTML = `
        <div class="cd-header">
          <span class="cd-word">${esc(word)}</span>
          <button class="cd-close">×</button>
        </div>
        <div class="cd-status cd-error">No entry found for "${esc(word)}".</div>`;
    } else {
      const p = parseMW(entries[0], word);
      popup.innerHTML = `
        <div class="cd-header">
          <div class="cd-headline">
            <span class="cd-word">${esc(p.word)}</span>
            ${p.phonetic ? `<span class="cd-phonetic">${esc(p.phonetic)}</span>` : ''}
            ${p.audioUrl ? `<button class="cd-audio" data-audio="${esc(p.audioUrl)}">🔊</button>` : ''}
          </div>
          <button class="cd-close">×</button>
        </div>
        <div class="cd-body">
          ${p.partOfSpeech ? `<div class="cd-pos">${esc(p.partOfSpeech)}</div>` : ''}
          ${p.definitions.length ? `<ol class="cd-defs">${p.definitions.slice(0, 3).map(d => `<li>${esc(d)}</li>`).join('')}</ol>` : ''}
          ${p.examples.length ? `<div class="cd-example">"${esc(p.examples[0])}"</div>` : ''}
        </div>
        <div class="cd-footer">
          <button class="cd-save" data-word="${esc(p.word)}" data-def="${esc(p.definitions[0] || '')}">Save word</button>
        </div>`;
    }

    document.body.appendChild(popup);
    inlinePopup = popup;

    // Measure popup height and check for vertical overflow
    const pr = popup.getBoundingClientRect();
    const popupHeight = pr.height;
    const viewportHeight = window.innerHeight;
    const wordBottom = rect.bottom + window.scrollY;

    if (wordBottom + popupHeight + 8 > viewportHeight) {
      popup.style.top = `${rect.top + window.scrollY - popupHeight - 8}px`;
    } else {
      popup.style.top = `${wordBottom + 8}px`;
    }

    // Keep inside viewport horizontally
    const overflow = pr.right - window.innerWidth + 12;
    if (overflow > 0) popup.style.left = `${parseFloat(popup.style.left) - overflow}px`;

    popup.style.visibility = 'visible';

    popup.querySelector('.cd-close')?.addEventListener('click', () => { removeInlinePopup(); removeHighlightIcon(); });
    popup.querySelector('.cd-audio')?.addEventListener('click', e => new Audio(e.currentTarget.dataset.audio).play().catch(() => {}));
    popup.querySelector('.cd-save')?.addEventListener('click', e => saveWordDirect(e.currentTarget.dataset.word, e.currentTarget.dataset.def, e.currentTarget));
  }

  // ── Merriam-Webster API ──────────────────────────────────────────
  async function fetchDefinition(word) {
    try {
      const { mwApiKey } = await chrome.storage.local.get('mwApiKey');
      const key = mwApiKey || MW_API_KEY;
      if (!key) {
        showNoApiKeyWarning();
        return null;
      }
      const res = await fetch(
        `https://www.dictionaryapi.com/api/v3/references/collegiate/json/${encodeURIComponent(word.toLowerCase())}?key=${key}`
      );
      if (!res.ok) throw new Error('bad response');
      return await res.json();
    } catch {
      return null;
    }
  }

  function showNoApiKeyWarning() {
    if (document.querySelector('.curious-no-key-warning')) return;
    const banner = document.createElement('div');
    banner.className = 'curious-no-key-warning';
    banner.style.cssText = `
      position: fixed; bottom: 80px; right: 24px; z-index: 2147483647;
      background: #b86a3a; color: #fff; padding: 10px 16px;
      border-radius: 8px; font-family: sans-serif; font-size: 13px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.2); cursor: pointer;
    `;
    banner.textContent = 'Curious: No API key set. Click to open settings.';
    banner.addEventListener('click', () => chrome.runtime.openOptionsPage());
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 5000);
  }

  function parseMW(entry, fallback) {
    if (!entry || typeof entry === 'string') return null;
    const word       = (entry.hwi?.hw || fallback).replace(/\*/g, '');
    const phonetic   = entry.hwi?.prs?.[0]?.mw || '';
    const audioFile  = entry.hwi?.prs?.[0]?.sound?.audio || '';
    const audioUrl   = buildAudioUrl(audioFile);
    const partOfSpeech = entry.fl || '';
    const definitions  = entry.shortdef || [];

    // Pull example sentences from full definition tree
    const examples = [];
    try {
      for (const def of entry.def || []) {
        for (const sseq of def.sseq || []) {
          for (const item of sseq) {
            if (item[0] !== 'sense') continue;
            for (const dt of item[1]?.dt || []) {
              if (dt[0] === 'vis') {
                for (const v of dt[1]) {
                  if (v.t) examples.push(v.t.replace(/\{[^}]+\}/g, '').trim());
                }
              }
            }
          }
        }
      }
    } catch {}

    return { word, phonetic, audioUrl, partOfSpeech, definitions, examples };
  }

  function buildAudioUrl(audio) {
    if (!audio) return null;
    const sub = audio.startsWith('bix') ? 'bix'
              : audio.startsWith('gg')  ? 'gg'
              : /^\d/.test(audio)       ? 'number'
              : audio[0];
    return `https://media.merriam-webster.com/audio/prons/en/us/mp3/${sub}/${audio}.mp3`;
  }

  // ── Storage ──────────────────────────────────────────────────────
  async function saveWordDirect(word, definition, btn) {
    const { savedWords = [] } = await chrome.storage.local.get('savedWords');
    const exists = savedWords.find(w => w.word.toLowerCase() === word.toLowerCase());
    if (!exists) {
      savedWords.unshift({ word, definition, savedAt: Date.now(), url: location.href, pageTitle: document.title });
      await chrome.storage.local.set({ savedWords });
    }
    btn.textContent = exists ? 'Already saved ✓' : 'Saved ✓';
    btn.disabled = true;
  }

  // ── Util ─────────────────────────────────────────────────────────
  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
  }

})();
