import { describe, expect, it } from 'vitest';
import {
  algInfo,
  decodeJwt,
  looksLikePublicKey,
  prettyJson,
  timeClaims,
  validity,
  verifyJwt,
  type Decoded,
  type KeyInput,
} from './logic';
import {
  EC_SPKI_PEM,
  ES256_TOKEN,
  RS256_TOKEN,
  RSA_CERT_PEM,
  RSA_PKCS1_PEM,
  RSA_SPKI_PEM,
} from './testVectors';

const subtle = globalThis.crypto.subtle;
function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192)
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin);
}
const b64u = (b: Uint8Array | string) =>
  toBase64(typeof b === 'string' ? new TextEncoder().encode(b) : b)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

// Verified with Node's own HMAC: signed with "devbench-demo-secret".
const HS256_SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDEiLCJuYW1lIjoiQXZhIENoZW4iLCJyb2xlIjoiYWRtaW4iLCJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmRldiIsImlhdCI6MTc2NDU2MDAwMCwibmJmIjoxNzY0NTYwMDAwLCJleHAiOjE3NjQ1NjM2MDB9.uhqLySdk-EX0iLp07eLzQLx0uy4ZV46NiHP99xCB2g0';

function decoded(input: string): Decoded {
  const r = decodeJwt(input);
  if (!r?.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r.value;
}
function errorOf(input: string) {
  const r = decodeJwt(input);
  if (!r || r.ok) throw new Error(`expected error, got ${JSON.stringify(r)}`);
  return r;
}

const secret = (s: string, encoding: 'utf8' | 'base64' = 'utf8'): KeyInput => ({
  kind: 'secret',
  secret: s,
  encoding,
});
const pub = (text: string): KeyInput => ({ kind: 'public', text });

async function verify(token: string, key: KeyInput) {
  return verifyJwt(decoded(token), key, subtle);
}

/** Builds and signs a token with WebCrypto, for round-trip tests of every algorithm. */
async function signed(
  alg: string,
  payload: string,
  key: CryptoKey,
  signAlg: AlgorithmIdentifier | RsaPssParams | EcdsaParams,
  header: Record<string, unknown> = {},
) {
  const input = `${b64u(JSON.stringify({ alg, typ: 'JWT', ...header }))}.${b64u(payload)}`;
  const sig = new Uint8Array(await subtle.sign(signAlg, key, new TextEncoder().encode(input)));
  return `${input}.${b64u(sig)}`;
}

function toPem(label: string, der: ArrayBuffer) {
  const body = toBase64(new Uint8Array(der)).replace(/.{64}/g, '$&\n');
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----`;
}

describe('prettyJson', () => {
  it('re-indents without touching values', () => {
    expect(prettyJson('{"id":12345678901234567890,"p":0.00,"s":"a\\"b,c:{"}')).toBe(
      '{\n  "id": 12345678901234567890,\n  "p": 0.00,\n  "s": "a\\"b,c:{"\n}',
    );
  });

  it('keeps empty containers compact and nests arrays', () => {
    expect(prettyJson('{"a":[],"b":{ },"c":[1,{"d":null}]}')).toBe(
      '{\n  "a": [],\n  "b": {},\n  "c": [\n    1,\n    {\n      "d": null\n    }\n  ]\n}',
    );
  });
});

describe('decodeJwt', () => {
  it('decodes the header and payload, keeping 64-bit numbers exact', () => {
    const d = decoded(RS256_TOKEN);
    expect(d.alg).toBe('RS256');
    expect(d.header.pretty).toBe('{\n  "alg": "RS256",\n  "typ": "JWT"\n}');
    expect(d.payload.kind).toBe('json');
    if (d.payload.kind === 'json') expect(d.payload.pretty).toContain('"id": 12345678901234567890');
    expect(d.notes).toEqual([]);
  });

  it('returns null for empty or blank input', () => {
    expect(decodeJwt('')).toBeNull();
    expect(decodeJwt('  \n ')).toBeNull();
  });

  it('gives part ranges in the original input', () => {
    const d = decoded(HS256_SAMPLE);
    const [h, p, s] = HS256_SAMPLE.split('.') as [string, string, string];
    expect(d.ranges.header).toEqual([0, h.length]);
    expect(d.ranges.payload).toEqual([h.length + 1, h.length + 1 + p.length]);
    expect(d.ranges.signature).toEqual([HS256_SAMPLE.length - s.length, HS256_SAMPLE.length]);
  });

  it('strips a Bearer prefix, quotes and line breaks, and says so', () => {
    const wrapped = `Bearer "${HS256_SAMPLE.slice(0, 40)}\n  ${HS256_SAMPLE.slice(40)}"`;
    const d = decoded(wrapped);
    expect(d.token).toBe(HS256_SAMPLE);
    expect(d.notes).toHaveLength(3);
    // Ranges still point into the original text.
    expect(wrapped.slice(...d.ranges.signature)).toBe(HS256_SAMPLE.split('.')[2]);
  });

  it('accepts an empty signature (unsigned token)', () => {
    const t = `${b64u('{"alg":"none"}')}.${b64u('{"sub":"1"}')}.`;
    const d = decoded(t);
    expect(d.parts.signature).toBe('');
    expect(d.ranges.signature[0]).toBe(d.ranges.signature[1]);
  });

  it('explains a wrong number of parts and encrypted tokens', () => {
    expect(errorOf('abc.def').error).toMatch(/3 parts.*This one has 2/);
    expect(errorOf('a.b.c.d.e').error).toMatch(/encrypted token \(JWE/);
  });

  it('points at the first character that isn’t Base64URL', () => {
    const t = HS256_SAMPLE.replace('.eyJzdWIi', '.ey+zdWIi');
    const e = errorOf(`\n${t}`);
    expect(e.error).toMatch(/payload isn’t Base64URL: “\+”/);
    expect(e.line).toBe(2);
    expect(e.column).toBe(HS256_SAMPLE.indexOf('.') + 4);
  });

  it('rejects a header that isn’t a JSON object', () => {
    expect(errorOf(`${b64u('[1]')}.${b64u('{}')}.xx`).error).toMatch(
      /header doesn’t decode to a JSON object/,
    );
    expect(errorOf(`${b64u('{"alg":')}.${b64u('{}')}.xx`).error).toMatch(/JSON object/);
    expect(errorOf(`.${b64u('{}')}.xx`).error).toMatch(/header is empty/);
    expect(errorOf('eyJhbGciOiJIUzI1NiJ9a.e30.x').error).toMatch(/one character too many/);
  });

  it('shows a non-JSON payload as text, and binary as a byte count', () => {
    const text = decoded(`${b64u('{"alg":"HS256"}')}.${b64u('hello')}.xx`);
    expect(text.payload).toEqual({ kind: 'text', text: 'hello' });
    const bin = decoded(`${b64u('{"alg":"HS256"}')}.${b64u(new Uint8Array([0xff, 0xfe]))}.xx`);
    expect(bin.payload).toEqual({ kind: 'binary', bytes: 2 });
  });

  it('decodes a large token quickly', () => {
    const big = `${b64u('{"alg":"HS256"}')}.${b64u(JSON.stringify({ data: 'x'.repeat(3_000_000) }))}.sig`;
    const t0 = performance.now();
    expect(decodeJwt(big)?.ok).toBe(true);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});

describe('timeClaims and validity', () => {
  const exp = 1_796_295_600; // 2026-12-03T11:00:00Z
  const payload = { iat: exp - 3600, nbf: exp - 3600, exp };

  it('formats dates and flags an active token', () => {
    const now = (exp - 60) * 1000;
    const c = timeClaims(payload, now, { timeZone: 'UTC', locale: 'en-GB' });
    expect(c.map((x) => x.name)).toEqual(['iat', 'nbf', 'exp']);
    expect(c[2]).toMatchObject({
      raw: String(exp),
      iso: '2026-12-03T11:00:00.000Z',
      date: '3 Dec 2026, 11:00:00',
      relative: 'in 1 minute',
      status: 'active',
      problem: null,
    });
    expect(validity(c)).toBe('valid');
  });

  it('is expired exactly at exp and not yet valid just before nbf', () => {
    expect(validity(timeClaims(payload, exp * 1000))).toBe('expired');
    expect(validity(timeClaims(payload, exp * 1000 - 1))).toBe('valid');
    expect(validity(timeClaims(payload, (exp - 3600) * 1000 - 1))).toBe('not-yet-valid');
    expect(validity(timeClaims(payload, (exp - 3600) * 1000))).toBe('valid');
  });

  it('flags iat in the future and a missing exp', () => {
    const c = timeClaims({ iat: exp }, (exp - 10) * 1000);
    expect(c[0]!.status).toBe('future');
    expect(validity(c)).toBe('no-expiry');
    expect(timeClaims({ sub: 'x' }, 0)).toEqual([]);
  });

  it('explains values that aren’t usable dates', () => {
    const [bad, str, ms, huge] = [
      timeClaims({ exp: 'soon' }, 0)[0]!,
      timeClaims({ exp: '1796295600' }, 0)[0]!,
      timeClaims({ exp: exp * 1000 }, 0)[0]!,
      timeClaims({ exp: 1e300 }, 0)[0]!,
    ];
    expect(bad).toMatchObject({ ms: null, raw: '"soon"', status: null });
    expect(bad.problem).toMatch(/Not a number/);
    expect(str.ms).toBe(exp * 1000);
    expect(str.problem).toMatch(/string/);
    expect(ms.problem).toMatch(/milliseconds/);
    expect(huge).toMatchObject({ ms: null });
    expect(huge.problem).toMatch(/Too large/);
  });
});

describe('algInfo', () => {
  it('maps algorithms to hashes and curves', () => {
    expect(algInfo('ES512')).toMatchObject({
      ok: true,
      value: { hash: 'SHA-512', curve: 'P-521' },
    });
    expect(algInfo('PS384')).toMatchObject({ ok: true, value: { family: 'PS', hash: 'SHA-384' } });
  });
  it('explains unsigned and unsupported algorithms', () => {
    expect(algInfo('none')).toMatchObject({ ok: false, error: expect.stringMatching(/unsigned/) });
    expect(algInfo('EdDSA')).toMatchObject({
      ok: false,
      error: expect.stringMatching(/can’t verify EdDSA/),
    });
    expect(algInfo(null).ok).toBe(false);
  });
});

describe('verifyJwt: HMAC', () => {
  it('verifies the sample with its secret and rejects a wrong one', async () => {
    expect(await verify(HS256_SAMPLE, secret('devbench-demo-secret'))).toMatchObject({
      ok: true,
      value: { valid: true, warning: 'The secret is 20 bytes. HS256 should use at least 32.' },
    });
    expect(await verify(HS256_SAMPLE, secret('wrong'))).toMatchObject({
      ok: true,
      value: { valid: false },
    });
  });

  it('detects a tampered payload', async () => {
    const [h, , s] = HS256_SAMPLE.split('.');
    const t = `${h}.${b64u('{"sub":"101","role":"admin","exp":9999999999}')}.${s}`;
    expect(await verify(t, secret('devbench-demo-secret'))).toMatchObject({
      value: { valid: false },
    });
  });

  for (const bits of [256, 384, 512]) {
    it(`round-trips HS${bits}, including a Base64 secret`, async () => {
      const raw = crypto.getRandomValues(new Uint8Array(bits / 8));
      const key = await subtle.importKey('raw', raw, { name: 'HMAC', hash: `SHA-${bits}` }, false, [
        'sign',
      ]);
      const t = await signed(`HS${bits}`, '{"sub":"1"}', key, 'HMAC');
      const b64 = toBase64(raw);
      expect(await verify(t, secret(b64, 'base64'))).toMatchObject({
        value: { valid: true, warning: null },
      });
    });
  }

  it('asks for a secret, rejects bad Base64 and warns about public keys', async () => {
    expect(await verify(HS256_SAMPLE, secret(''))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Enter the secret/),
    });
    expect(await verify(HS256_SAMPLE, secret('not base64!', 'base64'))).toMatchObject({
      ok: false,
    });
    const r = await verify(HS256_SAMPLE, secret(RSA_SPKI_PEM));
    expect(r).toMatchObject({
      ok: true,
      value: { valid: false, warning: expect.stringMatching(/algorithm-confusion/) },
    });
    expect(looksLikePublicKey('{"kty":"RSA"}')).toBe(true);
    expect(looksLikePublicKey('hunter2')).toBe(false);
  });
});

describe('verifyJwt: OpenSSL-signed vectors', () => {
  it('verifies RS256 with an SPKI PEM, a PKCS#1 PEM and a certificate', async () => {
    for (const [pem, source] of [
      [RSA_SPKI_PEM, 'PEM public key'],
      [RSA_PKCS1_PEM, 'PEM RSA public key'],
      [RSA_CERT_PEM, 'certificate'],
    ] as const) {
      expect(await verify(RS256_TOKEN, pub(pem))).toMatchObject({
        ok: true,
        value: { valid: true, keySource: source },
      });
    }
  });

  it('verifies ES256 with an EC PEM', async () => {
    expect(await verify(ES256_TOKEN, pub(EC_SPKI_PEM))).toMatchObject({
      ok: true,
      value: { valid: true },
    });
  });

  it('says when the key type doesn’t fit the algorithm', async () => {
    expect(await verify(RS256_TOKEN, pub(EC_SPKI_PEM))).toMatchObject({
      ok: false,
      error: 'This is an EC P-256 key, but RS256 needs an RSA public key.',
    });
    expect(await verify(ES256_TOKEN, pub(RSA_CERT_PEM))).toMatchObject({ ok: false });
  });

  it('rejects private keys, broken PEM and unknown text', async () => {
    const priv = '-----BEGIN PRIVATE KEY-----\nMIIB\n-----END PRIVATE KEY-----';
    expect(await verify(RS256_TOKEN, pub(priv))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/private key/),
    });
    expect(await verify(RS256_TOKEN, pub(RSA_SPKI_PEM.slice(0, 80)))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/isn’t complete/),
    });
    expect(await verify(RS256_TOKEN, pub('hello'))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Paste a PEM/),
    });
    expect(await verify(RS256_TOKEN, pub(''))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Paste an RSA public key/),
    });
  });

  it('rejects a DER-length ECDSA signature with a hint', async () => {
    const [h, p] = ES256_TOKEN.split('.');
    const t = `${h}.${p}.${b64u(new Uint8Array(70))}`;
    expect(await verify(t, pub(EC_SPKI_PEM))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/DER-encoded/),
    });
  });
});

describe('verifyJwt: every RS / PS / ES algorithm, PEM and JWK', () => {
  const cases = [
    ...[256, 384, 512].map((b) => ({
      alg: `RS${b}`,
      gen: {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: `SHA-${b}`,
      },
      sign: { name: 'RSASSA-PKCS1-v1_5' } as AlgorithmIdentifier,
    })),
    ...[256, 384, 512].map((b) => ({
      alg: `PS${b}`,
      gen: {
        name: 'RSA-PSS',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: `SHA-${b}`,
      },
      sign: { name: 'RSA-PSS', saltLength: b / 8 } as RsaPssParams,
    })),
    ...(
      [
        [256, 'P-256'],
        [384, 'P-384'],
        [512, 'P-521'],
      ] as const
    ).map(([b, curve]) => ({
      alg: `ES${b}`,
      gen: { name: 'ECDSA', namedCurve: curve },
      sign: { name: 'ECDSA', hash: `SHA-${b}` } as EcdsaParams,
    })),
  ];

  for (const c of cases) {
    it(`${c.alg}: valid with PEM and JWK set (by kid), invalid with another key`, async () => {
      const pair = (await subtle.generateKey(c.gen, true, ['sign', 'verify'])) as CryptoKeyPair;
      const other = (await subtle.generateKey(c.gen, true, ['sign', 'verify'])) as CryptoKeyPair;
      const t = await signed(c.alg, '{"sub":"1","id":9007199254740993}', pair.privateKey, c.sign, {
        kid: 'k2',
      });

      const pem = toPem('PUBLIC KEY', await subtle.exportKey('spki', pair.publicKey));
      expect(await verify(t, pub(pem))).toMatchObject({ ok: true, value: { valid: true } });

      // A JWK with alg/use/key_ops and a private "d" still works: only public members are used.
      const jwk = {
        ...(await subtle.exportKey('jwk', pair.privateKey)),
        kid: 'k2',
        use: 'sig',
        alg: 'XX',
      };
      const otherJwk = { ...(await subtle.exportKey('jwk', other.publicKey)), kid: 'k1' };
      const set = JSON.stringify({ keys: [otherJwk, jwk] });
      expect(await verify(t, pub(set))).toMatchObject({
        ok: true,
        value: { valid: true, keySource: 'JWK set (kid “k2”)' },
      });

      const otherPem = toPem('PUBLIC KEY', await subtle.exportKey('spki', other.publicKey));
      expect(await verify(t, pub(otherPem))).toMatchObject({ ok: true, value: { valid: false } });
    });
  }

  it('explains JWK set problems', async () => {
    const pair = (await subtle.generateKey(cases[6]!.gen, true, [
      'sign',
      'verify',
    ])) as CryptoKeyPair;
    const jwk = await subtle.exportKey('jwk', pair.publicKey);
    const withKid = await signed('ES256', '{}', pair.privateKey, cases[6]!.sign, { kid: 'nope' });
    const noKid = await signed('ES256', '{}', pair.privateKey, cases[6]!.sign);
    expect(
      await verify(withKid, pub(JSON.stringify({ keys: [{ ...jwk, kid: 'a' }] }))),
    ).toMatchObject({
      ok: false,
      error: expect.stringMatching(/kid “nope”/),
    });
    expect(await verify(noKid, pub(JSON.stringify({ keys: [jwk] })))).toMatchObject({
      ok: true,
      value: { valid: true },
    });
    expect(await verify(noKid, pub(JSON.stringify({ keys: [jwk, jwk] })))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/2 keys in this set could fit/),
    });
    expect(await verify(noKid, pub('{"keys": []}'))).toMatchObject({
      ok: false,
      error: 'The JWK set has no keys.',
    });
    expect(await verify(noKid, pub('{"kty": '))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/isn’t valid/),
    });
  });
});

describe('verifyJwt: tokens that can’t be checked', () => {
  it('explains unsigned, empty-signature and unsupported tokens', async () => {
    const none = `${b64u('{"alg":"none"}')}.${b64u('{}')}.`;
    expect(await verify(none, secret('x'))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/unsigned/),
    });
    const empty = `${b64u('{"alg":"HS256"}')}.${b64u('{}')}.`;
    expect(await verify(empty, secret('x'))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/no signature/),
    });
    const ed = `${b64u('{"alg":"EdDSA"}')}.${b64u('{}')}.abc`;
    expect(await verify(ed, pub(EC_SPKI_PEM))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/EdDSA/),
    });
  });

  it('reports a missing WebCrypto instead of throwing', async () => {
    expect(await verifyJwt(decoded(HS256_SAMPLE), secret('x'), undefined)).toMatchObject({
      ok: false,
    });
  });
});
