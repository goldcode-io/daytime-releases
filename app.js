// Download page for the Daytime staff app. Fetches the latest release from the
// public daytime-releases repo and renders platform download buttons + notes.
// Fully static — no build step.

const REPO = 'goldcode-io/daytime-releases';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;

// Map an asset filename to a platform descriptor. The Mac build ships one .dmg
// per processor; electron-builder suffixes all but x64 (Daytime-1.0-arm64.dmg
// beside Daytime-1.0.dmg), so an unsuffixed .dmg is the Intel one.
function classify(name) {
  const n = name.toLowerCase();
  if (n.endsWith('.dmg')) {
    if (n.includes('universal')) return { os: 'mac', arch: 'universal', ic: '', lbl: 'macOS', kind: '.dmg' };
    if (/arm64|aarch64/.test(n)) return { os: 'mac', arch: 'arm64', ic: '', lbl: 'macOS (Apple Silicon)', kind: '.dmg' };
    return { os: 'mac', arch: 'x64', ic: '', lbl: 'macOS (Intel)', kind: '.dmg' };
  }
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

// The visitor's processor, when the browser says. Chromium does through client
// hints; Safari and Firefox report "Intel" on every Mac, so there it is unknown.
async function detectArch() {
  try {
    const h = await navigator.userAgentData?.getHighEntropyValues?.(['architecture']);
    if (h?.architecture === 'arm') return 'arm64';
    if (h?.architecture === 'x86') return 'x64';
  } catch {}
  return null;
}

// The installers to offer first: the one for this processor, else one that runs
// on any, else (processor unknown) every installer for this OS, each labelled.
function pickMine(builds, os, arch) {
  const forOs = builds.filter((b) => b.d.os === os);
  const exact = arch && forOs.find((b) => b.d.arch === arch);
  if (exact) return [exact];
  const any = forOs.find((b) => !b.d.arch || b.d.arch === 'universal');
  if (any) return [any];
  return arch ? [] : forOs;
}

const ICON = { mac: '', win: '', linux: '' };

function row(asset, descr, main) {
  const sizeMb = asset.size ? `${Math.round(asset.size / 1_000_000)} MB` : '';
  return `<a class="dl${main ? ' main' : ''}" href="${asset.browser_download_url}">
    <span class="ic">${ICON[descr.os] || ''}</span>
    <span><span class="lbl">Download for ${descr.lbl}</span><span class="meta">${descr.kind}${sizeMb ? ' · ' + sizeMb : ''}</span></span>
    <span class="arrow">↓</span>
  </a>`;
}

function smallLink(asset, descr) {
  return `<a href="${asset.browser_download_url}">${descr.lbl} ${descr.kind} →</a>`;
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
      const mine = pickMine(builds, detectOS(), await detectArch());
      const rest = builds.filter((b) => !mine.includes(b));

      primary.innerHTML = mine.map((b) => row(b.a, b.d, true)).join('');
      others.innerHTML = (mine.length ? rest : builds)
        .map((b) => (mine.length ? smallLink(b.a, b.d) : row(b.a, b.d, false)))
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
