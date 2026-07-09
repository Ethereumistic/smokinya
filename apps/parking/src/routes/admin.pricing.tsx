import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { CalendarDays, Check, ClipboardCheck, FileJson, Plus, Rocket, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { Button } from '../components/ui/button'
import { Calendar } from '../components/ui/calendar'
import { getRegularRate, getSeason } from '../lib/parkingCalc'
import { fallbackParkingConfig, type DatePricingRule, type ParkingConfig, type PeriodType, type SeasonType, type Weekday, type WeekdayPricingRule } from '../lib/parkingConfig'

export const Route = createFileRoute('/admin/pricing')({
  component: PricingAdmin,
})

const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
] as const

const PERIODS: Array<{ value: PeriodType; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'night', label: 'Night' },
]

function PricingAdmin() {
  const data = useQuery((api as any).parking.adminGet)
  const saveDraft = useMutation((api as any).parking.saveDraft)
  const publishDraft = useMutation((api as any).parking.publishDraft)
  const seedDraft = useMutation((api as any).parking.seedDraft)
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual')
  const [previewDate, setPreviewDate] = useState<Date>(() => new Date(2026, 5, 1))
  const config = data?.draft?.config ?? data?.published?.config ?? data?.fallback ?? fallbackParkingConfig

  useEffect(() => {
    if (data) {
      const normalized = ensureOverrides(config)
      setText(JSON.stringify(normalized, null, 2))
      setPreviewDate(dateFromIso(normalized.seasonStart) ?? new Date(normalized.activeYear, 5, 1))
    }
  }, [data, config])

  const draftConfig = useMemo(() => {
    try {
      return ensureOverrides(JSON.parse(text))
    } catch {
      return null
    }
  }, [text])

  if (data === undefined) return <p className="text-muted-foreground">Loading pricing config...</p>

  const effectiveConfig = draftConfig ?? ensureOverrides(config)
  const rules = effectiveConfig.pricingOverrides?.regular ?? {}
  const weekdayRules = rules.weekdayRules ?? []
  const dateRules = rules.dateRules ?? []

  function updateConfig(next: ParkingConfig) {
    setText(JSON.stringify(ensureOverrides(next), null, 2))
    setStatus('')
    setError('')
  }

  async function handleSave() {
    setError('')
    setStatus('')
    try {
      const parsed = ensureOverrides(JSON.parse(text))
      await saveDraft({ config: parsed })
      setStatus('Draft saved. Review the calendar preview before publishing.')
    } catch (err: any) {
      setError(err.message ?? 'Could not save draft.')
    }
  }

  async function handlePublish() {
    setError('')
    setStatus('')
    try {
      await publishDraft()
      setStatus('Draft published successfully.')
    } catch (err: any) {
      setError(err.message ?? 'Could not publish draft.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Pricing</p>
          <h1 className="mt-2 text-3xl font-black">Parking rate workspace</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Manage base rates, recurring weekday rules, exact date overrides, and preview the resolved price calendar before saving.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={async () => { await seedDraft(); setStatus('Draft created from published or fallback config.'); setError('') }}>
            <Sparkles className="size-4" />
            Create draft
          </Button>
          <Button variant="secondary" onClick={() => void handleSave()}>
            <ClipboardCheck className="size-4" />
            Save draft
          </Button>
          <Button onClick={() => void handlePublish()}>
            <Rocket className="size-4" />
            Publish
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Published version" value={data.published?.version ?? 'fallback'} />
        <Stat label="Draft version" value={data.draft?.version ?? 'none'} />
        <Stat label="Active rules" value={weekdayRules.length + dateRules.length} />
      </div>

      {(status || error) && (
        <div className={`rounded-xl border p-3 text-sm ${error ? 'border-red-300/20 bg-red-300/10 text-red-100' : 'border-emerald-300/20 bg-emerald-300/10 text-emerald-100'}`}>
          {error || status}
        </div>
      )}

      <div className="inline-flex rounded-xl border border-border bg-muted p-1">
        <button className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === 'visual' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`} onClick={() => setActiveTab('visual')}>Visual editor</button>
        <button className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === 'json' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`} onClick={() => setActiveTab('json')}>Advanced JSON</button>
      </div>

      {activeTab === 'visual' ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <section className="space-y-4">
            <SeasonOverview config={effectiveConfig} />
            <CalendarPreview config={effectiveConfig} month={previewDate} onMonthChange={setPreviewDate} />
            <RuleLists
              config={effectiveConfig}
              onChange={updateConfig}
              weekdayRules={weekdayRules}
              dateRules={dateRules}
            />
          </section>
          <aside className="space-y-4">
            <WeekdayRuleBuilder config={effectiveConfig} onChange={updateConfig} />
            <DateRuleBuilder config={effectiveConfig} onChange={updateConfig} />
          </aside>
        </div>
      ) : (
        <JsonEditor config={effectiveConfig} text={text} setText={setText} />
      )}
    </div>
  )
}

function ensureOverrides(config: ParkingConfig): ParkingConfig {
  return {
    ...config,
    pricingOverrides: {
      regular: {
        weekdayRules: config.pricingOverrides?.regular?.weekdayRules ?? [],
        dateRules: config.pricingOverrides?.regular?.dateRules ?? [],
      },
      subscription: {
        weekdayRules: config.pricingOverrides?.subscription?.weekdayRules ?? [],
        dateRules: config.pricingOverrides?.subscription?.dateRules ?? [],
      },
    },
  }
}

function SeasonOverview({ config }: { config: ParkingConfig }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-lg font-bold">Base season rates</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {config.seasons.map((season) => (
          <div key={season.id} className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="text-sm font-bold">{season.labelBg}</div>
            <div className="mt-1 text-xs text-muted-foreground">{season.start} - {season.end}</div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-md bg-background p-2">Day <strong>{config.currency}{config.regular.rates[season.type].day}</strong></div>
              <div className="rounded-md bg-background p-2">Night <strong>{config.currency}{config.regular.rates[season.type].night}</strong></div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function CalendarPreview({ config, month, onMonthChange }: { config: ParkingConfig; month: Date; onMonthChange: (date: Date) => void }) {
  const days = useMemo(() => monthGrid(month), [month])
  const selectedMonth = month.getMonth()
  const affected = days.filter((day) => {
    const iso = isoFromDate(day)
    const dayRate = getRegularRate(config, iso, 'day')
    const nightRate = getRegularRate(config, iso, 'night')
    return dayRate.source !== 'base' || nightRate.source !== 'base'
  }).length

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-bold">Calendar price preview</h2>
          <p className="text-sm text-muted-foreground">Exact date rules override weekday rules; weekday rules override base season rates.</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-2">
          <Calendar
            mode="single"
            selected={month}
            onSelect={(date) => date && onMonthChange(date)}
            captionLayout="dropdown"
            className="rounded-md bg-transparent p-1 [--cell-size:--spacing(7)]"
          />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-2 text-xs">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day} className="px-2 text-muted-foreground">{day}</div>)}
        {days.map((day) => <PriceDay key={day.toISOString()} config={config} date={day} muted={day.getMonth() !== selectedMonth} />)}
      </div>
      <div className="mt-3 text-xs text-muted-foreground">{affected} visible days have at least one override.</div>
    </section>
  )
}

function PriceDay({ config, date, muted }: { config: ParkingConfig; date: Date; muted: boolean }) {
  const iso = isoFromDate(date)
  const season = getSeason(config, iso)
  const day = getRegularRate(config, iso, 'day')
  const night = getRegularRate(config, iso, 'night')
  const overridden = day.source !== 'base' || night.source !== 'base'

  return (
    <div className={`min-h-28 rounded-lg border p-2 ${muted ? 'border-border/40 bg-muted/20 opacity-45' : 'border-border bg-background'} ${overridden ? 'ring-1 ring-primary/70' : ''}`}>
      <div className="flex items-center justify-between">
        <span className="font-bold">{date.getDate()}</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] ${season === 'high' ? 'bg-red-400/15 text-red-200' : 'bg-emerald-400/15 text-emerald-200'}`}>{season ?? 'off'}</span>
      </div>
      <div className="mt-2 space-y-1 text-xs">
        <div className={day.source !== 'base' ? 'font-bold text-primary' : ''}>Day {config.currency}{day.rate}</div>
        <div className={night.source !== 'base' ? 'font-bold text-primary' : ''}>Night {config.currency}{night.rate}</div>
      </div>
      {overridden && <div className="mt-2 truncate rounded bg-primary/15 px-1.5 py-1 text-[10px] text-primary">{day.rule?.labelBg ?? night.rule?.labelBg}</div>}
    </div>
  )
}

function WeekdayRuleBuilder({ config, onChange }: { config: ParkingConfig; onChange: (config: ParkingConfig) => void }) {
  const [label, setLabel] = useState('Weekend low-season day rate')
  const [rate, setRate] = useState(10)
  const [weekdays, setWeekdays] = useState<Weekday[]>([6, 0])
  const [periods, setPeriods] = useState<PeriodType[]>(['day'])
  const [seasonTypes, setSeasonTypes] = useState<SeasonType[]>(['low'])

  function addRule() {
    const rule: WeekdayPricingRule = {
      id: slug(label),
      labelBg: label,
      enabled: true,
      weekdays,
      periods,
      seasonTypes,
      rate,
    }
    const next = ensureOverrides(config)
    next.pricingOverrides!.regular!.weekdayRules = [...(next.pricingOverrides!.regular!.weekdayRules ?? []), rule]
    onChange(next)
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarDays className="size-5" /> Weekday rule</h2>
      <Field label="Label" value={label} onChange={setLabel} />
      <NumberField label="Rate" value={rate} onChange={setRate} />
      <ToggleGroup label="Weekdays" values={WEEKDAYS} selected={weekdays} onChange={setWeekdays as any} />
      <ToggleGroup label="Periods" values={PERIODS} selected={periods} onChange={setPeriods as any} />
      <ToggleGroup label="Seasons" values={[{ value: 'low', label: 'Low' }, { value: 'high', label: 'High' }]} selected={seasonTypes} onChange={setSeasonTypes as any} />
      <Button className="mt-4 w-full" onClick={addRule}><Plus className="size-4" /> Add weekday rule</Button>
    </section>
  )
}

function DateRuleBuilder({ config, onChange }: { config: ParkingConfig; onChange: (config: ParkingConfig) => void }) {
  const [label, setLabel] = useState('Specific date override')
  const [rate, setRate] = useState(5)
  const [periods, setPeriods] = useState<PeriodType[]>(['day'])
  const [selectedDates, setSelectedDates] = useState<Date[] | undefined>([])

  function addRule() {
    const dates = (selectedDates ?? []).map(isoFromDate).sort()
    if (!dates.length) return
    const rule: DatePricingRule = {
      id: slug(label),
      labelBg: label,
      enabled: true,
      dates,
      periods,
      rate,
    }
    const next = ensureOverrides(config)
    next.pricingOverrides!.regular!.dateRules = [...(next.pricingOverrides!.regular!.dateRules ?? []), rule]
    onChange(next)
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Check className="size-5" /> Exact dates</h2>
      <Field label="Label" value={label} onChange={setLabel} />
      <NumberField label="Rate" value={rate} onChange={setRate} />
      <ToggleGroup label="Periods" values={PERIODS} selected={periods} onChange={setPeriods as any} />
      <Calendar
        mode="multiple"
        selected={selectedDates}
        onSelect={setSelectedDates}
        disabled={{ before: dateFromIso(config.seasonStart)!, after: dateFromIso(config.seasonEnd)! }}
        className="mt-3 rounded-lg border border-border bg-background [--cell-size:--spacing(8)]"
      />
      <Button className="mt-4 w-full" onClick={addRule}><Plus className="size-4" /> Add date rule</Button>
    </section>
  )
}

function RuleLists({ config, onChange, weekdayRules, dateRules }: { config: ParkingConfig; onChange: (config: ParkingConfig) => void; weekdayRules: WeekdayPricingRule[]; dateRules: DatePricingRule[] }) {
  function remove(type: 'weekday' | 'date', id: string) {
    const next = ensureOverrides(config)
    if (type === 'weekday') next.pricingOverrides!.regular!.weekdayRules = weekdayRules.filter((rule) => rule.id !== id)
    else next.pricingOverrides!.regular!.dateRules = dateRules.filter((rule) => rule.id !== id)
    onChange(next)
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-lg font-bold">Active override rules</h2>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <RuleColumn title="Weekday rules" empty="No weekday rules yet.">
          {weekdayRules.map((rule) => (
            <RuleCard key={rule.id} rule={rule} meta={`${rule.weekdays.map((day) => WEEKDAYS.find((x) => x.value === day)?.label).join(', ')} · ${rule.periods.join(', ')} · ${rule.seasonTypes?.join(', ') || 'all seasons'}`} onRemove={() => remove('weekday', rule.id)} />
          ))}
        </RuleColumn>
        <RuleColumn title="Date rules" empty="No date rules yet.">
          {dateRules.map((rule) => (
            <RuleCard key={rule.id} rule={rule} meta={`${rule.dates.length} dates · ${rule.periods.join(', ')}`} onRemove={() => remove('date', rule.id)} />
          ))}
        </RuleColumn>
      </div>
    </section>
  )
}

function JsonEditor({ text, setText }: { config: ParkingConfig; text: string; setText: (value: string) => void }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-semibold text-muted-foreground">
        <FileJson className="size-4" />
        Advanced JSON
      </div>
      <textarea className="min-h-[640px] w-full resize-y bg-transparent p-4 font-mono text-xs leading-5 outline-none" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
    </section>
  )
}

function RuleColumn({ title, empty, children }: { title: string; empty: string; children: React.ReactNode }) {
  return <div className="rounded-lg border border-border bg-muted/30 p-3"><h3 className="font-semibold">{title}</h3><div className="mt-3 space-y-2">{children || <p className="text-sm text-muted-foreground">{empty}</p>}</div></div>
}

function RuleCard({ rule, meta, onRemove }: { rule: WeekdayPricingRule | DatePricingRule; meta: string; onRemove: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background p-3">
      <div>
        <div className="font-semibold">{rule.labelBg}</div>
        <div className="mt-1 text-xs text-muted-foreground">{meta}</div>
        <div className="mt-2 text-sm font-bold">Rate: {rule.rate}</div>
      </div>
      <Button variant="ghost" size="icon-sm" onClick={onRemove}><Trash2 className="size-4" /></Button>
    </div>
  )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="mt-3 block text-sm"><span className="mb-1 block text-muted-foreground">{label}</span><input className="w-full rounded-lg border border-input bg-background px-3 py-2 outline-none focus:border-ring" value={value} onChange={(e) => onChange(e.target.value)} /></label>
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="mt-3 block text-sm"><span className="mb-1 block text-muted-foreground">{label}</span><input className="w-full rounded-lg border border-input bg-background px-3 py-2 outline-none focus:border-ring" type="number" min="0" step="0.01" value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
}

function ToggleGroup<T extends string | number>({ label, values, selected, onChange }: { label: string; values: readonly { value: T; label: string }[]; selected: T[]; onChange: (value: T[]) => void }) {
  return (
    <div className="mt-3">
      <div className="mb-1 text-sm text-muted-foreground">{label}</div>
      <div className="flex flex-wrap gap-2">
        {values.map((item) => {
          const active = selected.includes(item.value)
          return <button key={String(item.value)} className={`rounded-lg border px-3 py-1.5 text-sm ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground'}`} onClick={() => onChange(active ? selected.filter((value) => value !== item.value) : [...selected, item.value])}>{item.label}</button>
        })}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: unknown }) {
  return <div className="rounded-xl border border-border bg-card p-4"><div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</div><div className="mt-1 truncate font-bold">{String(value)}</div></div>
}

function dateFromIso(value: string) {
  if (!value) return undefined
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function isoFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = new Date(first)
  const mondayOffset = (first.getDay() + 6) % 7
  start.setDate(first.getDate() - mondayOffset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return date
  })
}

function slug(value: string) {
  const base = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pricing-rule'
  return `${base}-${Date.now().toString(36)}`
}
