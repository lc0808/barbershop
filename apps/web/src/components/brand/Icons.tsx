const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const SERVICE_ICON_PATHS = [
  'M8.5 8.5 20 20M8.5 15.5 20 4M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  'M3 14l9-9 4 4-9 9H3v-4zM14 7l3-3 3 3-3 3',
  'M3 8h18v4H3zM5 12v6M8 12v6M11 12v6M14 12v6M17 12v6M20 12v6',
  'M12 3c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10zM12 14v7',
  'M12 3l5 8a5 5 0 1 1-10 0l5-8z',
];

/** Ícone de tesoura (decorativo). */
export function ScissorsIcon({ size = 24, strokeWidth = 2 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeWidth={strokeWidth}
      aria-hidden="true"
      {...STROKE}
    >
      <path d={SERVICE_ICON_PATHS[0]} />
    </svg>
  );
}

/** Ícone de ferramenta para um serviço, escolhido pela posição na tabela (decorativo). */
export function ServiceIcon({ index }: { index: number }) {
  return (
    <svg width={36} height={36} viewBox="0 0 24 24" strokeWidth={1.8} aria-hidden="true" {...STROKE}>
      <path d={SERVICE_ICON_PATHS[index % SERVICE_ICON_PATHS.length]} />
    </svg>
  );
}
