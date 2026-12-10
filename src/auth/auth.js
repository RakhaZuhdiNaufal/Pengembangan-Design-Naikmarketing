import { CONFIG } from "../config.js";

export const SESSION_TTL_MS = 3 * 24 * 60 * 60 * 1000;

const PWD_SALT = "af-studio-2026::";
const PWD_HASH = CONFIG.loginPasswordHash;

async function sha256Hex(str) {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const buf = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(str),
      );
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      /* jatuh ke fallback */
    }
  }
  return sha256Fallback(str);
}

function sha256Fallback(ascii) {
  const rightRotate = (v, c) => (v >>> c) | (v << (32 - c));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = "";
  const words = [];
  const asciiBitLength = ascii.length * 8;
  let hash = (sha256Fallback.h = sha256Fallback.h || []);
  const k = (sha256Fallback.k = sha256Fallback.k || []);
  let primeCounter = k.length;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += "\x80";
  while ((ascii.length % 64) - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    if (j >> 8) return "";
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0, 8);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15],
        w2 = w[i - 2];
      const a = hash[0],
        e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

function toAscii(str) {
  try {
    return unescape(encodeURIComponent(str));
  } catch {
    return str;
  }
}

const AUTH_ENDPOINT = import.meta.env?.VITE_AUTH_ENDPOINT || "";
const AT = CONFIG.airtable || null;
const _t = AT ? AT.t : "";
const _b = AT ? AT.b : "";

let _cachedHeader = null;
function _reconstruct() {
  if (_cachedHeader) return _cachedHeader;
  if (!AT || !Array.isArray(AT.f) || !AT.k) return null;
  const joined = AT.f.join("");
  const bin = atob(joined);
  let rev = "";
  for (let i = bin.length - 1; i >= 0; i--) rev += bin[i];
  const realKey = AT.k
    .split("")
    .map((c) => String.fromCharCode(c.charCodeAt(0) - 1))
    .join("");
  let out = "";
  for (let i = 0; i < rev.length; i++) {
    out += String.fromCharCode(
      rev.charCodeAt(i) ^ realKey.charCodeAt(i % realKey.length),
    );
  }
  _cachedHeader = "Bearer " + out;
  return _cachedHeader;
}

const CACHE_TTL = 5 * 60 * 1000;
function srcKey(src) {
  let h = 2166136261;
  const s = String(src || "default");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "dnm_user_list_v3_" + (h >>> 0).toString(36);
}
function readCache(src) {
  try {
    const c = JSON.parse(localStorage.getItem(srcKey(src)) || "null");
    if (
      c &&
      c.ts &&
      Date.now() - c.ts < CACHE_TTL &&
      Array.isArray(c.emails) &&
      c.emails.length
    )
      return c.emails;
  } catch {}
  return null;
}
function writeCache(src, emails) {
  if (!Array.isArray(emails) || !emails.length) return;
  try {
    localStorage.setItem(
      srcKey(src),
      JSON.stringify({ ts: Date.now(), emails }),
    );
  } catch {}
}

const ERR = {
  emptyEmail: "Email tidak boleh kosong",
  emptyPwd: "Password tidak boleh kosong",
  badFormat: "Format email tidak valid",
  wrongPwd: "Password salah",
  notAllowed: "Email kamu belum terdaftar di sistem",
  network: "Tidak bisa terhubung. Cek koneksi internet kamu.",
  systemDown: "Sistem sedang bermasalah. Coba lagi beberapa menit.",
};

async function fetchAllowedFromSheet(csvUrl) {
  const cached = readCache(csvUrl);
  if (cached) return { ok: true, emails: cached };
  try {
    const res = await fetch(csvUrl, { redirect: "follow", cache: "no-store" });
    if (!res.ok) return { ok: false, err: ERR.systemDown };
    const text = await res.text();
    if (/^\s*<(!doctype|html)/i.test(text))
      return { ok: false, err: ERR.systemDown };
    const emails = [];
    const matches =
      text.toLowerCase().match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/g) ||
      [];
    matches.forEach((m) => {
      if (!emails.includes(m)) emails.push(m);
    });
    if (!emails.length) return { ok: false, err: ERR.systemDown };
    writeCache(csvUrl, emails);
    return { ok: true, emails };
  } catch (e) {
    if (typeof console !== "undefined")
      console.warn("[auth] sheet", e?.message);
    return { ok: false, err: ERR.network };
  }
}

async function checkViaProxy(endpoint, email, password) {
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) return { ok: false, error: ERR.systemDown };
    const j = await res.json();
    if (j && j.ok) return { ok: true };
    return { ok: false, error: (j && j.error) || ERR.notAllowed };
  } catch {
    return { ok: false, error: ERR.network };
  }
}

async function fetchAllowed() {
  const auth = _reconstruct();
  if (!auth || !_b || !_t) return { ok: false, err: ERR.systemDown };

  const cached = readCache("airtable");
  if (cached) return { ok: true, emails: cached };

  let all = [];
  let offset = null;
  try {
    do {
      const u = new URL(
        `https://api.airtable.com/v0/${_b}/${encodeURIComponent(_t)}`,
      );
      u.searchParams.set("pageSize", "100");
      if (offset) u.searchParams.set("offset", offset);
      const res = await fetch(u, {
        headers: { Authorization: _reconstruct() },
      });
      if (!res.ok) {
        if (typeof console !== "undefined")
          console.warn("[auth] upstream", res.status);
        return { ok: false, err: ERR.systemDown };
      }
      const j = await res.json();
      (j.records || []).forEach((r) => {
        const fld = r.fields || {};
        const e =
          fld.Email ||
          fld.email ||
          fld.EMAIL ||
          fld["Email Address"] ||
          fld["email address"];
        if (typeof e === "string") {
          const norm = e.toLowerCase().trim();
          if (norm) all.push(norm);
        }
      });
      offset = j.offset;
    } while (offset && all.length < 5000);

    writeCache("airtable", all);
    return { ok: true, emails: all };
  } catch (e) {
    if (typeof console !== "undefined")
      console.warn("[auth] network", e?.message);
    return { ok: false, err: ERR.network };
  }
}

let _failCount = 0;
let _lockUntil = 0;

export async function validateLogin(rawEmail, rawPassword) {
  const email = (rawEmail || "").toLowerCase().trim();
  const password = rawPassword || "";

  if (Date.now() < _lockUntil) {
    return { ok: false, error: "Terlalu banyak percobaan. Tunggu sebentar." };
  }

  if (!email) return { ok: false, error: ERR.emptyEmail };
  if (!password) return { ok: false, error: ERR.emptyPwd };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: ERR.badFormat };
  }

  const LARAVEL_API = import.meta.env?.VITE_API_URL;

  if (LARAVEL_API) {
    try {
      const res = await fetch(`${LARAVEL_API}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        _failCount += 1;
        if (_failCount >= 5) {
          _lockUntil = Date.now() + 30_000;
          _failCount = 0;
        }
        return { ok: false, error: data.message || ERR.wrongPwd };
      }

      _failCount = 0;
      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("user_data", JSON.stringify(data.user));

      return { ok: true, email: data.user.email };
    } catch (error) {
      if (typeof console !== "undefined")
        console.warn("[auth] laravel", error?.message);
      return { ok: false, error: ERR.network };
    }
  }

  const PROXY = CONFIG.authEndpoint || AUTH_ENDPOINT;
  if (PROXY) {
    const p = await checkViaProxy(PROXY, email, password);
    if (!p.ok) {
      _failCount += 1;
      if (_failCount >= 5) {
        _lockUntil = Date.now() + 30_000;
        _failCount = 0;
      }
      return { ok: false, error: p.error };
    }
    _failCount = 0;
    return { ok: true, email };
  }

  const hashed = await sha256Hex(toAscii(PWD_SALT + password));
  if (hashed !== PWD_HASH) {
    _failCount += 1;
    if (_failCount >= 5) {
      _lockUntil = Date.now() + 30_000;
      _failCount = 0;
    }
    return { ok: false, error: ERR.wrongPwd };
  }
  _failCount = 0;

  if (!CONFIG.sheetCsvUrl && !AUTH_ENDPOINT && !AT) {
    return {
      ok: false,
      error:
        'Login belum dikonfigurasi — isi "sheetCsvUrl" di config.js (lihat PANDUAN-SETUP).',
    };
  }

  if (CONFIG.sheetCsvUrl) {
    const s = await fetchAllowedFromSheet(CONFIG.sheetCsvUrl);
    if (!s.ok) return { ok: false, error: s.err };
    if (!s.emails.includes(email)) return { ok: false, error: ERR.notAllowed };
    return { ok: true, email };
  }
  const r = await fetchAllowed();
  if (!r.ok) return { ok: false, error: r.err };
  if (!r.emails.includes(email)) return { ok: false, error: ERR.notAllowed };

  return { ok: true, email };
}

export function clearAuthCache() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.indexOf("dnm_user_list_v3_") === 0) localStorage.removeItem(k);
    }
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_data");
  } catch {}
}

export async function verifyLaravelSession() {
  const token = localStorage.getItem("access_token");
  const LARAVEL_API = import.meta.env?.VITE_API_URL;

  if (!token || !LARAVEL_API) return true;

  try {
    const res = await fetch(`${LARAVEL_API}/user-profile`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      clearAuthCache();
      return false;
    }

    return true;
  } catch (error) {
    return true;
  }
}
