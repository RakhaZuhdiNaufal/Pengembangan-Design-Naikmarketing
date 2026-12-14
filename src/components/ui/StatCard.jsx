import { Card } from "./Card";

export function StatCard({ label, value, hint, icon: Icon }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-text-dim">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-text-dim" />}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-text">{value}</p>
      {hint && <p className="mt-1 text-xs text-text-dim">{hint}</p>}
    </Card>
  );
}
