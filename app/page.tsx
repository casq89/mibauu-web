import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Fredoka } from 'next/font/google';
import { ThemeToggle } from '@/components/theme-toggle';
import { categoriesService } from '@/server/modules/categories/categories.service';
import { offersService } from '@/server/modules/offers/offers.service';

// Rounded display font for headings, in the spirit of the bubbly logo.
const display = Fredoka({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-fredoka',
});

export const metadata: Metadata = {
  title: 'mibauu · Tienda para mascotas',
  description: 'Alimentos, juguetes y accesorios para perros y gatos. Pide desde la app mibauu y recíbelo en casa.',
};

// The catalog is read from the database on each request (no DB access at build time).
export const dynamic = 'force-dynamic';

/** Catalog data for the page; sections are hidden if the database is unavailable. */
const loadCatalog = async () => {
  try {
    const [categories, offers] = await Promise.all([categoriesService.listEnabled(), offersService.listEnabled()]);
    return { categories: categories.slice(0, 6), offer: offers[0] ?? null };
  } catch (error) {
    console.error('Landing: could not load the catalog', error);
    return { categories: [], offer: null };
  }
};

const PawIcon = ({ className = '' }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 64 64" className={className} fill="currentColor">
    <ellipse cx="18" cy="22" rx="6" ry="8" />
    <ellipse cx="32" cy="15" rx="6" ry="8" />
    <ellipse cx="46" cy="22" rx="6" ry="8" />
    <ellipse cx="11" cy="36" rx="5" ry="6.5" />
    <path d="M32 30c-9 0-17 10-17 18 0 6 5 8 9 8 3 0 5-2 8-2s5 2 8 2c4 0 9-2 9-8 0-8-8-18-17-18Z" />
  </svg>
);

const FEATURES = [
  {
    title: 'Envío a domicilio',
    text: 'Haz tu pedido desde la app y recíbelo en la puerta de tu casa.',
    icon: '🚚',
  },
  {
    title: 'Marcas de confianza',
    text: 'Alimentos y accesorios elegidos para su bienestar.',
    icon: '⭐',
  },
  {
    title: 'Promociones cada semana',
    text: 'Descuentos en sus productos favoritos.',
    icon: '🏷️',
  },
  {
    title: 'Atención cercana',
    text: 'Te ayudamos a elegir lo mejor para tu peludo.',
    icon: '💬',
  },
];

const SectionTitle = ({ eyebrow, title, id }: { eyebrow: string; title: string; id?: string }) => (
  <div className="mb-8 text-center" id={id}>
    <p className="text-sm font-semibold uppercase tracking-widest text-secondary">{eyebrow}</p>
    <h2 className="font-rounded mt-2 text-3xl font-semibold text-gray-900 md:text-4xl">{title}</h2>
  </div>
);

export default async function Home() {
  const { categories, offer } = await loadCatalog();

  return (
    <div className={`${display.variable} min-h-screen bg-canvas text-gray-900`}>
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-surface/90 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Link href="/" aria-label="mibauu, inicio" className="shrink-0">
            <Image
              src="/logo_mibauu.png"
              alt="mibauu"
              width={140}
              height={44}
              priority
              className="h-auto w-28 md:w-36"
            />
          </Link>
          <div className="ml-auto hidden items-center gap-6 text-sm font-medium text-gray-600 md:flex">
            {categories.length > 0 && (
              <a href="#categorias" className="hover:text-gray-900">
                Categorías
              </a>
            )}
            {offer && (
              <a href="#promociones" className="hover:text-gray-900">
                Promociones
              </a>
            )}
          </div>
          <div className="ml-auto flex items-center md:ml-4">
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <PawIcon className="pointer-events-none absolute -left-6 top-10 h-24 w-24 -rotate-12 text-primary/50" />
          <PawIcon className="pointer-events-none absolute bottom-6 right-1/3 hidden h-16 w-16 rotate-12 text-primary/40 md:block" />
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-24">
            <div className="relative text-center md:text-left">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary/40 px-3 py-1 text-sm font-medium text-on-primary dark:bg-primary/15 dark:text-primary">
                <PawIcon className="h-4 w-4" /> Tienda para mascotas
              </span>
              <h1 className="font-rounded mt-5 text-4xl font-bold leading-tight text-gray-900 md:text-6xl">
                Todo lo que tu peludo necesita, <span className="text-secondary">en un solo lugar</span>
              </h1>
              <p className="mx-auto mt-5 max-w-md text-lg text-gray-600 md:mx-0">
                Alimentos, snacks, juguetes y accesorios para perros y gatos. Pide desde la app y recíbelo en casa.
              </p>
              {(categories.length > 0 || offer) && (
                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row md:justify-start">
                  {categories.length > 0 && (
                    <a
                      href="#categorias"
                      className="rounded-xl bg-secondary px-6 py-3 font-semibold text-on-secondary shadow-sm transition hover:opacity-90"
                    >
                      Ver categorías
                    </a>
                  )}
                  {offer && (
                    <a
                      href="#promociones"
                      className="rounded-xl border border-gray-300 bg-surface px-6 py-3 font-semibold text-gray-900 transition hover:bg-gray-50"
                    >
                      Ver promociones
                    </a>
                  )}
                </div>
              )}
            </div>
            <div className="relative mx-auto flex aspect-square w-full max-w-[15rem] items-center md:max-w-sm justify-center">
              <div className="absolute inset-0 rounded-[42%_58%_55%_45%/48%_42%_58%_52%] bg-primary/70 dark:bg-primary/20" />
              <div className="absolute inset-8 rounded-[55%_45%_48%_52%/52%_58%_42%_48%] bg-surface/70" />
              <Image
                src="/logo.png"
                alt=""
                width={232}
                height={232}
                priority
                className="relative w-1/2 drop-shadow-xl"
              />
              <PawIcon className="absolute right-4 top-6 h-10 w-10 rotate-12 text-secondary/70" />
              <PawIcon className="absolute bottom-8 left-6 h-8 w-8 -rotate-12 text-secondary/50" />
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-y border-gray-200 bg-surface">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex gap-3">
                <span
                  aria-hidden
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/40 text-xl dark:bg-primary/15"
                >
                  {feature.icon}
                </span>
                <div>
                  <h3 className="font-semibold text-gray-900">{feature.title}</h3>
                  <p className="text-sm text-gray-500">{feature.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Categories */}
        {categories.length > 0 && (
          <section className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16" id="categorias">
            <SectionTitle eyebrow="Categorías" title="Encuentra lo que buscas" />
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {categories.map((category) => (
                <li
                  key={category.id}
                  className="group overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative aspect-square bg-gray-50">
                    <Image
                      src={category.image || '/fallback.webp'}
                      alt={category.name}
                      fill
                      sizes="(min-width: 768px) 33vw, 50vw"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="font-rounded text-lg font-semibold text-gray-900">{category.name}</h3>
                    {category.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-gray-500">{category.description}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Promotions */}
        {offer && (
          <section className="scroll-mt-20 bg-surface py-16" id="promociones">
            <div className="mx-auto max-w-6xl px-4">
              <SectionTitle eyebrow="Promociones" title="Ofertas para consentirlos" />
              {offer && (
                <div className="relative aspect-[16/9] overflow-hidden rounded-3xl bg-gray-100 shadow-sm md:aspect-[16/6]">
                  <Image
                    src={offer.image || '/fallback.webp'}
                    alt=""
                    fill
                    sizes="(min-width: 1152px) 1152px, 100vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <div className="absolute bottom-0 left-0 max-w-xl p-6 md:p-10">
                    <h3 className="font-rounded text-2xl font-bold text-white md:text-4xl">{offer.name}</h3>
                    {offer.description && <p className="mt-2 text-white/90 md:text-lg">{offer.description}</p>}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-8 text-sm text-gray-500 md:flex-row md:justify-between">
          <Image src="/logo_mibauu.png" alt="mibauu" width={110} height={35} className="h-auto w-24" />
          <p className="flex items-center gap-1.5">
            Hecho con <PawIcon className="h-4 w-4 text-secondary" /> para tus mascotas
          </p>
          <p>© {new Date().getFullYear()} mibauu</p>
        </div>
      </footer>
    </div>
  );
}
