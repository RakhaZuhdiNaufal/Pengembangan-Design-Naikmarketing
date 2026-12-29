import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { num, rupiah } from "@/lib/format";

const dayFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const compactFmt = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const tick = { fill: "var(--text-dim)", fontSize: 11 };

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-bg-panel px-3 py-2 text-xs shadow-panel">
      <p className="text-text-dim">{dayFmt.format(d.date)}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-text">{rupiah(d.total)}</p>
      <p className="text-text-dim">{num(d.count)} order lunas</p>
    </div>
  );
}

export default function RevenueChart({ days }) {
  const data = days.map((d) => ({ ...d, label: dayFmt.format(d.date) }));
  return (
    <>
      <div className="h-64" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.5} />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: "var(--border)" }} minTickGap={24} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={56} allowDecimals={false} tickFormatter={(v) => compactFmt.format(v)} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--accent-soft)" }} />
            <Bar dataKey="total" fill="var(--accent-text)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Pendapatan harian</caption>
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>Pendapatan</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{rupiah(d.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
