import { useMemo, useState } from 'react';
import { Clock, Minus, Plus, Trash2, Truck, X } from 'lucide-react';
import { SafeImage } from './SafeImage';
import { fetchShippingQuote } from '../lib/api';
import { createOrder } from '../lib/firestoreStore';
import { formatBRL, formatCep, isSafeExternalHttpsUrl } from '../lib/validation';
import type {
  CartItem,
  OrderRecord,
  ShippingOption,
  ShippingQuoteResponse,
  StoreConfig,
} from '../types/store';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  storeConfig: StoreConfig;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderCreated: (order: OrderRecord) => void;
}

export function CartDrawer({
  isOpen,
  items,
  storeConfig,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderCreated,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [cep, setCep] = useState('');
  const [quote, setQuote] = useState<ShippingQuoteResponse | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [loadingFreight, setLoadingFreight] = useState(false);
  const [freightError, setFreightError] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressStreet, setAddressStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressComplement, setAddressComplement] = useState('');
  const [addressDistrict, setAddressDistrict] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressState, setAddressState] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const subtotal = useMemo(
    () => Number(items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)),
    [items],
  );
  const totalWeight = useMemo(
    () => items.reduce((sum, item) => sum + (item.weightGrams || 350) * item.quantity, 0),
    [items],
  );
  const maxProductionDays = useMemo(() => {
    if (items.length === 0) return storeConfig.defaultProductionDays;
    return Math.max(...items.map((i) => i.productionDays || storeConfig.defaultProductionDays));
  }, [items, storeConfig.defaultProductionDays]);
  const hasCustomDoll = useMemo(() => items.some((i) => i.isCustomizable), [items]);

  const selectedShipping: ShippingOption | null = useMemo(() => {
    if (!quote) return null;
    return quote.options.find((opt) => opt.id === selectedOptionId) || quote.options[0] || null;
  }, [quote, selectedOptionId]);

  const total = useMemo(
    () => Number((subtotal + (selectedShipping?.price || 0)).toFixed(2)),
    [subtotal, selectedShipping],
  );

  if (!isOpen) return null;

  const handleCalculateShipping = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) {
      setFreightError('Informe um CEP válido com 8 dígitos.');
      return;
    }
    setLoadingFreight(true);
    setFreightError('');
    try {
      const result = await fetchShippingQuote({
        cep: digits,
        weightGrams: totalWeight || 350,
        productionDays: maxProductionDays,
      });
      setQuote(result);
      if (result.options.length > 0) {
        setSelectedOptionId(result.options[0].id);
      }
      if (result.address.street) setAddressStreet(result.address.street);
      if (result.address.district) setAddressDistrict(result.address.district);
      if (result.address.city) setAddressCity(result.address.city);
      if (result.address.state) setAddressState(result.address.state);
    } catch (err) {
      setFreightError(err instanceof Error ? err.message : 'Erro ao calcular frete.');
      setQuote(null);
      setSelectedOptionId('');
    } finally {
      setLoadingFreight(false);
    }
  };

  const resolveMercadoPagoUrl = (): string => {
    if (items.length === 1 && items[0].mercadoPagoUrl && isSafeExternalHttpsUrl(items[0].mercadoPagoUrl)) {
      return items[0].mercadoPagoUrl.trim();
    }
    if (storeConfig.defaultMercadoPagoUrl && isSafeExternalHttpsUrl(storeConfig.defaultMercadoPagoUrl)) {
      return storeConfig.defaultMercadoPagoUrl.trim();
    }
    const firstWithLink = items.find((i) => i.mercadoPagoUrl && isSafeExternalHttpsUrl(i.mercadoPagoUrl));
    return firstWithLink?.mercadoPagoUrl.trim() || '';
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (items.length === 0) {
      setSubmitError('Sua sacola está vazia.');
      return;
    }
    const digitsCep = cep.replace(/\D/g, '');
    if (digitsCep.length !== 8 || !selectedShipping) {
      setSubmitError('Calcule e selecione uma opção de frete antes de finalizar.');
      return;
    }
    if (customerName.trim().length < 2) {
      setSubmitError('Informe seu nome completo.');
      return;
    }
    if (!customerEmail.includes('@') || customerEmail.trim().length < 5) {
      setSubmitError('Informe um e-mail válido para o comprovante.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 10) {
      setSubmitError('Informe um WhatsApp válido com DDD.');
      return;
    }
    if (!addressStreet.trim() || !addressNumber.trim() || !addressDistrict.trim() || !addressCity.trim()) {
      setSubmitError('Preencha o endereço completo de entrega (rua, número, bairro e cidade).');
      return;
    }
    const ufClean = addressState.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(ufClean)) {
      setSubmitError('Informe a sigla do estado (UF) com 2 letras, ex: SP.');
      return;
    }

    setSubmitting(true);
    try {
      const mpUrl = resolveMercadoPagoUrl();
      const order = await createOrder({
        customerName,
        customerEmail,
        customerPhone,
        cep: digitsCep,
        addressStreet,
        addressNumber,
        addressComplement,
        addressDistrict,
        addressCity,
        addressState: ufClean,
        shipping: selectedShipping,
        items,
        mercadoPagoUrl: mpUrl,
      });
      setStep('cart');
      onOrderCreated(order);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar o pedido. Tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-[#1F2429]/55 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
    >
      <div
        className="w-full max-w-[460px] bg-white h-full flex flex-col border-l border-[#DCE0E5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E6E9ED] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1F2429]">
              {step === 'cart' ? 'Sua sacola' : 'Entrega e comprovante'}
            </h2>
            <p className="text-xs text-[#646E7A] tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)}{' '}
              {items.reduce((sum, i) => sum + i.quantity, 0) === 1 ? 'peça' : 'peças'} · Até{' '}
              {maxProductionDays} dias úteis para confecção
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center text-[#4A535D] hover:text-[#1F2429] hover:bg-[#F4F5F6] transition-colors cursor-pointer"
            aria-label="Fechar sacola"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-lg font-medium text-[#1F2429] mb-2">
                Sua sacola está vazia
              </p>
              <p className="text-sm text-[#646E7A] mb-6">
                Escolha um boneco personalizado ou peça decorativa 3D no catálogo para calcular o frete e finalizar.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer"
              >
                Voltar ao catálogo
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-5">
              <ul className="divide-y divide-[#E6E9ED]">
                {items.map((item) => (
                  <li key={item.productId} className="py-4 first:pt-0 flex gap-3.5">
                    <div className="w-20 h-20 bg-[#ECEDEF] shrink-0 overflow-hidden">
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.title}
                        fallbackTitle={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#1F2429] leading-snug line-clamp-2">
                          {item.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId)}
                          className="text-[#87919D] hover:text-rose-700 p-1 cursor-pointer shrink-0"
                          aria-label={`Remover ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#646E7A] mt-0.5">
                        {item.isCustomizable ? 'Boneco personalizado · Foto após compra' : 'Peça feita à mão'}
                      </p>
                      <div className="mt-auto pt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#D4D9DF]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, -1)}
                            className="w-7 h-7 flex items-center justify-center text-[#1F2429] hover:bg-[#F4F5F6] cursor-pointer"
                            aria-label="Diminuir quantidade"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 1)}
                            className="w-7 h-7 flex items-center justify-center text-[#1F2429] hover:bg-[#F4F5F6] cursor-pointer"
                            aria-label="Aumentar quantidade"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#1F2429] tabular-nums">
                          {formatBRL(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[#E6E9ED]">
                <form onSubmit={handleCalculateShipping} className="space-y-2">
                  <label htmlFor="cart-cep" className="block text-xs font-medium text-[#1F2429]">
                    Calcular frete (CEP de entrega)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="cart-cep"
                      type="text"
                      inputMode="numeric"
                      placeholder="00000-000"
                      value={cep}
                      onChange={(e) => setCep(formatCep(e.target.value))}
                      className="flex-1 px-3 py-2 text-sm border border-[#CBD1D8] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
                    />
                    <button
                      type="submit"
                      disabled={loadingFreight}
                      className="px-4 py-2 border border-[#1F2429] text-[#1F2429] text-sm font-medium hover:bg-[#1F2429] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {loadingFreight ? 'Calculando...' : 'Calcular'}
                    </button>
                  </div>
                </form>

                {freightError && (
                  <p className="text-xs text-rose-700 mt-2">{freightError}</p>
                )}

                {quote && (
                  <div className="mt-3 space-y-2">
                    {quote.address.city && (
                      <p className="text-xs text-[#5A636E] flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {quote.address.city} / {quote.address.state}
                          {quote.address.street ? ` · ${quote.address.street}` : ''}
                        </span>
                      </p>
                    )}
                    <div className="space-y-1.5">
                      {quote.options.map((opt) => {
                        const active = selectedShipping?.id === opt.id;
                        return (
                          <label
                            key={opt.id}
                            className={`flex items-start justify-between gap-3 p-3 border cursor-pointer transition-colors ${
                              active
                                ? 'border-[#1F2429] bg-[#F4F5F6]'
                                : 'border-[#DCE0E5] hover:border-[#9AA3AE]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                type="radio"
                                name="shipping-option"
                                checked={active}
                                onChange={() => setSelectedOptionId(opt.id)}
                                className="mt-1 accent-[#1F2429]"
                              />
                              <div>
                                <p className="text-sm font-medium text-[#1F2429]">{opt.service}</p>
                                <p className="text-xs text-[#646E7A]">
                                  Até {opt.totalDays} dias úteis ({opt.productionDays}d confecção + {opt.carrierDays}d envio)
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-sm font-semibold text-[#1F2429] tabular-nums whitespace-nowrap">
                              {opt.price === 0 ? 'Grátis' : formatBRL(opt.price)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {hasCustomDoll && (
                <div className="p-3.5 bg-[#F4F5F6] border border-[#E1E5EA] text-xs text-[#374049] leading-relaxed">
                  <strong>Sobre o boneco personalizado:</strong> na próxima tela, após gerar seu pedido e o link do Mercado Pago, você enviará a foto e a descrição detalhada para iniciarmos a modelagem e confecção à mão.
                </div>
              )}
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="text-xs font-medium text-[#4A535D] hover:text-[#1F2429] underline underline-offset-4 cursor-pointer"
              >
                Voltar para itens da sacola
              </button>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1F2429]">Seus dados</h3>
                <div>
                  <label htmlFor="cust-name" className="block text-xs text-[#4A535D] mb-1">
                    Nome completo *
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: Maria Oliveira"
                    className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cust-phone" className="block text-xs text-[#4A535D] mb-1">
                      WhatsApp (com DDD) *
                    </label>
                    <input
                      id="cust-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="(11) 99999-9999"
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cust-email" className="block text-xs text-[#4A535D] mb-1">
                      E-mail para comprovante *
                    </label>
                    <input
                      id="cust-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="voce@email.com"
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#E6E9ED]">
                <h3 className="text-sm font-semibold text-[#1F2429]">Endereço de entrega</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cep}
                    onChange={(e) => setCep(formatCep(e.target.value))}
                    placeholder="00000-000"
                    className="w-40 px-3 py-2 text-sm border border-[#CBD1D8] font-mono tabular-nums focus:outline-none focus:border-[#1F2429]"
                  />
                  <button
                    type="button"
                    onClick={() => handleCalculateShipping()}
                    disabled={loadingFreight}
                    className="px-3.5 py-2 border border-[#1F2429] text-xs font-medium text-[#1F2429] hover:bg-[#1F2429] hover:text-white transition-colors cursor-pointer"
                  >
                    {loadingFreight ? 'Buscando...' : 'Atualizar frete'}
                  </button>
                </div>
                {freightError && <p className="text-xs text-rose-700">{freightError}</p>}

                {selectedShipping && (
                  <p className="text-xs text-[#374049] bg-[#F4F5F6] p-2.5">
                    <strong>{selectedShipping.service}</strong> · {formatBRL(selectedShipping.price)} · até{' '}
                    <span className="tabular-nums">{selectedShipping.totalDays}</span> dias úteis
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label htmlFor="addr-street" className="block text-xs text-[#4A535D] mb-1">
                      Rua / Avenida *
                    </label>
                    <input
                      id="addr-street"
                      type="text"
                      required
                      value={addressStreet}
                      onChange={(e) => setAddressStreet(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                  <div>
                    <label htmlFor="addr-num" className="block text-xs text-[#4A535D] mb-1">
                      Número *
                    </label>
                    <input
                      id="addr-num"
                      type="text"
                      required
                      value={addressNumber}
                      onChange={(e) => setAddressNumber(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="addr-comp" className="block text-xs text-[#4A535D] mb-1">
                      Complemento
                    </label>
                    <input
                      id="addr-comp"
                      type="text"
                      value={addressComplement}
                      onChange={(e) => setAddressComplement(e.target.value)}
                      placeholder="Apto, bloco..."
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                  <div>
                    <label htmlFor="addr-dist" className="block text-xs text-[#4A535D] mb-1">
                      Bairro *
                    </label>
                    <input
                      id="addr-dist"
                      type="text"
                      required
                      value={addressDistrict}
                      onChange={(e) => setAddressDistrict(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label htmlFor="addr-city" className="block text-xs text-[#4A535D] mb-1">
                      Cidade *
                    </label>
                    <input
                      id="addr-city"
                      type="text"
                      required
                      value={addressCity}
                      onChange={(e) => setAddressCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                  <div>
                    <label htmlFor="addr-uf" className="block text-xs text-[#4A535D] mb-1">
                      UF *
                    </label>
                    <input
                      id="addr-uf"
                      type="text"
                      required
                      maxLength={2}
                      value={addressState}
                      onChange={(e) => setAddressState(e.target.value.toUpperCase())}
                      placeholder="SP"
                      className="w-full px-3 py-2 text-sm border border-[#CBD1D8] uppercase font-mono focus:outline-none focus:border-[#1F2429]"
                    />
                  </div>
                </div>
              </div>

              {submitError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3">
                  {submitError}
                </p>
              )}
            </form>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-4 border-t border-[#E6E9ED] bg-[#F8F9FA] space-y-3">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-[#5A636E]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatBRL(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#5A636E]">
                <span>Frete</span>
                <span className="font-mono tabular-nums">
                  {selectedShipping
                    ? selectedShipping.price === 0
                      ? 'Grátis'
                      : formatBRL(selectedShipping.price)
                    : 'Calcular CEP'}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#1F2429] pt-1.5 border-t border-[#E1E5EA]">
                <span>Total estimado</span>
                <span className="font-mono tabular-nums">{formatBRL(total)}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#646E7A] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Confecção manual: até {maxProductionDays} dias úteis após pagamento</span>
            </p>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => {
                  setSubmitError('');
                  setStep('checkout');
                }}
                className="w-full py-3 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer"
              >
                Continuar para entrega e pagamento
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full py-3 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Gerando comprovante...' : 'Gerar comprovante e pagar'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
