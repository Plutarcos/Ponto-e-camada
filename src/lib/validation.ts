import type { ProductCategory, ProductInput, StoreConfig } from '../types/store';

export const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const RECEIPT_REGEX = /^PC-[A-Z0-9]{6,10}$/;
export const CEP_REGEX = /^[0-9]{8}$/;
export const UF_REGEX = /^[A-Z]{2}$/;

const ALLOWED_CATEGORIES: ProductCategory[] = [
  'bonecos',
  'decoracao',
  'colecionaveis',
  'acessorios',
  'kits',
];

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe);
}

export function formatCep(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length > 5) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  return digits;
}

export function cleanDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.length > 500) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/uploads/')
  );
}

export function isSafeExternalHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateProductInput(input: ProductInput): { valid: boolean; error?: string; cleaned?: ProductInput } {
  const title = input.title.trim().slice(0, 120);
  const description = input.description.trim().slice(0, 1500);
  const imageUrl = input.imageUrl.trim().slice(0, 500);
  const mercadoPagoUrl = input.mercadoPagoUrl.trim().slice(0, 500);
  const dimensions = input.dimensions.trim().slice(0, 80);
  const price = Number(input.price);
  const productionDays = Math.round(Number(input.productionDays));
  const weightGrams = Math.round(Number(input.weightGrams));

  if (title.length < 2) {
    return { valid: false, error: 'O nome do produto deve ter pelo menos 2 caracteres.' };
  }
  if (description.length < 1) {
    return { valid: false, error: 'Informe uma descrição para o produto.' };
  }
  if (!ALLOWED_CATEGORIES.includes(input.category)) {
    return { valid: false, error: 'Categoria inválida.' };
  }
  if (!Number.isFinite(price) || price <= 0 || price > 50000) {
    return { valid: false, error: 'Informe um preço válido maior que R$ 0,00.' };
  }
  if (!isSafeMediaUrl(imageUrl)) {
    return { valid: false, error: 'A imagem precisa ser um upload válido ou link começando com https://.' };
  }
  if (!isSafeExternalHttpsUrl(mercadoPagoUrl)) {
    return { valid: false, error: 'O link do Mercado Pago deve começar com https://.' };
  }
  if (!Number.isInteger(productionDays) || productionDays < 1 || productionDays > 60) {
    return { valid: false, error: 'O prazo de confecção deve ser entre 1 e 60 dias úteis.' };
  }
  if (!Number.isInteger(weightGrams) || weightGrams < 50 || weightGrams > 10000) {
    return { valid: false, error: 'O peso estimado deve ficar entre 50g e 10.000g.' };
  }

  return {
    valid: true,
    cleaned: {
      title,
      description,
      category: input.category,
      price: Number(price.toFixed(2)),
      imageUrl,
      mercadoPagoUrl,
      isCustomizable: Boolean(input.isCustomizable),
      productionDays,
      weightGrams,
      dimensions,
      featured: Boolean(input.featured),
      active: Boolean(input.active),
    },
  };
}

export function validateStoreConfigInput(cfg: StoreConfig): { valid: boolean; error?: string; cleaned?: StoreConfig } {
  const storeName = cfg.storeName.trim().slice(0, 80);
  const instagramHandle = cfg.instagramHandle.replace(/^@/, '').trim().slice(0, 60);
  const whatsappNumber = cleanDigits(cfg.whatsappNumber).slice(0, 20);
  const defaultProductionDays = Math.round(Number(cfg.defaultProductionDays));
  const defaultMercadoPagoUrl = cfg.defaultMercadoPagoUrl.trim().slice(0, 500);
  const originCep = cleanDigits(cfg.originCep).slice(0, 8);
  const shippingNotice = cfg.shippingNotice.trim().slice(0, 300);

  if (storeName.length < 2) {
    return { valid: false, error: 'Informe o nome da loja.' };
  }
  if (instagramHandle.length < 2) {
    return { valid: false, error: 'Informe o @ do Instagram.' };
  }
  if (whatsappNumber.length < 10 || whatsappNumber.length > 20) {
    return { valid: false, error: 'Informe o WhatsApp com DDI e DDD (ex: 5511953087412).' };
  }
  if (!Number.isInteger(defaultProductionDays) || defaultProductionDays < 1 || defaultProductionDays > 60) {
    return { valid: false, error: 'O prazo padrão deve ficar entre 1 e 60 dias úteis.' };
  }
  if (!isSafeExternalHttpsUrl(defaultMercadoPagoUrl)) {
    return { valid: false, error: 'O link padrão do Mercado Pago deve começar com https://.' };
  }
  if (!CEP_REGEX.test(originCep)) {
    return { valid: false, error: 'Informe um CEP de origem com 8 dígitos.' };
  }

  return {
    valid: true,
    cleaned: {
      storeName,
      instagramHandle,
      whatsappNumber,
      defaultProductionDays,
      defaultMercadoPagoUrl,
      originCep,
      shippingNotice,
    },
  };
}

export function generateReceiptCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `PC-${suffix}`;
}

export function generateAccessKey(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let key = '';
  for (let i = 0; i < bytes.length; i += 1) {
    key += chars[bytes[i] % chars.length];
  }
  return key;
}

export function generateSafeId(prefix: string): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}_${suffix}`;
}
