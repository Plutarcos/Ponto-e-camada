import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_STORE_CONFIG, INITIAL_SEED_PRODUCTS } from './constants';
import {
  generateAccessKey,
  generateReceiptCode,
  generateSafeId,
  validateProductInput,
  validateStoreConfigInput,
} from './validation';
import type {
  CartItem,
  OrderItem,
  OrderRecord,
  OrderStatus,
  Product,
  ProductInput,
  ShippingOption,
  StoreConfig,
} from '../types/store';

function timestampToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function fetchStoreConfig(): Promise<StoreConfig> {
  const path = 'store_config/main';
  try {
    const snap = await getDoc(doc(db, 'store_config', 'main'));
    if (!snap.exists()) {
      return DEFAULT_STORE_CONFIG;
    }
    const data = snap.data() as Partial<StoreConfig>;
    return {
      storeName: data.storeName || DEFAULT_STORE_CONFIG.storeName,
      instagramHandle: data.instagramHandle || DEFAULT_STORE_CONFIG.instagramHandle,
      whatsappNumber: data.whatsappNumber || DEFAULT_STORE_CONFIG.whatsappNumber,
      defaultProductionDays:
        typeof data.defaultProductionDays === 'number'
          ? data.defaultProductionDays
          : DEFAULT_STORE_CONFIG.defaultProductionDays,
      defaultMercadoPagoUrl: data.defaultMercadoPagoUrl || '',
      originCep: data.originCep || DEFAULT_STORE_CONFIG.originCep,
      shippingNotice: data.shippingNotice || DEFAULT_STORE_CONFIG.shippingNotice,
      updatedAt: data.updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStoreConfig(config: StoreConfig): Promise<void> {
  const validation = validateStoreConfigInput(config);
  if (!validation.valid || !validation.cleaned) {
    throw new Error(validation.error || 'Configuração inválida.');
  }
  const path = 'store_config/main';
  try {
    await setDoc(doc(db, 'store_config', 'main'), {
      ...validation.cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchActiveProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      where('active', '==', true),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Product, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Product, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProduct(input: ProductInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Conecte sua conta Google de administrador para salvar produtos.');
  const validation = validateProductInput(input);
  if (!validation.valid || !validation.cleaned) {
    throw new Error(validation.error || 'Dados do produto inválidos.');
  }
  const id = generateSafeId('prod');
  const path = `products/${id}`;
  try {
    await setDoc(doc(db, 'products', id), {
      ...validation.cleaned,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(id: string, input: ProductInput): Promise<void> {
  const validation = validateProductInput(input);
  if (!validation.valid || !validation.cleaned) {
    throw new Error(validation.error || 'Dados do produto inválidos.');
  }
  const path = `products/${id}`;
  try {
    await updateDoc(doc(db, 'products', id), {
      ...validation.cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialCatalogAdmin(): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Conecte sua conta Google de administrador primeiro.');
  const path = 'products';
  try {
    const batch = writeBatch(db);
    INITIAL_SEED_PRODUCTS.forEach((item, idx) => {
      const id = `seed_pc_${idx + 1}`;
      batch.set(doc(db, 'products', id), {
        ...item,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return INITIAL_SEED_PRODUCTS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreateOrderInput {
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
  shipping: ShippingOption;
  items: CartItem[];
  mercadoPagoUrl: string;
}

export async function createOrder(input: CreateOrderInput): Promise<OrderRecord> {
  const orderId = generateSafeId('ord');
  const receiptCode = generateReceiptCode();
  const accessKey = generateAccessKey();

  const orderItems: OrderItem[] = input.items.slice(0, 20).map((it) => ({
    productId: it.productId,
    title: it.title.trim().slice(0, 120),
    price: Number(it.price.toFixed(2)),
    quantity: Math.max(1, Math.min(50, Math.round(it.quantity))),
    isCustomizable: Boolean(it.isCustomizable),
    imageUrl: it.imageUrl.trim().slice(0, 500),
    mercadoPagoUrl: it.mercadoPagoUrl.trim().slice(0, 500),
  }));

  const subtotal = Number(
    orderItems.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2),
  );
  const shippingCost = Number(Math.max(0, input.shipping.price).toFixed(2));
  const total = Number((subtotal + shippingCost).toFixed(2));
  const hasCustomDoll = orderItems.some((i) => i.isCustomizable);
  const productionDays = Math.max(
    1,
    Math.min(60, Math.round(input.shipping.productionDays || 6)),
  );

  const payload = {
    receiptCode,
    accessKey,
    customerName: input.customerName.trim().slice(0, 120),
    customerEmail: input.customerEmail.trim().slice(0, 160),
    customerPhone: input.customerPhone.trim().slice(0, 30),
    cep: input.cep.replace(/\D/g, '').slice(0, 8),
    addressStreet: input.addressStreet.trim().slice(0, 160),
    addressNumber: input.addressNumber.trim().slice(0, 30),
    addressComplement: input.addressComplement.trim().slice(0, 100),
    addressDistrict: input.addressDistrict.trim().slice(0, 100),
    addressCity: input.addressCity.trim().slice(0, 100),
    addressState: input.addressState.trim().toUpperCase().slice(0, 2),
    shippingService: input.shipping.service.trim().slice(0, 60),
    shippingCost,
    shippingDays: Math.max(0, Math.min(60, Math.round(input.shipping.carrierDays))),
    productionDays,
    subtotal,
    total,
    items: orderItems,
    mercadoPagoUrl: input.mercadoPagoUrl.trim().slice(0, 500),
    hasCustomDoll,
    status: 'aguardando_pagamento' as OrderStatus,
    customizationSubmitted: false,
    customizationPhotoUrl: '',
    customizationPhotoUrls: [] as string[],
    customizationDescription: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return {
      id: orderId,
      ...payload,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitOrderCustomization(params: {
  orderId: string;
  accessKey: string;
  photoUrls: string[];
  description: string;
}): Promise<void> {
  const cleanedUrls = params.photoUrls.filter(Boolean).slice(0, 4);
  if (cleanedUrls.length === 0) {
    throw new Error('Envie pelo menos uma foto de referência.');
  }
  const description = params.description.trim().slice(0, 2000);
  if (description.length < 5) {
    throw new Error('Descreva com mais detalhes como deseja o boneco (mínimo 5 caracteres).');
  }
  const path = `orders/${params.orderId}`;
  try {
    await updateDoc(doc(db, 'orders', params.orderId), {
      accessKey: params.accessKey,
      customizationPhotoUrl: cleanedUrls[0],
      customizationPhotoUrls: cleanedUrls,
      customizationDescription: description,
      customizationSubmitted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOrdersAdmin(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Omit<OrderRecord, 'id' | 'createdAtIso'>;
      return {
        id: d.id,
        ...data,
        createdAtIso: timestampToIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatusAdmin(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderAdmin(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
