// Curious Dictionary v2 — popup.js

const lookupInput  = document.getElementById('lookup-input');
const lookupResult = document.getElementById('lookup-result');
const listEl       = document.getElementById('list');
const emptyEl      = document.getElementById('empty');
const countEl      = document.getElementById('count');
const searchEl     = document.getElementById('search');

let allWords = [];
let lookupTimer = null;

// ── Boot ─────────────────────────────────────────────────────────
loadSavedWords();
lookupInput.focus();

// ── Type-to-lookup ────────────────────────────────────────────────
lookupInput.addEventListener('input', () => {
  clearTimeout(lookupTimer);
  const word = lookupInput.value.trim();
  if (!word) { lookupResult.innerHTML = ''; return; }
  lookupResult.innerHTML = '<div class="lr-loading">Looking up…</div>';
  lookupTimer = setTimeout(() => fetchAndRender(word), 380);
});

lookupInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    clearTimeout(lookupTimer);
    const word = lookupInput.value.trim();
    if (word) {
      lookupResult.innerHTML = '<div class="lr-loading">Looking up…</div>';
      fetchAndRender(word);
    }
  }
});

async function fetchAndRender(word) {
  try {
    const res = await fetch(
      `https://www.dictionaryapi.com/api/v3/references/collegiate/json/${encodeURIComponent(word.toLowerCase())}?key=${MW_API_KEY}`
    );
    if (!res.ok) throw new Error();
    const data = await res.json();

    if (!data.length || typeof data[0] === 'string') {
      const suggestions = typeof data[0] === 'string' ? data.slice(0, 5) : [];
      lookupResult.innerHTML = `
        <div class="lr-error">
          No entry for <strong>${esc(word)}</strong>.
          ${suggestions.length ? `Did you mean: ${suggestions.map(s => `<a href="#" class="lr-suggest">${esc(s)}</a>`).join(', ')}?` : ''}
        </div>`;
      lookupResult.querySelectorAll('.lr-suggest').forEach(a => {
        a.addEventListener('click', e => {
          e.preventDefault();
          lookupInput.value = a.textContent;
          lookupResult.innerHTML = '<div class="lr-loading">Looking up…</div>';
          fetchAndRender(a.textContent);
        });
      });
      return;
    }

    const p = parseMW(data[0], word);
    lookupResult.innerHTML = `
      <div class="lr-entry">
        <div class="lr-head">
          <span class="lr-word">${esc(p.word)}</span>
          ${p.partOfSpeech ? `<span class="lr-pos">${esc(p.partOfSpeech)}</span>` : ''}
          ${p.phonetic ? `<span class="lr-phonetic">${esc(p.phonetic)}</span>` : ''}
          ${p.audioUrl ? `<button class="lr-audio" data-audio="${esc(p.audioUrl)}">🔊</button>` : ''}
        </div>
        ${p.definitions.length ? `<ol class="lr-defs">${p.definitions.slice(0, 3).map(d => `<li>${esc(d)}</li>`).join('')}</ol>` : ''}
        ${p.examples.length ? `<div class="lr-example">"${esc(p.examples[0])}"</div>` : ''}
        <button class="lr-save" data-word="${esc(p.word)}" data-def="${esc(p.definitions[0] || '')}">Save word</button>
      </div>`;

    lookupResult.querySelector('.lr-audio')?.addEventListener('click', e => {
      new Audio(e.currentTarget.dataset.audio).play().catch(() => {});
    });
    lookupResult.querySelector('.lr-save')?.addEventListener('click', async e => {
      const btn = e.currentTarget;
      await saveWord(btn.dataset.word, btn.dataset.def);
      btn.textContent = 'Saved ✓';
      btn.disabled = true;
      loadSavedWords();
    });

  } catch {
    lookupResult.innerHTML = '<div class="lr-error">Couldn\'t reach the dictionary. Check your connection.</div>';
  }
}

// ── MW parsing ───────────────────────────────────────────────────
function parseMW(entry, fallback) {
  const word = (entry.hwi?.hw || fallback).replace(/\*/g, '');
  const phonetic = entry.hwi?.prs?.[0]?.mw || '';
  const audioFile = entry.hwi?.prs?.[0]?.sound?.audio || '';
  const audioUrl = buildAudioUrl(audioFile);
  const partOfSpeech = entry.fl || '';
  const definitions = entry.shortdef || [];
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

// ── Saved words ──────────────────────────────────────────────────
async function loadSavedWords() {
  const { savedWords = [] } = await chrome.storage.local.get('savedWords');
  allWords = savedWords;
  renderList(filterList(searchEl.value));
}

async function saveWord(word, definition) {
  const { savedWords = [] } = await chrome.storage.local.get('savedWords');
  const exists = savedWords.find(w => w.word.toLowerCase() === word.toLowerCase());
  if (!exists) {
    savedWords.unshift({ word, definition, savedAt: Date.now(), url: '', pageTitle: '' });
    await chrome.storage.local.set({ savedWords });
  }
}

function renderList(words) {
  countEl.textContent = `${allWords.length} saved`;

  if (words.length === 0) {
    listEl.innerHTML = allWords.length === 0 ? '' :
      '<div style="padding:16px;text-align:center;color:#8a847a;font-size:12px">No matches.</div>';
    emptyEl.style.display = allWords.length === 0 ? 'block' : 'none';
    return;
  }

  emptyEl.style.display = 'none';
  listEl.innerHTML = words.map(w => `
    <div class="entry">
      <div class="entry-top">
        <span class="entry-word">${esc(w.word)}</span>
        <button class="entry-delete" data-word="${esc(w.word)}">×</button>
      </div>
      ${w.definition ? `<div class="entry-def">${esc(w.definition)}</div>` : ''}
      ${w.url ? `<div class="entry-source"><a href="${esc(w.url)}" target="_blank">${esc(w.pageTitle || w.url)}</a></div>` : ''}
    </div>`).join('');

  listEl.querySelectorAll('.entry-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      allWords = allWords.filter(w => w.word !== btn.dataset.word);
      await chrome.storage.local.set({ savedWords: allWords });
      renderList(filterList(searchEl.value));
    });
  });
}

function filterList(query) {
  if (!query) return allWords;
  const q = query.toLowerCase();
  return allWords.filter(w =>
    w.word.toLowerCase().includes(q) || (w.definition || '').toLowerCase().includes(q)
  );
}

searchEl.addEventListener('input', () => renderList(filterList(searchEl.value)));

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}
