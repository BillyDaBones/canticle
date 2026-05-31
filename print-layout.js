/**
 * Builds the two-sheet print layout HTML from parsed song data and cover info.
 *
 * songs: array of up to 6 song objects (nulls for empty slots)
 * cover: { imageUrl, verseText, verseRef }
 *
 * Panel map:
 *   Sheet 1 left  → songs[0], songs[1]
 *   Sheet 1 right → songs[2], songs[3]
 *   Sheet 2 left  → songs[4], songs[5]
 *   Sheet 2 right → front cover (logo + verse)
 */
export function buildPrintLayout(songs, cover) {
  const s = songs;
  return `
<div class="stack" id="print-stack">

  <div class="sheet-wrap">
    <p class="caption">Inside spread · Page 1</p>
    <div class="sheet">
      <div class="panel left">
        <div class="col">
          ${songHtml(s[0])}
          ${songHtml(s[1])}
        </div>
      </div>
      <div class="panel right">
        <div class="col">
          ${songHtml(s[2])}
          ${songHtml(s[3])}
        </div>
      </div>
    </div>
  </div>

  <div class="sheet-wrap">
    <p class="caption">Outside spread · Page 2 · right panel folds to front cover</p>
    <div class="sheet">
      <div class="panel left">
        <div class="col">
          ${songHtml(s[4])}
          ${songHtml(s[5])}
        </div>
      </div>
      <div class="panel right">
        ${coverHtml(cover)}
      </div>
    </div>
  </div>

</div>`;
}

function songHtml(song) {
  if (!song) return '';

  const stanzas = song.slides.map(slide => {
    if (slide.collapsed) {
      return `<p class="repeat-label">— ${esc(slide.group)} —</p>`;
    }
    const lyrics = slide.lines.map(l => esc(l)).join('<br>');
    const isChorus = /chorus|refrain/i.test(slide.group);
    return `<div class="stanza${isChorus ? ' chorus' : ''}"><div class="lyrics">${lyrics}</div></div>`;
  }).join('');

  const attribution = song.attribution
    ? `<p class="attribution">${esc(song.attribution)}</p>`
    : '';

  return `
    <div class="song">
      <h2 class="song-title">${esc(song.title)}</h2>
      <div class="song-body" contenteditable="true" spellcheck="false">${stanzas}</div>
      ${attribution}
    </div>`;
}

function coverHtml(cover) {
  const logo = cover.imageUrl
    ? `<img src="${cover.imageUrl}" alt="Church logo">`
    : `<div class="cover-logo-empty">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <path d="m21 15-5-5L5 21"/>
        </svg>
        <span>Church logo</span>
       </div>`;

  const verseText = cover.verseText
    ? `<p class="verse-text">${esc(cover.verseText)}</p>`
    : '';
  const verseRef = cover.verseRef
    ? `<p class="verse-ref">${esc(cover.verseRef)}</p>`
    : '';

  return `
    <div class="cover">
      <div class="cover-logo">${logo}</div>
      <div class="cover-verse">
        ${verseText}
        ${verseRef}
      </div>
    </div>`;
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
