import { useId } from "react";

type MarkProps = {
  size?: number;
  className?: string;
  title?: string;
};

/**
 * Inko's mark: a luminous ink ribbon looping around an open canvas,
 * with a fountain-pen nib cutting in from the upper right.
 */
export function InkoMark({ size = 36, className, title }: MarkProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, "");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#102A60" />
          <stop offset="0.55" stopColor="#081633" />
          <stop offset="1" stopColor="#050C1D" />
        </linearGradient>
        <radialGradient id={`${uid}-halo`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(49 14) rotate(131) scale(39 36)">
          <stop stopColor="#35C7FF" stopOpacity="0.58" />
          <stop offset="0.55" stopColor="#1668FF" stopOpacity="0.16" />
          <stop offset="1" stopColor="#1668FF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-ribbon`} x1="11" y1="45" x2="54" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1B6BFF" />
          <stop offset="0.38" stopColor="#2F9BFF" />
          <stop offset="0.68" stopColor="#62DCFF" />
          <stop offset="0.88" stopColor="#7B8CFF" />
          <stop offset="1" stopColor="#5A5CFF" />
        </linearGradient>
        <linearGradient id={`${uid}-nib`} x1="49" y1="8" x2="41" y2="35" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9AF0FF" />
          <stop offset="0.4" stopColor="#3DA8FF" />
          <stop offset="0.75" stopColor="#2F7CFF" />
          <stop offset="1" stopColor="#6B5BFF" />
        </linearGradient>
        <filter id={`${uid}-blur`} x="0" y="0" width="64" height="64" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
      </defs>

      <rect x="1" y="1" width="62" height="62" rx="17" fill={`url(#${uid}-bg)`} />
      <rect x="1" y="1" width="62" height="62" rx="17" fill={`url(#${uid}-halo)`} />
      <rect x="1.75" y="1.75" width="60.5" height="60.5" rx="16.25" stroke="white" strokeOpacity="0.16" strokeWidth="1.5" />

      {/* soft ink glow */}
      <path
        d="M47.5 23.5C42 14.5 29.5 11.5 19.5 17.5C9.5 23.5 8 37 16 45.5C24 54 39.5 53.5 48 43.5C50.5 40.5 52 37 52 33.5"
        stroke={`url(#${uid}-ribbon)`}
        strokeWidth="7.5"
        strokeLinecap="round"
        opacity="0.65"
        filter={`url(#${uid}-blur)`}
      />

      {/* the looping ribbon */}
      <path
        d="M47.5 23.5C42 14.5 29.5 11.5 19.5 17.5C9.5 23.5 8 37 16 45.5C24 54 39.5 53.5 48 43.5C50.5 40.5 52 37 52 33.5"
        stroke={`url(#${uid}-ribbon)`}
        strokeWidth="5.8"
        strokeLinecap="round"
      />
      <path
        d="M18.3 21.5C25.2 15.2 36 14.6 42.6 19.6"
        stroke="white"
        strokeOpacity="0.42"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M12.8 39.4C14.5 46.8 23.8 53 34.2 52.2"
        stroke="#9DF1FF"
        strokeOpacity="0.38"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* fountain-pen nib */}
      <path
        d="M48.6 8.2C50.6 7.4 53.4 8.6 55.8 11C58.2 13.4 58.6 16.2 57.2 17.8L43.8 31.4L39.2 35.8L40 29.1L46.6 11.4C47.1 9.7 47.8 8.5 48.6 8.2Z"
        fill={`url(#${uid}-nib)`}
        stroke="white"
        strokeOpacity="0.38"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path
        d="M49.9 10.8L55.4 14.9"
        stroke="white"
        strokeOpacity="0.55"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="46.1" cy="22.6" r="1.85" fill="#071127" stroke="white" strokeOpacity="0.3" strokeWidth="0.7" />
      <path d="M45.1 24.3L39.8 34.7" stroke="#071127" strokeWidth="1.3" strokeLinecap="round" />

      {/* ink drops */}
      <circle cx="12.2" cy="51.4" r="1.35" fill="#42C9FF" fillOpacity="0.85" />
      <circle cx="55.5" cy="48.2" r="1" fill="#5D8CFF" fillOpacity="0.75" />
    </svg>
  );
}

export function InkoWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inko-wordmark ${className}`} aria-label="Inko">
      inko<span className="inko-wordmark__dot" aria-hidden="true" />
    </span>
  );
}

export function InkoLogo({
  size = 34,
  className = "",
  caption,
}: {
  size?: number;
  className?: string;
  caption?: string;
}) {
  return (
    <div className={`inko-lockup ${className}`}>
      <InkoMark size={size} />
      <span className="inko-lockup__text">
        <InkoWordmark />
        {caption ? <span className="inko-lockup__caption">{caption}</span> : null}
      </span>
    </div>
  );
}
