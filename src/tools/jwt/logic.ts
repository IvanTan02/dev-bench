import { err, ok, type Result } from '@/lib/result';
import { relative } from '@/lib/relativeTime';

// Pure functions only: no React, DOM or Tauri. Time (`now`) and WebCrypto (`subtle`) are passed in.

export const MAX_INPUT = 5 * 1024 * 1024;

// ---------------------------------------------------------------------------------------------
// Positions and Base64URL
// ---------------------------------------------------------------------------------------------

/** 1-based line and column of a string offset. */
export function positionAt(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: offset - lineStart + 1 };
}

/** Index of the first character that isn't Base64URL (trailing `=` padding is tolerated), or -1. */
function badBase64UrlChar(s: string): number {
  return s.replace(/=+$/, '').search(/[^A-Za-z0-9_-]/);
}

/** Base64URL (or standard Base64) → bytes. Expects input already checked by `badBase64UrlChar`. */
export function base64UrlToBytes(s: string): Uint8Array | null {
  const clean = s.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/');
  if (clean.length % 4 === 1) return null;
  try {
    const bin = atob(clean + '='.repeat((4 - (clean.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Pretty-printing that keeps every value exactly as written
// ---------------------------------------------------------------------------------------------

/**
 * Re-indents JSON text without parsing values: strings, numbers and literals are copied
 * character for character, so 64-bit IDs, `0.00` and escapes survive. Expects valid JSON.
 */
export function prettyJson(text: string, indent = '  '): string {
  let out = '';
  let depth = 0;
  const newline = () => '\n' + indent.repeat(depth);
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === '{' || c === '[') {
      // Keep empty containers on one line.
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j]!)) j++;
      if (text[j] === (c === '{' ? '}' : ']')) {
        out += c + text[j];
        i = j;
      } else {
        depth++;
        out += c + newline();
      }
    } else if (c === '}' || c === ']') {
      depth--;
      out += newline() + c;
    } else if (c === ',') {
      out += ',' + newline();
    } else if (c === ':') {
      out += ': ';
    } else if (!/\s/.test(c)) {
      out += c;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Decoding
// ---------------------------------------------------------------------------------------------

export type JsonObject = Record<string, unknown>;

export type Payload =
  | { kind: 'json'; text: string; pretty: string; json: JsonObject }
  | { kind: 'text'; text: string }
  | { kind: 'binary'; bytes: number };

export type PartName = 'header' | 'payload' | 'signature';

export interface Decoded {
  /** Compact token (no whitespace, prefix or quotes): what gets verified. */
  token: string;
  parts: Record<PartName, string>;
  /** Where each part sits in the original input, as [from, to) offsets (for colouring). */
  ranges: Record<PartName, [number, number]>;
  header: { text: string; pretty: string; json: JsonObject };
  payload: Payload;
  alg: string | null;
  kid: string | null;
  /** Things we cleaned up or noticed, e.g. "Removed the "Bearer " prefix." */
  notes: string[];
}

const PART_LABEL: Record<PartName, string> = {
  header: 'header',
  payload: 'payload',
  signature: 'signature',
};

const utf8 = (bytes: Uint8Array): string | null => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
};

function parseObject(text: string): JsonObject | null {
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as JsonObject) : null;
  } catch {
    return null;
  }
}

/**
 * Decodes a JWT (JWS compact form). Tolerates a "Bearer " prefix, surrounding quotes and line
 * breaks from copying. Returns null for empty input.
 */
export function decodeJwt(input: string): Result<Decoded> | null {
  if (input.length > MAX_INPUT)
    return err('The token is larger than 5 MB. Check that you pasted only the token.');

  const notes: string[] = [];
  let start = 0;
  let end = input.length;
  while (start < end && /\s/.test(input[start]!)) start++;
  while (end > start && /\s/.test(input[end - 1]!)) end--;
  if (start === end) return null;

  const bearer = /^bearer\s+/i.exec(input.slice(start, start + 64));
  if (bearer) {
    start += bearer[0].length;
    notes.push('Removed the “Bearer” prefix.');
  }
  const q = input[start];
  if ((q === '"' || q === "'") && input[end - 1] === q && end - start >= 2) {
    start++;
    end--;
    notes.push('Removed the surrounding quotes.');
  }

  // Drop whitespace (tokens wrapped across lines) but remember where each kept char came from.
  // The common case (no whitespace) skips the per-character copy.
  const raw = input.slice(start, end);
  let token = raw;
  let toInput = (k: number) => start + k;
  if (/\s/.test(raw)) {
    const kept: number[] = [];
    const re = /\S+/g;
    for (let m = re.exec(raw); m; m = re.exec(raw))
      for (let i = 0; i < m[0].length; i++) kept.push(start + m.index + i);
    token = raw.replace(/\s+/g, '');
    toInput = (k) => kept[k]!;
    notes.push('Ignored line breaks and spaces inside the token.');
  }
  if (!token) return null;
  const at = (k: number) => positionAt(input, toInput(Math.min(k, token.length - 1)));

  const segs = token.split('.');
  if (segs.length === 5)
    return err(
      'This is an encrypted token (JWE, 5 parts). Only signed tokens (JWS, 3 parts) can be decoded without the private key.',
    );
  if (segs.length !== 3)
    return err(
      `A JWT has 3 parts separated by dots (header.payload.signature). This one has ${segs.length}. Check that the whole token was copied.`,
    );

  const [h, p, s] = segs as [string, string, string];
  const offsets = { header: 0, payload: h.length + 1, signature: h.length + p.length + 2 };
  const parts = { header: h, payload: p, signature: s };

  for (const name of ['header', 'payload', 'signature'] as const) {
    const text = parts[name];
    const bad = badBase64UrlChar(text);
    if (bad >= 0)
      return err(
        `The ${PART_LABEL[name]} isn’t Base64URL: “${text[bad]}” isn’t allowed. Check that the token was copied in full.`,
        at(offsets[name] + bad),
      );
    if (name !== 'signature' && !text)
      return err(
        `The ${PART_LABEL[name]} is empty. A JWT needs a header and a payload.`,
        at(offsets[name]),
      );
    if (text.replace(/=+$/, '').length % 4 === 1)
      return err(
        `The ${PART_LABEL[name]} has one character too many or too few to be Base64URL. Check that the token was copied in full.`,
        at(offsets[name] + text.length - 1),
      );
  }

  const headerBytes = base64UrlToBytes(h)!;
  const headerText = utf8(headerBytes);
  if (headerText === null)
    return err(
      'The header doesn’t decode to UTF-8 text. Check that the token was copied in full.',
      at(0),
    );
  const headerJson = parseObject(headerText);
  if (!headerJson)
    return err(
      'The header doesn’t decode to a JSON object. Check that the token was copied in full.',
      at(0),
    );

  const payloadBytes = base64UrlToBytes(p)!;
  const payloadText = utf8(payloadBytes);
  let payload: Payload;
  if (payloadText === null) {
    payload = { kind: 'binary', bytes: payloadBytes.length };
    notes.push('The payload is binary data, not JSON claims.');
  } else {
    const json = parseObject(payloadText);
    if (json) payload = { kind: 'json', text: payloadText, pretty: prettyJson(payloadText), json };
    else {
      payload = { kind: 'text', text: payloadText };
      notes.push('The payload isn’t a JSON object, so it’s shown as text.');
    }
  }

  const range = (name: PartName): [number, number] => {
    const from = offsets[name];
    const to = from + parts[name].length;
    if (to === from) return [toInput(from - 1) + 1, toInput(from - 1) + 1];
    return [toInput(from), toInput(to - 1) + 1];
  };

  const alg = typeof headerJson.alg === 'string' ? headerJson.alg : null;
  if (!alg) notes.push('The header has no “alg”, so the signature can’t be checked.');

  return ok({
    token,
    parts,
    ranges: { header: range('header'), payload: range('payload'), signature: range('signature') },
    header: { text: headerText, pretty: prettyJson(headerText), json: headerJson },
    payload,
    alg,
    kid: typeof headerJson.kid === 'string' ? headerJson.kid : null,
    notes,
  });
}

// ---------------------------------------------------------------------------------------------
// Time claims
// ---------------------------------------------------------------------------------------------

export type TimeClaimName = 'iat' | 'nbf' | 'exp';
export type ClaimStatus = 'expired' | 'active' | 'not-yet-valid' | 'future' | null;

export interface TimeClaim {
  name: TimeClaimName;
  label: string;
  /** The value as written in the payload. */
  raw: string;
  /** Milliseconds since 1970, or null when the value can't be read as a date. */
  ms: number | null;
  /** Local date and time, e.g. "4 Dec 2026, 10:00:00". */
  date: string | null;
  /** UTC ISO 8601. */
  iso: string | null;
  relative: string | null;
  status: ClaimStatus;
  problem: string | null;
}

const CLAIM_LABEL: Record<TimeClaimName, string> = {
  iat: 'Issued at',
  nbf: 'Not before',
  exp: 'Expires',
};

const MAX_DATE_MS = 8.64e15;

function readNumericDate(v: unknown): { seconds: number | null; problem: string | null } {
  if (typeof v === 'number' && Number.isFinite(v)) return { seconds: v, problem: null };
  if (typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v))
    return {
      seconds: Number(v),
      problem:
        'Written as a string. The spec wants a number of seconds; many libraries reject this.',
    };
  return {
    seconds: null,
    problem: 'Not a number of seconds since 1970, so it can’t be read as a date.',
  };
}

const rawText = (v: unknown) => (typeof v === 'string' ? JSON.stringify(v) : String(v));

/** `iat`, `nbf` and `exp` from the payload as readable dates, with their status at `now`. */
export function timeClaims(
  payload: JsonObject,
  now: number,
  options: { timeZone?: string; locale?: string } = {},
): TimeClaim[] {
  const fmt = new Intl.DateTimeFormat(options.locale, {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: options.timeZone,
  });
  const out: TimeClaim[] = [];
  for (const name of ['iat', 'nbf', 'exp'] as const) {
    if (!(name in payload)) continue;
    const v = payload[name];
    const { seconds, problem: readProblem } = readNumericDate(v);
    let problem = readProblem;
    let ms = seconds === null ? null : seconds * 1000;
    if (ms !== null && Math.abs(ms) > MAX_DATE_MS) {
      ms = null;
      problem = 'Too large to be a date. It may be in milliseconds instead of seconds.';
    }
    let status: ClaimStatus = null;
    if (ms !== null) {
      if (name === 'exp') status = now >= ms ? 'expired' : 'active';
      else if (name === 'nbf') status = now < ms ? 'not-yet-valid' : 'active';
      else if (ms > now) status = 'future';
    }
    if (ms !== null && seconds !== null && seconds > 1e11 && !problem)
      problem = 'This looks like milliseconds. JWT dates are in seconds.';
    out.push({
      name,
      label: CLAIM_LABEL[name],
      raw: rawText(v),
      ms,
      date: ms === null ? null : fmt.format(ms),
      iso: ms === null ? null : new Date(ms).toISOString(),
      relative: ms === null ? null : relative(ms, now, options.locale),
      status,
      problem,
    });
  }
  return out;
}

export type ValidityState = 'valid' | 'expired' | 'not-yet-valid' | 'no-expiry';

/** Overall time validity of the token at `now`. */
export function validity(claims: TimeClaim[]): ValidityState {
  if (claims.some((c) => c.status === 'expired')) return 'expired';
  if (claims.some((c) => c.status === 'not-yet-valid')) return 'not-yet-valid';
  return claims.some((c) => c.name === 'exp' && c.ms !== null) ? 'valid' : 'no-expiry';
}

// ---------------------------------------------------------------------------------------------
// Algorithms
// ---------------------------------------------------------------------------------------------

type Hash = 'SHA-256' | 'SHA-384' | 'SHA-512';
type Curve = 'P-256' | 'P-384' | 'P-521';

export interface AlgInfo {
  alg: string;
  family: 'HS' | 'RS' | 'PS' | 'ES';
  hash: Hash;
  curve?: Curve;
  /** What kind of key verifies it, e.g. "an EC P-256 public key". */
  needs: string;
}

const BITS: Record<string, { hash: Hash; curve: Curve; bytes: number }> = {
  '256': { hash: 'SHA-256', curve: 'P-256', bytes: 32 },
  '384': { hash: 'SHA-384', curve: 'P-384', bytes: 48 },
  '512': { hash: 'SHA-512', curve: 'P-521', bytes: 64 },
};

const SUPPORTED = 'HS, RS, PS and ES with 256, 384 or 512';

/** What a token's `alg` needs to be verified, or why it can't be. */
export function algInfo(alg: string | null): Result<AlgInfo> {
  if (alg === null)
    return err('The header has no “alg”, so there’s nothing to check the signature against.');
  if (alg.toLowerCase() === 'none')
    return err(
      'This token is unsigned (alg “none”). Anyone could have written it, so don’t trust its claims.',
    );
  const m = /^(HS|RS|PS|ES)(256|384|512)$/.exec(alg);
  if (!m) return err(`DevBench can’t verify ${alg} tokens yet. It supports ${SUPPORTED}.`);
  const family = m[1] as AlgInfo['family'];
  const b = BITS[m[2]!]!;
  const needs =
    family === 'HS'
      ? 'the shared secret'
      : family === 'ES'
        ? `an EC ${b.curve} public key`
        : 'an RSA public key';
  return ok({ alg, family, hash: b.hash, ...(family === 'ES' ? { curve: b.curve } : {}), needs });
}

// ---------------------------------------------------------------------------------------------
// Keys: PEM (SPKI, PKCS#1, certificate) and JWK / JWK sets
// ---------------------------------------------------------------------------------------------

interface Tlv {
  tag: number;
  /** Offset of the tag byte. */
  at: number;
  /** Offset of the content. */
  start: number;
  end: number;
}

function readTlv(b: Uint8Array, i: number): Tlv | null {
  if (i + 2 > b.length) return null;
  const tag = b[i]!;
  let len = b[i + 1]!;
  let start = i + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n === 0 || n > 4 || start + n > b.length) return null;
    len = 0;
    for (let k = 0; k < n; k++) len = len * 256 + b[start + k]!;
    start += n;
  }
  const end = start + len;
  return end > b.length ? null : { tag, at: i, start, end };
}

function children(b: Uint8Array, parent: Tlv): Tlv[] | null {
  const out: Tlv[] = [];
  for (let i = parent.start; i < parent.end;) {
    const t = readTlv(b, i);
    if (!t) return null;
    out.push(t);
    i = t.end;
  }
  return out;
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

const OID = {
  rsa: '2a864886f70d010101',
  ec: '2a8648ce3d0201',
  'P-256': '2a8648ce3d030107',
  'P-384': '2b81040022',
  'P-521': '2b81040023',
  ed25519: '2b6570',
} as const;

export type KeyType = { kty: 'RSA' } | { kty: 'EC'; curve: Curve } | { kty: 'other'; name: string };

/** Reads the key type from SPKI DER. */
function spkiKeyType(der: Uint8Array): KeyType | null {
  const top = readTlv(der, 0);
  const algSeq = top && children(der, top)?.[0];
  const parts = algSeq && children(der, algSeq);
  if (!parts?.[0] || parts[0].tag !== 0x06) return null;
  const oid = hex(der.subarray(parts[0].start, parts[0].end));
  if (oid === OID.rsa) return { kty: 'RSA' };
  if (oid === OID.ec) {
    const p = parts[1];
    const curveOid = p && p.tag === 0x06 ? hex(der.subarray(p.start, p.end)) : '';
    const curve = (['P-256', 'P-384', 'P-521'] as const).find((c) => OID[c] === curveOid);
    return curve
      ? { kty: 'EC', curve }
      : { kty: 'other', name: 'an EC key on an unsupported curve' };
  }
  if (oid === OID.ed25519) return { kty: 'other', name: 'an Ed25519 key' };
  return { kty: 'other', name: 'a key type DevBench doesn’t support' };
}

function derLength(n: number): number[] {
  if (n < 0x80) return [n];
  const bytes: number[] = [];
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n = Math.floor(n / 256);
  }
  return [0x80 | bytes.length, ...bytes];
}

function der(tag: number, content: Uint8Array | number[]): Uint8Array {
  const c = content instanceof Uint8Array ? Array.from(content) : content;
  return Uint8Array.from([tag, ...derLength(c.length), ...c]);
}

/** PKCS#1 RSAPublicKey → SPKI, so WebCrypto can import it. */
function pkcs1ToSpki(pkcs1: Uint8Array): Uint8Array {
  const algId = der(0x30, [
    0x06,
    0x09,
    ...Array.from(OID.rsa.match(/../g)!, (h) => parseInt(h, 16)),
    0x05,
    0x00,
  ]);
  const bitString = der(0x03, [0x00, ...Array.from(pkcs1)]);
  return der(0x30, [...Array.from(algId), ...Array.from(bitString)]);
}

/** X.509 certificate DER → its SubjectPublicKeyInfo DER. */
function certToSpki(cert: Uint8Array): Uint8Array | null {
  const top = readTlv(cert, 0);
  const tbs = top && children(cert, top)?.[0];
  const fields = tbs && children(cert, tbs);
  if (!fields) return null;
  // [0] version is optional; then serial, signature, issuer, validity, subject, subjectPublicKeyInfo.
  const spki = fields[(fields[0]?.tag === 0xa0 ? 1 : 0) + 5];
  return spki && spki.tag === 0x30 ? cert.slice(spki.at, spki.end) : null;
}

export interface PublicKey {
  /** "PEM public key", "certificate", "JWK", "JWK set (kid “abc”)". */
  source: string;
  type: KeyType;
  format: 'spki' | 'jwk';
  spki?: Uint8Array;
  jwk?: JsonWebKey;
}

const PRIVATE_KEY_ERROR =
  'That’s a private key. Checking a signature only needs the public key: paste the PUBLIC KEY block, the certificate or a public JWK.';

function parsePem(text: string): Result<PublicKey> {
  const m = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(text);
  if (!m)
    return err(
      'The PEM block isn’t complete. Copy everything from -----BEGIN to the matching -----END line.',
    );
  const label = m[1]!;
  if (/PRIVATE KEY/.test(label)) return err(PRIVATE_KEY_ERROR);
  const body = m[2]!.replace(/\s+/g, '');
  const bytes = /^[A-Za-z0-9+/]*={0,2}$/.test(body) ? base64UrlToBytes(body) : null;
  if (!bytes || !bytes.length)
    return err('The PEM block isn’t valid Base64. Check that it was copied in full.');

  let spki: Uint8Array | null;
  let source: string;
  if (label === 'PUBLIC KEY') {
    spki = bytes;
    source = 'PEM public key';
  } else if (label === 'RSA PUBLIC KEY') {
    spki = pkcs1ToSpki(bytes);
    source = 'PEM RSA public key';
  } else if (label === 'CERTIFICATE') {
    spki = certToSpki(bytes);
    source = 'certificate';
    if (!spki)
      return err('The certificate couldn’t be read. Check that the whole PEM block was copied.');
  } else {
    return err(
      `DevBench can’t read a “${label}” block. Paste a PUBLIC KEY, RSA PUBLIC KEY or CERTIFICATE block, or a JWK.`,
    );
  }
  const type = spkiKeyType(spki);
  if (!type)
    return err('The public key couldn’t be read. Check that the whole PEM block was copied.');
  return ok({ source, type, format: 'spki', spki });
}

function jwkType(jwk: JsonObject): KeyType {
  if (jwk.kty === 'RSA') return { kty: 'RSA' };
  if (jwk.kty === 'EC' && (jwk.crv === 'P-256' || jwk.crv === 'P-384' || jwk.crv === 'P-521'))
    return { kty: 'EC', curve: jwk.crv };
  if (jwk.kty === 'EC') return { kty: 'other', name: `an EC key on curve ${String(jwk.crv)}` };
  if (jwk.kty === 'OKP') return { kty: 'other', name: `an ${String(jwk.crv ?? 'OKP')} key` };
  if (jwk.kty === 'oct') return { kty: 'other', name: 'a symmetric (oct) key' };
  return { kty: 'other', name: `a key of type ${String(jwk.kty)}` };
}

/** Only the public members: a stray `alg`, `use`, `key_ops` or private `d` makes WebCrypto refuse. */
function publicJwk(jwk: JsonObject): JsonWebKey {
  const s = (k: string) => (typeof jwk[k] === 'string' ? (jwk[k] as string) : undefined);
  return jwk.kty === 'RSA'
    ? { kty: 'RSA', n: s('n'), e: s('e'), ext: true }
    : { kty: 'EC', crv: s('crv'), x: s('x'), y: s('y'), ext: true };
}

const fits = (type: KeyType, info: AlgInfo) =>
  (type.kty === 'RSA' && (info.family === 'RS' || info.family === 'PS')) ||
  (type.kty === 'EC' && info.family === 'ES' && type.curve === info.curve);

function describeKey(type: KeyType): string {
  return type.kty === 'RSA'
    ? 'an RSA key'
    : type.kty === 'EC'
      ? `an EC ${type.curve} key`
      : type.name;
}

function parseJwk(text: string, info: AlgInfo, kid: string | null): Result<PublicKey> {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return err(
      'The key looks like JSON but isn’t valid. Paste a JWK or a JWK set ({"keys": [...]}).',
    );
  }
  if (!v || typeof v !== 'object' || Array.isArray(v))
    return err('Paste a JWK (a JSON object with "kty") or a JWK set ({"keys": [...]}).');
  const obj = v as JsonObject;

  if (Array.isArray(obj.keys)) {
    const keys = obj.keys.filter(
      (k): k is JsonObject => !!k && typeof k === 'object' && !Array.isArray(k),
    );
    if (!keys.length) return err('The JWK set has no keys.');
    let pick: JsonObject | undefined;
    if (kid !== null) {
      pick = keys.find((k) => k.kid === kid);
      if (!pick)
        return err(
          `None of the ${keys.length} keys in this set has the token’s kid “${kid}”. Check that it’s the issuer’s current key set.`,
        );
    } else {
      const usable = keys.filter((k) => fits(jwkType(k), info));
      if (usable.length !== 1)
        return err(
          usable.length
            ? `The token has no “kid” and ${usable.length} keys in this set could fit. Paste just the one key.`
            : `No key in this set fits ${info.alg}, which needs ${info.needs}.`,
        );
      pick = usable[0];
    }
    const type = jwkType(pick!);
    const label = typeof pick!.kid === 'string' ? `JWK set (kid “${pick!.kid}”)` : 'JWK set';
    return ok({ source: label, type, format: 'jwk', jwk: publicJwk(pick!) });
  }

  if (typeof obj.kty !== 'string') return err('The JWK has no "kty". Paste a JWK or a JWK set.');
  if (
    obj.kty === 'RSA' &&
    obj.d === undefined &&
    (typeof obj.n !== 'string' || typeof obj.e !== 'string')
  )
    return err('The RSA JWK needs "n" and "e".');
  // A private JWK also holds the public members; only those are used.
  return ok({
    source: obj.d !== undefined ? 'JWK (public part of a private key)' : 'JWK',
    type: jwkType(obj),
    format: 'jwk',
    jwk: publicJwk(obj),
  });
}

/** Reads a public key from PEM (public key, RSA public key, certificate) or JWK / JWK set text. */
export function parsePublicKey(text: string, info: AlgInfo, kid: string | null): Result<PublicKey> {
  const t = text.trim();
  if (t.startsWith('{')) return parseJwk(t, info, kid);
  if (t.includes('-----BEGIN')) return parsePem(t);
  return err('Paste a PEM public key (-----BEGIN PUBLIC KEY-----), a certificate, or a JWK.');
}

/** True when a secret looks like a public key (possible alg-confusion: an HS token checked with a public key). */
export const looksLikePublicKey = (secret: string) =>
  /-----BEGIN [A-Z ]*(PUBLIC KEY|CERTIFICATE)-----/.test(secret) ||
  /^\s*\{[\s\S]*"kty"/.test(secret);

// ---------------------------------------------------------------------------------------------
// Verification (WebCrypto)
// ---------------------------------------------------------------------------------------------

export type KeyInput =
  | { kind: 'secret'; secret: string; encoding: 'utf8' | 'base64' }
  | { kind: 'public'; text: string };

export interface Verification {
  valid: boolean;
  /** Where the key came from, e.g. "certificate" or "JWK set (kid “abc”)". */
  keySource: string;
  /** A caution that doesn't stop verification (e.g. possible algorithm confusion, short secret). */
  warning: string | null;
}

type VerifyTarget = Pick<Decoded, 'parts' | 'alg' | 'kid'>;

const ascii = (s: string) => new TextEncoder().encode(s);
const buf = (b: Uint8Array): ArrayBuffer => b.slice().buffer;

/**
 * Checks the token's signature locally with WebCrypto. `subtle` is passed in so logic stays pure
 * and testable. Errors (wrong key type, unsupported algorithm on this engine) come back as messages.
 */
export async function verifyJwt(
  target: VerifyTarget,
  key: KeyInput,
  subtle: SubtleCrypto | undefined,
): Promise<Result<Verification>> {
  const infoR = algInfo(target.alg);
  if (!infoR.ok) return infoR;
  const info = infoR.value;
  if (!subtle) return err('Signature checking isn’t available here (WebCrypto is missing).');
  if (!target.parts.signature)
    return err('The token has no signature (the part after the last dot is empty).');
  const sig = base64UrlToBytes(target.parts.signature);
  if (!sig) return err('The signature isn’t valid Base64URL.');
  const data = ascii(`${target.parts.header}.${target.parts.payload}`);
  const sigBytes = BITS[info.alg.slice(2)]!.bytes;

  try {
    if (info.family === 'HS') {
      if (key.kind !== 'secret') return err('HS tokens are checked with a shared secret.');
      if (!key.secret) return err('Enter the secret to check the signature.');
      let secret: Uint8Array;
      if (key.encoding === 'base64') {
        const s = key.secret.trim();
        const decoded = /^[A-Za-z0-9+/_-]*={0,2}$/.test(s) ? base64UrlToBytes(s) : null;
        if (!decoded || !decoded.length)
          return err(
            'The secret isn’t valid Base64. Switch the encoding to UTF-8 if it’s plain text.',
          );
        secret = decoded;
      } else secret = ascii(key.secret);
      const k = await subtle.importKey(
        'raw',
        buf(secret),
        { name: 'HMAC', hash: info.hash },
        false,
        ['verify'],
      );
      const valid = await subtle.verify('HMAC', k, buf(sig), buf(data));
      // The confusion warning matters either way; a short secret only once it's known to be right.
      const warning = looksLikePublicKey(key.secret)
        ? `This looks like a public key, but ${info.alg} uses a shared secret. If an issuer signs with RSA or EC, a token claiming ${info.alg} may be an algorithm-confusion attack.`
        : valid && secret.length < sigBytes
          ? `The secret is ${secret.length} bytes. ${info.alg} should use at least ${sigBytes}.`
          : null;
      return ok({ valid, keySource: 'secret', warning });
    }

    if (key.kind !== 'public') return err(`${info.alg} tokens are checked with ${info.needs}.`);
    if (!key.text.trim()) return err(`Paste ${info.needs} (PEM or JWK) to check the signature.`);
    const pkR = parsePublicKey(key.text, info, target.kid);
    if (!pkR.ok) return pkR;
    const pk = pkR.value;
    if (!fits(pk.type, info))
      return err(`This is ${describeKey(pk.type)}, but ${info.alg} needs ${info.needs}.`);

    const importAlg =
      info.family === 'RS'
        ? { name: 'RSASSA-PKCS1-v1_5', hash: info.hash }
        : info.family === 'PS'
          ? { name: 'RSA-PSS', hash: info.hash }
          : { name: 'ECDSA', namedCurve: info.curve! };
    const k =
      pk.format === 'spki'
        ? await subtle.importKey('spki', buf(pk.spki!), importAlg, false, ['verify'])
        : await subtle.importKey('jwk', pk.jwk!, importAlg, false, ['verify']);

    if (info.family === 'ES') {
      const expected = info.curve === 'P-521' ? 132 : info.curve === 'P-384' ? 96 : 64;
      if (sig.length !== expected)
        return err(
          `An ${info.alg} signature is ${expected} bytes; this one is ${sig.length}. It may be DER-encoded instead of the raw r‖s form JWTs use.`,
        );
    }
    const verifyAlg =
      info.family === 'RS'
        ? { name: 'RSASSA-PKCS1-v1_5' }
        : info.family === 'PS'
          ? { name: 'RSA-PSS', saltLength: sigBytes }
          : { name: 'ECDSA', hash: info.hash };
    const valid = await subtle.verify(verifyAlg, k, buf(sig), buf(data));
    return ok({ valid, keySource: pk.source, warning: null });
  } catch (e) {
    const name = e instanceof Error ? e.name : '';
    if (name === 'NotSupportedError')
      return err(`This Mac’s WebKit can’t check ${info.alg} signatures.`);
    return err(
      `The key couldn’t be used for ${info.alg}. Check that it’s ${info.needs} and was copied in full.`,
    );
  }
}
