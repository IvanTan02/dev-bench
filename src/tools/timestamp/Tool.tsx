import { useState, type ReactNode } from 'react';
import { Globe, RotateCcw, TriangleAlert } from 'lucide-react';
import { usePersistentState } from '@/lib/usePersistentState';
import { useNow } from '@/lib/useNow';
import {
  Badge,
  Button,
  CopyButton,
  DateTimePicker,
  Field,
  SearchSelect,
  Segmented,
  StatusBar,
  ToolActions,
  ValueGrid,
  Workspace,
  cx,
  inputClass,
  type SearchOption,
  type WallTime,
} from '@/ui';
import {
  describeZone,
  floorDiv,
  formatDateField,
  formatInstant,
  formatTimestamp,
  isValidTimeZone,
  parseDate,
  parseTimestamp,
  readout,
  relative,
  timeZoneOptions,
  zonedFields,
  zonedToUtc,
  type Unit,
} from './logic';

const TOOL_ID = 'timestamp';
const SYSTEM_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const ZONES = timeZoneOptions(Intl.supportedValuesOf?.('timeZone') ?? [], SYSTEM_ZONE);

type FieldUnit = Extract<Unit, 'seconds' | 'milliseconds'>;
const UNIT_OPTIONS = [
  { value: 'seconds', label: 'Seconds' },
  { value: 'milliseconds', label: 'Milliseconds' },
] as const;

const nowNs = () => (BigInt(Date.now()) * 1_000_000n).toString();

function toBigInt(text: string): bigint {
  try {
    return BigInt(text);
  } catch {
    return BigInt(Date.now()) * 1_000_000n;
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="px-6 py-5">
      <h2 className="m-0 mb-2 font-display text-[13.5px] font-semibold tracking-[-0.01em]">
        {title}
      </h2>
      {children}
    </section>
  );
}

// UI only: all real work happens in logic.ts.
export function Tool() {
  // The instant is stored once (exact nanoseconds); both fields are views of it.
  const [nsText, setNsText] = usePersistentState(TOOL_ID, 'instantNs', nowNs());
  const [unit, setUnit] = usePersistentState<FieldUnit>(TOOL_ID, 'unit', 'seconds');
  const [savedZone, setZone] = usePersistentState(TOOL_ID, 'timeZone', SYSTEM_ZONE);
  const timeZone = isValidTimeZone(savedZone) ? savedZone : SYSTEM_ZONE;
  const now = useNow(1000);

  // While a field is being edited it shows the typed text, not the formatted value.
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const [tsDraft, setTsDraft] = useState<string | null>(null);
  const [note, setNote] = useState<string | undefined>();
  const [readAs, setReadAs] = useState<Unit | null>(null);

  const ns = toBigInt(nsText);
  const ms = Number(floorDiv(ns, 1_000_000n));
  const instant = { ns, ms };
  const zone = describeZone(timeZone, ms);
  const read = readout(ms, timeZone);
  const out = formatInstant({ ...instant, detected: { kind: 'timestamp', unit } }, { timeZone });

  const setInstant = (next: bigint, nextNote?: string) => {
    setNsText(next.toString());
    setNote(nextNote);
  };

  // Date field
  const dateResult = dateDraft?.trim() ? parseDate(dateDraft, timeZone) : null;
  const dateError =
    dateDraft?.trim() && !dateResult?.ok
      ? ((dateResult && !dateResult.ok ? dateResult.error : null) ??
        'That isn’t a date we recognise. Try 2026-12-04 10:33:25, ISO 8601 or RFC 2822.')
      : undefined;
  const onDate = (text: string) => {
    setDateDraft(text);
    const r = text.trim() ? parseDate(text, timeZone) : null;
    if (r?.ok) setInstant(r.value.ns, r.value.note);
  };
  const pickDate = (w: WallTime) => {
    const r = zonedToUtc({ ...w, ms: 0 }, timeZone);
    setDateDraft(null);
    setInstant(BigInt(r.ms) * 1_000_000n, r.note);
  };

  // Timestamp field
  const tsResult = tsDraft?.trim() ? parseTimestamp(tsDraft, unit) : null;
  const tsError =
    tsDraft?.trim() && !tsResult?.ok
      ? ((tsResult && !tsResult.ok ? tsResult.error : null) ??
        'Enter digits only, like 1796292000. Type dates in the Date and time field.')
      : undefined;
  const onTimestamp = (text: string) => {
    setTsDraft(text);
    const r = text.trim() ? parseTimestamp(text, unit) : null;
    if (!r?.ok || r.value.detected.kind !== 'timestamp') return;
    const detected = r.value.detected.unit;
    setInstant(r.value.ns);
    if (detected === 'seconds' || detected === 'milliseconds') {
      setUnit(detected);
      setReadAs(null);
    } else setReadAs(detected);
  };

  const zoneOptions = (): SearchOption[] =>
    ZONES.map((id) => {
      const z = describeZone(id, ms);
      return {
        value: id,
        label: z.city,
        detail:
          [z.region, id === SYSTEM_ZONE ? 'this Mac' : ''].filter(Boolean).join(' · ') || undefined,
        meta: z.offset,
        keywords: `${z.keywords}${id === SYSTEM_ZONE ? ' local this mac' : ''}`,
      };
    });

  return (
    <>
      <ToolActions>
        <Button
          variant="primary"
          icon={RotateCcw}
          onClick={() => {
            setDateDraft(null);
            setTsDraft(null);
            setReadAs(null);
            // In seconds mode, drop the milliseconds so both fields read cleanly.
            const t = Date.now();
            setInstant(BigInt(unit === 'seconds' ? t - (t % 1000) : t) * 1_000_000n);
          }}
        >
          Now
        </Button>
      </ToolActions>
      <Workspace>
        {/* Two editable views of the same instant: date first, then the Unix timestamp. */}
        <section className="grid gap-x-5 gap-y-4 p-5 @3xl:grid-cols-2">
          <Field
            label="Date and time"
            hint={`${zone.city} time (${zone.offset}). Also takes ISO 8601 and RFC 2822.`}
            error={dateError}
          >
            {(p) => (
              <div className="relative">
                <input
                  {...p}
                  value={dateDraft ?? formatDateField(ms, timeZone)}
                  onChange={(e) => onDate(e.target.value)}
                  onBlur={() => setDateDraft(null)}
                  placeholder="2026-12-04 10:33:25"
                  spellCheck={false}
                  autoComplete="off"
                  className={cx(inputClass, 'h-10 pr-11 font-mono text-[14px]')}
                />
                <div className="absolute top-1 right-1">
                  <DateTimePicker
                    compact
                    label="Pick a date"
                    value={zonedFields(ms, timeZone)}
                    today={zonedFields(now, timeZone)}
                    onChange={pickDate}
                  />
                </div>
              </div>
            )}
          </Field>

          <Field
            label="Unix timestamp"
            hint={
              readAs
                ? `Read as ${readAs}. Shown in ${unit} once you leave the field.`
                : 'Pasted values switch between seconds and milliseconds by length.'
            }
            error={tsError}
          >
            {(p) => (
              <div className="relative">
                <input
                  {...p}
                  value={tsDraft ?? formatTimestamp(ns, unit)}
                  onChange={(e) => onTimestamp(e.target.value)}
                  onBlur={() => {
                    setTsDraft(null);
                    setReadAs(null);
                  }}
                  inputMode="numeric"
                  spellCheck={false}
                  autoComplete="off"
                  className={cx(inputClass, 'h-10 pr-[196px] font-mono text-[14px]')}
                />
                <div className="absolute top-1.5 right-1.5">
                  <Segmented
                    size="sm"
                    label="Timestamp unit"
                    value={unit}
                    options={UNIT_OPTIONS}
                    onChange={(u) => {
                      setTsDraft(null);
                      setReadAs(null);
                      setUnit(u);
                    }}
                  />
                </div>
              </div>
            )}
          </Field>
        </section>

        {/* Readout: the instant as a person reads it, with the zone as a secondary control. */}
        <section className="px-6 py-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="m-0 text-[12px] leading-4 font-medium text-muted">
              {read.weekday} · {read.zoneName}
            </p>
            <div className="ml-auto flex items-center gap-1">
              <SearchSelect
                label="Time zone"
                icon={Globe}
                align="right"
                value={timeZone}
                options={zoneOptions}
                onChange={(z) => {
                  setDateDraft(null);
                  setZone(z);
                }}
                triggerText={`${zone.city} · ${zone.offset}`}
                placeholder="Search city, zone or offset"
              />
              <CopyButton text={read.full} label="Copy local date and time" />
            </div>
          </div>
          <p className="selectable m-0 mt-1 font-display text-[34px] leading-10 font-semibold tracking-[-0.025em] tabular-nums">
            {read.time}
          </p>
          <p className="selectable m-0 mt-1 flex flex-wrap items-center gap-2 font-display text-[17px] leading-6 text-muted">
            {read.date}
            <Badge>{relative(ms, now)}</Badge>
          </p>
          {note && (
            <p className="m-0 mt-3 flex items-start gap-2 text-[13px] text-warning">
              <TriangleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden />
              {note}
            </p>
          )}
        </section>

        <Section title="Formats">
          <ValueGrid label="Formats" items={out.formats} minColumnWidth={300} />
        </Section>

        <Section title="Unix time">
          <ValueGrid
            label="Unix time"
            minColumnWidth={200}
            items={out.unix.map((u) => ({ label: u.label, value: u.value }))}
          />
        </Section>
      </Workspace>
      <StatusBar>
        <span>Timestamp in {unit}</span>
        <span className="ml-auto">{timeZone}</span>
      </StatusBar>
    </>
  );
}
