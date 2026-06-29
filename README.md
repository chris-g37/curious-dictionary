# Curious — Inline Dictionary v2

A Chrome extension. Three ways to look up any word:
1. **Floating icon** (bottom-right of every page) → click → search bar appears
2. **Highlight a word** on any page → 📖 icon → definition popup
3. **Toolbar popup** → type directly to look up or browse saved words

Powered by the Merriam-Webster Collegiate Dictionary API.

---

## Setup

### 1. Get your API key
Register at [dictionaryapi.com](https://dictionaryapi.com/register/index) (free).
Select **Collegiate Dictionary** when registering.

### 2. Add your key
Copy `config.example.js` to a new file called `config.js`:
```
cp config.example.js config.js
```
Open `config.js` and replace `YOUR_API_KEY_HERE` with your actual key.

> `config.js` is in `.gitignore` — it will never be pushed to GitHub.

### 3. Install in Chrome
1. Go to `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select this folder

---

## File structure

| File | What it does |
|------|-------------|
| `manifest.json` | Extension ID card — permissions, icons, what runs where |
| `config.js` | Your API key (local only, never on GitHub) |
| `content.js` | Injected into every page — floating button, search overlay, highlight flow |
| `content.css` | Styles for the floating button, search overlay, and inline popup |
| `popup.html/css/js` | The toolbar panel — type-to-lookup + saved words list |
| `icons/` | Extension logo at 16, 32, 48, 128px |

---

## Planned features (v3+)
- Etymology via Wiktionary API
- Word of the day badge on toolbar icon
- Flashcard review mode
- CSV/JSON export of saved words
- System-wide desktop app (Python)
