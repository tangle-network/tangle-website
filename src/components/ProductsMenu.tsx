import { Activity, ChevronDown, Route, SquareTerminal, Telescope } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, IconTile, type CategoryTone } from '@tangle-network/ui/primitives';

// The header's Products menu: Brand's DropdownMenu (Radix underneath, so arrow keys move between products, Enter opens
// one, Escape closes and returns focus to the trigger), one row per product with its mark and one line. Header.astro
// renders it as an island; below 1000 px the header's phone menu lists the same products with the same ProductMark.

export type Product = { label: string; href: string; line: string; icon: keyof typeof ICONS; tone: CategoryTone };

const ICONS = { terminal: SquareTerminal, route: Route, telescope: Telescope, activity: Activity };

/** A product's mark: its icon on its tone, from Brand's IconTile. Decorative, since the product's name sits beside it. */
export function ProductMark({ icon, tone, size = 'lg' }: Pick<Product, 'icon' | 'tone'> & { size?: 'md' | 'lg' }) {
  const Icon = ICONS[icon];
  return <IconTile tone={tone} size={size} icon={<Icon strokeWidth={1.75} />} />;
}

export default function ProductsMenu({ products }: { products: Product[] }) {
  return (
    // Not modal: the page keeps scrolling and the header's other links take the first click while the menu is open.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className="site-header-products">
        Products
        <ChevronDown aria-hidden="true" className="site-header-chevron" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={10} className="site-products">
        {products.map((product) => (
          <DropdownMenuItem key={product.href} asChild className="site-product">
            <a href={product.href} data-track={`header-product-${product.label.toLowerCase()}`}>
              <ProductMark icon={product.icon} tone={product.tone} />
              <span className="site-product-text">
                <span className="site-product-name">{product.label}</span>
                <span className="site-product-line">{product.line}</span>
              </span>
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
