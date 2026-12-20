import { type ComponentPropsWithoutRef, type ReactElement, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@tangle-network/ui/primitives';
import { ixSelected } from '@tangle-network/ui/presentation';
import { currentSection, NAV_LINKS, PRODUCTS, SIGN_IN } from '../data/nav.mjs';

type MenuProps = ComponentPropsWithoutRef<typeof DropdownMenuContent> & {
  trigger: (open: boolean) => ReactElement;
  closeOn?: string;
};

function SiteMenu({ trigger, closeOn, ...content }: MenuProps) {
  const [open, setOpen] = useState(false);

  // A portalled menu can outlive its trigger when a tablet rotates across the header breakpoint.
  useEffect(() => {
    if (!open || !closeOn) return;
    const media = window.matchMedia(closeOn);
    const close = () => setOpen(false);
    media.addEventListener('change', close);
    return () => media.removeEventListener('change', close);
  }, [open, closeOn]);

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


// On phones the product rows sit directly in the main menu, above the rest of the header links.
export function ProductsMenu({ mobilePath }: { mobilePath?: string }) {
  const mobile = mobilePath !== undefined;
  const keyboardEntry = useRef(false);
  const firstProduct = useRef<HTMLAnchorElement>(null);
  const rememberOpeningKey = (event: React.KeyboardEvent) => {
    keyboardEntry.current = ['ArrowDown', 'Enter', ' '].includes(event.key);
  };
  return (
    <SiteMenu
      closeOn="(width >= 62.5rem)"
      align={mobile ? 'end' : 'start'}
      sideOffset={12}
      collisionPadding={12}
      className="site-products"
      data-cta-placement="header"
      onFocus={event => {
        // An opening key can reach the hydrated trigger before Radix installs its document key listener.
        if (keyboardEntry.current && event.target === event.currentTarget) {
          keyboardEntry.current = false;
          firstProduct.current?.focus({ preventScroll: true });
        }
      }}
      trigger={open => mobile ? (
        <Button onKeyDownCapture={rememberOpeningKey} variant="secondary" size="icon" className="site-header-menu" aria-label="Main menu">
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
        </Button>
      ) : (
        <Button onKeyDownCapture={rememberOpeningKey} variant="ghost" className="site-header-products">
          Products <ChevronDown aria-hidden />
        </Button>
      )}>
      {mobile && <DropdownMenuLabel>Products</DropdownMenuLabel>}
      <DropdownMenuGroup>
        {PRODUCTS.map(({ label, href, line, icon }, index) => {
          return (
            <DropdownMenuItem key={href} asChild textValue={label} className="site-product">
              <a ref={index === 0 ? firstProduct : undefined} href={href} data-track={`${mobile ? 'mobile-menu' : 'header'}-product-${label.toLowerCase()}`}>
                <span className="site-product-sprite" data-product={icon} aria-hidden="true" />
                <span className="site-product-text">
                  <strong>{label}</strong>
                  <span>{line}</span>
                </span>
                <ArrowUpRight className="site-product-arrow" aria-hidden />
              </a>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuGroup>
      {mobile && (
        <>
          <DropdownMenuSeparator />
          {NAV_LINKS.map(({ label, href }) => (
            <DropdownMenuItem key={href} asChild className={ixSelected}>
              <a href={href} aria-current={currentSection(mobilePath, href) ? 'page' : undefined}>{label}</a>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <a href={SIGN_IN} data-cta="mobile-menu-sign-in" data-track="mobile-menu-sign-in">Sign in</a>
          </DropdownMenuItem>
        </>
      )}
    </SiteMenu>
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
