// Daftar label dan nilai. rows: [label, isi]
export function DetailList({ rows }) {
  return (
    <dl className="grid grid-cols-3 gap-y-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="pr-3 text-text-dim">{label}</dt>
          <dd className="col-span-2 break-words text-text">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
