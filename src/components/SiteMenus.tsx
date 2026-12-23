import { type ComponentPropsWithoutRef, type ReactElement, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@tangle-network/ui/primitives';

type MenuProps = ComponentPropsWithoutRef<typeof DropdownMenuContent> & {
  trigger: (open: boolean) => ReactElement;
};

function SiteMenu({ trigger, ...content }: MenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild
        // Open on click. On touch, a menu opened on pointer-down can select a row on the same tap.
        onPointerDownCapture={event => { if (event.button === 0 && !event.ctrlKey) event.stopPropagation(); }}
        onClick={() => setOpen(value => !value)}>
        {trigger(open)}
      </DropdownMenuTrigger>
      <DropdownMenuContent {...content} />
    </DropdownMenu>
  );
}

export function SeriesMenu({ sections }: { sections: { slug: string; title: string }[] }) {
  const destination = useRef<HTMLElement | null>(null);
  return (
    <SiteMenu
      align="end"
      collisionPadding={12}
      className="blog-series-menu"
      trigger={() => <Button variant="outline">Browse series <ChevronDown aria-hidden /></Button>}
      onCloseAutoFocus={(event) => {
        // On a jump the reader continues at the selected heading. Escape still returns to the trigger.
        if (!destination.current) return;
        event.preventDefault();
        destination.current.focus({ preventScroll: true });
        destination.current = null;
      }}>
      {sections.map(({ slug, title }) => (
        <DropdownMenuItem key={slug} asChild onSelect={() => { destination.current = document.getElementById(slug); }}>
          <a href={`#${slug}`}>{title}</a>
        </DropdownMenuItem>
      ))}
    </SiteMenu>
  );
}

export function ExampleTopicPicker({ label, value, options, choose }: {
  label: string; value: string; options: { id: string; label: string }[]; choose: (value: string) => void;
}) {
  const current = options.find(item => item.id === value);
  return (
    <SiteMenu
      align="start"
      sideOffset={4}
      className="ce-menu"
      aria-label={label}
      trigger={() => (
        <Button variant="outline" aria-label={`${label}, ${current?.label}`}>
          <span>{current?.label}</span><span aria-hidden="true">▾</span>
        </Button>
      )}>
      <DropdownMenuRadioGroup value={value}>
        {options.map(item => (
          <DropdownMenuRadioItem className="ce-option" value={item.id} key={item.id} onSelect={() => choose(item.id)}>
            {item.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </SiteMenu>
  );
}
