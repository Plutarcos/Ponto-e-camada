import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  ExternalLink,
  KeyRound,
  LogOut,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { SafeImage } from '../components/SafeImage';
import {
  getAdminAuthStatus,
  loginAdminPassword,
  logoutAdminSession,
  setupAdminPassword,
  uploadImageFile,
} from '../lib/api';
import {
  BRAND_ASSETS,
  buildWhatsAppUrl,
  CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONE,
} from '../lib/constants';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import {
  createProduct,
  deleteOrderAdmin,
  deleteProduct,
  fetchAllProductsAdmin,
  fetchOrdersAdmin,
  saveStoreConfig,
  seedInitialCatalogAdmin,
  updateOrderStatusAdmin,
  updateProduct,
} from '../lib/firestoreStore';
import { formatBRL, formatCep } from '../lib/validation';
import type {
  OrderRecord,
  OrderStatus,
  Product,
  ProductCategory,
  ProductInput,
  StoreConfig,
} from '../types/store';

interface AdminPageProps {
  storeConfig: StoreConfig;
  adminToken: string | null;
  onTokenChange: (token: string | null) => void;
  onDataChanged: () => void;
  onBackToCatalog: () => void;
}

const EMPTY_PRODUCT: ProductInput = {
  title: '',
  description: '',
  category: 'bonecos',
  price: 169.9,
  imageUrl: BRAND_ASSETS.dollsHero,
  mercadoPagoUrl: '',
  isCustomizable: true,
  productionDays: 6,
  weightGrams: 350,
  dimensions: '14 cm de altura',
  featured: false,
  active: true,
};

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'aguardando_pagamento',
  'pagamento_confirmado',
  'em_confeccao',
  'enviado',
  'entregue',
  'cancelado',
];

export function AdminPage({
  storeConfig,
  adminToken,
  onTokenChange,
  onDataChanged,
  onBackToCatalog,
}: AdminPageProps) {
  // Password gate state (server-verified scrypt + HMAC Bearer token in memory only)
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [passwordConfigured, setPasswordConfigured] = useState(true);
  const [authSource, setAuthSource] = useState<'env' | 'claimed' | 'unset'>('unset');
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Firebase Auth Google verification state (required by Firestore security rules)
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [fbAuthLoading, setFbAuthLoading] = useState(false);
  const [fbAuthError, setFbAuthError] = useState('');

  // Dashboard tabs & data
  const [activeTab, setActiveTab] = useState<'products' | 'orders' | 'settings'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Product form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [productForm, setProductForm] = useState<ProductInput>(EMPTY_PRODUCT);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  // Config form
  const [configForm, setConfigForm] = useState<StoreConfig>(storeConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setConfigForm(storeConfig);
  }, [storeConfig]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    getAdminAuthStatus()
      .then((res) => {
        if (!active) return;
        if (!res.available) {
          onTokenChange('firebase_only');
          return;
        }
        setPasswordConfigured(res.configured);
        setAuthSource(res.source);
      })
      .catch(() => {
        if (!active) return;
        onTokenChange('firebase_only');
      })
      .finally(() => {
        if (active) setAuthStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onTokenChange]);

  const isGoogleAdmin = Boolean(
    fbUser && fbUser.emailVerified && fbUser.email === ADMIN_EMAIL,
  );

  const loadAdminData = useCallback(async () => {
    if (!adminToken || !isGoogleAdmin) return;
    setLoadingData(true);
    try {
      const [prods, ords] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchOrdersAdmin(),
      ]);
      setProducts(prods);
      setOrders(ords);
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? 'Erro ao carregar dados do banco. Verifique sua conexão Google autorizada.'
            : 'Erro ao carregar painel.',
      });
    } finally {
      setLoadingData(false);
    }
  }, [adminToken, isGoogleAdmin]);

  useEffect(() => {
    if (adminToken && isGoogleAdmin) {
      loadAdminData();
    }
  }, [adminToken, isGoogleAdmin, loadAdminData]);

  const orderMetrics = useMemo(() => {
    const totalOrders = orders.length;
    const awaiting = orders.filter((o) => o.status === 'aguardando_pagamento').length;
    const producing = orders.filter((o) => o.status === 'em_confeccao').length;
    const gross = orders
      .filter((o) => o.status !== 'cancelado')
      .reduce((sum, o) => sum + o.total, 0);
    return { totalOrders, awaiting, producing, gross };
  }, [orders]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      if (!passwordConfigured) {
        if (passwordInput.length < 6) {
          setAuthError('Escolha uma senha com pelo menos 6 caracteres.');
          setAuthSubmitting(false);
          return;
        }
        if (passwordInput !== passwordConfirm) {
          setAuthError('As duas senhas não coincidem.');
          setAuthSubmitting(false);
          return;
        }
        const res = await setupAdminPassword(passwordInput);
        setPasswordConfigured(true);
        setAuthSource('claimed');
        onTokenChange(res.token);
      } else {
        const res = await loginAdminPassword(passwordInput);
        onTokenChange(res.token);
      }
      setPasswordInput('');
      setPasswordConfirm('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGoogleConnect = async () => {
    setFbAuthError('');
    setFbAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL) {
        setFbAuthError(
          `Esta conta (${cred.user.email}) não está autorizada para gerenciar a loja. Entre com ${ADMIN_EMAIL}.`,
        );
      }
    } catch (err) {
      setFbAuthError(
        err instanceof Error ? 'Não foi possível conectar a conta Google.' : 'Erro de login.',
      );
    } finally {
      setFbAuthLoading(false);
    }
  };

  const handleLogoutAll = async () => {
    await logoutAdminSession().catch(() => undefined);
    await signOut(auth).catch(() => undefined);
    onTokenChange(null);
  };

  const openNewProductForm = () => {
    setEditingId(null);
    setProductForm({
      ...EMPTY_PRODUCT,
      productionDays: storeConfig.defaultProductionDays || 6,
    });
    setShowProductForm(true);
    setFeedback(null);
  };

  const openEditProductForm = (product: Product) => {
    setEditingId(product.id);
    setProductForm({
      title: product.title,
      description: product.description,
      category: product.category,
      price: product.price,
      imageUrl: product.imageUrl,
      mercadoPagoUrl: product.mercadoPagoUrl,
      isCustomizable: product.isCustomizable,
      productionDays: product.productionDays,
      weightGrams: product.weightGrams,
      dimensions: product.dimensions,
      featured: product.featured,
      active: product.active,
    });
    setShowProductForm(true);
    setFeedback(null);
  };

  const handleProductPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const uploaded = await uploadImageFile(file);
      setProductForm((prev) => ({ ...prev, imageUrl: uploaded.url }));
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao enviar foto do produto.',
      });
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setFeedback(null);
    try {
      if (editingId) {
        await updateProduct(editingId, productForm);
        setFeedback({ type: 'ok', text: 'Produto atualizado com sucesso.' });
      } else {
        await createProduct(productForm);
        setFeedback({ type: 'ok', text: 'Novo produto adicionado ao catálogo.' });
      }
      setShowProductForm(false);
      setEditingId(null);
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao salvar produto.',
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleActive = async (product: Product) => {
    try {
      await updateProduct(product.id, {
        title: product.title,
        description: product.description,
        category: product.category,
        price: product.price,
        imageUrl: product.imageUrl,
        mercadoPagoUrl: product.mercadoPagoUrl,
        isCustomizable: product.isCustomizable,
        productionDays: product.productionDays,
        weightGrams: product.weightGrams,
        dimensions: product.dimensions,
        featured: product.featured,
        active: !product.active,
      });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao alterar visibilidade.',
      });
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteProduct(id);
      setConfirmDeleteProductId(null);
      setFeedback({ type: 'ok', text: 'Produto removido do catálogo.' });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao remover produto.',
      });
    }
  };

  const handleSeedExamples = async () => {
    setFeedback(null);
    try {
      const count = await seedInitialCatalogAdmin();
      setFeedback({
        type: 'ok',
        text: `${count} peças iniciais adicionadas! Agora edite cada uma para inserir seu link do Mercado Pago.`,
      });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível carregar exemplos.',
      });
    }
  };

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatusAdmin(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      setFeedback({ type: 'ok', text: 'Status do pedido atualizado.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao atualizar status.',
      });
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await deleteOrderAdmin(orderId);
      setConfirmDeleteOrderId(null);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setFeedback({ type: 'ok', text: 'Pedido excluído.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao excluir pedido.',
      });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setFeedback(null);
    try {
      await saveStoreConfig(configForm);
      setFeedback({ type: 'ok', text: 'Configurações da loja salvas com sucesso.' });
      onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao salvar configurações.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  // Screen 1: Admin passcode login or one-time initial password setup
  if (!adminToken) {
    return (
      <main className="max-w-[460px] mx-auto px-5 py-16">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#5A636E] hover:text-[#1F2429] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar ao catálogo</span>
        </button>

        <div className="bg-white border border-[#DCE0E5] p-8">
          <div className="flex items-center gap-3 mb-6">
            <BrandMark className="w-8 h-8" />
            <div>
              <h1 className="font-display text-xl font-semibold text-[#1F2429]">
                Painel administrativo
              </h1>
              <p className="text-xs text-[#646E7A]">Acesso interno · Ponto &amp; Camada</p>
            </div>
          </div>

          {authStatusLoading ? (
            <p className="text-sm text-[#646E7A] py-6">Verificando acesso...</p>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              {!passwordConfigured ? (
                <p className="text-xs text-[#374049] bg-[#F4F5F6] border border-[#E1E5EA] p-3 leading-relaxed">
                  <strong>Configuração inicial:</strong> escolha uma senha para proteger o painel da loja agora. Antes de divulgar o site, você também pode definir <code className="font-mono">ADMIN_PASSWORD</code> nas variáveis de ambiente.
                </p>
              ) : (
                <p className="text-sm text-[#5A636E]">
                  Digite sua senha para adicionar ou remover produtos, links do Mercado Pago e ver pedidos personalizados.
                </p>
              )}

              <div>
                <label htmlFor="admin-pass" className="block text-xs font-medium text-[#1F2429] mb-1.5">
                  {passwordConfigured ? 'Senha do painel' : 'Nova senha (mínimo 6 caracteres)'}
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                  autoComplete={passwordConfigured ? 'current-password' : 'new-password'}
                />
              </div>

              {!passwordConfigured && (
                <div>
                  <label htmlFor="admin-pass-confirm" className="block text-xs font-medium text-[#1F2429] mb-1.5">
                    Confirmar senha
                  </label>
                  <input
                    id="admin-pass-confirm"
                    type="password"
                    required
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    autoComplete="new-password"
                  />
                </div>
              )}

              {authError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer disabled:opacity-60"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {authSubmitting
                    ? 'Verificando...'
                    : passwordConfigured
                    ? 'Entrar no painel'
                    : 'Definir senha e entrar'}
                </span>
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  // Screen 2: Connect authorized Google account so Firestore security rules allow product/order management
  if (!isGoogleAdmin) {
    return (
      <main className="max-w-[500px] mx-auto px-5 py-16">
        <div className="bg-white border border-[#DCE0E5] p-8 space-y-5">
          <div className="flex items-center gap-3">
            <BrandMark className="w-8 h-8" />
            <div>
              <h1 className="font-display text-xl font-semibold text-[#1F2429]">
                Confirmar conta proprietária
              </h1>
              <p className="text-xs text-[#646E7A]">Segurança adicional para salvar no catálogo</p>
            </div>
          </div>

          <p className="text-sm text-[#4A535D] leading-relaxed">
            Sua senha do painel foi aceita. Para liberar a edição de produtos e leitura de dados dos clientes com segurança, conecte sua conta Google autorizada (<span className="font-mono text-xs text-[#1F2429]">{ADMIN_EMAIL}</span>).
          </p>

          {fbUser && fbUser.email !== ADMIN_EMAIL && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3">
              Conectado como {fbUser.email}. Troque para {ADMIN_EMAIL} para continuar.
            </p>
          )}

          {fbAuthError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3">
              {fbAuthError}
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleGoogleConnect}
              disabled={fbAuthLoading}
              className="w-full py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer disabled:opacity-60"
            >
              {fbAuthLoading ? 'Conectando...' : 'Conectar conta Google'}
            </button>
            <button
              type="button"
              onClick={handleLogoutAll}
              className="w-full py-2.5 border border-[#CBD1D8] text-[#4A535D] text-xs font-medium hover:border-[#1F2429] hover:text-[#1F2429] transition-colors cursor-pointer"
            >
              Sair
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Screen 3: Full Admin Dashboard
  return (
    <main className="max-w-[1200px] mx-auto px-5 md:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE0E5] mb-6">
        <div>
          <p className="text-xs text-[#646E7A] mb-1">
            Painel interno · {fbUser?.email}
            {authSource === 'claimed' ? ' · Defina ADMIN_PASSWORD nas variáveis antes de publicar' : ''}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2429] tracking-tight">
            Gestão Ponto &amp; Camada
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#CBD1D8] bg-white text-xs font-medium text-[#1F2429] hover:border-[#1F2429] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ver loja</span>
          </button>
          <button
            type="button"
            onClick={handleLogoutAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#CBD1D8] bg-white text-xs font-medium text-[#4A535D] hover:text-rose-700 hover:border-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white border border-[#E1E5EA] p-5">
          <p className="text-xs text-[#646E7A]">Produtos cadastrados</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2429] tabular-nums mt-1">
            {products.length}
          </p>
        </div>
        <div className="bg-white border border-[#E1E5EA] p-5">
          <p className="text-xs text-[#646E7A]">Pedidos registrados</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2429] tabular-nums mt-1">
            {orderMetrics.totalOrders}
          </p>
        </div>
        <div className="bg-white border border-[#E1E5EA] p-5">
          <p className="text-xs text-[#646E7A]">Em confecção</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2429] tabular-nums mt-1">
            {orderMetrics.producing}
          </p>
        </div>
        <div className="bg-white border border-[#E1E5EA] p-5">
          <p className="text-xs text-[#646E7A]">Total em pedidos</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2429] tabular-nums mt-1">
            {formatBRL(orderMetrics.gross)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="inline-flex p-1 bg-[#E8EAED]">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${
              activeTab === 'products' ? 'bg-white text-[#1F2429] shadow-xs' : 'text-[#5A636E] hover:text-[#1F2429]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Produtos ({products.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${
              activeTab === 'orders' ? 'bg-white text-[#1F2429] shadow-xs' : 'text-[#5A636E] hover:text-[#1F2429]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Pedidos ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${
              activeTab === 'settings' ? 'bg-white text-[#1F2429] shadow-xs' : 'text-[#5A636E] hover:text-[#1F2429]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Configurações</span>
          </button>
        </div>

        {activeTab === 'products' && (
          <div className="flex items-center gap-2.5">
            {products.length === 0 && (
              <button
                type="button"
                onClick={handleSeedExamples}
                className="px-4 py-2 border border-[#1F2429] text-xs font-medium text-[#1F2429] hover:bg-white transition-colors cursor-pointer"
              >
                Carregar 6 peças iniciais
              </button>
            )}
            <button
              type="button"
              onClick={openNewProductForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F2429] text-white text-xs font-medium hover:bg-[#313942] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar produto</span>
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`mb-6 p-3.5 text-sm border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB: PRODUTOS */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white border border-[#DCE0E5] p-6 md:p-8 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#E6E9ED] pb-4">
                <h2 className="font-display text-lg font-semibold text-[#1F2429]">
                  {editingId ? 'Editar produto' : 'Novo produto no catálogo'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowProductForm(false);
                    setEditingId(null);
                  }}
                  className="text-xs text-[#646E7A] hover:text-[#1F2429] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="p-title" className="block text-xs font-medium text-[#1F2429] mb-1">
                    Nome da peça *
                  </label>
                  <input
                    id="p-title"
                    type="text"
                    required
                    value={productForm.title}
                    onChange={(e) => setProductForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Ex: Boneco 3D Casal Personalizado"
                    className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                  />
                </div>

                <div>
                  <label htmlFor="p-cat" className="block text-xs font-medium text-[#1F2429] mb-1">
                    Categoria *
                  </label>
                  <select
                    id="p-cat"
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm((p) => ({
                        ...p,
                        category: e.target.value as ProductCategory,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#CBD1D8] bg-white focus:outline-none focus:border-[#1F2429]"
                  >
                    {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="p-desc" className="block text-xs font-medium text-[#1F2429] mb-1">
                  Descrição *
                </label>
                <textarea
                  id="p-desc"
                  rows={3}
                  required
                  value={productForm.description}
                  onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Explique materiais, tamanho e como funciona a personalização..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="p-price" className="block text-xs font-medium text-[#1F2429] mb-1">
                    Preço (R$) *
                  </label>
                  <input
                    id="p-price"
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm((p) => ({ ...p, price: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
                  />
                </div>
                <div>
                  <label htmlFor="p-days" className="block text-xs font-medium text-[#1F2429] mb-1">
                    Prazo (dias úteis) *
                  </label>
                  <input
                    id="p-days"
                    type="number"
                    min="1"
                    max="60"
                    required
                    value={productForm.productionDays}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, productionDays: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
                  />
                </div>
                <div>
                  <label htmlFor="p-weight" className="block text-xs font-medium text-[#1F2429] mb-1">
                    Peso frete (g) *
                  </label>
                  <input
                    id="p-weight"
                    type="number"
                    min="50"
                    max="10000"
                    required
                    value={productForm.weightGrams}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, weightGrams: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
                  />
                </div>
                <div>
                  <label htmlFor="p-dim" className="block text-xs font-medium text-[#1F2429] mb-1">
                    Medidas
                  </label>
                  <input
                    id="p-dim"
                    type="text"
                    value={productForm.dimensions}
                    onChange={(e) => setProductForm((p) => ({ ...p, dimensions: e.target.value }))}
                    placeholder="Ex: 14 cm x 9 cm"
                    className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="p-mp" className="block text-xs font-medium text-[#1F2429] mb-1">
                  Link de pagamento do Mercado Pago (https://mpago.la/...)
                </label>
                <input
                  id="p-mp"
                  type="url"
                  value={productForm.mercadoPagoUrl}
                  onChange={(e) => setProductForm((p) => ({ ...p, mercadoPagoUrl: e.target.value }))}
                  placeholder="https://mpago.la/seu-link"
                  className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono focus:outline-none focus:border-[#1F2429]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#1F2429]">Foto do produto *</label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-20 h-16 bg-[#ECEDEF] border border-[#DCE0E5] overflow-hidden shrink-0">
                    <SafeImage src={productForm.imageUrl} alt="Prévia do produto" className="w-full h-full object-cover" />
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 border border-[#1F2429] text-xs font-medium text-[#1F2429] hover:bg-[#F4F5F6] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? 'Enviando...' : 'Enviar foto'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProductPhotoUpload}
                      disabled={uploadingPhoto}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setProductForm((p) => ({ ...p, imageUrl: BRAND_ASSETS.dollsHero }))}
                    className="px-3 py-2 text-xs text-[#4A535D] border border-[#DCE0E5] hover:border-[#1F2429] cursor-pointer"
                  >
                    Usar foto Bonecos
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductForm((p) => ({ ...p, imageUrl: BRAND_ASSETS.studioThanks }))}
                    className="px-3 py-2 text-xs text-[#4A535D] border border-[#DCE0E5] hover:border-[#1F2429] cursor-pointer"
                  >
                    Usar foto Estúdio
                  </button>
                </div>
                <input
                  type="text"
                  value={productForm.imageUrl}
                  onChange={(e) => setProductForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="/uploads/... ou https://..."
                  className="w-full px-3 py-2 text-xs border border-[#CBD1D8] font-mono focus:outline-none focus:border-[#1F2429]"
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-[#1F2429] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isCustomizable}
                    onChange={(e) => setProductForm((p) => ({ ...p, isCustomizable: e.target.checked }))}
                    className="accent-[#1F2429]"
                  />
                  <span>Boneco personalizado (exige foto e descrição após compra)</span>
                </label>

                <label className="inline-flex items-center gap-2 text-sm text-[#1F2429] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.active}
                    onChange={(e) => setProductForm((p) => ({ ...p, active: e.target.checked }))}
                    className="accent-[#1F2429]"
                  />
                  <span>Visível no catálogo</span>
                </label>
              </div>

              <div className="pt-3 flex gap-3">
                <button
                  type="submit"
                  disabled={savingProduct || uploadingPhoto}
                  className="px-6 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingProduct ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Publicar produto'}
                </button>
              </div>
            </form>
          )}

          {loadingData ? (
            <p className="text-sm text-[#646E7A] py-8">Carregando produtos...</p>
          ) : products.length === 0 ? (
            <div className="bg-white border border-[#DCE0E5] p-10 text-center">
              <p className="font-display text-lg font-medium text-[#1F2429] mb-2">
                Nenhum produto salvo no banco ainda
              </p>
              <p className="text-sm text-[#646E7A] mb-5">
                Adicione seu primeiro item acima ou carregue as 6 peças iniciais da Ponto &amp; Camada para editar os links do Mercado Pago.
              </p>
              <button
                type="button"
                onClick={handleSeedExamples}
                className="px-5 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer"
              >
                Carregar 6 peças iniciais
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#DCE0E5] overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8F9FA] border-b border-[#E6E9ED] text-xs text-[#646E7A]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Produto</th>
                    <th className="py-3 px-4 font-medium">Preço</th>
                    <th className="py-3 px-4 font-medium">Mercado Pago</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF2]">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-[#FAFBFB]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-10 bg-[#ECEDEF] shrink-0 overflow-hidden">
                            <SafeImage src={product.imageUrl} alt={product.title} className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <p className="font-medium text-[#1F2429]">{product.title}</p>
                            <p className="text-xs text-[#646E7A]">
                              {CATEGORY_LABELS[product.category]} · {product.productionDays}d úteis
                              {product.isCustomizable ? ' · Personalizado' : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#1F2429] whitespace-nowrap">
                        {formatBRL(product.price)}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        {product.mercadoPagoUrl ? (
                          <a
                            href={product.mercadoPagoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#007EB5] hover:underline"
                          >
                            <span>Link ativo</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-amber-800">Pendente (usa WhatsApp/padrão)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(product)}
                          className={`underline underline-offset-4 cursor-pointer ${
                            product.active ? 'text-emerald-800' : 'text-[#646E7A]'
                          }`}
                        >
                          {product.active ? 'Visível' : 'Oculto'}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {confirmDeleteProductId === product.id ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(product.id)}
                              className="text-rose-700 font-semibold hover:underline cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProductId(null)}
                              className="text-[#646E7A] hover:underline cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditProductForm(product)}
                              className="p-1.5 text-[#4A535D] hover:text-[#1F2429] cursor-pointer"
                              aria-label={`Editar ${product.title}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProductId(product.id)}
                              className="p-1.5 text-[#4A535D] hover:text-rose-700 cursor-pointer"
                              aria-label={`Excluir ${product.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: PEDIDOS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-[#DCE0E5] p-10 text-center">
              <p className="font-display text-lg font-medium text-[#1F2429] mb-1">
                Nenhum pedido recebido ainda
              </p>
              <p className="text-sm text-[#646E7A]">
                Assim que um cliente finalizar uma compra no catálogo, o comprovante e as fotos de personalização aparecerão aqui.
              </p>
            </div>
          ) : (
            orders.map((order) => {
              const clientWaUrl = buildWhatsAppUrl(
                order.customerPhone.replace(/\D/g, '').startsWith('55')
                  ? order.customerPhone
                  : `55${order.customerPhone.replace(/\D/g, '')}`,
                `Olá ${order.customerName}! Aqui é da Ponto & Camada sobre seu pedido ${order.receiptCode}.`,
              );
              return (
                <article key={order.id} className="bg-white border border-[#DCE0E5] p-6 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#ECEFF2]">
                    <div>
                      <p className="text-xs text-[#646E7A]">
                        <span className="font-mono font-semibold text-[#1F2429]">{order.receiptCode}</span>
                        {' · '}
                        {order.createdAtIso
                          ? new Intl.DateTimeFormat('pt-BR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            }).format(new Date(order.createdAtIso))
                          : ''}
                        {' · '}
                        <span className={ORDER_STATUS_TONE[order.status]}>
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </p>
                      <h3 className="font-display text-lg font-semibold text-[#1F2429] mt-1">
                        {order.customerName}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        className="px-3 py-1.5 text-xs border border-[#CBD1D8] bg-white focus:outline-none focus:border-[#1F2429]"
                        aria-label={`Status do pedido ${order.receiptCode}`}
                      >
                        {ORDER_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>

                      <a
                        href={clientWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#CBD1D8] text-xs font-medium text-[#1F2429] hover:border-[#1F2429]"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        <span>WhatsApp</span>
                      </a>

                      {confirmDeleteOrderId === order.id ? (
                        <div className="inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(order.id)}
                            className="text-rose-700 font-semibold hover:underline cursor-pointer"
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(null)}
                            className="text-[#646E7A] hover:underline cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(order.id)}
                          className="p-1.5 text-[#646E7A] hover:text-rose-700 cursor-pointer"
                          aria-label={`Excluir pedido ${order.receiptCode}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#4A535D]">
                    <div>
                      <p className="font-semibold text-[#1F2429] mb-1">Itens</p>
                      <ul className="space-y-1">
                        {order.items.map((item) => (
                          <li key={`${order.id}-${item.productId}`}>
                            <span className="font-mono tabular-nums">{item.quantity}x</span> {item.title} (
                            <span className="font-mono tabular-nums">{formatBRL(item.price)}</span>)
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="font-semibold text-[#1F2429] mb-1">Contato e entrega</p>
                      <p>{order.customerEmail}</p>
                      <p className="font-mono">{order.customerPhone}</p>
                      <p className="mt-1">
                        {order.addressStreet}, {order.addressNumber}
                        {order.addressComplement ? ` - ${order.addressComplement}` : ''}
                      </p>
                      <p>
                        {order.addressDistrict} · {order.addressCity}/{order.addressState} ·{' '}
                        <span className="font-mono">{formatCep(order.cep)}</span>
                      </p>
                    </div>

                    <div>
                      <p className="font-semibold text-[#1F2429] mb-1">Valores e prazo</p>
                      <p>
                        Subtotal: <span className="font-mono tabular-nums">{formatBRL(order.subtotal)}</span>
                      </p>
                      <p>
                        {order.shippingService}:{' '}
                        <span className="font-mono tabular-nums">
                          {order.shippingCost === 0 ? 'Grátis' : formatBRL(order.shippingCost)}
                        </span>
                      </p>
                      <p className="font-semibold text-[#1F2429] mt-1">
                        Total: <span className="font-mono tabular-nums">{formatBRL(order.total)}</span>
                      </p>
                      <p className="mt-1">
                        Prazo: {order.productionDays}d confecção + {order.shippingDays}d envio
                      </p>
                    </div>
                  </div>

                  {order.hasCustomDoll && (
                    <div className="pt-4 border-t border-[#ECEFF2]">
                      <p className="text-xs font-semibold text-[#1F2429] mb-2">
                        Personalização do boneco:{' '}
                        <span className={order.customizationSubmitted ? 'text-emerald-800' : 'text-amber-800'}>
                          {order.customizationSubmitted ? 'Foto e descrição enviadas' : 'Aguardando envio do cliente'}
                        </span>
                      </p>

                      {order.customizationSubmitted && (
                        <div className="flex flex-col sm:flex-row gap-4 bg-[#F4F5F6] p-4">
                          <div className="flex flex-wrap gap-2 shrink-0">
                            {(order.customizationPhotoUrls?.length
                              ? order.customizationPhotoUrls
                              : order.customizationPhotoUrl
                              ? [order.customizationPhotoUrl]
                              : []
                            ).map((url) => (
                              <a
                                key={url}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-20 h-20 border border-[#CBD1D8] bg-white overflow-hidden block"
                              >
                                <SafeImage src={url} alt="Referência do cliente" className="w-full h-full object-cover" />
                              </a>
                            ))}
                          </div>
                          <p className="text-sm text-[#1F2429] whitespace-pre-line leading-relaxed">
                            {order.customizationDescription}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB: CONFIGURAÇÕES */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveConfig} className="bg-white border border-[#DCE0E5] p-6 md:p-8 max-w-2xl space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#1F2429] border-b border-[#E6E9ED] pb-3">
            Configurações gerais da loja
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-name" className="block text-xs font-medium text-[#1F2429] mb-1">
                Nome da loja
              </label>
              <input
                id="cfg-name"
                type="text"
                required
                value={configForm.storeName}
                onChange={(e) => setConfigForm((c) => ({ ...c, storeName: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
              />
            </div>

            <div>
              <label htmlFor="cfg-ig" className="block text-xs font-medium text-[#1F2429] mb-1">
                Instagram (sem @)
              </label>
              <input
                id="cfg-ig"
                type="text"
                required
                value={configForm.instagramHandle}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, instagramHandle: e.target.value.replace(/^@/, '') }))
                }
                className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cfg-wa" className="block text-xs font-medium text-[#1F2429] mb-1">
                WhatsApp (DDI+DDD+número)
              </label>
              <input
                id="cfg-wa"
                type="text"
                required
                value={configForm.whatsappNumber}
                onChange={(e) => setConfigForm((c) => ({ ...c, whatsappNumber: e.target.value }))}
                placeholder="5511953087412"
                className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono focus:outline-none focus:border-[#1F2429]"
              />
            </div>

            <div>
              <label htmlFor="cfg-days" className="block text-xs font-medium text-[#1F2429] mb-1">
                Prazo padrão (dias úteis)
              </label>
              <input
                id="cfg-days"
                type="number"
                min="1"
                max="60"
                required
                value={configForm.defaultProductionDays}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, defaultProductionDays: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
              />
            </div>

            <div>
              <label htmlFor="cfg-cep" className="block text-xs font-medium text-[#1F2429] mb-1">
                CEP de origem
              </label>
              <input
                id="cfg-cep"
                type="text"
                required
                value={configForm.originCep}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, originCep: e.target.value.replace(/\D/g, '').slice(0, 8) }))
                }
                className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cfg-mp" className="block text-xs font-medium text-[#1F2429] mb-1">
              Link padrão do Mercado Pago (usado em carrinhos com mais de 1 item)
            </label>
            <input
              id="cfg-mp"
              type="url"
              value={configForm.defaultMercadoPagoUrl}
              onChange={(e) => setConfigForm((c) => ({ ...c, defaultMercadoPagoUrl: e.target.value }))}
              placeholder="https://mpago.la/seu-link-geral"
              className="w-full px-3 py-2 text-sm border border-[#CBD1D8] font-mono focus:outline-none focus:border-[#1F2429]"
            />
          </div>

          <div>
            <label htmlFor="cfg-note" className="block text-xs font-medium text-[#1F2429] mb-1">
              Aviso de produção e envio
            </label>
            <textarea
              id="cfg-note"
              rows={2}
              value={configForm.shippingNotice}
              onChange={(e) => setConfigForm((c) => ({ ...c, shippingNotice: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
            />
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="px-6 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer disabled:opacity-60"
          >
            {savingConfig ? 'Salvando...' : 'Salvar configurações'}
          </button>
        </form>
      )}
    </main>
  );
}
