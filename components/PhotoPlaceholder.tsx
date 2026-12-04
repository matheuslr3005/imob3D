import type { Property } from "@/lib/properties";

type Photo = Property["photos"][number];

/** Mostra a foto enviada; enquanto não houver upload, um placeholder colorido. */
export function Photo({ photo, className = "" }: { photo: Photo; className?: string }) {
  if (photo.url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo.url} alt={photo.label} className={`object-cover ${className}`} />;
  }
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(135deg, hsl(${photo.hue} 45% 78%), hsl(${(photo.hue + 30) % 360} 40% 55%))`,
      }}
    >
      <svg viewBox="0 0 100 60" className="absolute inset-0 h-full w-full opacity-30" preserveAspectRatio="none">
        <rect x="0" y="42" width="100" height="18" fill="#fff" />
        <rect x="14" y="14" width="28" height="22" fill="#fff" opacity=".7" />
        <rect x="56" y="22" width="30" height="20" fill="#fff" opacity=".5" />
      </svg>
      <span className="absolute bottom-2 left-3 rounded bg-black/40 px-2 py-0.5 text-[11px] font-medium text-white">
        {photo.label}
      </span>
    </div>
  );
}
