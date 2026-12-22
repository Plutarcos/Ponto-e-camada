import { ShoppingBag } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  currentRoute: 'catalog' | 'admin' | 'receipt';
  cartCount: number;
  onNavigateCatalog: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenCart: () => void;
}

export function Header({
  currentRoute,
  cartCount,
  onNavigateCatalog,
  onNavigateSection,
  onOpenCart,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-40 bg-[#F4F5F6]/95 backdrop-blur-sm border-b border-[#DCE0E5]">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateCatalog();
          }}
          className="inline-flex items-center gap-2.5 text-[#1F2429] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F2429]"
        >
          <BrandMark className="w-7 h-7 shrink-0" />
          <span className="font-display text-lg font-semibold tracking-tight">
            Ponto &amp; Camada
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A535D]">
          <button
            type="button"
            onClick={() => (currentRoute === 'catalog' ? onNavigateSection('catalogo') : onNavigateCatalog())}
            className="hover:text-[#1F2429] transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:underline underline-offset-4"
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('personalizados')}
            className="hover:text-[#1F2429] transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:underline underline-offset-4"
          >
            Personalizados
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('como-funciona')}
            className="hover:text-[#1F2429] transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:underline underline-offset-4"
          >
            Como funciona
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('contato')}
            className="hover:text-[#1F2429] transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:underline underline-offset-4"
          >
            Contato
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2429]"
            aria-label={`Abrir carrinho com ${cartCount} ${cartCount === 1 ? 'item' : 'itens'}`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              {cartCount > 0 ? `Sacola (${cartCount})` : 'Sacola'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
