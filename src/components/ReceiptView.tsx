import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Instagram,
  MessageCircle,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SafeImage } from './SafeImage';
import { uploadImageFile } from '../lib/api';
import {
  buildInstagramDmUrl,
  buildWhatsAppUrl,
  ORDER_STATUS_LABELS,
} from '../lib/constants';
import { submitOrderCustomization } from '../lib/firestoreStore';
import { formatBRL, formatCep, isSafeExternalHttpsUrl } from '../lib/validation';
import type { OrderRecord, StoreConfig } from '../types/store';

interface ReceiptViewProps {
  order: OrderRecord;
  storeConfig: StoreConfig;
  onOrderUpdated: (updated: OrderRecord) => void;
  onBackToCatalog: () => void;
}

export function ReceiptView({
  order,
  storeConfig,
  onOrderUpdated,
  onBackToCatalog,
}: ReceiptViewProps) {
  const [photoUrls, setPhotoUrls] = useState<string[]>(order.customizationPhotoUrls || []);
  const [description, setDescription] = useState(order.customizationDescription || '');
  const [uploading, setUploading] = useState(false);
  const [savingCustom, setSavingCustom] = useState(false);
  const [customError, setCustomError] = useState('');
  const [customDone, setCustomDone] = useState(order.customizationSubmitted);

  const dateFormatted = (() => {
    const raw = order.createdAtIso ? new Date(order.createdAtIso) : new Date();
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(raw);
  })();

  const hasValidMpLink =
    Boolean(order.mercadoPagoUrl) && isSafeExternalHttpsUrl(order.mercadoPagoUrl);

  const whatsappSummary = [
    `Olá! Acabei de gerar um pedido na Ponto & Camada.`,
    `Comprovante: ${order.receiptCode}`,
    `Nome: ${order.customerName}`,
    `Itens: ${order.items.map((i) => `${i.quantity}x ${i.title}`).join(', ')}`,
    `Frete: ${order.shippingService} (${order.shippingCost === 0 ? 'Grátis' : formatBRL(order.shippingCost)})`,
    `Total: ${formatBRL(order.total)}`,
    `Entrega: ${order.addressCity}/${order.addressState} - CEP ${formatCep(order.cep)}`,
    order.hasCustomDoll && description.trim()
      ? `Detalhes da personalização: ${description.trim()}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const waUrl = buildWhatsAppUrl(storeConfig.whatsappNumber, whatsappSummary);
  const igDmUrl = buildInstagramDmUrl(storeConfig.instagramHandle);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (photoUrls.length + files.length > 4) {
      setCustomError('Você pode enviar até 4 fotos de referência.');
      return;
    }
    setUploading(true);
    setCustomError('');
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const res = await uploadImageFile(file);
        uploaded.push(res.url);
      }
      setPhotoUrls((prev) => [...prev, ...uploaded].slice(0, 4));
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : 'Erro ao enviar foto.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmitCustomization = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    if (photoUrls.length === 0) {
      setCustomError('Envie pelo menos 1 foto de referência para produzirmos seu boneco.');
      return;
    }
    if (description.trim().length < 5) {
      setCustomError('Descreva como deseja o boneco (roupa, pose, cores, acessórios).');
      return;
    }
    setSavingCustom(true);
    try {
      await submitOrderCustomization({
        orderId: order.id,
        accessKey: order.accessKey,
        photoUrls,
        description,
      });
      setCustomDone(true);
      onOrderUpdated({
        ...order,
        customizationPhotoUrl: photoUrls[0],
        customizationPhotoUrls: photoUrls,
        customizationDescription: description.trim(),
        customizationSubmitted: true,
      });
    } catch (err) {
      setCustomError(
        err instanceof Error ? err.message : 'Não foi possível salvar os detalhes agora.',
      );
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <main className="max-w-[920px] mx-auto px-5 md:px-8 py-10">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#4A535D] hover:text-[#1F2429] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar ao catálogo</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#1F2429] text-sm font-medium text-[#1F2429] hover:bg-[#1F2429] hover:text-white transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimir / Salvar comprovante</span>
        </button>
      </div>

      {/* Passo 1: Pagamento Mercado Pago */}
      <section className="no-print bg-[#1F2429] text-white p-6 md:p-8 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-xs text-[#A3ACB7] mb-1">
            Pedido registrado · Código{' '}
            <span className="font-mono text-white">{order.receiptCode}</span>
          </p>
          <h1 className="font-display text-2xl font-semibold mb-2">
            Finalize seu pagamento
          </h1>
          <p className="text-sm text-[#C7CED6] max-w-xl leading-relaxed">
            Total de <strong className="font-mono text-white tabular-nums">{formatBRL(order.total)}</strong> com frete incluso ({order.shippingService}). Após a confirmação do pagamento, iniciamos a confecção artesanal em até <strong className="tabular-nums">{order.productionDays} dias úteis</strong>.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 shrink-0">
          {hasValidMpLink ? (
            <a
              href={order.mercadoPagoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#009EE3] hover:bg-[#008ACA] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <span>Pagar com Mercado Pago</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#25D366] hover:bg-[#1FB857] text-[#0D2115] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Receber link Mercado Pago</span>
            </a>
          )}
          <a
            href={igDmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-2 border border-white/25 text-white text-xs font-medium hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <Instagram className="w-3.5 h-3.5" />
            <span>Confirmar no DM @{storeConfig.instagramHandle}</span>
          </a>
        </div>
      </section>

      {/* Passo 2: Personalização obrigatória para bonecos personalizados */}
      {order.hasCustomDoll && (
        <section className="no-print bg-white border border-[#DCE0E5] p-6 md:p-8 mb-6">
          <div className="mb-5">
            <p className="text-xs text-[#646E7A] mb-1">Etapa obrigatória para boneco personalizado</p>
            <h2 className="font-display text-xl font-semibold text-[#1F2429]">
              Envie sua foto e descrição para começarmos a produção
            </h2>
            <p className="text-sm text-[#4A535D] mt-1">
              Anexe uma ou mais fotos nítidas e conte os detalhes (roupa, cor do cabelo, óculos, acessórios, expressão e base).
            </p>
          </div>

          {customDone ? (
            <div className="bg-[#F4F5F6] border border-[#DCE0E5] p-5 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#1F2429]">
                    Foto e descrição recebidas com sucesso
                  </p>
                  <p className="text-xs text-[#5A636E] mt-1">
                    Seus detalhes já estão anexados ao pedido <span className="font-mono">{order.receiptCode}</span>. Se quiser complementar alguma observação, fale direto no WhatsApp ou Direct.
                  </p>
                </div>
              </div>

              {photoUrls.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {photoUrls.map((url) => (
                    <div key={url} className="w-24 h-24 border border-[#DCE0E5] bg-white overflow-hidden">
                      <SafeImage src={url} alt="Foto de referência enviada" className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              )}

              <p className="text-sm text-[#1F2429] whitespace-pre-line">{description}</p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#1F2429] text-white text-xs font-medium hover:bg-[#313942] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#4ADE80]" />
                  <span>Enviar também no WhatsApp</span>
                </a>
                <a
                  href={igDmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 border border-[#1F2429] text-[#1F2429] text-xs font-medium hover:bg-[#F4F5F6] transition-colors"
                >
                  <Instagram className="w-3.5 h-3.5" />
                  <span>Abrir DM no Instagram</span>
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitCustomization} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#1F2429] mb-2">
                  Fotos de referência (1 a 4 imagens — JPG, PNG ou WebP) *
                </label>
                <div className="flex flex-wrap gap-3 items-center">
                  {photoUrls.map((url) => (
                    <div key={url} className="relative w-24 h-24 border border-[#DCE0E5] bg-[#F4F5F6] overflow-hidden">
                      <SafeImage src={url} alt="Foto de referência" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotoUrls((prev) => prev.filter((u) => u !== url))}
                        className="absolute top-1 right-1 w-6 h-6 bg-[#1F2429]/85 text-white flex items-center justify-center cursor-pointer"
                        aria-label="Remover foto"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  {photoUrls.length < 4 && (
                    <label className="w-24 h-24 border border-dashed border-[#87919D] hover:border-[#1F2429] bg-[#F8F9FA] flex flex-col items-center justify-center gap-1 text-xs text-[#4A535D] cursor-pointer transition-colors">
                      <Upload className="w-4 h-4" />
                      <span>{uploading ? 'Enviando...' : 'Enviar foto'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={handlePhotoUpload}
                        disabled={uploading}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="custom-desc" className="block text-xs font-medium text-[#1F2429] mb-1.5">
                  Descrição detalhada da encomenda *
                </label>
                <textarea
                  id="custom-desc"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva a roupa, pose, acessórios (óculos, boné, coração, crachá), cor da base e qualquer frase curta que queira incluir..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CBD1D8] focus:outline-none focus:border-[#1F2429] leading-relaxed"
                />
              </div>

              {customError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3">
                  {customError}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={savingCustom || uploading}
                  className="px-6 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#313942] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingCustom ? 'Salvando detalhes...' : 'Enviar foto e descrição para produção'}
                </button>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#CBD1D8] text-sm font-medium text-[#1F2429] hover:border-[#1F2429] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-700" />
                  <span>Prefiro enviar no WhatsApp</span>
                </a>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Comprovante oficial para imprimir ou salvar em PDF */}
      <article className="print-receipt bg-white border border-[#DCE0E5] p-6 md:p-10">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-[#E6E9ED]">
          <div className="flex items-center gap-3">
            <BrandMark className="w-9 h-9" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1F2429]">
                {storeConfig.storeName} 3D Lab
              </h2>
              <p className="text-xs text-[#646E7A]">
                Comprovante de pedido · @{storeConfig.instagramHandle}
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs text-[#646E7A]">Código do pedido</p>
            <p className="font-mono text-lg font-semibold text-[#1F2429] tabular-nums">
              {order.receiptCode}
            </p>
            <p className="text-xs text-[#646E7A] mt-0.5">{dateFormatted}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6 border-b border-[#E6E9ED] text-sm">
          <div>
            <h3 className="text-xs font-semibold text-[#646E7A] mb-2">Cliente</h3>
            <p className="font-medium text-[#1F2429]">{order.customerName}</p>
            <p className="text-[#4A535D]">{order.customerEmail}</p>
            <p className="text-[#4A535D] font-mono text-xs mt-0.5">{order.customerPhone}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#646E7A] mb-2">Entrega e prazo</h3>
            <p className="text-[#1F2429]">
              {order.addressStreet}, {order.addressNumber}
              {order.addressComplement ? ` — ${order.addressComplement}` : ''}
            </p>
            <p className="text-[#4A535D]">
              {order.addressDistrict} · {order.addressCity}/{order.addressState} · CEP{' '}
              <span className="font-mono">{formatCep(order.cep)}</span>
            </p>
            <p className="text-xs text-[#4A535D] mt-1">
              {order.shippingService} · Até{' '}
              <span className="tabular-nums">{order.productionDays}</span> dias úteis de confecção artesanal +{' '}
              <span className="tabular-nums">{order.shippingDays}</span> dias úteis de transporte
            </p>
          </div>
        </div>

        <div className="py-6 border-b border-[#E6E9ED]">
          <h3 className="text-xs font-semibold text-[#646E7A] mb-3">Itens do pedido</h3>
          <div className="divide-y divide-[#F0F2F5]">
            {order.items.map((item) => (
              <div key={`${item.productId}-${item.title}`} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-[#1F2429]">
                    <span className="font-mono tabular-nums">{item.quantity}x</span> {item.title}
                  </p>
                  <p className="text-xs text-[#646E7A]">
                    Unitário <span className="font-mono tabular-nums">{formatBRL(item.price)}</span>
                    {item.isCustomizable ? ' · Personalizado sob medida' : ''}
                  </p>
                </div>
                <span className="font-mono font-medium text-[#1F2429] tabular-nums whitespace-nowrap">
                  {formatBRL(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-6 space-y-2 text-sm max-w-xs ml-auto">
          <div className="flex justify-between text-[#5A636E]">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatBRL(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#5A636E]">
            <span>Frete ({order.shippingService})</span>
            <span className="font-mono tabular-nums">
              {order.shippingCost === 0 ? 'Grátis' : formatBRL(order.shippingCost)}
            </span>
          </div>
          <div className="flex justify-between text-base font-semibold text-[#1F2429] pt-2 border-t border-[#E6E9ED]">
            <span>Total</span>
            <span className="font-mono tabular-nums">{formatBRL(order.total)}</span>
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-[#E6E9ED] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#646E7A]">
          <span>Status atual: {ORDER_STATUS_LABELS[order.status]}</span>
          <span>Obrigado pela sua encomenda · Marque @{storeConfig.instagramHandle}</span>
        </div>
      </article>
    </main>
  );
}
