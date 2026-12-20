import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'

import { formatMonth } from '@/lib/dates'
import { formatMoney, MASK, type Currency } from '@/lib/money'
import { usePrivacy } from '@/lib/privacy'
import type { TrendPoint } from './summary'

const compact = new Intl.NumberFormat('es-CR', { notation: 'compact', maximumFractionDigits: 1 })
/** Axis ticks only (display): minor units → compact major units, e.g. 120 mil. */
const tick = (minor: number) => compact.format(minor / 100)
const hiddenTick = () => MASK

const AXIS_TEXT = { fill: 'var(--color-muted-foreground)', fontSize: 12 }

/**
 * Spending per month (columns) against the month's budget (line). One axis: both are money in
 * the same currency. Colors are the validated chart pair (--chart-spend / --chart-budget).
 */
export function TrendChart({ data, currency }: { data: TrendPoint[]; currency: Currency }) {
  const { hidden } = usePrivacy()
  const hasBudget = data.some((d) => d.budget !== null)
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-chart-spend" aria-hidden />
          Gasto
        </span>
        {hasBudget && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-chart-budget" aria-hidden />
            Presupuesto
          </span>
        )}
      </figcaption>
      <div
        className="h-64 w-full lg:h-80"
        role="img"
        aria-label={`Gasto de los últimos ${data.length} meses${hasBudget ? ' frente al presupuesto' : ''}. Los valores están en la tabla de datos.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: 'var(--color-border)' }}
              tick={AXIS_TEXT}
            />
            <YAxis
              tickFormatter={hidden ? hiddenTick : tick}
              width={52}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TEXT}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-muted)', opacity: 0.6 }}
              content={<TrendTooltip currency={currency} />}
            />
            <Bar
              dataKey="spend"
              name="Gasto"
              fill="var(--color-chart-spend)"
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            />
            {hasBudget && (
              <Line
                dataKey="budget"
                name="Presupuesto"
                type="linear"
                stroke="var(--color-chart-budget)"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                connectNulls={false}
                dot={{
                  r: 4,
                  fill: 'var(--color-chart-budget)',
                  stroke: 'var(--color-card)',
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 5,
                  fill: 'var(--color-chart-budget)',
                  stroke: 'var(--color-card)',
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium">
          Ver datos
        </summary>
        <div className="overflow-x-auto">
          <table className="tabular w-full min-w-[20rem]">
            <caption className="sr-only">Gasto y presupuesto por mes</caption>
            <thead className="text-left text-muted-foreground">
              <tr>
                <th scope="col" className="py-1.5 pr-2 font-medium">
                  Mes
                </th>
                <th scope="col" className="py-1.5 pr-2 text-right font-medium">
                  Gasto
                </th>
                <th scope="col" className="py-1.5 text-right font-medium">
                  Presupuesto
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.month} className="border-t">
                  <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                    {formatMonth(d.month)}
                  </th>
                  <td className="py-1.5 pr-2 text-right">{formatMoney(d.spend, currency)}</td>
                  <td className="py-1.5 text-right">
                    {d.budget === null ? '—' : formatMoney(d.budget, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}

/** Values lead, names follow; series keyed with a short stroke, never a filled box. */
function TrendTooltip({
  active,
  payload,
  currency,
}: Partial<TooltipContentProps<number, string>> & { currency: Currency }) {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload as TrendPoint | undefined
  if (!point) return null
  return (
    <div className="rounded-xl border bg-card px-3 py-2 text-sm shadow-md">
      <p className="mb-1 text-muted-foreground">{formatMonth(point.month)}</p>
      <p className="flex items-center gap-2">
        <span className="h-0.5 w-3 rounded-full bg-chart-spend" aria-hidden />
        <strong className="tabular">{formatMoney(point.spend, currency)}</strong>
        <span className="text-muted-foreground">gasto</span>
      </p>
      {point.budget !== null && (
        <p className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded-full bg-chart-budget" aria-hidden />
          <strong className="tabular">{formatMoney(point.budget, currency)}</strong>
          <span className="text-muted-foreground">presupuesto</span>
        </p>
      )}
    </div>
  )
}
