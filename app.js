// Download page for the Daytime staff app. Fetches the latest release from the
// public daytime-releases repo and renders platform download buttons + notes.
// Fully static — no build step.

const REPO = 'goldcode-io/daytime-releases';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;

// Map an asset filename to a platform descriptor.
function classify(name) {
  const n = name.toLowerCase();
  if (n.endsWith('.dmg')) return { os: 'mac', ic: '', lbl: 'macOS', kind: '.dmg' };
  if (n.endsWith('.exe')) return { os: 'win', ic: '', lbl: 'Windows', kind: '.exe' };
  if (n.endsWith('.appimage')) return { os: 'linux', ic: '', lbl: 'Linux', kind: '.AppImage' };
  return null;
}

function detectOS() {
  const p = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '').toLowerCase();
  if (p.includes('mac')) return 'mac';
  if (p.includes('win')) return 'win';
  if (p.includes('linux')) return 'linux';
  return null;
}

const ICON = { mac: '', win: '', linux: '' };
const OS_LABEL = { mac: 'macOS', win: 'Windows', linux: 'Linux' };

function row(asset, descr, main) {
  const sizeMb = asset.size ? `${Math.round(asset.size / 1_000_000)} MB` : '';
  return `<a class="dl${main ? ' main' : ''}" href="${asset.browser_download_url}">
    <span class="ic">${ICON[descr.os] || ''}</span>
    <span><span class="lbl">Download for ${OS_LABEL[descr.os]}</span><span class="meta">${descr.kind}${sizeMb ? ' · ' + sizeMb : ''}</span></span>
    <span class="arrow">↓</span>
  </a>`;
}

function smallLink(asset, descr) {
  return `<a href="${asset.browser_download_url}">${OS_LABEL[descr.os]} ${descr.kind} →</a>`;
}

async function load() {
  const verEl = document.getElementById('ver');
  const primary = document.getElementById('primary');
  const others = document.getElementById('others');
  const foot = document.getElementById('foot');

  try {
    const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rel = await res.json();

    verEl.innerHTML = `<span class="tag">${rel.tag_name || ''}</span> · released ${
      rel.published_at ? new Date(rel.published_at).toLocaleDateString() : ''
    }`;

    const builds = (rel.assets || [])
      .map((a) => ({ a, d: classify(a.name) }))
      .filter((x) => x.d);

    if (!builds.length) {
      primary.innerHTML = `<div class="muted">No installers attached to this release yet. <a href="${RELEASES_PAGE}">Open releases →</a></div>`;
    } else {
      const here = detectOS();
      const mine = builds.find((b) => b.d.os === here);
      const rest = builds.filter((b) => b !== mine);

      primary.innerHTML = mine ? row(mine.a, mine.d, true) : '';
      others.innerHTML = (mine ? rest : builds)
        .map((b) => (mine ? smallLink(b.a, b.d) : row(b.a, b.d, false)))
        .join('');
    }

    const notes = (rel.body || '').trim();
    if (notes) {
      document.getElementById('notes').style.display = '';
      document.getElementById('notes-body').textContent = notes;
    }

    foot.innerHTML = `All releases &amp; checksums: <a href="${RELEASES_PAGE}">github.com/${REPO}</a>`;
  } catch (err) {
    verEl.innerHTML = `<span class="err">Couldn't load the latest release.</span>`;
    primary.innerHTML = `<a class="dl main" href="${RELEASES_PAGE}"><span><span class="lbl">Open the releases page</span><span class="meta">download manually</span></span><span class="arrow">→</span></a>`;
    foot.textContent = String(err);
  }
}

load();
