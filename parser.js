/**
 * Parses a FreeShow .show JSON string into a normalized song object.
 *
 * Returns:
 *   { title, attribution, slides: [{ id, group, lines, collapsed }] }
 *
 * Slides follow the active layout order. Repeated slide IDs collapse —
 * the first occurrence includes full lyrics, subsequent ones set collapsed:true.
 * Child slides are flattened into their parent group's lines.
 */
export function parseShow(text) {
  let data;
  try {
    const parsed = JSON.parse(text);
    // FreeShow saves shows as [id, showData] arrays
    data = Array.isArray(parsed) ? parsed[1] : parsed;
  } catch {
    throw new Error('Not a valid JSON file');
  }

  const meta = data.meta || {};
  const title = meta.title || data.name || 'Untitled';
  const attribution = buildAttribution(meta);

  const layouts = data.layouts || {};
  const activeLayoutId = (data.settings || {}).activeLayout;
  const layout = layouts[activeLayoutId] || Object.values(layouts)[0];

  if (!layout) return { title, attribution, slides: [] };

  const slidesData = data.slides || {};
  const seen = new Set();
  const slides = [];

  for (const entry of (layout.slides || [])) {
    const sid = entry.id;
    const slide = slidesData[sid];
    if (!slide) continue;

    // Skip tag/title slides — they're screen display labels, not song lyrics
    if ((slide.globalGroup || '').toLowerCase() === 'tag') continue;

    const collapsed = seen.has(sid);
    seen.add(sid);

    const lines = collapsed ? [] : extractLines(slide, slidesData);
    slides.push({ id: sid, group: slide.group || '', lines, collapsed });
  }

  return { title, attribution, slides };
}

function buildAttribution(meta) {
  const parts = [];
  if (meta.artist) parts.push(meta.artist);
  else if (meta.author) parts.push(meta.author);
  if (meta.copyright) parts.push(meta.copyright);
  if (meta.CCLI) parts.push(`CCLI #${meta.CCLI}`);
  return parts.length ? parts.join(' · ') : null;
}

function extractLines(slide, slidesData) {
  const lines = linesFromSlide(slide);
  for (const childId of (slide.children || [])) {
    const child = slidesData[childId];
    if (child) lines.push(...linesFromSlide(child));
  }
  return lines;
}

function linesFromSlide(slide) {
  const lines = [];
  for (const item of (slide.items || [])) {
    if (item.type && item.type !== 'text') continue;
    for (const line of (item.lines || [])) {
      // Join multi-segment text, then split on  (FreeShow's inline line break)
      const raw = (line.text || []).map(t => t.value || '').join('');
      for (const segment of raw.split('')) {
        if (segment.trim()) lines.push(segment.trim());
      }
    }
  }
  return lines;
}
