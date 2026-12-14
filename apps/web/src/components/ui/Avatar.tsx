/** Foto do profissional em círculo; sem foto, a inicial do nome sobre a cor da marca. Decorativa: o nome sempre aparece ao lado. */
export function Avatar({
  name,
  photoUrl,
  size = 56,
}: {
  name: string;
  photoUrl: string | null | undefined;
  size?: number;
}) {
  if (photoUrl)
    return (
      <img
        src={photoUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {name.charAt(0)}
    </span>
  );
}
