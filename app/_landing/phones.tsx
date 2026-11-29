import Image from 'next/image';
import type { ReactNode } from 'react';
import { Icon, type IconName, PetArt, type PetName, ProductArt, type ProductArtName } from './art';

// Decorative phone mockups of the mobile app (aria-hidden: the copy next to them says the same).

type Tint = 'tint-pink' | 'tint-pink-soft' | 'tint-choco' | 'tint-rose';

const Phone = ({ className = '', children }: { className?: string; children: ReactNode }) => (
  <div className={`phone sticker ${className}`} aria-hidden="true">
    <span className="phone__notch" />
    <div className="phone__screen">{children}</div>
  </div>
);

const TAB_ICONS: IconName[] = ['home', 'search', 'bag', 'user'];

const TabBar = ({ active }: { active: number }) => (
  <div className="tabbar">
    {TAB_ICONS.map((icon, index) => (
      <span key={icon} className={`tabbar__item${index === active ? ' is-active' : ''}`}>
        <Icon name={icon} size={18} />
      </span>
    ))}
  </div>
);

const MiniProduct = ({ art, tint, name, price }: { art: ProductArtName; tint: Tint; name: string; price: string }) => (
  <div className="mini-prod">
    <div className={`mini-prod__img ${tint}`}>
      <ProductArt name={art} />
    </div>
    <span className="mini-prod__name">{name}</span>
    <span className="mini-prod__row">
      <b>{price}</b>
      <span className="mini-prod__add">
        <Icon name="plus" size={12} stroke={2.6} />
      </span>
    </span>
  </div>
);

const APP_CATEGORIES: { pet: PetName; tint: Tint; label: string }[] = [
  { pet: 'dog', tint: 'tint-pink', label: 'Perros' },
  { pet: 'cat', tint: 'tint-choco', label: 'Gatos' },
  { pet: 'bird', tint: 'tint-pink-soft', label: 'Aves' },
  { pet: 'fish', tint: 'tint-rose', label: 'Peces' },
  { pet: 'hamster', tint: 'tint-pink-soft', label: 'Pequeños' },
];

export const HomePhone = ({ className }: { className?: string }) => (
  <Phone className={className}>
    <div className="app">
      <div className="app__top">
        <Image src="/logo_mibauu.png" alt="" width={63} height={20} className="app__logo" />
        <span className="app__round">
          <Icon name="bell" size={14} />
        </span>
      </div>
      <div>
        <p className="app__muted">Hola, Andrea</p>
        <p className="app__title">¿Qué se le antoja a Lola hoy?</p>
      </div>
      <div className="app__search">
        <Icon name="search" size={13} />
        <span>Concentrado, snacks, arena…</span>
      </div>
      <div className="app__cats">
        {APP_CATEGORIES.map(({ pet, tint, label }) => (
          <span key={label} className="app__cat">
            <span className={`app__cat-img ${tint}`}>
              <PetArt name={pet} />
            </span>
            {label}
          </span>
        ))}
      </div>
      <div className="app__promo">
        <span className="app__promo-label">
          <Icon name="repeat" size={12} />
          RECORDATORIO
        </span>
        <strong>Al concentrado de Lola le quedan 3 días</strong>
        <span className="app__pill">Repetir pedido</span>
      </div>
      <div className="app__grid">
        <MiniProduct art="snacks" tint="tint-choco" name="Snacks dentales" price="$32.500" />
        <MiniProduct art="ball" tint="tint-pink-soft" name="Pelota mordedora" price="$24.900" />
      </div>
    </div>
    <TabBar active={0} />
  </Phone>
);

export const ProductPhone = ({ className }: { className?: string }) => (
  <Phone className={className}>
    <div className="app-product__hero grain">
      <ProductArt name="foodBag" />
      <span className="app__float app__float--l">
        <Icon name="chevronLeft" size={14} />
      </span>
      <span className="app__float app__float--r">
        <Icon name="heart" size={14} />
      </span>
      <span className="app__new">Nuevo</span>
    </div>
    <div className="app app--tight">
      <span className="app__kicker">CROQUETÍN · PERRO ADULTO</span>
      <span className="app__title">Concentrado pollo y arroz</span>
      <div className="app__sizes">
        <span>3 kg</span>
        <span className="is-active">8 kg</span>
        <span>15 kg</span>
      </div>
      <span className="app__muted">Pollo como primer ingrediente, sin colorantes. Para perros de 1 a 7 años.</span>
      <div className="app__repeat">
        <span>
          <Icon name="repeat" size={12} />
          Repetir cada 30 días
        </span>
        <span className="switch is-on" />
      </div>
      <div className="app__buy">
        <b>$189.900</b>
        <span className="app__pill app__pill--lg">Agregar al carrito</span>
      </div>
    </div>
  </Phone>
);

const CART_ITEMS: { art: ProductArtName; tint: Tint; name: string; detail: string; price: string }[] = [
  { art: 'foodBag', tint: 'tint-pink', name: 'Concentrado pollo y arroz', detail: '8 kg · cada 30 días', price: '$189.900' },
  { art: 'snacks', tint: 'tint-choco', name: 'Snacks dentales', detail: '280 g', price: '$32.500' },
  { art: 'ball', tint: 'tint-pink-soft', name: 'Pelota mordedora', detail: 'Talla M', price: '$24.900' },
];

export const CartPhone = ({ className }: { className?: string }) => (
  <Phone className={className}>
    <div className="app">
      <span className="app__title app__title--lg">Tu carrito</span>
      {CART_ITEMS.map((item) => (
        <div key={item.name} className="cart-item">
          <span className={`cart-item__img ${item.tint}`}>
            <ProductArt name={item.art} />
          </span>
          <span className="cart-item__info">
            <b>{item.name}</b>
            <span>{item.detail}</span>
            <b>{item.price}</b>
          </span>
          <span className="cart-item__qty">− 1 +</span>
        </div>
      ))}
      <div className="app__sum">
        <span>
          <span>Subtotal</span>
          <b>$247.300</b>
        </span>
        <span>
          <span>Envío mañana</span>
          <b>Gratis</b>
        </span>
      </div>
      <span className="app__kicker">PAGA CON</span>
      <div className="app__pay">
        <span className="is-active">PSE</span>
        <span>Nequi</span>
        <span>Tarjeta</span>
      </div>
      <span className="app__pill app__pill--block">Pagar $247.300</span>
    </div>
    <TabBar active={2} />
  </Phone>
);

export const ProfilePhone = ({ className }: { className?: string }) => (
  <Phone className={className}>
    <div className="app-profile__head grain">
      <span className="app-profile__avatar">
        <PetArt name="dog" />
      </span>
      <span className="app-profile__name">Lola</span>
      <span className="app-profile__meta">Beagle · 4 años · 12 kg</span>
    </div>
    <div className="app app--tight">
      <div className="app__tags">
        <span>Piel sensible</span>
        <span>Ama las pelotas</span>
        <span>Sin pollo en snacks</span>
      </div>
      <span className="app__kicker">RECORDATORIOS</span>
      <div className="app__reminder">
        <span>
          <Icon name="repeat" size={13} />
        </span>
        <span>
          <b>Concentrado</b>
          <small>Cada 30 días · próximo 4 dic</small>
        </span>
      </div>
      <div className="app__reminder">
        <span>
          <Icon name="calendar" size={13} />
        </span>
        <span>
          <b>Desparasitación</b>
          <small>12 de enero</small>
        </span>
      </div>
      <span className="app__kicker">RECOMENDADO PARA LOLA</span>
      <div className="app__grid">
        <MiniProduct art="shampoo" tint="tint-pink-soft" name="Champú de avena" price="$36.800" />
        <MiniProduct art="collar" tint="tint-choco" name="Collar acolchado" price="$39.900" />
      </div>
    </div>
    <TabBar active={3} />
  </Phone>
);
