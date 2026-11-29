import type { ReactNode } from 'react';

// Icons and illustrations of the public landing (stroke style of the original design).

const ICONS = {
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
    </>
  ),
  bag: (
    <>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  sparkle: <path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z" />,
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </>
  ),
  play: <path d="M7 4.5l12 7.5-12 7.5z" />,
  arrowRight: (
    <>
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="3" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </>
  ),
  repeat: (
    <>
      <path d="M4 11V9a3 3 0 0 1 3-3h12" />
      <path d="M16 3l3 3-3 3" />
      <path d="M20 13v2a3 3 0 0 1-3 3H5" />
      <path d="M8 21l-3-3 3-3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" />
    </>
  ),
  truck: (
    <>
      <path d="M3 7h11v9H3z" />
      <path d="M14 10h4l3 3v3h-7" />
      <circle cx="7.5" cy="17.5" r="1.8" />
      <circle cx="17.5" cy="17.5" r="1.8" />
    </>
  ),
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  returns: (
    <>
      <path d="M4 12a8 8 0 1 0 2.5-5.8" />
      <path d="M4 4v4h4" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M3 10h18" />
      <path d="M7 15h4" />
    </>
  ),
  chat: (
    <>
      <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
      <path d="M8 10h8M8 13h5" />
    </>
  ),
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7l8 6 8-6" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2z" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" />
      <circle cx="12" cy="10" r="2" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export const Icon = ({ name, size = 20, stroke = 2 }: { name: IconName; size?: number; stroke?: number }) => (
  <svg
    className="icon"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {ICONS[name]}
  </svg>
);

// Illustration colors are fixed (brand brown on cream/pink) in both themes, like the design.
const BROWN = '#73493F';
const PINK = '#F2C4D5';
const CREAM = '#FFF7F9';

const DOG_EARS = (
  <>
    <path d="M33 40c-10-2-18 6-17 20 1 9 6 15 12 15 5 0 6-6 5-12" fill={PINK} />
    <path d="M87 40c10-2 18 6 17 20-1 9-6 15-12 15-5 0-6-6-5-12" fill={PINK} />
  </>
);

const PETS = {
  dog: (
    <>
      {DOG_EARS}
      <path d="M30 54c0-19 13-32 30-32s30 13 30 32v12c0 18-13 30-30 30S30 84 30 66z" fill={CREAM} />
      {DOG_EARS}
      <circle cx="47" cy="58" r="4" fill={BROWN} stroke="none" />
      <circle cx="73" cy="58" r="4" fill={BROWN} stroke="none" />
      <path d="M53 69h14l-7 7z" fill={BROWN} />
      <path d="M54 86c0 7 12 7 12 0" fill={PINK} />
      <path d="M60 76v5c-3 4-8 4-11 1M60 81c3 4 8 4 11 1" fill="none" />
    </>
  ),
  cat: (
    <>
      <path d="M27 48 30 16l20 17q10-3 20 0l20-17 3 32q4 10 0 22-8 26-33 26T27 70q-4-12 0-22z" fill={CREAM} />
      <path d="M35 28l3 11 8-5z" fill={PINK} />
      <path d="M85 28l-3 11-8-5z" fill={PINK} />
      <path d="M42 58q5-6 10 0M68 58q5-6 10 0" fill="none" />
      <path d="M56 67h8l-4 4z" fill={PINK} />
      <path d="M60 71q-3 6-9 3M60 71q3 6 9 3" fill="none" />
      <path d="M40 72H22M41 78l-15 4M80 72h18M79 78l15 4" fill="none" />
    </>
  ),
  bird: (
    <>
      <path d="M60 30c-2-9 4-13 9-11M64 30c3-8 11-9 13-4" fill="none" />
      <path d="M28 72c0-24 15-42 36-42 17 0 27 13 27 28 0 26-21 40-41 40-13 0-22-10-22-26z" fill={CREAM} />
      <path d="M42 68c9-7 24-5 28 6-7 11-22 11-28-6z" fill={PINK} />
      <circle cx="73" cy="54" r="4" fill={BROWN} stroke="none" />
      <path d="M89 56l13 4-13 5z" fill={PINK} />
      <path d="M50 97v9M61 96v9" fill="none" />
    </>
  ),
  fish: (
    <>
      <path d="M20 60c14-22 44-27 64-8l18-14v44L84 68c-20 19-50 14-64-8z" fill={CREAM} />
      <path d="M52 41c4-11 15-13 22-8" fill={PINK} />
      <circle cx="38" cy="56" r="4" fill={BROWN} stroke="none" />
      <path d="M57 46c6 8 6 20 0 28" fill="none" />
      <circle cx="14" cy="36" r="4" />
      <circle cx="24" cy="24" r="2.5" />
    </>
  ),
  hamster: (
    <>
      <circle cx="36" cy="36" r="10" fill={PINK} />
      <circle cx="84" cy="36" r="10" fill={PINK} />
      <path d="M22 68c0-25 16-40 38-40s38 15 38 40c0 18-15 30-38 30S22 86 22 68z" fill={CREAM} />
      <ellipse cx="38" cy="72" rx="8" ry="6" fill={PINK} stroke="none" />
      <ellipse cx="82" cy="72" rx="8" ry="6" fill={PINK} stroke="none" />
      <circle cx="46" cy="60" r="4" fill={BROWN} stroke="none" />
      <circle cx="74" cy="60" r="4" fill={BROWN} stroke="none" />
      <path d="M56 67h8l-4 4z" fill={BROWN} />
      <path d="M60 71v3M55 75q5 3 10 0" fill="none" />
    </>
  ),
};

const PRODUCTS = {
  foodBag: (
    <>
      <path d="M34 30h52l6 70H28z" fill={CREAM} />
      <path d="M34 30l6-10h40l6 10" fill={CREAM} />
      <path d="M44 52h32v26H44z" fill={PINK} />
      <path d="M52 65h16M50 61a3 3 0 1 0 0 8M70 61a3 3 0 1 1 0 8" fill="none" />
    </>
  ),
  snacks: (
    <>
      <path d="M38 40h44v52a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8z" fill={CREAM} />
      <path d="M34 28h52v12H34z" fill={PINK} />
      <path d="M52 68h16M50 64a3 3 0 1 0 0 8M70 64a3 3 0 1 1 0 8" fill="none" />
    </>
  ),
  can: (
    <>
      <path d="M36 40h48v52c0 6-48 6-48 0z" fill={CREAM} />
      <ellipse cx="60" cy="40" rx="24" ry="6" fill={CREAM} />
      <path d="M36 56h48v22H36z" fill={PINK} />
      <path d="M52 67h16" fill="none" />
    </>
  ),
  ball: (
    <>
      <circle cx="60" cy="62" r="30" fill={PINK} />
      <path d="M32 52c18 8 38 8 56 0M32 72c18-8 38-8 56 0" fill="none" />
    </>
  ),
  collar: (
    <>
      <circle cx="58" cy="56" r="26" stroke={PINK} strokeWidth="12" />
      <circle cx="58" cy="56" r="32" />
      <circle cx="58" cy="56" r="20" />
      <circle cx="58" cy="96" r="9" fill={PINK} />
      <path d="M58 87v-2" fill="none" />
    </>
  ),
  shampoo: (
    <>
      <path d="M44 46h32v50a6 6 0 0 1-6 6H50a6 6 0 0 1-6-6z" fill={CREAM} />
      <path d="M52 34h16v12H52z" fill={CREAM} />
      <path d="M56 34V24h14" fill="none" />
      <path d="M50 62h20v20H50z" fill={PINK} />
    </>
  ),
};

export type PetName = keyof typeof PETS;
export type ProductArtName = keyof typeof PRODUCTS;

type ArtProps = { label?: string };

/** Accessible image when `label` is given, decorative otherwise. */
const artA11y = (label?: string) =>
  label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const };

const ART_STROKE = {
  viewBox: '0 0 120 120',
  fill: 'none',
  stroke: BROWN,
  strokeWidth: 3.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const PetArt = ({ name, label }: ArtProps & { name: PetName }) => (
  <svg className="pet-art" {...ART_STROKE} {...artA11y(label)}>
    {PETS[name]}
  </svg>
);

export const ProductArt = ({ name }: { name: ProductArtName }) => (
  <svg className="prod-art" {...ART_STROKE} aria-hidden="true">
    {PRODUCTS[name]}
  </svg>
);
