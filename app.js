import { parseShow } from './parser.js';
import { buildPrintLayout, renderStanzas } from './print-layout.js';

// ── State ────────────────────────────────────────────────────────────────────

const state = {
  slots: [null, null, null, null, null, null],
  cover: { imageUrl: null, verseText: '', verseRef: '' },
};

let draggingSlotIndex = null;
let browseTargetIndex = null;
let coverImageBlobUrl = null;
let resizeHandler = null;

// ── Boot ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  initCover();
  initSlots();
  initPreviewControls();
  initFormatting();
  renderSlots();
});

// ── Cover section ─────────────────────────────────────────────────────────────

function initCover() {
  const upload = document.getElementById('cover-image-upload');
  const input = document.getElementById('cover-image-input');
  const preview = document.getElementById('cover-image-preview');
  const verseText = document.getElementById('verse-text');
  const verseRef = document.getElementById('verse-ref');

  upload.addEventListener('click', () => input.click());

  input.addEventListener('change', () => {
    if (input.files[0]) setCoverImage(input.files[0], upload, preview);
    input.value = '';
  });

  upload.addEventListener('dragover', e => {
    e.preventDefault();
    if (isImageFile(e)) upload.classList.add('over');
  });
  upload.addEventListener('dragleave', () => upload.classList.remove('over'));
  upload.addEventListener('drop', e => {
    e.preventDefault();
    upload.classList.remove('over');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) setCoverImage(file, upload, preview);
  });

  verseText.addEventListener('input', () => { state.cover.verseText = verseText.value; });
  verseRef.addEventListener('input', () => { state.cover.verseRef = verseRef.value; });
}

function setCoverImage(file, uploadEl, previewEl) {
  if (coverImageBlobUrl) URL.revokeObjectURL(coverImageBlobUrl);
  coverImageBlobUrl = URL.createObjectURL(file);
  state.cover.imageUrl = coverImageBlobUrl;
  previewEl.src = coverImageBlobUrl;
  previewEl.hidden = false;
  uploadEl.classList.add('filled');
}

function isImageFile(e) {
  return Array.from(e.dataTransfer.types || []).includes('Files');
}

// ── Song slots ────────────────────────────────────────────────────────────────

function initSlots() {
  const fileInput = document.getElementById('slot-file-input');

  fileInput.addEventListener('change', () => {
    if (fileInput.files[0] && browseTargetIndex !== null) {
      ingestShowFile(fileInput.files[0], browseTargetIndex);
    }
    fileInput.value = '';
    browseTargetIndex = null;
  });

  document.querySelectorAll('.slot').forEach(slotEl => {
    const index = parseInt(slotEl.dataset.index, 10);

    slotEl.addEventListener('click', () => {
      if (slotEl.classList.contains('filled')) return;
      browseTargetIndex = index;
      fileInput.click();
    });

    slotEl.addEventListener('dragstart', e => {
      if (!slotEl.classList.contains('filled')) { e.preventDefault(); return; }
      draggingSlotIndex = index;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(index));
      slotEl.classList.add('dragging');
    });

    slotEl.addEventListener('dragend', () => {
      draggingSlotIndex = null;
      slotEl.classList.remove('dragging');
      document.querySelectorAll('.slot.over').forEach(s => s.classList.remove('over'));
    });

    slotEl.addEventListener('dragenter', e => {
      e.preventDefault();
      if (draggingSlotIndex !== index) slotEl.classList.add('over');
    });

    slotEl.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = draggingSlotIndex !== null ? 'move' : 'copy';
    });

    slotEl.addEventListener('dragleave', e => {
      if (!slotEl.contains(e.relatedTarget)) slotEl.classList.remove('over');
    });

    slotEl.addEventListener('drop', e => {
      e.preventDefault();
      slotEl.classList.remove('over');

      if (draggingSlotIndex !== null && draggingSlotIndex !== index) {
        // Swap slots
        const tmp = state.slots[draggingSlotIndex];
        state.slots[draggingSlotIndex] = state.slots[index];
        state.slots[index] = tmp;
        renderSlots();
      } else if (e.dataTransfer.files.length > 0) {
        ingestShowFile(e.dataTransfer.files[0], index);
      }

      draggingSlotIndex = null;
    });
  });
}

function ingestShowFile(file, index) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      state.slots[index] = parseShow(e.target.result);
      renderSlots();
    } catch (err) {
      showSlotError(index, `Could not read "${file.name}"`);
    }
  };
  reader.onerror = () => showSlotError(index, `Could not read "${file.name}"`);
  reader.readAsText(file);
}

function showSlotError(index, message) {
  const slotEl = document.querySelector(`.slot[data-index="${index}"]`);
  if (!slotEl) return;
  slotEl.classList.add('error');
  setTimeout(() => slotEl.classList.remove('error'), 2000);
  console.warn(message);
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderSlots() {
  document.querySelectorAll('.slot').forEach(slotEl => {
    const index = parseInt(slotEl.dataset.index, 10);
    const song = state.slots[index];
    const inner = slotEl.querySelector('.slot-inner');

    if (song) {
      slotEl.classList.add('filled');
      slotEl.setAttribute('draggable', 'true');
      inner.replaceChildren();

      const grip = document.createElement('span');
      grip.className = 'slot-grip';
      grip.setAttribute('aria-hidden', 'true');
      grip.textContent = '⠿';

      const title = document.createElement('span');
      title.className = 'slot-title';
      title.textContent = song.title;

      const removeBtn = document.createElement('button');
      removeBtn.className = 'slot-remove';
      removeBtn.setAttribute('title', 'Remove');
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', e => {
        e.stopPropagation();
        state.slots[index] = null;
        renderSlots();
      });

      inner.append(grip, title, removeBtn);
    } else {
      slotEl.classList.remove('filled');
      slotEl.setAttribute('draggable', 'false');
      inner.replaceChildren();

      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('width', '20');
      icon.setAttribute('height', '20');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('fill', 'none');
      icon.setAttribute('stroke', 'currentColor');
      icon.setAttribute('stroke-width', '1.5');
      icon.setAttribute('stroke-linecap', 'round');
      icon.setAttribute('stroke-linejoin', 'round');
      icon.innerHTML =
        '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>' +
        '<polyline points="14 2 14 8 20 8"/>';

      const label = document.createElement('span');
      label.textContent = 'Drop .show file';

      inner.append(icon, label);
    }
  });

  updatePreviewButton();
}

function updatePreviewButton() {
  const hasAnySong = state.slots.some(s => s !== null);
  document.getElementById('preview-btn').disabled = !hasAnySong;
}

// ── Formatting shortcuts ──────────────────────────────────────────────────────

function initFormatting() {
  document.addEventListener('keydown', e => {
    if (!e.target.closest('[contenteditable]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === 'b') { e.preventDefault(); document.execCommand('bold'); }
    if (mod && e.key === 'i') { e.preventDefault(); document.execCommand('italic'); }
  });
}

// ── Preview ───────────────────────────────────────────────────────────────────

function initPreviewControls() {
  document.getElementById('preview-btn').addEventListener('click', showPreview);
  document.getElementById('back-btn').addEventListener('click', showBuilder);
  document.getElementById('print-btn').addEventListener('click', () => window.print());
}

function showPreview() {
  const container = document.getElementById('preview-container');
  container.innerHTML = buildPrintLayout(state.slots, state.cover);

  document.getElementById('screen-builder').hidden = true;
  document.getElementById('screen-preview').hidden = false;

  const stack = document.getElementById('print-stack');

  const fit = () => {
    const scale = Math.min(1, (window.innerWidth - 64) / 1056);
    stack.style.zoom = scale;
  };
  fit();

  if (resizeHandler) window.removeEventListener('resize', resizeHandler);
  resizeHandler = fit;
  window.addEventListener('resize', resizeHandler);

  // Strip inline zoom before the browser renders the print preview,
  // then restore it afterwards so the screen view snaps back correctly.
  window.addEventListener('beforeprint', () => { stack.style.zoom = ''; });
  window.addEventListener('afterprint',  () => fit());

  initSongToggles(container);

  // Check for column overflow after layout settles
  setTimeout(() => {
    container.querySelectorAll('.col').forEach(col => {
      if (col.scrollHeight > col.clientHeight + 4) col.classList.add('overflow');
    });
  }, 150);
}

function initSongToggles(container) {
  container.querySelectorAll('.song-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const songEl = btn.closest('.song');
      const index = parseInt(songEl.dataset.songIndex, 10);
      const song = state.slots[index];
      if (!song) return;

      const compact = btn.dataset.compact !== 'true';
      btn.dataset.compact = compact;
      btn.textContent = compact ? 'Expand' : 'Compact';

      songEl.querySelector('.song-body').innerHTML = renderStanzas(song.slides, compact);
    });
  });
}

function showBuilder() {
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
  document.getElementById('screen-preview').hidden = true;
  document.getElementById('screen-builder').hidden = false;
}
