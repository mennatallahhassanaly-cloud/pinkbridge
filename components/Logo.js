import Image from "next/image";

// The PinkBridge emblem, exactly as approved (public/brand/pinkbridge-logo.png).
// No name, wordmark or other text is drawn beside or inside it.
// "PinkBridge" stays available to screen readers through the alt text,
// and in every page title (app/layout.js).
const RATIO = 352 / 361; // height / width of the original emblem; never stretched

export default function Logo({ className = "", size = 40 }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <Image
        src="/brand/pinkbridge-logo.png"
        alt="PinkBridge"
        width={size}
        height={Math.round(size * RATIO)}
        priority
        className="h-auto select-none"
        style={{ width: size }}
      />
    </span>
  );
}
