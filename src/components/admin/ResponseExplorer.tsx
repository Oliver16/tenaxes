'use client'

import { useState } from 'react'
import { sum, difference, type Counts, type Item } from '@/lib/item-stats'

const dimensions = {
  topic: 'Policy topic',
  family: 'Display family',
  axis: 'Commitment',
  kind: 'Question type',
  text: 'Individual question',
}
const metrics = { unsure: 'Not sure', skipped: 'Skipped', neutral: 'Neutral' }
type Metric = keyof typeof metrics
type Dimension = keyof typeof dimensions
const colors = { unsure: 'bg-teal-500', skipped: 'bg-amber-400', neutral: 'bg-indigo-400' }
const base = (c: Counts, m: Metric) => (m === 'skipped' ? c.tracked : c.n)
const rate = (c: Counts, m: Metric) => (base(c, m) ? c[m] / base(c, m) : -1)
const pct = (v: number) => (v < 0 ? '—' : (100 * v).toFixed(1) + '%')
const label = (text: string) => text.replace(/_/g, ' ')
const choices = Object.keys(metrics) as Metric[]

function Breakdown({ row }: { row: Counts }) {
  return (
    <div className="grid grid-cols-3 gap-3 tabular-nums">
      {choices.map((m) => (
        <div key={m}>
          <div className="text-xs text-slate-500">{metrics[m]}</div>
          <strong>{pct(rate(row, m))}</strong>
          <div className="my-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className={colors[m] + ' h-full rounded-full'}
              style={{ width: pct(Math.max(0, rate(row, m))) }}
            />
          </div>
          <div className="text-xs text-slate-500">
            {row[m]} / {base(row, m)}
          </div>
        </div>
      ))}
    </div>
  )
}

export function ItemExplorer({
  items,
  initial,
  initialMetric,
}: {
  items: Item[]
  initial: string
  initialMetric: Metric
}) {
  const [dimension, group] = useState<Dimension>(initial ? 'text' : 'topic')
  const [metric, measure] = useState<Metric>(initialMetric)
  const [search, find] = useState(initial)
  const [minimum, threshold] = useState(0)
  const [sort, order] = useState('rate')
  const [limit, show] = useState(12)
  const filtered = items.filter(
    (i) =>
      i.n > 0 &&
      (initial && search === initial
        ? i.topic === initial
        : label([i.id, i.topic, i.axis, i.family, i.text, i.kind].join(' '))
            .toLowerCase()
            .includes(label(search.trim().toLowerCase()))) &&
      base(i, metric) >= minimum,
  )
  const total = sum(filtered)
  const groups = new Map<string, Item[]>()
  const score = (r: Counts) =>
    sort === 'count' ? r[metric] : sort === 'sample' ? base(r, metric) : rate(r, metric)
  const compare = (a: Counts, b: Counts) => score(b) - score(a) || base(b, metric) - base(a, metric)
  filtered.sort(compare).forEach((i) => {
    const key = dimension === 'text' ? '#' + i.id + ' · ' + i.text : i[dimension]
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(i)
  })
  const rows = Array.from(groups, ([name, list]) => ({ name, list, counts: sum(list) })).sort((a, b) =>
    compare(a.counts, b.counts),
  )
  const control = 'block mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-900'
  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
      <div className="bg-[#201c34] p-3 sm:p-6 text-white">
        <h2 className="text-2xl font-semibold">Response patterns</h2>
        <p className="mb-5 mt-1 text-sm text-slate-300">
          {filtered.length} questions · {total.n.toLocaleString()} recorded outcomes
        </p>
        <div className="grid grid-cols-3 gap-2">
          {choices.map((m) => (
            <button
              key={m}
              aria-pressed={metric === m}
              onClick={() => measure(m)}
              className={
                'rounded-xl border p-2 sm:p-3 text-left ' +
                (metric === m ? 'border-white bg-[#5536bb]' : 'border-slate-700')
              }
            >
              <span className="text-xs">
                <span className={'inline-block h-2 w-2 rounded-full ' + colors[m]} /> {metrics[m]}
              </span>
              <strong className="block text-lg md:text-3xl">{pct(rate(total, m))}</strong>
              <span className="text-xs text-slate-300">
                {total[m]} / {base(total, m)}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div
        className="grid grid-cols-2 gap-3 p-5 text-xs font-medium text-slate-600 md:grid-cols-5"
        onChange={() => show(12)}
      >
        <label className="col-span-2">
          Search questions and tags
          <input className={control} type="search" value={search} onChange={(e) => find(e.target.value)} />
        </label>
        <label>
          Group by
          <select className={control} value={dimension} onChange={(e) => group(e.target.value as Dimension)}>
            {Object.entries(dimensions).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Rank by
          <select className={control} value={sort} onChange={(e) => order(e.target.value)}>
            <option value="rate">Highest rate</option>
            <option value="count">Most cases</option>
            <option value="sample">Largest sample</option>
          </select>
        </label>
        <label>
          Min. base per item
          <input
            type="number"
            min="0"
            className={control}
            value={minimum}
            onChange={(e) => threshold(Math.max(0, Number(e.target.value)))}
          />
        </label>
      </div>
      <details className="px-5 pb-4 text-sm text-slate-600">
        <summary className="cursor-pointer font-medium">How rates are calculated</summary>
        <p className="mt-2">
          Each submitted session contributes once per recorded item, including explicit skips. Not sure and
          neutral use all recorded outcomes. Skip rates use only outcomes from sessions with skip tracking. A
          dash means no eligible data. Missing answers and abandoned drafts are excluded.
        </p>
        <p className="mt-2">
          Differences in percentage points (pp) compare the selected rate with all other filtered items
          outside that row. Groups pool counts, so longer topics and repeat submissions carry more weight.
          Rates describe responses, not unique people or reasons for skipping. Small samples can rank highly.
          Use the minimum base to filter individual items before grouping.
        </p>
      </details>
      {!rows.length && <p className="p-5">No matching responses.</p>}
      {rows.slice(0, limit).map(({ name, list, counts }) => {
        const gap = difference(counts, total, metric)
        const summary = (
          <div className="grid items-center gap-3 md:grid-cols-2">
            <div>
              <span className="font-semibold">{dimension === 'text' ? name : label(name)}</span>
              <p className="text-xs text-slate-500">
                {dimension === 'text'
                  ? label(list[0].topic)
                  : list.length + ' questions · View ranked items ›'}
              </p>
              {gap !== null && (
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {metrics[metric]} · {gap > 0 ? '+' : ''}
                  {gap.toFixed(1)} pp vs. rest
                </p>
              )}
            </div>
            <Breakdown row={counts} />
          </div>
        )
        return dimension === 'text' ? (
          <div className="border-t p-5" key={name}>
            {summary}
          </div>
        ) : (
          <details key={dimension + name} className="border-t">
            <summary className="cursor-pointer list-none p-5 hover:bg-slate-50">{summary}</summary>
            {list.map((i) => (
              <div
                key={i.bank + '/' + i.id}
                className="grid items-center gap-4 border-t bg-slate-50 p-5 text-sm md:grid-cols-2"
              >
                <div>
                  <div className="mb-1 text-xs text-slate-500">
                    #{i.id} · {label(i.topic)} · {i.axis} · {i.kind}
                  </div>
                  {i.text}
                </div>
                <Breakdown row={i} />
              </div>
            ))}
          </details>
        )
      })}
      {limit < rows.length && (
        <button className="w-full border-t p-4 text-blue-700" onClick={() => show(limit + 25)}>
          Show more ({rows.length - limit} remaining)
        </button>
      )}
    </section>
  )
}
