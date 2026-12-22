/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { ReceiptView } from './components/ReceiptView';
import { CatalogPage } from './pages/CatalogPage';
import { AdminPage } from './pages/AdminPage';
import { DEFAULT_STORE_CONFIG } from './lib/constants';
import { testConnection } from './lib/firebase';
import { fetchActiveProducts, fetchStoreConfig } from './lib/firestoreStore';
import type { CartItem, OrderRecord, Product, StoreConfig } from './types/store';

type RouteView = 'catalog' | 'admin' | 'receipt';

function getInitialRoute(): RouteView {
  if (typeof window === 'undefined') return 'catalog';
  const path = window.location.pathname;
  if (path.startsWith('/admin')) return 'admin';
  return 'catalog';
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(getInitialRoute);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<{ product: Product; showcase: boolean } | null>(null);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);

  // Admin Bearer token stays strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadPublicCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [cfg, prods] = await Promise.all([
        fetchStoreConfig().catch(() => DEFAULT_STORE_CONFIG),
        fetchActiveProducts().catch(() => []),
      ]);
      setStoreConfig(cfg);
      setProducts(prods);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const navigateTo = (next: RouteView) => {
    setRoute(next);
    const targetPath = next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToSection = (sectionId: string) => {
    if (route !== 'catalog') {
      navigateTo('catalog');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(50, item.quantity + 1) }
            : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          title: product.title,
          price: product.price,
          quantity: 1,
          isCustomizable: product.isCustomizable,
          imageUrl: product.imageUrl,
          mercadoPagoUrl: product.mercadoPagoUrl,
          weightGrams: product.weightGrams || 350,
          productionDays: product.productionDays || storeConfig.defaultProductionDays || 6,
        },
      ];
    });
    setToast(`"${product.title}" adicionado à sacola.`);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleOrderCreated = (order: OrderRecord) => {
    setActiveOrder(order);
    setCart([]);
    setCartOpen(false);
    setRoute('receipt');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F4F5F6] text-[#1F2429]">
        <Header
          currentRoute={route}
          cartCount={cartCount}
          onNavigateCatalog={() => navigateTo('catalog')}
          onNavigateSection={navigateToSection}
          onOpenCart={() => setCartOpen(true)}
        />

        <div className="flex-1">
          {route === 'catalog' && (
            <CatalogPage
              products={products}
              loading={loadingCatalog}
              storeConfig={storeConfig}
              onSelectProduct={(product, showcase) => setSelectedProduct({ product, showcase })}
              onAddToCart={handleAddToCart}
            />
          )}

          {route === 'admin' && (
            <AdminPage
              storeConfig={storeConfig}
              adminToken={adminToken}
              onTokenChange={setAdminToken}
              onDataChanged={loadPublicCatalog}
              onBackToCatalog={() => navigateTo('catalog')}
            />
          )}

          {route === 'receipt' && activeOrder && (
            <ReceiptView
              order={activeOrder}
              storeConfig={storeConfig}
              onOrderUpdated={(updated) => setActiveOrder(updated)}
              onBackToCatalog={() => navigateTo('catalog')}
            />
          )}
        </div>

        <Footer
          storeConfig={storeConfig}
          onNavigateCatalog={() => navigateTo('catalog')}
          onNavigateAdmin={() => navigateTo('admin')}
        />

        {selectedProduct && (
          <ProductModal
            product={selectedProduct.product}
            storeConfig={storeConfig}
            isShowcaseOnly={selectedProduct.showcase}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={handleAddToCart}
          />
        )}

        <CartDrawer
          isOpen={cartOpen}
          items={cart}
          storeConfig={storeConfig}
          onClose={() => setCartOpen(false)}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onOrderCreated={handleOrderCreated}
        />

        {toast && (
          <div
            role="status"
            className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1F2429] text-white text-xs font-medium px-4 py-2.5 shadow-md flex items-center gap-3 whitespace-nowrap"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => {
                setToast(null);
                setCartOpen(true);
              }}
              className="underline underline-offset-4 cursor-pointer"
            >
              Ver sacola
            </button>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
