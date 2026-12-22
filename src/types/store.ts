export type ProductCategory =
  | 'bonecos'
  | 'decoracao'
  | 'colecionaveis'
  | 'acessorios'
  | 'kits';

export type OrderStatus =
  | 'aguardando_pagamento'
  | 'pagamento_confirmado'
  | 'em_confeccao'
  | 'enviado'
  | 'entregue'
  | 'cancelado';

export interface Product {
  id: string;
  title: string;
  description: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  mercadoPagoUrl: string;
  isCustomizable: boolean;
  productionDays: number;
  weightGrams: number;
  dimensions: string;
  featured: boolean;
  active: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductInput {
  title: string;
  description: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  mercadoPagoUrl: string;
  isCustomizable: boolean;
  productionDays: number;
  weightGrams: number;
  dimensions: string;
  featured: boolean;
  active: boolean;
}

export interface CartItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  isCustomizable: boolean;
  imageUrl: string;
  mercadoPagoUrl: string;
  weightGrams: number;
  productionDays: number;
}

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  isCustomizable: boolean;
  imageUrl: string;
  mercadoPagoUrl: string;
}

export interface OrderRecord {
  id: string;
  receiptCode: string;
  accessKey: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  cep: string;
  addressStreet: string;
  addressNumber: string;
  addressComplement: string;
  addressDistrict: string;
  addressCity: string;
  addressState: string;
  shippingService: string;
  shippingCost: number;
  shippingDays: number;
  productionDays: number;
  subtotal: number;
  total: number;
  items: OrderItem[];
  mercadoPagoUrl: string;
  hasCustomDoll: boolean;
  status: OrderStatus;
  customizationSubmitted: boolean;
  customizationPhotoUrl: string;
  customizationPhotoUrls: string[];
  customizationDescription: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtIso?: string;
}

export interface StoreConfig {
  storeName: string;
  instagramHandle: string;
  whatsappNumber: string;
  defaultProductionDays: number;
  defaultMercadoPagoUrl: string;
  originCep: string;
  shippingNotice: string;
  updatedAt?: unknown;
}

export interface ShippingOption {
  id: string;
  service: string;
  price: number;
  carrierDays: number;
  productionDays: number;
  totalDays: number;
  note: string;
}

export interface ShippingQuoteResponse {
  cep: string;
  address: {
    street: string;
    district: string;
    city: string;
    state: string;
    foundByApi: boolean;
  };
  weightGrams: number;
  productionDays: number;
  options: ShippingOption[];
}
