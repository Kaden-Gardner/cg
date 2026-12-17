const SRC = {
  1: "/tokens/token-1.webp",
  5: "/tokens/token-5.webp",
  10: "/tokens/token-10.webp",
  50: "/tokens/token-50.webp",
  back: "/tokens/token-back.webp",
  blank: "/tokens/token-blank.webp",
} as const;

export type TokenValue = keyof typeof SRC;

export function TokenMark({
  value,
  className = "h-8 w-8",
}: {
  value: TokenValue;
  className?: string;
}) {
  return (
    <img
      src={SRC[value]}
      alt=""
      width={256}
      height={256}
      loading="lazy"
      decoding="async"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
