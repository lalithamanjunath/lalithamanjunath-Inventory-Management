import EmptyState from './EmptyState.jsx';

export default function DataTable({ columns, rows, getRowKey = (row) => row.id, emptyTitle = 'Nothing to show yet', emptyDescription = 'Items will appear here when they are available.' }) {
  if (!rows.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full border-collapse text-left text-xs">
        <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          <tr>{columns.map((column) => <th key={column.key} scope="col" className="whitespace-nowrap px-4 py-3">{column.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {rows.map((row) => (
            <tr key={getRowKey(row)} className="hover:bg-slate-50/80">
              {columns.map((column) => (
                <td key={column.key} className="whitespace-nowrap px-4 py-3.5">
                  {column.render ? column.render(row[column.key], row) : (row[column.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
