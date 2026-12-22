import type { ShippingOption, ShippingQuoteResponse } from '../types/store';

export function inferUfFromCep(cep: string): string {
  const p2 = Number(cep.slice(0, 2));
  if (p2 >= 1 && p2 <= 19) return 'SP';
  if (p2 >= 20 && p2 <= 28) return 'RJ';
  if (p2 === 29) return 'ES';
  if (p2 >= 30 && p2 <= 39) return 'MG';
  if (p2 >= 40 && p2 <= 48) return 'BA';
  if (p2 === 49) return 'SE';
  if (p2 >= 50 && p2 <= 56) return 'PE';
  if (p2 === 57) return 'AL';
  if (p2 === 58) return 'PB';
  if (p2 === 59) return 'RN';
  if (p2 >= 60 && p2 <= 63) return 'CE';
  if (p2 === 64) return 'PI';
  if (p2 === 65) return 'MA';
  if (p2 >= 66 && p2 <= 68) return 'PA';
  if (p2 === 69) return 'AM';
  if (p2 >= 70 && p2 <= 73) return 'DF';
  if (p2 >= 74 && p2 <= 76) return 'GO';
  if (p2 === 77) return 'TO';
  if (p2 === 78) return 'MT';
  if (p2 === 79) return 'MS';
  if (p2 >= 80 && p2 <= 87) return 'PR';
  if (p2 >= 88 && p2 <= 89) return 'SC';
  if (p2 >= 90 && p2 <= 99) return 'RS';
  return 'SP';
}

export function calculateBrazilianShipping(
  cep: string,
  uf: string,
  weightGrams: number,
  productionDays: number,
): ShippingOption[] {
  const safeWeightKg = Math.max(0.2, Math.min(20, weightGrams / 1000));
  const weightExtra = Math.max(0, Math.ceil((safeWeightKg - 0.3) / 0.5));
  const cepNum = Number(cep.slice(0, 2));
  const isGrandeSp = cepNum >= 1 && cepNum <= 9;

  let pacBase = 29.9;
  let pacDays = 8;
  let sedexBase = 48.9;
  let sedexDays = 3;

  if (isGrandeSp) {
    pacBase = 17.9;
    pacDays = 3;
    sedexBase = 24.9;
    sedexDays = 1;
  } else if (uf === 'SP') {
    pacBase = 21.9;
    pacDays = 4;
    sedexBase = 32.9;
    sedexDays = 2;
  } else if (['RJ', 'MG', 'ES', 'PR', 'SC'].includes(uf)) {
    pacBase = 26.9;
    pacDays = 6;
    sedexBase = 42.9;
    sedexDays = 3;
  } else if (['RS', 'DF', 'GO', 'MS'].includes(uf)) {
    pacBase = 31.9;
    pacDays = 8;
    sedexBase = 54.9;
    sedexDays = 4;
  } else if (['BA', 'MT', 'TO', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA'].includes(uf)) {
    pacBase = 38.9;
    pacDays = 11;
    sedexBase = 68.9;
    sedexDays = 5;
  } else {
    pacBase = 44.9;
    pacDays = 14;
    sedexBase = 79.9;
    sedexDays = 6;
  }

  const pacPrice = Number((pacBase + weightExtra * 3.8).toFixed(2));
  const sedexPrice = Number((sedexBase + weightExtra * 6.5).toFixed(2));

  const options: ShippingOption[] = [
    {
      id: 'pac',
      service: 'Correios PAC',
      price: pacPrice,
      carrierDays: pacDays,
      productionDays,
      totalDays: productionDays + pacDays,
      note: 'Econômico com código de rastreio',
    },
    {
      id: 'sedex',
      service: 'Correios SEDEX',
      price: sedexPrice,
      carrierDays: sedexDays,
      productionDays,
      totalDays: productionDays + sedexDays,
      note: 'Entrega expressa com rastreio',
    },
  ];

  if (isGrandeSp) {
    options.push({
      id: 'retirada_sp',
      service: 'Retirada em SP (A combinar)',
      price: 0,
      carrierDays: 0,
      productionDays,
      totalDays: productionDays,
      note: 'Combinamos ponto de retirada via WhatsApp',
    });
  }

  return options;
}

export async function calculateShippingDirect(params: {
  cep: string;
  weightGrams: number;
  productionDays: number;
}): Promise<ShippingQuoteResponse> {
  const cleanCep = params.cep.replace(/\D/g, '');
  if (!/^\d{8}$/.test(cleanCep)) {
    throw new Error('Informe um CEP válido com 8 dígitos.');
  }

  const weightGrams = Number.isFinite(params.weightGrams)
    ? Math.max(100, Math.min(20000, Math.round(params.weightGrams)))
    : 350;
  const productionDays = Number.isFinite(params.productionDays)
    ? Math.max(1, Math.min(60, Math.round(params.productionDays)))
    : 6;

  let street = '';
  let district = '';
  let city = '';
  let uf = inferUfFromCep(cleanCep);
  let foundByApi = false;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const viaCepResp = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeoutId);

    if (viaCepResp.ok) {
      const data = (await viaCepResp.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) {
        throw new Error('CEP não encontrado. Verifique os 8 números informados.');
      }
      street = String(data.logradouro || '');
      district = String(data.bairro || '');
      city = String(data.localidade || '');
      if (typeof data.uf === 'string' && /^[A-Z]{2}$/.test(data.uf)) {
        uf = data.uf;
      }
      foundByApi = true;
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('CEP não encontrado')) {
      throw err;
    }
    // Graceful fallback to CEP prefix UF inference if ViaCEP is unreachable
  }

  return {
    cep: cleanCep,
    address: {
      street,
      district,
      city,
      state: uf,
      foundByApi,
    },
    weightGrams,
    productionDays,
    options: calculateBrazilianShipping(cleanCep, uf, weightGrams, productionDays),
  };
}
