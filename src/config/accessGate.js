/**
 * Frontend Invite-Token Access Gate for GitHub Pages private playtesting.
 *
 * - Plaintext tokens are NEVER stored in source code; only SHA-256 hex hashes
 *   are kept in `ALLOWED_TOKEN_HASHES`.
 * - Run `node tools/make-token.mjs <your-token>` to generate a new SHA-256 hash
 *   and a ready-to-share `?token=...` link.
 * - Remove a hash from `ALLOWED_TOKEN_HASHES` and push to immediately revoke
 *   access for anyone who previously unlocked with that token.
 * - Localhost bypasses the gate automatically for development unless
 *   `?requireToken=1` is passed in the URL.
 */

export const ACCESS_GATE_ENABLED = true;
export const BYPASS_LOCALHOST = true;

const STORAGE_KEY = 'zd_access_token_hash_v1';

/**
 * Allowed invite token SHA-256 hex digests (lowercase).
 * Add or remove entries to grant / revoke playtest access per friend or group.
 */
export const ALLOWED_TOKEN_HASHES = Object.freeze([
  // Initial playtest token generated for deployment (run `node tools/make-token.mjs` to add/rotate)
  '7fd5f179f96def067e0e019b7fde5b91ee1532eecc8002e4a9d213df1175d0c7',
]);

/** Pure-JS SHA-256 fallback (for non-HTTPS LAN origins where crypto.subtle is unavailable). */
function sha256FallbackHex(str) {
  const bytes = new TextEncoder().encode(str);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map((n) => n.toString(16).padStart(8, '0')).join('');
}

/**
 * Compute lowercase SHA-256 hex digest of a UTF-8 string.
 * @param {string} raw
 * @returns {Promise<string>}
 */
export async function sha256Hex(raw) {
  const input = String(raw ?? '').trim();
  const subtle = globalThis.crypto?.subtle;
  if (subtle?.digest) {
    const data = new TextEncoder().encode(input);
    const digest = await subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256FallbackHex(input);
}

/**
 * Verify a raw plaintext invite token against `ALLOWED_TOKEN_HASHES`.
 * @param {string} rawToken
 * @returns {Promise<{ ok: boolean, hash: string }>}
 */
export async function verifyAccessToken(rawToken) {
  const trimmed = String(rawToken ?? '').trim();
  if (!trimmed) return { ok: false, hash: '' };
  const hash = await sha256Hex(trimmed);
  return { ok: ALLOWED_TOKEN_HASHES.includes(hash), hash };
}

function isLocalHost(loc) {
  const host = String(loc?.hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function readUrlToken(loc) {
  try {
    const url = new URL(loc.href);
    const q = url.searchParams.get('token');
    if (q) return q;
    const hashParams = new URLSearchParams(String(url.hash || '').replace(/^#/, ''));
    return hashParams.get('token') || '';
  } catch (_) {
    return '';
  }
}

function stripTokenFromUrl(win) {
  try {
    const url = new URL(win.location.href);
    let changed = false;
    if (url.searchParams.has('token')) {
      url.searchParams.delete('token');
      changed = true;
    }
    if (url.hash && url.hash.includes('token=')) {
      url.hash = '';
      changed = true;
    }
    if (changed && win.history?.replaceState) {
      win.history.replaceState(null, '', url.toString());
    }
  } catch (_) {
    /* ignore */
  }
}

/**
 * Boot Phaser only after invite-token verification passes.
 * @param {() => void | Promise<unknown>} onAuthorized
 */
export async function bootWithAccessGate(onAuthorized) {
  const win = globalThis.window;
  const doc = globalThis.document;
  if (!ACCESS_GATE_ENABLED || !win || !doc) {
    return onAuthorized();
  }

  const params = new URLSearchParams(win.location?.search || '');
  const forceGate = params.get('requireToken') === '1';
  if (BYPASS_LOCALHOST && isLocalHost(win.location) && !forceGate) {
    return onAuthorized();
  }

  // 1. Check URL ?token=... or #token=...
  const urlToken = readUrlToken(win.location);
  if (urlToken) {
    const res = await verifyAccessToken(urlToken);
    if (res.ok) {
      try {
        win.localStorage?.setItem(STORAGE_KEY, res.hash);
      } catch (_) {}
      stripTokenFromUrl(win);
      return onAuthorized();
    }
  }

  // 2. Check previously stored valid token hash (revoked hashes fail automatically)
  try {
    const savedHash = win.localStorage?.getItem(STORAGE_KEY) || '';
    if (savedHash && ALLOWED_TOKEN_HASHES.includes(savedHash)) {
      return onAuthorized();
    }
  } catch (_) {}

  // 3. Render sleek invite-token lock screen
  const gate = doc.getElementById('token-gate');
  const form = doc.getElementById('token-gate-form');
  const input = doc.getElementById('token-gate-input');
  const errEl = doc.getElementById('token-gate-error');
  if (!gate || !form || !input) {
    return;
  }

  const loader = doc.getElementById('school-loader');
  if (loader) loader.hidden = true;
  gate.hidden = false;
  if (urlToken && errEl) {
    errEl.textContent = '❌ 連結內的邀請 Token 無效或已過期，請重新輸入';
  }
  setTimeout(() => input.focus?.(), 60);

  let unlocked = false;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (unlocked) return;
    const raw = input.value || '';
    const res = await verifyAccessToken(raw);
    if (!res.ok) {
      if (errEl) errEl.textContent = '❌ 邀請 Token 錯誤，請向作者索取有效 Token';
      input.select?.();
      return;
    }
    unlocked = true;
    try {
      win.localStorage?.setItem(STORAGE_KEY, res.hash);
    } catch (_) {}
    stripTokenFromUrl(win);
    if (errEl) errEl.textContent = '';
    gate.hidden = true;
    win.__ZD_LOADER?.show?.();
    await onAuthorized();
  });
}
