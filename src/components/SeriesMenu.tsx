import { useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@tangle-network/ui/primitives';

export default function SeriesMenu({ sections }: { sections: { slug: string; title: string }[] }) {
  const destination = useRef<HTMLElement | null>(null);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">Browse series <ChevronDown aria-hidden /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={12} className="blog-series-menu"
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
