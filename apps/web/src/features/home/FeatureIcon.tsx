import type { Amenity, PaymentMethod } from '@barbershop/contracts';

type IconName = Amenity | PaymentMethod | 'pin' | 'car' | 'clock' | 'calendar' | 'card';

const PATHS: Record<IconName, string> = {
  pix: 'M12 3l3.5 3.5-3.5 3.5-3.5-3.5zM12 14l3.5 3.5L12 21l-3.5-3.5zM3 12l3.5-3.5L10 12l-3.5 3.5zM14 12l3.5-3.5L21 12l-3.5 3.5z',
  credit: 'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 10h18M7 15h3',
  debit: 'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 10h18M15 15h2',
  card: 'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 10h18',
  cash: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM6 10v.01M18 14v.01',
  wifi: 'M2 9a15 15 0 0120 0M5 12.5a10 10 0 0114 0M8.5 16a5 5 0 017 0M12 19.5v.01',
  coffee: 'M4 9h12v5a5 5 0 01-5 5H9a5 5 0 01-5-5zM16 10h1.5a2.5 2.5 0 010 5H16M8 3v3M12 3v3',
  beer: 'M6 7h9v12a2 2 0 01-2 2H8a2 2 0 01-2-2zM15 10h2a2 2 0 012 2v3a2 2 0 01-2 2h-2M6 7a3 3 0 013-3 3 3 0 016 1',
  ac: 'M12 2v20M4.9 6.5l14.2 11M19.1 6.5L4.9 17.5M9 4l3 2 3-2M9 20l3-2 3 2',
  accessible: 'M12 6a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM9 9h6M12 9v5h4l2 5M10 13a5 5 0 105 6',
  kids: 'M12 7a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM7 11l5-2 5 2M12 9v6M9 21l3-6 3 6',
  tv: 'M3 7h18v11H3zM8 21h8M9 3l3 4 3-4',
  games:
    'M6 9h12a4 4 0 014 4v1a3 3 0 01-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 012 14v-1a4 4 0 014-4zM7 12v2M6 13h2M16 12.5v.01M18 13.5v.01',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  car: 'M5 16V11l2-5h10l2 5v5M3 16h18v3h-3v-1H6v1H3zM7.5 13.5v.01M16.5 13.5v.01',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
};

/** Ícone de traço (24×24) para formas de pagamento, comodidades e informações de chegada; sempre decorativo. */
export function FeatureIcon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
