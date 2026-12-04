import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { json } from '@codemirror/lang-json';
import { EditorView } from '@codemirror/view';
import {
  Eye,
  EyeOff,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  ShieldX,
  TriangleAlert,
} from 'lucide-react';
import type { Result } from '@/lib/result';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useNow } from '@/lib/useNow';
import { usePersistentState } from '@/lib/usePersistentState';
import {
  Badge,
  Button,
  CopyButton,
  Editor,
  EmptyState,
  ErrorBanner,
  IconButton,
  Pane,
  PaneHeader,
  Segmented,
  SplitPane,
  StatusBar,
  ValueGrid,
  Workspace,
  createDomFindTarget,
  cx,
  errorMarker,
  inputClass,
  syntaxColors,
  useFindTargets,
  type ValueItem,
} from '@/ui';
import {
  algInfo,
  decodeJwt,
  timeClaims,
  validity,
  verifyJwt,
  type KeyInput,
  type PartName,
  type TimeClaim,
  type Verification,
} from './logic';
import { tokenColors } from './tokenColors';

const TOOL_ID = 'jwt';
const SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDEiLCJuYW1lIjoiQXZhIENoZW4iLCJyb2xlIjoiYWRtaW4iLCJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJpYXQiOjE3NjQ1NDcyMDAsIm5iZiI6MTc2NDU0NzIwMCwiZXhwIjoxOTI0OTkyMDAwfQ.Vj6u2NMWrA2_dqh4khMXsniTKRB5MuRQcJx4FiCLsUs';
const SAMPLE_SECRET = 'devbench-sample-secret-0123456789';
/** Larger tokens aren't saved for next launch. */
const PERSIST_LIMIT = 256 * 1024;
/** Above this, the input isn't colour-coded (keeps typing smooth). */
const COLOR_LIMIT = 1024 * 1024;

const ENCODING_OPTIONS = [
  { value: 'utf8', label: 'UTF-8' },
  { value: 'base64', label: 'Base64' },
] as const;

const PART_DOT: Record<PartName, string> = {
  header: 'bg-jwt-header',
  payload: 'bg-jwt-payload',
  signature: 'bg-jwt-signature',
};

const jsonLang = json();
const outputExtensions = [jsonLang, syntaxColors, EditorView.lineWrapping];
const wrap = [EditorView.lineWrapping];

function Dot({ part }: { part: PartName }) {
  return (
    <span aria-hidden className={cx('inline-block size-2 shrink-0 rounded-full', PART_DOT[part])} />
  );
}

function PartTitle({ part, children }: { part: PartName; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <Dot part={part} />
      {children}
    </span>
  );
}

function claimTag(c: TimeClaim): ReactNode {
  if (c.relative === null) return <Badge tone="warning">Unreadable</Badge>;
  if (c.status === 'expired') return <Badge tone="danger">Expired {c.relative}</Badge>;
  if (c.status === 'not-yet-valid') return <Badge tone="warning">Valid {c.relative}</Badge>;
  if (c.status === 'future') return <Badge tone="warning">In the future</Badge>;
  return <Badge tone={c.name === 'exp' ? 'success' : 'neutral'}>{c.relative}</Badge>;
}

/** A signature text block that ⌘F can search. */
function SignatureText({ text }: { text: string }) {
  const root = useRef<HTMLParagraphElement>(null);
  // eslint-disable-next-line react-hooks/refs -- the getter runs only when find searches
  const [target] = useState(() => createDomFindTarget(() => root.current));
  useFindTargets([target]);
  return (
    <p
      ref={root}
      className="selectable m-0 px-5 pb-4 font-mono text-[12.5px] leading-5 [overflow-wrap:anywhere] text-jwt-signature"
    >
      {text || <span className="text-muted">(empty)</span>}
    </p>
  );
}

// UI only: decoding, dates and verification live in logic.ts.
export function Tool() {
  const [saved, setSaved] = usePersistentState(TOOL_ID, 'token', SAMPLE);
  const [input, setInputState] = useState(saved);
  const [encoding, setEncoding] = usePersistentState<'utf8' | 'base64'>(
    TOOL_ID,
    'secretEncoding',
    'utf8',
  );
  // Secrets and keys live only in memory (hard rule 7): plain useState, never usePersistentState.
  const [secret, setSecret] = useState('');
  const [publicKey, setPublicKey] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  // Hide the input to give the decoded panes the whole workspace.
  const [inputHiddenPref, setInputHidden] = usePersistentState(TOOL_ID, 'inputHidden', false);
  const now = useNow(1000);

  const setInput = (text: string) => {
    setInputState(text);
    setSaved(text.length <= PERSIST_LIMIT ? text : '');
  };

  const source = useDebouncedValue(input, input.length > 64 * 1024 ? 150 : 0);
  const result = useMemo(() => decodeJwt(source), [source]);
  const decoded = result?.ok ? result.value : null;
  const error = result && !result.ok ? result : null;

  const claims = useMemo(
    () => (decoded?.payload.kind === 'json' ? timeClaims(decoded.payload.json, now) : []),
    [decoded, now],
  );
  const state = decoded ? validity(claims) : null;
  const info = decoded ? algInfo(decoded.alg) : null;
  const family = info?.ok ? info.value.family : null;

  // Verification runs async; every result is tagged with the exact inputs it was for, and only a
  // result for the current token + key is ever shown (never a stale "verified").
  const keyInput: KeyInput | null =
    family === 'HS'
      ? secret
        ? { kind: 'secret', secret, encoding }
        : null
      : family && publicKey.trim()
        ? { kind: 'public', text: publicKey }
        : null;
  const verifyFor = decoded && keyInput ? JSON.stringify([decoded.token, keyInput]) : null;
  const [verified, setVerified] = useState<{ for: string; result: Result<Verification> } | null>(
    null,
  );
  useEffect(() => {
    if (!verifyFor || !decoded || !keyInput) return;
    let live = true;
    const t = setTimeout(() => {
      void verifyJwt(decoded, keyInput, globalThis.crypto?.subtle).then((r) => {
        if (live) setVerified({ for: verifyFor, result: r });
      });
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // verifyFor captures token + key; decoded/keyInput are derived from the same values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifyFor]);
  const verification = verified && verified.for === verifyFor ? verified.result : null;

  const errLine = error?.line;
  const errColumn = error?.column ?? 1;
  const ranges = decoded?.ranges;
  const inputExtensions = useMemo(
    () => [
      ...(ranges && source.length <= COLOR_LIMIT ? tokenColors(ranges) : wrap),
      ...(errLine ? [errorMarker(errLine, errColumn)] : []),
    ],
    [ranges, source.length, errLine, errColumn],
  );

  const claimItems: ValueItem[] = claims.map((c) => ({
    label: `${c.label} (${c.name})`,
    value: c.date ?? c.raw,
    tag: claimTag(c),
  }));
  const claimProblems = claims.filter((c) => c.problem);

  const validityText =
    state === 'expired'
      ? { tone: 'text-danger', text: 'Expired' }
      : state === 'not-yet-valid'
        ? { tone: 'text-warning', text: 'Not valid yet' }
        : state === 'valid'
          ? { tone: 'text-success', text: 'Not expired' }
          : state === 'no-expiry'
            ? { tone: 'text-muted', text: 'No expiry' }
            : null;

  const signatureStatus = !decoded
    ? null
    : verification?.ok
      ? verification.value.valid
        ? { tone: 'text-success', text: 'Signature verified' }
        : { tone: 'text-danger', text: 'Signature doesn’t match' }
      : info && !info.ok
        ? decoded.alg?.toLowerCase() === 'none' || !decoded.parts.signature
          ? { tone: 'text-danger', text: 'Unsigned token' }
          : { tone: 'text-warning', text: decoded.alg ? `Can’t verify ${decoded.alg}` : 'No alg' }
        : { tone: 'text-muted', text: 'Signature not checked' };

  const verifySection = decoded && (
    <section className="flex flex-none flex-col gap-3 border-t border-border px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="m-0 font-display text-[13.5px] font-semibold tracking-[-0.01em]">
          Verify signature
        </h2>
        {decoded.alg && <Badge>{decoded.alg}</Badge>}
        {family === 'HS' && (
          <span className="ml-auto flex items-center gap-2">
            <span className="text-[12px] text-muted" aria-hidden>
              Secret is
            </span>
            <Segmented
              size="sm"
              label="Secret encoding"
              value={encoding}
              options={ENCODING_OPTIONS}
              onChange={setEncoding}
            />
          </span>
        )}
      </div>

      {info && !info.ok ? (
        <p className="m-0 flex items-start gap-2 text-[13px] text-warning">
          <TriangleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden />
          <span className="selectable">{info.error}</span>
        </p>
      ) : family === 'HS' ? (
        <div className="grid gap-1.5">
          <div className="relative">
            <input
              aria-label="Secret"
              type={showSecret ? 'text' : 'password'}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Shared secret"
              spellCheck={false}
              autoComplete="off"
              className={cx(inputClass, 'pr-10 font-mono')}
            />
            <IconButton
              icon={showSecret ? EyeOff : Eye}
              label={showSecret ? 'Hide secret' : 'Show secret'}
              onClick={() => setShowSecret(!showSecret)}
              className="absolute top-0 right-0"
            />
          </div>
          {!secret && decoded.token === SAMPLE && (
            <p className="m-0 text-[12px] text-muted">
              This is the sample token.{' '}
              <button
                type="button"
                className="text-accent-text underline-offset-2 hover:underline"
                onClick={() => {
                  setEncoding('utf8');
                  setSecret(SAMPLE_SECRET);
                }}
              >
                Use the sample secret
              </button>
            </p>
          )}
        </div>
      ) : (
        <div className="h-32 overflow-hidden rounded-control border border-border-input focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring-soft)]">
          <Editor
            label="Public key"
            value={publicKey}
            onChange={setPublicKey}
            findable={false}
            placeholder={`Paste ${info?.ok ? info.value.needs : 'the public key'}: PEM, certificate, JWK or JWK set`}
            extensions={wrap}
          />
        </div>
      )}

      {verification && (
        <div className="flex flex-col gap-2" aria-live="polite">
          {verification.ok ? (
            <span className="flex flex-wrap items-center gap-2">
              {verification.value.valid ? (
                <Badge tone="success">
                  <ShieldCheck size={14} strokeWidth={1.75} aria-hidden />
                  Signature verified
                </Badge>
              ) : (
                <Badge tone="danger">
                  <ShieldX size={14} strokeWidth={1.75} aria-hidden />
                  Signature doesn’t match
                </Badge>
              )}
              {verification.value.keySource !== 'secret' && (
                <span className="text-[12px] text-muted">
                  Checked with the {verification.value.keySource}
                </span>
              )}
            </span>
          ) : (
            <ErrorBanner message={verification.error} />
          )}
          {verification.ok && verification.value.warning && (
            <p className="m-0 flex items-start gap-2 text-[12.5px] text-warning">
              <TriangleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden />
              <span className="selectable">{verification.value.warning}</span>
            </p>
          )}
        </div>
      )}

      <p className="m-0 flex items-start gap-2 text-[12px] text-muted">
        <ShieldCheck
          size={14}
          strokeWidth={1.5}
          className="mt-[3px] shrink-0 text-accent"
          aria-hidden
        />
        <span>
          <span className="font-medium text-fg">Never leaves this Mac.</span> Decoded and checked
          here with WebCrypto. Secrets and keys are never saved.
        </span>
      </p>
    </section>
  );

  // Never hide the only place you can paste into: hiding needs something decoded to show.
  const inputHidden = inputHiddenPref && decoded !== null;

  return (
    <>
      <Workspace>
        <SplitPane
          single={inputHidden}
          left={
            <Pane hidden={inputHidden}>
              <PaneHeader
                title="Encoded token"
                actions={
                  <>
                    <span className="mr-2 hidden items-center gap-3 text-[12px] text-muted @lg:flex">
                      <PartTitle part="header">Header</PartTitle>
                      <PartTitle part="payload">Payload</PartTitle>
                      <PartTitle part="signature">Signature</PartTitle>
                    </span>
                    {input && (
                      <Button variant="ghost" size="sm" onClick={() => setInput('')}>
                        Clear
                      </Button>
                    )}
                    {decoded && (
                      <IconButton
                        icon={PanelLeftClose}
                        label="Hide token"
                        onClick={() => setInputHidden(true)}
                      />
                    )}
                  </>
                }
              />
              <Editor
                label="Encoded token"
                value={input}
                onChange={setInput}
                placeholder="Paste a JWT (a “Bearer” prefix is fine)"
                extensions={inputExtensions}
                className="min-h-24"
              />
              {error && (
                <ErrorBanner message={error.error} line={error.line} column={error.column} />
              )}
              {decoded && decoded.notes.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-1 px-5 pb-3 text-[12px] text-muted">
                  {decoded.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              )}
              {verifySection}
            </Pane>
          }
          right={
            !decoded ? (
              <Pane>
                <PaneHeader title="Decoded" />
                <EmptyState>
                  {error
                    ? 'Fix the token on the left to see its contents.'
                    : 'Paste a JWT on the left to decode it.'}
                  {!input.trim() && (
                    <div className="mt-3">
                      <Button size="sm" onClick={() => setInput(SAMPLE)}>
                        Load sample
                      </Button>
                    </div>
                  )}
                </EmptyState>
              </Pane>
            ) : (
              <Pane className="overflow-auto">
                <PaneHeader
                  title={
                    inputHidden ? (
                      <span className="-ml-2 flex items-center gap-1">
                        <IconButton
                          icon={PanelLeftOpen}
                          label="Show token"
                          onClick={() => setInputHidden(false)}
                        />
                        <PartTitle part="header">Header</PartTitle>
                      </span>
                    ) : (
                      <PartTitle part="header">Header</PartTitle>
                    )
                  }
                  actions={
                    <CopyButton
                      text={decoded.header.pretty}
                      label="Copy header"
                      toast="Copied header"
                    />
                  }
                />
                <Editor
                  label="Header"
                  value={decoded.header.pretty}
                  readOnly
                  extensions={outputExtensions}
                  className="flex-none"
                />

                <div className="border-t border-border">
                  <PaneHeader
                    title={<PartTitle part="payload">Payload</PartTitle>}
                    sub={
                      decoded.payload.kind === 'binary'
                        ? `${decoded.payload.bytes} bytes of binary data`
                        : decoded.payload.kind === 'text'
                          ? 'Not JSON'
                          : undefined
                    }
                    actions={
                      decoded.payload.kind !== 'binary' && (
                        <CopyButton
                          text={
                            decoded.payload.kind === 'json'
                              ? decoded.payload.pretty
                              : decoded.payload.text
                          }
                          label="Copy payload"
                          toast="Copied payload"
                        />
                      )
                    }
                  />
                </div>
                {decoded.payload.kind !== 'binary' && (
                  <Editor
                    label="Payload"
                    value={
                      decoded.payload.kind === 'json'
                        ? decoded.payload.pretty
                        : decoded.payload.text
                    }
                    readOnly
                    extensions={decoded.payload.kind === 'json' ? outputExtensions : wrap}
                    className="flex-none"
                  />
                )}

                {claims.length > 0 && (
                  <section className="border-t border-border px-5 pt-3 pb-4">
                    <h2 className="m-0 mb-1 font-display text-[13.5px] font-semibold tracking-[-0.01em]">
                      Dates
                    </h2>
                    <ValueGrid label="Dates" items={claimItems} minColumnWidth={280} />
                    {claimProblems.map((c) => (
                      <p
                        key={c.name}
                        className="m-0 mt-2 flex items-start gap-2 text-[12.5px] text-warning"
                      >
                        <TriangleAlert
                          size={16}
                          strokeWidth={1.5}
                          className="mt-0.5 shrink-0"
                          aria-hidden
                        />
                        <span className="selectable">
                          <span className="font-mono">{c.name}</span>: {c.problem}
                        </span>
                      </p>
                    ))}
                  </section>
                )}

                <div className="border-t border-border">
                  <PaneHeader
                    title={<PartTitle part="signature">Signature</PartTitle>}
                    actions={
                      decoded.parts.signature && (
                        <CopyButton
                          text={decoded.parts.signature}
                          label="Copy signature"
                          toast="Copied signature"
                        />
                      )
                    }
                  />
                  <SignatureText text={decoded.parts.signature} />
                </div>
              </Pane>
            )
          }
        />
      </Workspace>
      <StatusBar>
        {error && <span className="text-danger">Invalid token</span>}
        {validityText && <span className={validityText.tone}>{validityText.text}</span>}
        {signatureStatus && <span className={signatureStatus.tone}>{signatureStatus.text}</span>}
        <span className="ml-auto">Decoded locally</span>
      </StatusBar>
    </>
  );
}
