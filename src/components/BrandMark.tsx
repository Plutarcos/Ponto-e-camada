interface BrandMarkProps {
  className?: string;
  inverted?: boolean;
}

/**
 * Geometric layered coil + anchor dot emblem matching the Ponto & Camada 3D Lab identity.
 */
export function BrandMark({ className = 'w-8 h-8', inverted = false }: BrandMarkProps) {
  const strokePrimary = inverted ? '#D8DDE3' : '#6A727C';
  const strokeSoft = inverted ? '#98A1AC' : '#9AA3AE';
  const dotFill = inverted ? '#FFFFFF' : '#1F2429';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse
        cx="32"
        cy="13"
        rx="11"
        ry="5.2"
        stroke={strokeSoft}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M17.5 23.5C17.5 18.8 24 15.2 32 15.2C40 15.2 46.5 18.8 46.5 23.5C46.5 27.6 41.2 31.1 34 31.8"
        stroke={strokePrimary}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M12.5 34.5C12.5 28.4 21.2 23.6 32 23.6C42.8 23.6 51.5 28.4 51.5 34.5C51.5 39.8 44.8 44.2 35.8 45.2"
        stroke={strokeSoft}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M21 53.5C13.6 50.8 8.5 45.9 8.5 40.3C8.5 32.8 19 26.8 32 26.8C45 26.8 55.5 32.8 55.5 40.3C55.5 45.9 50.4 50.8 43 53.5"
        stroke={strokePrimary}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <circle cx="32" cy="54.2" r="4.4" fill={dotFill} />
    </svg>
  );
}
