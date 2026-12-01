import Image from "next/image";

// The Zilzal Off Road logo (public/logo-body.png, made by scripts/generate-icons.py).
// It has a transparent background, designed to sit on the app's dark surfaces.
const WIDTH = 635;
const HEIGHT = 374;

export function BrandLogo({ width, className, priority, eager }: { width: number; className?: string; priority?: boolean; eager?: boolean }) {
  return (
    <Image
      src="/logo-body.png"
      alt="Zilzal Off Road"
      width={WIDTH}
      height={HEIGHT}
      sizes={`${width * 2}px`}
      priority={priority}
      loading={eager ? "eager" : undefined}
      className={className}
      style={{ width, height: "auto" }}
    />
  );
}
