import { useId } from "react";

// لوجو lamma: فقاعة محادثة + حرف L + نقطة (شخص في اللمّة). نفس الشكل في public/favicon.svg
export function Logo({ size = 40, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`logo ${className}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="lamma" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#47A6FF" />
          <stop offset="1" stopColor="#0F5FE6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${id})`} />
      <path fill="#fff" transform="translate(0 -1)" d="M25 12h14c8.3 0 15 6.7 15 15v2c0 8.3-6.7 15-15 15H31.6l-9.9 7.2c-1.3.9-3.1 0-3.1-1.6V43.5C13.6 40.8 10 36.2 10 31v-4c0-8.3 6.7-15 15-15z" />
      <rect x="22" y="19" width="6.5" height="21" rx="3.25" fill="#1469E8" />
      <rect x="22" y="33.5" width="17" height="6.5" rx="3.25" fill="#1469E8" />
      <circle cx="41" cy="23.5" r="3.8" fill="#FFB02E" />
    </svg>
  );
}
