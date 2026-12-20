import { useEffect, useState } from 'react';
import { Activity, ChevronDown, Menu, Route, SquareTerminal, Telescope, X } from 'lucide-react';
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, IconTile,
} from '@tangle-network/ui/primitives';
import { ixSelected } from '@tangle-network/ui/presentation';
import { currentSection, NAV_LINKS, PRODUCTS, SIGN_IN } from '../data/nav.mjs';

const icons = { terminal: SquareTerminal, route: Route, telescope: Telescope, activity: Activity };

// On phones the product rows sit directly in the main menu, above the rest of the header links.
export default function ProductsMenu({ mobilePath }: { mobilePath?: string }) {
  const mobile = mobilePath !== undefined;
  const [open, setOpen] = useState(false);

  // A portalled menu outlives its trigger when a tablet rotates across the header breakpoint.
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(width >= 62.5rem)');
    const close = () => setOpen(false);
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, [open]);

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        {mobile ? (
          <Button variant="secondary" size="icon" className="site-header-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}>
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </Button>
        ) : (
          <Button variant="ghost" className="site-header-products">
            Products <ChevronDown aria-hidden />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={mobile ? 'end' : 'start'} sideOffset={12} collisionPadding={12}
        className="site-products" aria-label={mobile ? 'Main navigation' : 'Products'} data-cta-placement="header">
        {mobile && <DropdownMenuLabel>Products</DropdownMenuLabel>}
        <DropdownMenuGroup>
          {PRODUCTS.map(({ label, href, line, icon, tone }) => {
            const Icon = icons[icon];
            return (
              <DropdownMenuItem key={href} asChild textValue={label} className="site-product">
                <a href={href} data-track={`${mobile ? 'mobile-menu' : 'header'}-product-${label.toLowerCase()}`}>
                  <IconTile tone={tone} size="lg" icon={<Icon strokeWidth={1.75} />} />
                  <span className="site-product-text">
                    <strong>{label}</strong>
                    <span>{line}</span>
                  </span>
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
