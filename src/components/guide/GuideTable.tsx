import { DataTable, ProductMark } from '@tangle-network/ui/primitives';
import '@tangle-network/ui/styles/presentation.css';
import { inlineHtml } from '../../data/inline';

// A guide's table, in the shared table part: on a phone each row stands on its own, so its source stays on the screen.
// Cells are the guide's own strings, whose links and `code` inline.ts writes for the page and for its Markdown copy.
export default function GuideTable({ head, rows, logos }: { head: string[]; rows: string[][]; logos?: (string | undefined)[] }) {
  return (
    <DataTable label={head.join(', ')} rows={rows} rowKey={(row) => row[0]!} columns={head.map((header, column) => ({
      key: String(column), header, primary: column === 0,
      align: rows.every((row) => row[column]!.startsWith('$')) ? 'end' as const : 'start' as const,
      cell: (row: string[], index: number) => {
        const text = <span dangerouslySetInnerHTML={{ __html: inlineHtml(row[column]!) }} />;
        return column === 0 && logos ? <span className="guide-brand"><ProductMark name={row[column]!} src={logos[index]} size={24} decorative />{text}</span> : text;
      },
    }))} />
  );
}
