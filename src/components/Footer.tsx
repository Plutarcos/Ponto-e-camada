import { Instagram, Lock, MessageCircle } from 'lucide-react';
import { BrandMark } from './BrandMark';
import {
  buildInstagramDmUrl,
  buildInstagramProfileUrl,
  buildWhatsAppUrl,
  formatPhoneDisplay,
} from '../lib/constants';
import type { StoreConfig } from '../types/store';

interface FooterProps {
  storeConfig: StoreConfig;
  onNavigateCatalog: () => void;
  onNavigateAdmin: () => void;
}

export function Footer({ storeConfig, onNavigateCatalog, onNavigateAdmin }: FooterProps) {
  const waUrl = buildWhatsAppUrl(
    storeConfig.whatsappNumber,
    'Olá! Vim pelo site da Ponto & Camada e gostaria de fazer uma encomenda 3D personalizada.',
  );
  const igDmUrl = buildInstagramDmUrl(storeConfig.instagramHandle);
  const igProfileUrl = buildInstagramProfileUrl(storeConfig.instagramHandle);
  const phoneDisplay = formatPhoneDisplay(storeConfig.whatsappNumber);

  return (
    <footer id="contato" className="no-print bg-[#1F2429] text-[#E6E9ED] mt-20">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10 border-b border-white/10">
        <div className="md:col-span-5">
          <div className="flex items-center gap-3 mb-4">
            <BrandMark className="w-8 h-8" inverted />
            <div>
              <p className="font-display text-lg font-semibold text-white tracking-tight">
                {storeConfig.storeName}
              </p>
              <p className="text-xs text-[#A3ACB7]">3D Lab · @{storeConfig.instagramHandle}</p>
            </div>
          </div>
          <p className="text-sm text-[#B7BFC9] leading-relaxed max-w-sm">
            Miniaturas e peças 3D feitas à mão sob encomenda com riqueza de detalhes. Prazo de confecção de até{' '}
            <span className="tabular-nums">{storeConfig.defaultProductionDays}</span> dias úteis e envio para todo o Brasil.
          </p>
        </div>

        <div className="md:col-span-4">
          <h3 className="text-sm font-semibold text-white mb-4">Fale com a gente</h3>
          <div className="flex flex-col gap-3">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-between gap-3 px-4 py-2.5 bg-[#2A3138] hover:bg-[#343C45] border border-white/10 text-sm text-white transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <MessageCircle className="w-4 h-4 text-[#4ADE80] shrink-0" />
                <span>WhatsApp</span>
              </span>
              <span className="font-mono text-xs text-[#C7CED6] tabular-nums">{phoneDisplay}</span>
            </a>

            <a
              href={igDmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-between gap-3 px-4 py-2.5 bg-[#2A3138] hover:bg-[#343C45] border border-white/10 text-sm text-white transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <Instagram className="w-4 h-4 text-[#E6E9ED] shrink-0" />
                <span>Direct no Instagram</span>
              </span>
              <span className="text-xs text-[#C7CED6]">@{storeConfig.instagramHandle}</span>
            </a>
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-sm font-semibold text-white mb-4">Links da loja</h3>
          <ul className="space-y-2.5 text-sm text-[#B7BFC9]">
            <li>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateCatalog();
                }}
                className="hover:text-white transition-colors hover:underline underline-offset-4"
              >
                Catálogo principal
              </a>
            </li>
            <li>
              <a
                href={igProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors hover:underline underline-offset-4"
              >
                Perfil @{storeConfig.instagramHandle}
              </a>
            </li>
            <li>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateAdmin();
                }}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors hover:underline underline-offset-4"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Painel administrativo</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9AA3AE]">
        <p>© {new Date().getFullYear()} {storeConfig.storeName} 3D Lab. Enviamos para todo o Brasil.</p>
        <p>Peças artesanais · Prazo de até {storeConfig.defaultProductionDays} dias úteis</p>
      </div>
    </footer>
  );
}
