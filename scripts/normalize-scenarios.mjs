#!/usr/bin/env node
// Brings the scenario JSON in lib/scenarios/ in line with the wire-format rules of
// AAuth Protocol 1.0 and OpenID Signature Keys 1.0, then rebuilds every derived value
// so the decoded panels, the encoded tokens and the digests agree.
//
//   node scripts/normalize-scenarios.mjs           rewrite files in place
//   node scripts/normalize-scenarios.mjs --check   report what would change, write nothing
//
// It is idempotent: a second run changes nothing. Edit a token's decoded `header` or
// `payload` and run it again to rebuild its `raw`.
//
// Rules applied:
//  - JWS `alg` is fully specified: "EdDSA" becomes "Ed25519" (Signature Algorithms).
//  - Every JWK carries a fully-specified `alg` (Common JWT Claims, JWKS Discovery).
//  - Signature-Input carries no `alg` parameter (Signature Parameters).
//  - A resource token lives at most 5 minutes (Resource Token Structure).
//  - The mission blob carries no `approver` member (Mission Identifier). The blob bytes,
//    the mission `s256` and every `mission_s256` that names it are recomputed.
//  - A token's `raw` is rebuilt from its decoded `header` and `payload`. When those
//    change, the token is re-signed with a deterministic demo key, so it carries a
//    real signature. The demo keys are not published: the signatures are illustrative.
//    `signature_b64` is the third segment of `raw`.
//  - A jkt-jwt delegation JWT is self-issued (OpenID Signature Keys, jkt-jwt): `typ` is
//    `jkt-s256+jwt`, the header carries the signing key as `jwk` and no `kid`, and `iss` is
//    that key's thumbprint URI, `urn:openid:sk:jkt:sha-256:<thumbprint>`. The key is a demo
//    key named by the JWT's `jti`, so header `jwk`, `iss` and the signature agree.
//  - An R3 document's `r3_s256` is recomputed when the document changed (vocabulary URNs).
//  - A request's Content-Digest is the SHA-256 of its body as shown, serialized as compact
//    JSON (RFC 9530). The signature base of the same step is updated to match.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "lib", "scenarios");
const CHECK = process.argv.includes("--check");
const RESOURCE_TOKEN_MAX = 300;

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const b64uJson = (o) => b64u(JSON.stringify(o));
const sha256 = (data) => b64u(crypto.createHash("sha256").update(data).digest());
const tryJson = (buf) => {
  try {
    return JSON.parse(Buffer.from(buf).toString("utf8"));
  } catch {
    return undefined;
  }
};
const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);

function walk(o, fn, parent = null, key = null) {
  if (Array.isArray(o)) o.forEach((v, i) => walk(v, fn, o, i));
  else if (isObj(o)) {
    fn(o, parent, key);
    for (const k of Object.keys(o)) walk(o[k], fn, o, k);
  }
}

// Rewrites every string in the tree through fn.
function mapStrings(o, fn) {
  if (Array.isArray(o)) return o.map((v) => mapStrings(v, fn));
  if (isObj(o)) {
    for (const k of Object.keys(o)) o[k] = mapStrings(o[k], fn);
    return o;
  }
  return typeof o === "string" ? fn(o) : o;
}

// ── JWKs ────────────────────────────────────────────────────────────────────

function jwkAlg(jwk) {
  if (jwk.kty === "OKP" && jwk.crv === "Ed25519") return "Ed25519";
  if (jwk.kty === "EC" && jwk.crv === "P-256") return "ES256";
  if (jwk.kty === "EC" && jwk.crv === "P-384") return "ES384";
  return undefined;
}

function fixJwk(jwk) {
  if (!jwk.kty || jwk.alg) return false;
  const alg = jwkAlg(jwk);
  if (!alg) return false;
  jwk.alg = alg;
  return true;
}

// ── Demo signing keys ───────────────────────────────────────────────────────

const ED25519_PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
const keyCache = new Map();
function demoKey(alg, label) {
  const id = `${alg}|${label}`;
  if (keyCache.has(id)) return keyCache.get(id);
  const seed = crypto.createHash("sha256").update(`aauth-explorer-demo-key:${id}`).digest();
  let key;
  if (alg === "Ed25519") {
    key = crypto.createPrivateKey({
      key: Buffer.concat([ED25519_PKCS8_PREFIX, seed]),
      format: "der",
      type: "pkcs8",
    });
  } else if (alg === "ES256") {
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.setPrivateKey(seed);
    const pub = ecdh.getPublicKey();
    key = crypto.createPrivateKey({
      key: { kty: "EC", crv: "P-256", d: b64u(seed), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33)) },
      format: "jwk",
    });
  } else {
    throw new Error(`no demo key for alg ${alg}`);
  }
  keyCache.set(id, key);
  return key;
}

function sign(header, payload, label) {
  const input = `${b64uJson(header)}.${b64uJson(payload)}`;
  const key = demoKey(header.alg, label ?? header.kid ?? payload.iss ?? "default");
  const sig =
    header.alg === "ES256"
      ? crypto.sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" })
      : crypto.sign(null, Buffer.from(input), key);
  return `${input}.${b64u(sig)}`;
}

// RFC 7638 JWK Thumbprint over the required members, SHA-256.
function thumbprint(jwk) {
  const req = jwk.kty === "EC" ? ["crv", "kty", "x", "y"] : jwk.kty === "OKP" ? ["crv", "kty", "x"] : ["e", "kty", "n"];
  return sha256(JSON.stringify(Object.fromEntries(req.map((k) => [k, jwk[k]]))));
}

// A jkt-jwt delegation JWT signs with the key in its own header. Derive that key from the
// JWT's jti, put its public part in the header, and set iss to its thumbprint URI.
// Returns the label to sign with, or undefined for any other token.
function fixJktJwt(o) {
  if (o.header.typ === "jkt+jwt") o.header.typ = "jkt-s256+jwt";
  if (o.header.typ !== "jkt-s256+jwt") return undefined;
  const label = `jkt-jwt:${o.payload.jti ?? o.name ?? "default"}`;
  const pub = crypto.createPublicKey(demoKey(o.header.alg, label)).export({ format: "jwk" });
  const jwk = { kty: pub.kty, crv: pub.crv, x: pub.x, ...(pub.y ? { y: pub.y } : {}), alg: o.header.alg };
  const { kid, ...rest } = o.header; // jkt-jwt names no kid: the key is in the header
  void kid;
  o.header = { typ: rest.typ, alg: rest.alg, jwk };
  const { iss, ...payload } = o.payload;
  void iss;
  o.payload = { iss: `urn:openid:sk:jkt:sha-256:${thumbprint(jwk)}`, ...payload };
  return label;
}

// ── Encoded-header rewriting for JWT strings outside token objects ─────────

// Rewrites a JWT header JSON text so `alg` is fully specified.
const fixHeaderText = (t) => t.replace(/"alg":"EdDSA"/g, '"alg":"Ed25519"');

// A JWT string (possibly truncated with "…" or "...") whose first segment encodes
// "alg":"EdDSA". Returns the rewritten string, or the input when nothing applies.
function fixEncodedJwtPrefix(s) {
  return s.replace(/eyJ[A-Za-z0-9_-]+/g, (seg) => {
    const usable = seg.length - (seg.length % 4 === 1 ? 1 : 0);
    const text = Buffer.from(seg.slice(0, usable), "base64url").toString("latin1");
    if (!text.includes('"alg":"EdDSA"')) return seg;
    const fixed = fixHeaderText(text);
    const whole = tryJson(Buffer.from(text, "latin1")) !== undefined;
    if (whole) return b64u(Buffer.from(fixed, "latin1"));
    // Truncated segment: keep only whole base64 groups of the rewritten prefix.
    const enc = b64u(Buffer.from(fixed, "latin1"));
    return enc.slice(0, enc.length - (enc.length % 4));
  });
}

// ── Per-file normalization ──────────────────────────────────────────────────

function normalize(file, doc) {
  const notes = [];
  const replace = new Map(); // exact substring → replacement, applied to every string

  // 1. Mission blobs: drop `approver` from the bytes, recompute s256.
  const blobStrings = new Set();
  mapStrings(structuredClone(doc), (s) => {
    for (const m of s.matchAll(/eyJ[A-Za-z0-9_-]{40,}/g)) {
      const blob = tryJson(Buffer.from(m[0], "base64url"));
      if (isObj(blob) && "approver" in blob && "agent" in blob && "approved_at" in blob) blobStrings.add(m[0]);
    }
    return s;
  });
  for (const enc of blobStrings) {
    const text = Buffer.from(enc, "base64url").toString("utf8");
    const blob = JSON.parse(text);
    delete blob.approver;
    const newText = JSON.stringify(blob);
    const newEnc = b64u(newText);
    replace.set(enc, newEnc);
    replace.set(sha256(text), sha256(newText));
    notes.push(`mission blob: dropped approver, s256 ${sha256(text).slice(0, 8)}… → ${sha256(newText).slice(0, 8)}…`);
  }
  walk(doc, (o, parent, key) => {
    if (key === "mission_blob" && "approver" in o) delete o.approver;
  });

  // 2. R3 documents: recompute r3_s256 for documents whose vocabulary URN changed.
  const r3Docs = [];
  walk(doc, (o) => {
    if (typeof o.vocabulary === "string" && Array.isArray(o.operations)) r3Docs.push(o);
  });
  for (const d of r3Docs) {
    const now = JSON.stringify(d);
    const before = now.replaceAll("urn:openid:aauth:vocabulary:", "urn:aauth:vocabulary:");
    if (before !== now && sha256(before) !== sha256(now)) replace.set(sha256(before), sha256(now));
  }

  // Apply blob, s256 and r3_s256 replacements everywhere, including decoded payloads.
  if (replace.size) {
    mapStrings(doc, (s) => {
      for (const [a, b] of replace) if (s.includes(a)) s = s.split(a).join(b);
      return s;
    });
  }

  // 3. Token objects: fix header/payload, rebuild raw.
  const rawMap = new Map();
  let jwkFixes = 0;
  let tokens = 0;
  let sigFields = 0;
  walk(doc, (o) => {
    if (!(typeof o.raw === "string" && isObj(o.header) && isObj(o.payload))) return;
    if (o.header.alg === "EdDSA") o.header.alg = "Ed25519";
    walk(o.payload, (j) => {
      if (fixJwk(j)) jwkFixes++;
    });
    if (o.header.jwk && fixJwk(o.header.jwk)) jwkFixes++;
    if (o.header.typ === "aa-resource+jwt" && typeof o.payload.iat === "number" && typeof o.payload.exp === "number") {
      if (o.payload.exp - o.payload.iat > RESOURCE_TOKEN_MAX) o.payload.exp = o.payload.iat + RESOURCE_TOKEN_MAX;
    }
    const jktLabel = fixJktJwt(o);
    const [h, p] = o.raw.split(".");
    const same = h === b64uJson(o.header) && p === b64uJson(o.payload) && o.raw.split(".").length === 3;
    if (!same) {
      const raw = sign(o.header, o.payload, jktLabel);
      rawMap.set(o.raw, raw);
      o.raw = raw;
      tokens++;
    }
    const sig = o.raw.split(".")[2];
    if ("signature_b64" in o && o.signature_b64 !== sig) {
      o.signature_b64 = sig;
      sigFields++;
    }
  });

  // 4. Any other JWK object (metadata JWKS, cnf in prose objects).
  walk(doc, (o) => {
    if (o.kty && (o.x || o.n) && fixJwk(o)) jwkFixes++;
  });

  // 5. Strings: swap rebuilt raws, rewrite remaining EdDSA headers, drop alg from Signature-Input.
  let algParams = 0;
  let headerRewrites = 0;
  const stale = new Set();
  mapStrings(doc, (s) => {
    let out = s;
    for (const [a, b] of rawMap) if (out.includes(a)) out = out.split(a).join(b);
    const before = out;
    out = fixEncodedJwtPrefix(out);
    if (out !== before) headerRewrites++;
    const n = out.length;
    // Only a parameter of a signature's inner list: `(...);created=…;alg="…"`. The hwk scheme's
    // own `alg` parameter in a Signature-Key header is required and stays.
    out = out.replace(/(\)(?:;[a-z]+=[^;\s"]+)*);alg="(ed25519|Ed25519|EdDSA)"/g, "$1");
    if (out.length !== n) algParams++;
    for (const m of out.matchAll(/eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)) {
      const payload = tryJson(Buffer.from(m[0].split(".")[1], "base64url"));
      if (payload && /127\.0\.0\.1|localhost/.test(JSON.stringify(payload))) stale.add(m[0].slice(0, 24));
    }
    return out;
  });

  // 6. Content-Digest over the request body as shown.
  let digests = 0;
  walk(doc, (o) => {
    if (!isObj(o.request_headers) || o.request_body == null || typeof o.request_body === "string") return;
    const key = Object.keys(o.request_headers).find((k) => k.toLowerCase() === "content-digest");
    if (!key) return;
    const old = o.request_headers[key];
    const value = `sha-256=:${crypto.createHash("sha256").update(JSON.stringify(o.request_body)).digest("base64")}:`;
    if (old === value) return;
    o.request_headers[key] = value;
    mapStrings(o, (s) => (s.includes(old) ? s.split(old).join(value) : s));
    digests++;
  });

  if (tokens) notes.push(`${tokens} token(s) rebuilt and re-signed`);
  if (sigFields) notes.push(`${sigFields} signature_b64 value(s) taken from raw`);
  if (digests) notes.push(`${digests} Content-Digest value(s) recomputed`);
  if (jwkFixes) notes.push(`${jwkFixes} JWK(s) given alg`);
  if (headerRewrites) notes.push(`${headerRewrites} string(s) with an EdDSA header rewritten`);
  if (algParams) notes.push(`${algParams} string(s) with an alg signature parameter`);
  for (const s of stale) notes.push(`WARNING stale JWT left from a local run: ${s}…`);
  return notes;
}

let changed = 0;
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort()) {
  const p = path.join(DIR, f);
  const text = fs.readFileSync(p, "utf8");
  const doc = JSON.parse(text);
  const notes = normalize(f, doc);
  const out = JSON.stringify(doc, null, 2) + (text.endsWith("\n") ? "\n" : "");
  if (out !== text) {
    changed++;
    console.log(`${f}\n  ${notes.join("\n  ")}`);
    if (!CHECK) fs.writeFileSync(p, out);
  } else if (notes.some((n) => n.startsWith("WARNING"))) {
    console.log(`${f}\n  ${notes.join("\n  ")}`);
  }
}
console.log(`${changed} file(s) ${CHECK ? "would change" : "changed"}`);
if (CHECK && changed) process.exitCode = 1;
