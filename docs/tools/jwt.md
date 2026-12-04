# Tool spec: JWT

- **id:** `jwt`
- **Category:** security
- **Icon:** `KeyRound` (from `lucide-react`)
- **Keywords (⌘K):** jwt, json web token, token, decode, verify, signature, jws, bearer, claims, hs256, rs256, es256, jwk, pem
- **Target release:** v0.1

## Purpose and users

Read what's inside a JSON Web Token from a log, header or bug report, see whether it has expired, and check its signature with the secret or public key, all without pasting the token into a website.

## Inputs

- **Encoded token** (CodeMirror). A `Bearer ` prefix, surrounding quotes, and line breaks or spaces from copying are removed, with a note saying so.
- **Verify signature** (shown once a token decodes). Which field appears depends on the header's `alg`:
  - **HS256/384/512:** a secret field (masked, with a show/hide button) and a **UTF-8 | Base64** switch for how the secret is written.
  - **RS / PS / ES 256/384/512:** a key box that auto-detects:
    - a PEM `PUBLIC KEY` (SPKI), `RSA PUBLIC KEY` (PKCS#1) or `CERTIFICATE`;
    - a JWK;
    - a JWK set (`{"keys": [...]}`). The key is picked by the token's `kid`, or the only key that fits when the token has no `kid`.

## Outputs

- **Colour-coded token:** the header is blue, the payload violet and the signature teal (`--jwt-*` tokens in `src/styles.css`, also listed in `design-system/MASTER.md`).
- **Header** and **Payload:** pretty-printed JSON. Re-indenting never parses values, so 64-bit IDs, `0.00` and escapes stay exact. A payload that isn't a JSON object is shown as text; a binary payload is shown as its byte count.
- **Dates:** `iat`, `nbf` and `exp`, each with:
  - its local date and time;
  - a relative badge: "Expired 3 hours ago", "Valid in 2 hours", "In the future", or "in 4 years";
  - a warning if the value is a string, in milliseconds, or not a number at all.
- **Signature:** the Base64URL text.
- **Verification result:**
  - "Signature verified" or "Signature doesn't match", plus which key was used (e.g. "Checked with the JWK set (kid "k2")").
  - Otherwise, an error that says what to do.
- Copy buttons on the header, the payload, the signature and every date.
- **Status bar:** time validity (Not expired / Expired / Not valid yet / No expiry), signature state, and "Decoded locally".

## Options

- **Secret encoding** (UTF-8 / Base64): persisted.
- **Hide token** (persisted). The button in the Encoded token header collapses the left pane, so the decoded panes get the full width. **Show token** in the Header pane brings it back. The pane can only be hidden while a token decodes, so the paste field is never hidden.
- **Token:** persisted when it's 256 KB or smaller.
- **Secret and public key:** **never persisted.** They're held in React state only and are gone on relaunch.

## Views / layout

- No header actions. The token decodes as you type.
- Split pane:
  - **Left:** the token, then the Verify signature section. The "Never leaves this Mac" notice sits under the key field, where the secret is typed.
  - **Right:** Header, Payload, Dates, Signature.
- Find targets (⌘F): the token, the header, the payload, the dates grid and the signature. The key box isn't a find target.

## Edge cases and invalid input

| Input | Expected |
|---|---|
| Empty | Empty state ("Paste a JWT on the left to decode it."), no error. There is no built-in sample token: secret scanners flag JWT-shaped literals |
| 2 parts | "A JWT has 3 parts separated by dots (header.payload.signature). This one has 2. …" |
| 5 parts | "This is an encrypted token (JWE, 5 parts). Only signed tokens (JWS, 3 parts) can be decoded without the private key." |
| Bad character | "The payload isn't Base64URL: "!" isn't allowed. …" with the line and column marked in the editor |
| Header isn't a JSON object | "The header doesn't decode to a JSON object. …" |
| `alg: none` / empty signature | "This token is unsigned (alg "none"). Anyone could have written it, so don't trust its claims." / "The token has no signature …" |
| `EdDSA` or unknown alg | "DevBench can't verify EdDSA tokens yet. It supports HS, RS, PS and ES with 256, 384 or 512." |
| Key type doesn't fit alg | "This is an EC P-256 key, but RS256 needs an RSA public key." |
| Private key pasted | "That's a private key. Checking a signature only needs the public key …" (never imported) |
| JWK with `alg`/`use`/`key_ops`/`d` | Works: only the public members are imported |
| JWK set, no matching `kid` | "None of the N keys in this set has the token's kid "x". …" |
| ES signature of the wrong length | "An ES256 signature is 64 bytes; this one is 70. It may be DER-encoded …" |
| Public key pasted as an HS secret | Verifies with it as a secret, and warns about algorithm confusion |
| Short HS secret that matches | Verified, plus "The secret is N bytes. HS256 should use at least 32." |
| `exp` reached (`now >= exp`) | Expired. `nbf` is valid from `now >= nbf` |
| 2.6 MB token | Decode ≈ 16 ms in Chrome. One ≈ 240 ms render task on paste (CodeMirror wrapping a 2 MB line); typing stays responsive. Not colour-coded above 1 MB |

## Keyboard

- Tab order: token → Clear → secret / key → show/hide → encoding switch. The encoding switch takes arrow keys. No tool-specific shortcuts.

## Smart paste detection (v0.2+)

- Three Base64URL segments separated by dots, the first decoding to JSON with `alg` → 0.95. Starts with `eyJ` and has two dots → 0.8.

## Privacy

- Secrets and public keys are never persisted or logged.
- Verification uses WebCrypto (`crypto.subtle`) locally. No network.

## Acceptance criteria

- [x] Decode header and payload, colour-coded token parts
- [x] `exp` / `iat` / `nbf` as readable dates; flag expired / not-yet-valid
- [x] Verify HS256/384/512 (secret) and RS/PS/ES 256/384/512 (PEM, certificate, JWK, JWK set) via WebCrypto
- [x] "Never leaves this Mac" notice; secrets never persisted
- [x] Meets the definition of done in `CLAUDE.md`

## Out of scope

- EdDSA (Ed25519) verification
- Encrypted tokens (JWE)
- Creating or signing tokens
- Fetching JWKS from an issuer URL (no network, by design)
