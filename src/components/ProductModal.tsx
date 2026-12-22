import { useState } from 'react';
import { Clock, Instagram, MessageCircle, ShoppingBag, Truck, X } from 'lucide-react';
import { SafeImage } from './SafeImage';
import {
  buildInstagramDmUrl,
  buildWhatsAppUrl,
  CATEGORY_LABELS,
} from '../lib/constants';
import { formatBRL, formatCep } from '../lib/validation';
import { fetchShippingQuote } from '../lib/api';
import type { Product, ShippingQuoteResponse, StoreConfig } from '../types/store';

interface ProductModalProps {
  product: Product;
  storeConfig: StoreConfig;
  isShowcaseOnly?: boolean;
  onClose: () => void;
  onAddToCart: (product: Product) => void;
}

export function ProductModal({
  product,
  storeConfig,
  isShowcaseOnly = false,
  onClose,
  onAddToCart,
}: ProductModalProps) {
  const [cep, setCep] = useState('');
  const [loadingFreight, setLoadingFreight] = useState(false);
  const [freightError, setFreightError] = useState('');
  const [quote, setQuote] = useState<ShippingQuoteResponse | null>(null);

  const handleCalculateShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) {
      setFreightError('Digite os 8 números do CEP.');
      return;
    }
    setLoadingFreight(true);
    setFreightError('');
    try {
      const data = await fetchShippingQuote({
        cep: digits,
        weightGrams: product.weightGrams || 350,
        productionDays: product.productionDays || 6,
      });
      setQuote(data);
    } catch (err) {
      setFreightError(err instanceof Error ? err.message : 'Erro ao calcular frete.');
      setQuote(null);
    } finally {
      setLoadingFreight(false);
    }
  };

  const waUrl = buildWhatsAppUrl(
    storeConfig.whatsappNumber,
    `Olá! Gostaria de saber mais sobre a peça "${product.title}" (${formatBRL(product.price)}) da Ponto & Camada.`,
  );
  const igDmUrl = buildInstagramDmUrl(storeConfig.instagramHandle);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F2429]/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="bg-white w-full max-w-[960px] max-h-[92vh] overflow-y-auto border border-[#DCE0E5] grid grid-cols-1 md:grid-cols-12 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-10 w-9 h-9 flex items-center justify-center bg-white/90 text-[#1F2429] border border-[#DCE0E5] hover:bg-[#1F2429] hover:text-white transition-colors cursor-pointer"
          aria-label="Fechar detalhes do produto"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="md:col-span-6 bg-[#ECEDEF] min-h-[300px] md:min-h-[480px]">
          <SafeImage
            src={product.imageUrl}
            alt={product.title}
            fallbackTitle={product.title}
            loading="eager"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="md:col-span-6 p-6 md:p-8 flex flex-col">
          <p className="text-xs text-[#646E7A] mb-2">
            {CATEGORY_LABELS[product.category]}
            {product.isCustomizable ? ' · Envia foto após a compra' : ''}
          </p>

          <h2
            id="product-modal-title"
            className="font-display text-2xl font-semibold text-[#1F2429] leading-tight mb-2"
          >
            {product.title}
          </h2>

          <p className="font-mono text-xl font-semibold text-[#1F2429] tabular-nums mb-4">
            {formatBRL(product.price)}
          </p>

          <p className="text-sm text-[#4A535D] leading-relaxed mb-5">
            {product.description}
          </p>

          <div className="py-3.5 border-y border-[#E6E9ED] space-y-2 text-xs text-[#4A535D] mb-5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#1F2429] shrink-0" />
              <span>
                Confecção artesanal sob encomenda: até{' '}
                <strong className="text-[#1F2429] tabular-nums">{product.productionDays} dias úteis</strong>
              </span>
            </div>
            {product.dimensions && (
              <div className="flex items-center gap-2">
                <span className="w-4 text-center font-mono text-[#1F2429]">·</span>
                <span>Medidas aproximadas: {product.dimensions}</span>
              </div>
            )}
            {product.isCustomizable && (
              <p className="text-[#1F2429] bg-[#F4F5F6] p-3 mt-2 leading-relaxed">
                <strong>Peça personalizada:</strong> logo após confirmar o pedido, você poderá enviar a foto de referência e descrever todos os detalhes (roupa, pose, cabelo e acessórios) para iniciarmos a produção.
              </p>
            )}
          </div>

          <form onSubmit={handleCalculateShipping} className="mb-5">
            <label htmlFor="modal-cep" className="block text-xs font-medium text-[#1F2429] mb-1.5">
              Simular frete para seu endereço
            </label>
            <div className="flex gap-2">
              <input
                id="modal-cep"
                type="text"
                inputMode="numeric"
                placeholder="00000-000"
                value={cep}
                onChange={(e) => setCep(formatCep(e.target.value))}
                className="flex-1 px-3 py-2 text-sm border border-[#CBD1D8] bg-white text-[#1F2429] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
              />
              <button
                type="submit"
                disabled={loadingFreight}
                className="px-4 py-2 border border-[#1F2429] text-[#1F2429] text-sm font-medium hover:bg-[#1F2429] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {loadingFreight ? 'Calculando...' : 'Calcular'}
              </button>
            </div>
            {freightError && (
              <p className="text-xs text-rose-700 mt-1.5">{freightError}</p>
            )}
            {quote && (
              <div className="mt-3 pt-2.5 border-t border-[#E6E9ED] space-y-1.5">
                {quote.address.city && (
                  <p className="text-xs text-[#5A636E] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    <span>
                      Destino: {quote.address.city} / {quote.address.state}
                    </span>
                  </p>
                )}
                {quote.options.map((opt) => (
                  <div
                    key={opt.id}
                    className="flex items-center justify-between gap-2 text-xs py-1 text-[#1F2429]"
                  >
                    <span>
                      {opt.service}{' '}
                      <span className="text-[#646E7A]">
                        · até {opt.totalDays} dias úteis (confecção + envio)
                      </span>
                    </span>
                    <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                      {opt.price === 0 ? 'Grátis' : formatBRL(opt.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>

          <div className="mt-auto space-y-2.5">
            {!isShowcaseOnly ? (
              <button
                type="button"
                onClick={() => {
                  onAddToCart(product);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Adicionar à sacola</span>
              </button>
            ) : (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#4ADE80]" />
                <span>Encomendar pelo WhatsApp</span>
              </a>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#CBD1D8] text-xs font-medium text-[#1F2429] hover:border-[#1F2429] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                <span>WhatsApp</span>
              </a>
              <a
                href={igDmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#CBD1D8] text-xs font-medium text-[#1F2429] hover:border-[#1F2429] transition-colors"
              >
                <Instagram className="w-3.5 h-3.5" />
                <span>DM Instagram</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
