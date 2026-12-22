import { useMemo, useState } from 'react';
import { ArrowRight, Instagram, MessageCircle, ShoppingBag } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import {
  BRAND_ASSETS,
  buildInstagramDmUrl,
  buildWhatsAppUrl,
  CATEGORY_LABELS,
  INITIAL_SEED_PRODUCTS,
} from '../lib/constants';
import { formatBRL } from '../lib/validation';
import type { Product, ProductCategory, StoreConfig } from '../types/store';

interface CatalogPageProps {
  products: Product[];
  loading: boolean;
  storeConfig: StoreConfig;
  onSelectProduct: (product: Product, isShowcaseOnly: boolean) => void;
  onAddToCart: (product: Product) => void;
}

const FILTER_OPTIONS: { id: 'todos' | ProductCategory; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'bonecos', label: 'Bonecos' },
  { id: 'decoracao', label: 'Decoração' },
  { id: 'colecionaveis', label: 'Colecionáveis' },
  { id: 'acessorios', label: 'Acessórios' },
  { id: 'kits', label: 'Kits' },
];

export function CatalogPage({
  products,
  loading,
  storeConfig,
  onSelectProduct,
  onAddToCart,
}: CatalogPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'todos' | ProductCategory>('todos');

  const isShowcaseOnly = !loading && products.length === 0;

  const displayProducts: Product[] = useMemo(() => {
    const source: Product[] =
      products.length > 0
        ? products
        : INITIAL_SEED_PRODUCTS.map((item, idx) => ({
            ...item,
            id: `showcase_${idx + 1}`,
            ownerId: 'showcase',
          }));

    if (selectedCategory === 'todos') return source;
    return source.filter((item) => item.category === selectedCategory);
  }, [products, selectedCategory]);

  const waGeneralUrl = buildWhatsAppUrl(
    storeConfig.whatsappNumber,
    'Olá! Gostaria de encomendar um boneco 3D personalizado pela Ponto & Camada.',
  );
  const igDmUrl = buildInstagramDmUrl(storeConfig.instagramHandle);

  return (
    <main>
      {/* Hero Campaign */}
      <section className="bg-[#F4F5F6] border-b border-[#DCE0E5]">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#5A636E] mb-3">
              Ponto &amp; Camada 3D Lab · @{storeConfig.instagramHandle}
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4.4vw,3.6rem)] font-bold text-[#1F2429] leading-[1.06] tracking-tight text-balance mb-5">
              Transforme quem você ama em arte 3D
            </h1>
            <p className="text-base text-[#4A535D] leading-relaxed max-w-lg mb-8">
              Bonecos personalizados e peças decorativas feitas à mão sob encomenda com riqueza de detalhes. Prazo de até{' '}
              <span className="tabular-nums font-medium text-[#1F2429]">
                {storeConfig.defaultProductionDays} dias úteis
              </span>{' '}
              e envio para todo o Brasil.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#catalogo"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors whitespace-nowrap"
              >
                <span>Ver catálogo</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={waGeneralUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#1F2429] text-[#1F2429] text-sm font-medium hover:bg-white transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-emerald-700" />
                <span>WhatsApp</span>
              </a>
              <a
                href={igDmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 text-[#4A535D] hover:text-[#1F2429] text-sm font-medium transition-colors whitespace-nowrap hover:underline underline-offset-4"
              >
                <Instagram className="w-4 h-4" />
                <span>Direct</span>
              </a>
            </div>

            <div className="mt-10 pt-6 border-t border-[#DCE0E5] grid grid-cols-3 gap-6 text-xs">
              <div>
                <p className="font-mono text-sm font-semibold text-[#1F2429] tabular-nums">
                  Até {storeConfig.defaultProductionDays} dias
                </p>
                <p className="text-[#646E7A] mt-0.5">Confecção artesanal</p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-[#1F2429]">Todo o Brasil</p>
                <p className="text-[#646E7A] mt-0.5">Cálculo de frete por CEP</p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-[#1F2429]">Mercado Pago</p>
                <p className="text-[#646E7A] mt-0.5">Link seguro e comprovante</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[340px] lg:min-h-[480px] bg-[#E8EAED] border border-[#DCE0E5] overflow-hidden">
              <SafeImage
                src={BRAND_ASSETS.dollsHero}
                alt="Coleção de bonecos 3D personalizados produzidos pela Ponto & Camada"
                fallbackTitle="Ponto & Camada 3D Lab"
                loading="eager"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Catálogo Principal */}
      <section id="catalogo" className="max-w-[1200px] mx-auto px-5 md:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#1F2429] tracking-tight">
              Catálogo de peças
            </h2>
            <p className="text-sm text-[#5A636E] mt-1.5">
              Escolha sua peça, calcule o frete na sacola e finalize com segurança via Mercado Pago.
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-[#E8EAED] overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Filtrar produtos por categoria"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = selectedCategory === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(opt.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#1F2429] shadow-xs'
                      : 'text-[#5A636E] hover:text-[#1F2429]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-[#E1E5EA] animate-pulse">
                <div className="aspect-[4/3] bg-[#E8EAED]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-28 bg-[#E8EAED]" />
                  <div className="h-5 w-3/4 bg-[#E8EAED]" />
                  <div className="h-4 w-24 bg-[#E8EAED]" />
                </div>
              </div>
            ))}
          </div>
        ) : displayProducts.length === 0 ? (
          <div className="bg-white border border-[#DCE0E5] p-12 text-center">
            <p className="font-display text-lg font-medium text-[#1F2429] mb-2">
              Nenhuma peça nesta categoria no momento
            </p>
            <p className="text-sm text-[#646E7A] mb-5">
              Veja todas as opções disponíveis ou fale conosco para uma encomenda sob medida.
            </p>
            <button
              type="button"
              onClick={() => setSelectedCategory('todos')}
              className="px-5 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer"
            >
              Mostrar todos os produtos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {displayProducts.map((product) => (
              <article
                key={product.id}
                className="group bg-white border border-[#E1E5EA] flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product, isShowcaseOnly)}
                  className="block w-full aspect-[4/3] bg-[#ECEDEF] overflow-hidden cursor-pointer text-left"
                >
                  <SafeImage
                    src={product.imageUrl}
                    alt={product.title}
                    fallbackTitle={product.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>

                <div className="p-5 flex flex-col flex-1">
                  <p className="text-xs text-[#646E7A] mb-1.5">
                    {CATEGORY_LABELS[product.category]} · Até {product.productionDays} dias úteis
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product, isShowcaseOnly)}
                    className="text-left font-display text-lg font-semibold text-[#1F2429] leading-snug mb-2 hover:underline underline-offset-4 cursor-pointer"
                  >
                    {product.title}
                  </button>
                  <p className="text-sm text-[#5A636E] leading-relaxed line-clamp-2 mb-5">
                    {product.description}
                  </p>

                  <div className="mt-auto pt-4 border-t border-[#ECEFF2] flex items-center justify-between gap-3">
                    <span className="font-mono text-base font-semibold text-[#1F2429] tabular-nums">
                      {formatBRL(product.price)}
                    </span>
                    {!isShowcaseOnly ? (
                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1F2429] text-white text-xs font-medium hover:bg-[#313942] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Adicionar</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product, true)}
                        className="px-3.5 py-2 border border-[#1F2429] text-[#1F2429] text-xs font-medium hover:bg-[#1F2429] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ver detalhes
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Como funciona + Bastidores da impressão 3D */}
      <section
        id="personalizados"
        className="bg-white border-y border-[#DCE0E5]"
      >
        <div
          id="como-funciona"
          className="max-w-[1200px] mx-auto px-5 md:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch"
        >
          <div className="lg:col-span-5">
            <div className="h-full min-h-[360px] bg-[#E8EAED] border border-[#DCE0E5] overflow-hidden">
              <SafeImage
                src={BRAND_ASSETS.studioThanks}
                alt="Bastidores da impressão 3D e encomendas concluídas da Ponto & Camada"
                fallbackTitle="Impressão 3D artesanal Ponto & Camada"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#646E7A] mb-2">
              Processo artesanal sob medida
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#1F2429] tracking-tight text-balance mb-4">
              Como funciona sua encomenda personalizada
            </h2>
            <p className="text-sm text-[#4A535D] leading-relaxed max-w-xl mb-8">
              Cada boneco e peça decorativa passa por modelagem, impressão camada por camada e acabamento manual feito com cuidado.
            </p>

            <ol className="divide-y divide-[#E6E9ED] border-y border-[#E6E9ED]">
              <li className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
                <span className="sm:col-span-1 font-mono text-xs font-semibold text-[#646E7A] tabular-nums">
                  01
                </span>
                <div className="sm:col-span-11">
                  <p className="text-sm font-semibold text-[#1F2429]">
                    Escolha a peça e calcule o frete
                  </p>
                  <p className="text-xs text-[#5A636E] mt-0.5 leading-relaxed">
                    Adicione à sacola e informe seu CEP para ver valores e prazo de entrega para qualquer cidade do Brasil.
                  </p>
                </div>
              </li>
              <li className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
                <span className="sm:col-span-1 font-mono text-xs font-semibold text-[#646E7A] tabular-nums">
                  02
                </span>
                <div className="sm:col-span-11">
                  <p className="text-sm font-semibold text-[#1F2429]">
                    Gere o comprovante e pague pelo Mercado Pago
                  </p>
                  <p className="text-xs text-[#5A636E] mt-0.5 leading-relaxed">
                    O site gera seu comprovante com código único e direciona para o link de pagamento seguro do Mercado Pago.
                  </p>
                </div>
              </li>
              <li className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
                <span className="sm:col-span-1 font-mono text-xs font-semibold text-[#646E7A] tabular-nums">
                  03
                </span>
                <div className="sm:col-span-11">
                  <p className="text-sm font-semibold text-[#1F2429]">
                    Envie foto e descrição (para bonecos personalizados)
                  </p>
                  <p className="text-xs text-[#5A636E] mt-0.5 leading-relaxed">
                    Logo após finalizar o pedido, você anexa as fotos de referência e descreve roupas, acessórios, pose e base.
                  </p>
                </div>
              </li>
              <li className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
                <span className="sm:col-span-1 font-mono text-xs font-semibold text-[#646E7A] tabular-nums">
                  04
                </span>
                <div className="sm:col-span-11">
                  <p className="text-sm font-semibold text-[#1F2429]">
                    Confecção à mão em até {storeConfig.defaultProductionDays} dias úteis
                  </p>
                  <p className="text-xs text-[#5A636E] mt-0.5 leading-relaxed">
                    Produzimos sua peça camada por camada, embalamos com proteção reforçada e enviamos com rastreio.
                  </p>
                </div>
              </li>
            </ol>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={waGeneralUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#4ADE80]" />
                <span>Tirar dúvida no WhatsApp</span>
              </a>
              <a
                href={igDmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#1F2429] text-[#1F2429] text-sm font-medium hover:bg-[#F4F5F6] transition-colors"
              >
                <Instagram className="w-4 h-4" />
                <span>Chamar no DM @{storeConfig.instagramHandle}</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
