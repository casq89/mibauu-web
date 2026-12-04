import type { Metadata, Viewport } from 'next';
import Image from 'next/image';
//import type { CSSProperties, ReactNode } from 'react';
import type { ReactNode } from 'react';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import { categoriesService } from '@/server/modules/categories/categories.service';
import { offersService } from '@/server/modules/offers/offers.service';
import { productsService } from '@/server/modules/products/products.service';
// import { formatPrice } from '@/utils/format';
// import { finalPrice } from '@/utils/products';
import { Icon, type IconName, PetArt, ProductArt } from './_landing/art';
import {
  LandingBehaviors,
  LandingThemeToggle,
} from './_landing/landing-client';
import {
  CartPhone,
  HomePhone,
  ProductPhone,
  ProfilePhone,
} from './_landing/phones';
//import './landing.css';

// Display serif + body sans of the landing design (exposed as CSS variables used by landing.css).
const fraunces = Fraunces({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-fraunces',
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: 'mibauu · Todo lo que tu mascota ama, a un toque',
  description:
    'mibauu es la tienda para mascotas en Colombia: alimento, snacks, juguetes, accesorios, higiene y salud. Pide desde la app y recíbelo en casa.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F2F2F2' },
    { media: '(prefers-color-scheme: dark)', color: '#121212' },
  ],
};

// The catalog is read from the database on each request (no DB access at build time).
export const dynamic = 'force-dynamic';

const MAX_CATEGORIES = 5;
const MAX_PRODUCTS = 8;

/** Catalog data for the page; its sections are hidden if the database is unavailable. */
const loadCatalog = async () => {
  try {
    const [categories, offers, products] = await Promise.all([
      categoriesService.listEnabled(),
      offersService.listEnabled(),
      productsService.listAvailable({ promotion: undefined }),
    ]);
    // Promotions first, then by name (the query already sorts by name).
    const featured = [...products].sort(
      (a, b) => Number(b.promotion) - Number(a.promotion),
    );
    return {
      categories: categories.slice(0, MAX_CATEGORIES),
      offer: offers[0] ?? null,
      products: featured.slice(0, MAX_PRODUCTS),
    };
  } catch (error) {
    console.error('Landing: could not load the catalog', error);
    return { categories: [], offer: null, products: [] };
  }
};

// Hides .reveal sections until the reveal-on-scroll script runs (see landing.css, section 17).
const JS_FLAG_SCRIPT = "document.documentElement.classList.add('js');";

// const BLOBS = ['blob-1', 'blob-3', 'blob-2', 'blob-4', 'blob-1'];
// const TINTS = ['tint-pink', 'tint-choco', 'tint-pink-soft', 'tint-rose'];

const NAV_LINKS = [
  { href: '#tienda', label: 'Tienda', needs: 'categories' },
  { href: '#promociones', label: 'Promociones', needs: 'offer' },
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#beneficios', label: 'Beneficios' },
  { href: '#preguntas', label: 'Preguntas' },
] as const;

const BRANDS = [
  'Croquetín',
  'BIGOTES&CO',
  'huella verde',
  'Ronroneo',
  'PATAS ARRIBA',
  'pío·pío',
];

const STEPS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'search',
    title: 'Elige',
    text: 'Busca por mascota, marca o antojo. Guarda sus favoritos y la próxima vez lo pides en segundos.',
  },
  {
    icon: 'card',
    title: 'Paga fácil',
    text: 'PSE, Nequi o tarjeta, en dos toques y con pago protegido. Sin sorpresas al final.',
  },
  {
    icon: 'truck',
    title: 'Recibe en casa',
    text: 'Te avisamos cuando va en camino. En 24 h está en tu puerta, con su moñito.',
  },
];

const SHOWCASE = [
  {
    label: 'Inicio',
    title: 'Todo a la mano desde que abres la app.',
    text: 'Sus categorías, tus favoritos y el botón de repetir pedido, sin buscar en mil menús.',
    checks: [
      'Búsqueda por mascota o marca',
      'Ofertas pensadas para su perfil',
      'Repetir tu último pedido en un toque',
    ],
    phone: <HomePhone className="phone--tilt-1" />,
  },
  {
    label: 'Producto',
    title: 'Fichas claras, sin letra pequeña.',
    text: 'Ingredientes, tamaños y para qué edad sirve cada cosa, explicados como te lo diría alguien que sabe.',
    checks: [
      'Elige tamaño y frecuencia',
      'Ingredientes y edad recomendada',
      'Guárdalo en favoritos',
    ],
    phone: <ProductPhone className="phone--tilt-2" />,
  },
  {
    label: 'Carrito',
    title: 'Pagas en dos toques.',
    text: 'Ves el costo del envío antes de pagar y eliges el método que ya usas todos los días.',
    checks: [
      'PSE, Nequi o tarjeta',
      'Envío calculado desde el inicio',
      'Pago protegido de punta a punta',
    ],
    phone: <CartPhone className="phone--tilt-3" />,
  },
  {
    label: 'Perfil de mascota',
    title: 'Cada mascota, su propio perfil.',
    text: 'Edad, peso, alergias y recordatorios en un solo lugar. Si tienes varias, cada una con lo suyo.',
    checks: [
      'Recordatorios de comida y salud',
      'Recomendaciones según su perfil',
      'Varias mascotas en una cuenta',
    ],
    phone: <ProfilePhone className="phone--tilt-4" />,
  },
];

const FAQS = [
  {
    q: '¿Cuánto tarda mi pedido?',
    a: 'En Bogotá, Medellín y Cali entregamos en 24 horas si pides antes de las 3 p. m. En el resto del país, entre 2 y 5 días hábiles. Siempre ves la fecha estimada antes de pagar.',
  },
  {
    q: '¿A qué ciudades llegan?',
    a: 'Arrancamos con envíos a todo el país a través de transportadoras aliadas. La entrega en 24 h está disponible en ciudades principales y la iremos ampliando.',
  },
  {
    q: '¿Cómo puedo pagar?',
    a: 'Con PSE, Nequi y tarjetas débito o crédito. Los pagos se procesan con una pasarela certificada y nunca guardamos los datos completos de tu tarjeta.',
  },
  {
    q: '¿Y si no le gusta o llega mal?',
    a: 'Tienes 30 días para devolver productos sin abrir. Si algo llega dañado o equivocado, lo cambiamos sin costo: solo envíanos una foto desde la app.',
  },
  {
    q: '¿Cómo funciona la compra recurrente?',
    a: 'Eliges el producto y cada cuánto lo quieres. Te avisamos tres días antes de cada envío y puedes adelantarlo, saltarlo, pausarlo o cancelarlo cuando quieras, sin penalidad.',
  },
  {
    q: '¿Cuánto cuesta el envío?',
    a: 'Es gratis en compras desde $99.000. Por debajo de ese monto, el costo se calcula según tu ciudad y lo ves antes de confirmar el pago.',
  },
];

// Links without a page yet point to "#" (placeholders from the design).
const FOOTER_COLUMNS = [
  {
    heading: 'mibauu',
    links: [
      { label: 'Cómo funciona', href: '#como-funciona' },
      { label: 'Beneficios', href: '#beneficios' },
      { label: 'Preguntas', href: '#preguntas' },
      { label: 'Trabaja con nosotros', href: '#' },
    ],
  },
  {
    heading: 'Ayuda',
    links: [
      { label: 'Envíos', href: '#preguntas' },
      { label: 'Devoluciones', href: '#preguntas' },
      { label: 'Métodos de pago', href: '#preguntas' },
      { label: 'Estado de mi pedido', href: '#' },
    ],
  },
];

const StoreButtons = () => (
  <div className="stores">
    <a
      href="#descargar"
      className="store-btn sticker lift"
      aria-label="Descárgala en App Store"
    >
      <Icon name="phone" size={26} stroke={1.8} />
      <span>
        <small>Descárgala en</small>
        <strong>App Store</strong>
      </span>
    </a>
    <a
      href="#descargar"
      className="store-btn sticker lift"
      aria-label="Disponible en Google Play"
    >
      <Icon name="play" size={26} stroke={1.8} />
      <span>
        <small>Disponible en</small>
        <strong>Google Play</strong>
      </span>
    </a>
  </div>
);

const TextLink = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) => (
  <a href={href} className="textlink">
    {children} <Icon name="arrowRight" size={18} />
  </a>
);

const Logo = ({ priority = false }: { priority?: boolean }) => (
  <Image
    src="/logo_mibauu.png"
    alt="mibauu"
    width={139}
    height={44}
    priority={priority}
  />
);

export default async function Home() {
  const { categories, offer, products } = await loadCatalog();
  const hasCategories = categories.length > 0;
  const hasProducts = products.length > 0;
  const shopHref = hasProducts ? '#destacados' : '#descargar';
  const navLinks = NAV_LINKS.filter(
    (link) =>
      !('needs' in link) ||
      (link.needs === 'categories' && hasCategories) ||
      (link.needs === 'offer' && offer),
  );

  // Category grid: the first card is the big one, the rest share ceil((n - 1) / 2) columns.
  //const otherCategories = categories.length - 1;
  //const categoryColumns = Math.ceil(otherCategories / 2);

  const navList = navLinks.map((link) => (
    <li key={link.href}>
      <a className="nav__link" href={link.href}>
        {link.label}
      </a>
    </li>
  ));

  return (
    <div className={`landing ${fraunces.variable} ${jakarta.variable}`}>
      <script dangerouslySetInnerHTML={{ __html: JS_FLAG_SCRIPT }} />
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>

      <header className="nav" id="nav">
        <div className="container nav__inner">
          <a
            href="#inicio"
            className="nav__logo"
            aria-label="mibauu, ir al inicio"
          >
            <Logo priority />
          </a>
          <nav aria-label="Principal">
            <ul className="nav__links">{navList}</ul>
          </nav>
          <div className="nav__actions">
            <LandingThemeToggle />
            <a
              href={shopHref}
              className="icon-btn sticker lift"
              id="cart-btn"
              aria-label="Carrito, 0 productos"
            >
              <Icon name="bag" />
              <span className="cart-badge" id="cart-badge" hidden>
                0
              </span>
            </a>
            <a
              href="#descargar"
              className="btn btn--primary sticker lift nav__cta"
            >
              Descargar app
            </a>
            <button
              type="button"
              className="icon-btn sticker lift menu-btn"
              id="menu-btn"
              aria-expanded="false"
              aria-controls="mobile-menu"
              aria-label="Abrir menú"
            >
              <span className="menu-icon menu-icon--open">
                <Icon name="menu" />
              </span>
              <span className="menu-icon menu-icon--close">
                <Icon name="close" />
              </span>
            </button>
          </div>
        </div>
        <nav
          className="mobile-menu sticker"
          id="mobile-menu"
          aria-label="Menú móvil"
          hidden
        >
          <ul>{navList}</ul>
        </nav>
      </header>

      <main id="contenido">
        {/* Hero */}
        <section className="hero" id="inicio" aria-labelledby="hero-title">
          <div className="container hero__grid">
            <div className="hero__copy">
              <span className="chip sticker chip--tilt-l">
                <Icon name="sparkle" size={18} />
                Nuevo en Colombia
              </span>
              <h1 id="hero-title" className="hero__title disp">
                Todo lo que tu mascota{' '}
                <span className="squiggle">
                  ama
                  <svg viewBox="0 0 220 24" aria-hidden="true">
                    <path d="M4 16c30-12 52 8 80-2s50-12 76 0 40 4 56-6" />
                  </svg>
                </span>
                , <em>a un toque.</em>
              </h1>
              <p className="lead hero__lead">
                Alimento, snacks, juguetes y cuidado con envío en 24 h, y
                recordatorios para que nunca se quede sin su comida.
              </p>
              <StoreButtons />
              <div className="hero__meta">
                {hasCategories && (
                  <TextLink href="#tienda">Ver la tienda</TextLink>
                )}
                <span className="hero__secure">
                  <Icon name="lock" size={16} />
                  Pago seguro con PSE, Nequi o tarjeta
                </span>
              </div>
            </div>
            <div className="hero__visual">
              <div className="hero__blob grain blob-2" />
              <figure className="photo grain photo--cream blob-1 hero__photo">
                <PetArt
                  name="dog"
                  label="Beagle sonriendo junto a una ventana con luz natural"
                />
                <figcaption className="photo__caption">
                  Foto · beagle, luz de ventana
                </figcaption>
              </figure>
              <div className="hero__device">
                <div className="peek-window" aria-hidden="true">
                  <div className="peek">
                    <PetArt name="cat" />
                  </div>
                </div>
                <HomePhone className="phone--hero" />
              </div>
              <span className="hero__chip hero__chip--1 float">
                <span className="chip sticker chip--tilt-l">
                  <Icon name="truck" size={18} />
                  Envío en 24 h
                </span>
              </span>
              <span className="hero__chip hero__chip--2 float float--d2">
                <span className="chip sticker chip--surface chip--tilt-r">
                  <Icon name="lock" size={18} />
                  Pago seguro
                </span>
              </span>
              <span className="hero__chip hero__chip--3 float float--d3">
                <span className="chip sticker chip--soft chip--tilt-r">
                  <Icon name="heart" size={18} />
                  Todo para tu mascota
                </span>
              </span>
            </div>
          </div>
        </section>

        {/* Trust bar */}
        <section className="trust" aria-label="Garantías y marcas">
          <div className="container trust__inner">
            <div className="trust__brands">
              <p className="trust__label">
                <strong>Marcas que encontrarás</strong>
                <span>Logos de ejemplo</span>
              </p>
              <ul className="brands">
                {BRANDS.map((brand, index) => (
                  <li key={brand} className={`brand brand--${index + 1}`}>
                    {brand}
                  </li>
                ))}
              </ul>
            </div>
            <hr className="divider-dashed" />
            <ul className="guarantees">
              <li className="guarantee">
                <span className="guarantee__icon">
                  <Icon name="truck" size={22} />
                </span>
                <span>
                  <strong>Envíos en 24 h</strong>
                  <span>En Bogotá, Medellín y Cali</span>
                </span>
              </li>
              <li className="guarantee">
                <span className="guarantee__icon">
                  <Icon name="returns" size={22} />
                </span>
                <span>
                  <strong>Devoluciones fáciles</strong>
                  <span>30 días, sin preguntas raras</span>
                </span>
              </li>
              <li className="guarantee">
                <span className="guarantee__icon">
                  <Icon name="card" size={22} />
                </span>
                <span>
                  <strong>Paga como quieras</strong>
                  <span className="pay-chips">
                    <span>PSE</span>
                    <span>Nequi</span>
                    <span>Tarjetas</span>
                  </span>
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Categories (enabled categories from the database) */}
        {/* {hasCategories && (
          <section
            className="section reveal"
            id="tienda"
            aria-labelledby="cat-title"
          >
            <div className="container stack-lg">
              <div className="section-head">
                <div className="stack-sm">
                  <p className="eyebrow">Compra por categoría</p>
                  <h2 id="cat-title" className="h2 disp">
                    ¿Qué se le antoja hoy?
                  </h2>
                </div>
                {hasProducts && (
                  <TextLink href="#destacados">Ver toda la tienda</TextLink>
                )}
              </div>
              <div
                className={`cat-grid${categories.length === 1 ? ' cat-grid--single' : ''}`}
                style={{ '--cat-cols': categoryColumns } as CSSProperties}
              >
                {categories.map((category, index) => {
                  const isLast = index === categories.length - 1;
                  const layout =
                    index === 0
                      ? ''
                      : otherCategories === 1
                        ? ' cat-card--tall'
                        : otherCategories % 2 === 1 && isLast
                          ? ' cat-card--wide'
                          : '';
                  return (
                    <a
                      key={category.id}
                      href={shopHref}
                      className={`cat-card cat-card--v${index + 1}${layout} sticker lift grain`}
                    >
                      <span className="cat-card__text">
                        <span className="cat-card__title disp">
                          {category.name}
                        </span>
                        {category.description && (
                          <span className="cat-card__sub">
                            {category.description}
                          </span>
                        )}
                      </span>
                      <span className="cat-card__go">
                        <Icon name="arrowRight" />
                      </span>
                      <span className={`cat-card__pet ${BLOBS[index]}`}>
                        <Image
                          src={category.image || '/fallback.webp'}
                          alt=""
                          fill
                          sizes="(min-width: 861px) 25vw, 45vw"
                        />
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </section>
        )} */}

        {/* How it works */}
        <section
          className="section how grain"
          id="como-funciona"
          aria-labelledby="how-title"
        >
          <div className="container stack-xl">
            <div className="stack-sm narrow">
              <p className="eyebrow">Cómo funciona</p>
              <h2 id="how-title" className="h2 disp">
                Del antojo a la puerta, en tres pasos.
              </h2>
            </div>
            <div className="steps-wrap">
              <svg
                className="steps__path"
                viewBox="0 0 1000 120"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M20 40 C 180 40, 220 110, 360 100 S 560 40, 700 70 S 900 60, 980 40" />
              </svg>
              <ol className="steps">
                {STEPS.map((step, index) => (
                  <li key={step.title} className={`step step--${index + 1}`}>
                    <div className="step__badges">
                      <span
                        className={`step__num disp sticker blob-${index + 1}`}
                      >
                        {index + 1}
                      </span>
                      <span className="step__icon">
                        <Icon name={step.icon} size={24} />
                      </span>
                    </div>
                    <h3 className="step__title disp">{step.title}</h3>
                    <p className="step__text">{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section
          className="section reveal"
          id="beneficios"
          aria-labelledby="why-title"
        >
          <div className="container stack-lg">
            <div className="section-head">
              <div className="stack-sm narrow">
                <p className="eyebrow">Por qué mibauu</p>
                <h2 id="why-title" className="h2 disp">
                  Como la tienda del barrio, pero se acuerda de todo.
                </h2>
              </div>
              <p className="lead section-head__aside">
                Sabemos qué come, cuánto pesa y cuándo se le acaba. Tú solo
                apruebas.
              </p>
            </div>
            <div className="bento">
              <article className="bento__item bento__item--recurring sticker grain">
                <div className="stack-sm">
                  <span className="tag tag--cream tag--tilt-l">
                    Compra recurrente
                  </span>
                  <h3 className="bento__title disp">
                    Su comida, siempre a tiempo.
                  </h3>
                  <p>
                    Programa su concentrado cada 15, 30 o 45 días. Te avisamos
                    antes de enviarlo y lo saltas o pausas con un toque.
                  </p>
                </div>
                <div className="notif-stack" aria-hidden="true">
                  <div className="notif">
                    <span className="notif__icon">
                      <Icon name="bell" />
                    </span>
                    <span className="notif__body">
                      <strong>Al concentrado de Lola le quedan 3 días</strong>
                      <span>Lo enviamos el jueves. ¿Todo bien?</span>
                      <span className="notif__actions">
                        <span className="pill pill--solid">Sí, enviar</span>
                        <span className="pill">Saltar esta vez</span>
                      </span>
                    </span>
                  </div>
                  <div className="repeat-row">
                    <span>
                      <Icon name="repeat" size={18} />
                      Repetir cada 30 días
                    </span>
                    <span className="switch switch--lg is-on" />
                  </div>
                </div>
              </article>
              <article className="bento__item bento__item--shipping sticker">
                <span className="bento__icon bento__icon--pink">
                  <Icon name="truck" size={22} />
                </span>
                <div>
                  <p className="bento__big disp">24 h</p>
                  <p>
                    Envíos rápidos en ciudades principales. Rastreo en vivo
                    desde la app.
                  </p>
                </div>
              </article>
              <article className="bento__item bento__item--profile sticker">
                <p className="eyebrow">Perfil de mascota</p>
                <h3 className="bento__title bento__title--sm disp">
                  Recomendaciones con nombre propio.
                </h3>
                <div className="pet-profile" aria-hidden="true">
                  <div className="pet-profile__head">
                    <span className="pet-profile__avatar blob-3">
                      <PetArt name="cat" />
                    </span>
                    <span>
                      <b className="disp">Mishi</b>
                      <small>Gata · 3 años</small>
                    </span>
                  </div>
                  <div className="tags-row">
                    <span>Piel sensible</span>
                    <span>Le encanta el atún</span>
                    <span>Interior</span>
                  </div>
                  <div className="pet-profile__rec">
                    <span className="pet-profile__rec-img">
                      <ProductArt name="can" />
                    </span>
                    <span>
                      <small>PARA MISHI</small>
                      <b>Paté de salmón, piel sensible</b>
                    </span>
                  </div>
                </div>
              </article>
              <article className="bento__item bento__item--advice sticker grain">
                <span className="bento__icon bento__icon--choco">
                  <Icon name="chat" size={22} />
                </span>
                <h3 className="bento__title bento__title--xs disp">
                  Asesoría de verdad.
                </h3>
                <p>
                  ¿Cuál arena no hace polvo? ¿Qué snack para un cachorro?
                  Escríbenos por chat y te respondemos personas, no robots.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* App showcase */}
        <section
          className="section showcase reveal"
          aria-labelledby="app-title"
        >
          <div className="container stack-xl">
            <div className="stack-sm center narrow">
              <p className="eyebrow">Así se ve la app</p>
              <h2 id="app-title" className="h2 disp">
                Hecha para comprar con una mano{' '}
                <em>y acariciar con la otra.</em>
              </h2>
            </div>
            <div className="showcase__list">
              {SHOWCASE.map((row, index) => (
                <article key={row.label} className="show-row">
                  <div className="show-row__copy stack-sm">
                    <p className="show-row__label">
                      <span className="disp">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="show-row__rule" />
                      <span className="eyebrow">{row.label}</span>
                    </p>
                    <h3 className="show-row__title disp">{row.title}</h3>
                    <p className="lead">{row.text}</p>
                    <ul className="checklist">
                      {row.checks.map((check) => (
                        <li key={check}>
                          <span className="check">
                            <Icon name="check" size={14} stroke={2.6} />
                          </span>
                          {check}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="show-row__media">
                    <div className={`show-row__blob grain blob-${index + 1}`} />
                    {row.phone}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Active offer (first enabled offer, the same one the mobile app shows as its banner) */}
        {/* {offer && (
          <section
            className="promo reveal"
            id="promociones"
            aria-labelledby="promo-title"
          >
            <div className="container stack-lg">
              <div className="stack-sm">
                <p className="eyebrow">Promociones</p>
                <h2 id="promo-title" className="h2 disp">
                  Ofertas para consentirlos.
                </h2>
              </div>
              <div className="promo-banner sticker grain">
                <Image
                  src={offer.image || '/fallback.webp'}
                  alt=""
                  fill
                  sizes="(min-width: 1240px) 1200px, 100vw"
                />
                <div className="promo-banner__shade" />
                <div className="promo-banner__copy">
                  <span className="tag tag--cream tag--tilt-l">Oferta</span>
                  <h3 className="promo-banner__title">{offer.name}</h3>
                  {offer.description && (
                    <p className="promo-banner__text">{offer.description}</p>
                  )}
                </div>
              </div>
            </div>
          </section>
        )} */}

        {/* Featured products (available products from the database, promotions first) */}
        {/* {hasProducts && (
          <section
            className="section products reveal"
            id="destacados"
            aria-labelledby="prod-title"
          >
            <div className="container stack-lg">
              <div className="section-head">
                <div className="stack-sm">
                  <p className="eyebrow">Productos destacados</p>
                  <h2 id="prod-title" className="h2 disp">
                    Los antojos de la semana.
                  </h2>
                </div>
                <div className="carousel-nav">
                  <button
                    type="button"
                    className="icon-btn icon-btn--lg sticker lift"
                    data-carousel="prev"
                    aria-label="Ver productos anteriores"
                  >
                    <Icon name="chevronLeft" size={22} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--lg sticker lift"
                    data-carousel="next"
                    aria-label="Ver más productos"
                  >
                    <Icon name="chevronRight" size={22} />
                  </button>
                </div>
              </div>
              <ul
                className="carousel"
                id="carousel"
                tabIndex={0}
                aria-label="Carrusel de productos"
              >
                {products.map((product, index) => {
                  const price = finalPrice(product);
                  const discounted = price < product.price;
                  return (
                    <li key={product.id} className="product-card sticker lift">
                      <div
                        className={`product-card__media grain ${TINTS[index % TINTS.length]}`}
                      >
                        <Image
                          src={product.imagen_url || '/fallback.webp'}
                          alt=""
                          fill
                          sizes="(min-width: 1200px) 290px, 260px"
                        />
                        {discounted && (
                          <span className="product-card__tag">
                            <span className="tag tag--cream tag--tilt-l">
                              -{product.disccount}%
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          className="fav-btn"
                          aria-label={`Guardar ${product.name} en favoritos`}
                          aria-pressed="false"
                        >
                          <Icon name="heart" size={18} />
                        </button>
                      </div>
                      <div className="product-card__info">
                        {product.category && (
                          <span className="product-card__brand">
                            {product.category.name}
                          </span>
                        )}
                        <h3 className="product-card__name">{product.name}</h3>
                        {product.description && (
                          <span className="product-card__size">
                            {product.description}
                          </span>
                        )}
                      </div>
                      <div className="product-card__foot">
                        <span className="product-card__prices">
                          {discounted && (
                            <s className="product-card__old">
                              <span className="sr-only">Antes </span>
                              {formatPrice(product.price)}
                            </s>
                          )}
                          <b className="product-card__price disp">
                            {formatPrice(price)}
                          </b>
                        </span>
                        <button
                          type="button"
                          className="add-btn sticker lift"
                          aria-pressed="false"
                        >
                          <span className="add-btn__default">
                            <Icon name="plus" size={16} stroke={2.6} />
                            Agregar
                          </span>
                          <span className="add-btn__done">
                            <Icon name="check" size={16} stroke={2.6} />
                            Agregado
                          </span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )} */}

        {/* Launch offer: waitlist */}
        <section className="offer reveal" aria-labelledby="offer-title">
          <div className="container">
            <div className="offer__card grain">
              <span className="offer__ribbon">
                <span className="tag tag--choco tag--tilt-l">
                  Solo para los primeros
                </span>
              </span>
              <div className="offer__copy stack-md">
                <p className="eyebrow eyebrow--fixed">Oferta de lanzamiento</p>
                <h2 id="offer-title" className="offer__title disp">
                  15% en tu primera compra.
                </h2>
                <p className="offer__text">
                  Únete a la lista de espera y te enviamos tu cupón el día que
                  abramos. Nada de spam: un correo para avisarte y listo.
                </p>
                <form className="offer__form" id="waitlist" noValidate>
                  <label htmlFor="email-lista">Tu correo</label>
                  <div className="offer__row">
                    <input
                      id="email-lista"
                      className="field"
                      type="email"
                      name="email"
                      autoComplete="email"
                      placeholder="nombre@correo.com"
                      required
                      aria-describedby="email-ayuda email-error"
                    />
                    <button
                      type="submit"
                      className="btn btn--choco sticker lift"
                    >
                      Quiero mi cupón
                    </button>
                  </div>
                  <p
                    className="offer__error"
                    id="email-error"
                    role="alert"
                    hidden
                  >
                    Revisa tu correo, parece que le falta algo.
                  </p>
                  <p className="offer__help" id="email-ayuda">
                    Válido para compras desde $80.000. Un cupón por persona.
                  </p>
                </form>
                <div
                  className="offer__success"
                  id="waitlist-ok"
                  role="status"
                  hidden
                >
                  <span className="offer__success-icon">
                    <Icon name="check" size={22} stroke={2.6} />
                  </span>
                  <span>
                    ¡Listo! Te escribimos a <b id="waitlist-email" /> el día del
                    lanzamiento.
                  </span>
                </div>
              </div>
              <div className="ticket-wrap">
                <div className="ticket">
                  <span className="ticket__notch ticket__notch--l" />
                  <span className="ticket__notch ticket__notch--r" />
                  <span className="ticket__label">TU CUPÓN</span>
                  <span className="ticket__value disp">15%</span>
                  <span className="ticket__code">MIBAUU15</span>
                </div>
                <div className="ticket__pet wag">
                  <figure className="photo grain photo--cream photo--mini blob-4">
                    <PetArt name="hamster" label="Hámster mirando a cámara" />
                    <figcaption className="photo__caption">
                      Foto · hámster
                    </figcaption>
                  </figure>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          className="section reveal"
          id="preguntas"
          aria-labelledby="faq-title"
        >
          <div className="container faq">
            <div className="faq__intro stack-sm">
              <p className="eyebrow">Preguntas frecuentes</p>
              <h2 id="faq-title" className="h2 disp">
                Lo que todo el mundo pregunta.
              </h2>
              <p className="lead">
                ¿Te quedó otra duda? Escríbenos y te responde una persona del
                equipo.
              </p>
              <a href="#contacto" className="textlink">
                <Icon name="chat" size={18} />
                Hablar con el equipo
              </a>
            </div>
            <div className="faq__list">
              {FAQS.map((faq, index) => (
                <details
                  key={faq.q}
                  className="faq-item sticker"
                  name="faq"
                  open={index === 0}
                >
                  <summary>
                    <span className="faq-item__q">{faq.q}</span>
                    <span className="faq-item__icon">
                      <Icon name="plus" size={18} stroke={2.6} />
                    </span>
                  </summary>
                  <div className="faq-item__a">
                    <p>{faq.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section
          className="cta reveal"
          id="descargar"
          aria-labelledby="cta-title"
        >
          <div className="container cta__grid">
            <div className="cta__copy stack-md">
              <p className="eyebrow">Descarga mibauu</p>
              <h2 id="cta-title" className="cta__title disp">
                Te espera en la puerta todos los días.{' '}
                <em>Devuélvele el gesto.</em>
              </h2>
              <p className="lead">
                Descarga la app, crea su perfil en un minuto y recibe tu cupón
                de bienvenida.
              </p>
              <StoreButtons />
            </div>
            <div className="cta__visual">
              <div className="cta__blob grain blob-4" />
              <figure className="photo grain photo--cream blob-3 cta__photo-1">
                <PetArt
                  name="dog"
                  label="Golden retriever esperando sentado en la puerta de casa"
                />
                <figcaption className="photo__caption">
                  Foto · golden en la puerta
                </figcaption>
              </figure>
              <figure className="photo grain photo--soft blob-2 cta__photo-2">
                <PetArt
                  name="cat"
                  label="Gato atigrado asomado sobre un sofá"
                />
                <figcaption className="photo__caption">
                  Foto · gato atigrado
                </figcaption>
              </figure>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" id="contacto">
        <div className="container footer__inner">
          <div className="footer__top">
            <div className="footer__brand stack-md">
              <span className="footer__logo">
                <Logo />
              </span>
              <p>
                La tienda para mascotas que se sabe su nombre. Hecha en
                Colombia, con mucho cariño y algo de pelo en el teclado.
              </p>
              <ul className="socials">
                {['Instagram', 'TikTok', 'Facebook'].map((network) => (
                  <li key={network}>
                    <a href="#">{network}</a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="footer__cols">
              {hasCategories && (
                <nav className="footer__col" aria-label="Tienda">
                  <p className="footer__heading">Tienda</p>
                  <ul>
                    {categories.map((category) => (
                      <li key={category.id}>
                        <a href={shopHref}>{category.name}</a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
              {FOOTER_COLUMNS.map((column) => (
                <nav
                  key={column.heading}
                  className="footer__col"
                  aria-label={column.heading}
                >
                  <p className="footer__heading">{column.heading}</p>
                  <ul>
                    {column.links.map((link) => (
                      <li key={link.label}>
                        <a href={link.href}>{link.label}</a>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
              <div className="footer__col">
                <p className="footer__heading">Contacto</p>
                <ul className="footer__contact">
                  <li>
                    <a href="mailto:hola@mibauu.com">
                      <Icon name="mail" size={18} />
                      hola@mibauu.com
                    </a>
                  </li>
                  <li>
                    <a href="#">
                      <Icon name="whatsapp" size={18} />
                      WhatsApp +57 300 000 0000
                    </a>
                  </li>
                  <li>
                    <span>
                      <Icon name="pin" size={18} />
                      Bogotá, Colombia
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <div className="footer__bottom">
            <p>
              © {new Date().getFullYear()} mibauu. Todos los derechos
              reservados.
            </p>
            <ul className="footer__legal">
              {[
                'Términos y condiciones',
                'Política de privacidad',
                'Tratamiento de datos',
              ].map((link) => (
                <li key={link}>
                  <a href="#">{link}</a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </footer>

      <div className="mobile-cta sticker" id="mobile-cta">
        <span>
          <strong>Descarga mibauu</strong>
          <small>15% en tu primera compra</small>
        </span>
        <a href="#descargar" className="btn btn--primary sticker lift btn--sm">
          <Icon name="phone" size={18} />
          Descargar
        </a>
      </div>

      <LandingBehaviors />
    </div>
  );
}
