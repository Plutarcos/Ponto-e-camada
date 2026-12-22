import type { ShippingQuoteResponse } from '../types/store';

export async function fetchShippingQuote(params: {
  cep: string;
  weightGrams: number;
  productionDays: number;
}): Promise<ShippingQuoteResponse> {
  const cleanCep = params.cep.replace(/\D/g, '');
  const query = new URLSearchParams({
    cep: cleanCep,
    weightGrams: String(Math.round(params.weightGrams)),
    productionDays: String(Math.round(params.productionDays)),
  });
  const resp = await fetch(`/api/shipping?${query.toString()}`);
  const data = (await resp.json()) as ShippingQuoteResponse & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'Não foi possível calcular o frete agora.');
  }
  return data;
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Falha ao ler a imagem selecionada.'));
      }
    };
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

// Resizes overly large phone camera photos smoothly before upload so uploads stay fast and < 4MB
async function compressImageIfNeeded(file: File): Promise<string> {
  const rawDataUrl = await fileToDataUrl(file);
  if (file.size <= 1.2 * 1024 * 1024 && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function uploadImageFile(file: File): Promise<{ id: string; url: string }> {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Selecione uma imagem nos formatos JPG, PNG ou WebP.');
  }
  const dataUrl = await compressImageIfNeeded(file);
  const resp = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl }),
  });
  const data = (await resp.json()) as { id?: string; url?: string; error?: string };
  if (!resp.ok || !data.url || !data.id) {
    throw new Error(data.error || 'Não foi possível enviar a imagem.');
  }
  return { id: data.id, url: data.url };
}

export async function getAdminAuthStatus(): Promise<{ configured: boolean; source: 'env' | 'claimed' | 'unset' }> {
  const resp = await fetch('/api/admin/auth/status');
  if (!resp.ok) throw new Error('Erro ao verificar status do painel.');
  return (await resp.json()) as { configured: boolean; source: 'env' | 'claimed' | 'unset' };
}

export async function setupAdminPassword(password: string): Promise<{ token: string; expiresAt: number }> {
  const resp = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await resp.json()) as { token?: string; expiresAt?: number; error?: string };
  if (!resp.ok || !data.token) {
    throw new Error(data.error || 'Não foi possível definir a senha.');
  }
  return { token: data.token, expiresAt: data.expiresAt || 0 };
}

export async function loginAdminPassword(password: string): Promise<{ token: string; expiresAt: number }> {
  const resp = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await resp.json()) as { token?: string; expiresAt?: number; error?: string };
  if (!resp.ok || !data.token) {
    throw new Error(data.error || 'Senha incorreta.');
  }
  return { token: data.token, expiresAt: data.expiresAt || 0 };
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  const resp = await fetch('/api/admin/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return resp.ok;
}

export async function logoutAdminSession(): Promise<void> {
  await fetch('/api/admin/auth/logout', { method: 'POST' });
}
