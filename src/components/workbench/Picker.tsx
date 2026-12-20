import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';

type Option = { id: string; name: string; logo?: string };
type Props = { options: Option[]; value: string; label: string; onChange: (value: string) => void };

export function Picker({ options, value, label, onChange }: Props) {
  const current = options.find(option => value === option.id) ?? options[0];
  if (options.length < 2) return <strong>{current?.name}</strong>;
  return <Select value={current.id} onValueChange={onChange}>
    <SelectTrigger size={current.logo ? 'sm' : 'lg'} aria-label={label}>
      <SelectValue>
        {current.logo && <img src={current.logo} alt="" width="23" height="23" />}{current.name}
      </SelectValue>
    </SelectTrigger>
    <SelectContent data-theme="website">
      {options.map(({ id, name, logo }) => <SelectItem value={id} key={id} textValue={name}>
        <span className="inline-flex items-center gap-2">
          {logo && <img src={logo} alt="" width="20" height="20" />}{name}
        </span>
      </SelectItem>)}
    </SelectContent>
  </Select>;
}
