import type { OrderStatus, ProductCategory, ProductInput, StoreConfig } from '../types/store';

export const BRAND_ASSETS = {
  dollsHero: '/assets/aistudio/Gemini_Generated_Image_8077a738.jpeg',
  studioThanks: '/assets/aistudio/Gemini_Generated_Image_ouofqaouofqaouof_b2e1ca98.jpeg',
} as const;

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  storeName: 'Ponto & Camada',
  instagramHandle: 'pontoecamada',
  whatsappNumber: '5511953087412',
  defaultProductionDays: 6,
  defaultMercadoPagoUrl: '',
  originCep: '01001000',
  shippingNotice: 'Todas as peças são produzidas à mão sob encomenda em até 6 dias úteis antes do envio.',
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  bonecos: 'Bonecos Personalizados',
  decoracao: 'Decoração 3D',
  colecionaveis: 'Colecionáveis',
  acessorios: 'Acessórios',
  kits: 'Kits e Presentes',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  pagamento_confirmado: 'Pagamento confirmado',
  em_confeccao: 'Em confecção artesanal',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  aguardando_pagamento: 'text-amber-800',
  pagamento_confirmado: 'text-sky-800',
  em_confeccao: 'text-indigo-800',
  enviado: 'text-emerald-800',
  entregue: 'text-emerald-900',
  cancelado: 'text-rose-800',
};

export const INITIAL_SEED_PRODUCTS: ProductInput[] = [
  {
    title: 'Boneco 3D Casal Personalizado',
    description:
      'Miniatura exclusiva modelada a partir da foto do casal, com roupas, óculos, corte de cabelo e acessórios fiéis aos detalhes. Inclui base circular com acabamento artesanal feito à mão.',
    category: 'bonecos',
    price: 249.9,
    imageUrl: BRAND_ASSETS.dollsHero,
    mercadoPagoUrl: '',
    isCustomizable: true,
    productionDays: 6,
    weightGrams: 420,
    dimensions: '14 cm de altura · base 12 cm',
    featured: true,
    active: true,
  },
  {
    title: 'Boneco 3D Profissão ou Uniforme',
    description:
      'Presente personalizado homenageando quem você admira com uniforme, capacete, crachá ou roupa de trabalho. Produção peça por peça com pintura e montagem manual.',
    category: 'bonecos',
    price: 169.9,
    imageUrl: BRAND_ASSETS.dollsHero,
    mercadoPagoUrl: '',
    isCustomizable: true,
    productionDays: 6,
    weightGrams: 300,
    dimensions: '15 cm de altura · base 9 cm',
    featured: true,
    active: true,
  },
  {
    title: 'Bonecos 3D Família (3 pessoas)',
    description:
      'Composição personalizada para eternizar pais, filhos, amigos ou momentos marcantes em uma única base expositora. Após o pedido, basta enviar a foto e a descrição desejada.',
    category: 'bonecos',
    price: 349.9,
    imageUrl: BRAND_ASSETS.dollsHero,
    mercadoPagoUrl: '',
    isCustomizable: true,
    productionDays: 6,
    weightGrams: 580,
    dimensions: '15 cm de altura · base 16 cm',
    featured: true,
    active: true,
  },
  {
    title: 'Luminária Presépio em Camadas 3D',
    description:
      'Luminária decorativa com relevo translúcido que projeta cena quente e aconchegante ao acender. Ideal para ambientes especiais e presentes afetivos.',
    category: 'decoracao',
    price: 129.9,
    imageUrl: BRAND_ASSETS.studioThanks,
    mercadoPagoUrl: '',
    isCustomizable: false,
    productionDays: 6,
    weightGrams: 380,
    dimensions: '18 cm x 14 cm',
    featured: false,
    active: true,
  },
  {
    title: 'Busto Colecionável Herói 3D',
    description:
      'Peça colecionável impressa em alta definição com acabamento manual em pintura detalhada e base firme para estantes, escritórios ou setups.',
    category: 'colecionaveis',
    price: 149.9,
    imageUrl: BRAND_ASSETS.studioThanks,
    mercadoPagoUrl: '',
    isCustomizable: false,
    productionDays: 6,
    weightGrams: 450,
    dimensions: '19 cm de altura',
    featured: false,
    active: true,
  },
  {
    title: 'Vaso Espiral Esculpido 3D',
    description:
      'Vaso geométrico com linhas torcidas que valorizam o relevo natural das camadas da impressão 3D. Excelente para flores secas ou composição minimalista.',
    category: 'decoracao',
    price: 89.9,
    imageUrl: BRAND_ASSETS.studioThanks,
    mercadoPagoUrl: '',
    isCustomizable: false,
    productionDays: 6,
    weightGrams: 320,
    dimensions: '17 cm x 11 cm',
    featured: false,
    active: true,
  },
];

export function buildWhatsAppUrl(whatsappDigits: string, message: string): string {
  const cleanDigits = whatsappDigits.replace(/\D/g, '') || '5511953087412';
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}

export function buildInstagramProfileUrl(handle: string): string {
  const clean = handle.replace(/^@/, '').trim() || 'pontoecamada';
  return `https://instagram.com/${clean}`;
}

export function buildInstagramDmUrl(handle: string): string {
  const clean = handle.replace(/^@/, '').trim() || 'pontoecamada';
  return `https://ig.me/m/${clean}`;
}

export function formatPhoneDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  const local = clean.startsWith('55') && clean.length >= 12 ? clean.slice(2) : clean;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return '(11) 95308-7412';
}
