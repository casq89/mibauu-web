'use client';

import { useEffect } from 'react';
import { useTheme } from '@/hooks/use-theme';
import { Icon } from './art';

/** Sticker-style light/dark switch (both icons are rendered; CSS shows the right one). */
export const LandingThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      className="icon-btn sticker lift"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    >
      <span className="theme-icon theme-icon--moon">
        <Icon name="moon" />
      </span>
      <span className="theme-icon theme-icon--sun">
        <Icon name="sun" />
      </span>
    </button>
  );
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Interactions of the static landing markup (rendered by the server component): navbar blur on
 * scroll, mobile menu, products carousel, add/favorite buttons with the cart counter, waitlist
 * form, one FAQ open at a time and the reveal-on-scroll animation. Renders nothing.
 */
export const LandingBehaviors = () => {
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const cleanups: (() => void)[] = [];
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

    // Navbar gets a blurred background once the page scrolls.
    const nav = byId('nav');
    if (nav) {
      const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 12);
      window.addEventListener('scroll', onScroll, { passive: true, signal });
      onScroll();
    }

    // Mobile menu.
    const menuBtn = byId<HTMLButtonElement>('menu-btn');
    const menu = byId('mobile-menu');
    if (menuBtn && menu) {
      const setMenu = (open: boolean) => {
        menuBtn.setAttribute('aria-expanded', String(open));
        menuBtn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
        menu.hidden = !open;
      };
      menuBtn.addEventListener('click', () => setMenu(menu.hidden), { signal });
      menu.addEventListener(
        'click',
        (event) => {
          if ((event.target as HTMLElement).closest('a')) setMenu(false);
        },
        { signal }
      );
      document.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape' && !menu.hidden) {
            setMenu(false);
            menuBtn.focus();
          }
        },
        { signal }
      );
    }

    // Products carousel: one card per click.
    const track = byId('carousel');
    if (track) {
      document.querySelectorAll<HTMLButtonElement>('[data-carousel]').forEach((btn) => {
        btn.addEventListener(
          'click',
          () => {
            const card = track.querySelector('.product-card');
            const step = card ? card.getBoundingClientRect().width + 20 : 300;
            const direction = btn.dataset.carousel === 'next' ? 1 : -1;
            track.scrollBy({ left: direction * step, behavior: reduceMotion ? 'auto' : 'smooth' });
          },
          { signal }
        );
      });
    }

    // "Agregar" toggles and the counter on the bag icon (visual only: buying happens in the app).
    const badge = byId('cart-badge');
    const cartBtn = byId('cart-btn');
    const updateCart = () => {
      const count = document.querySelectorAll('.add-btn[aria-pressed="true"]').length;
      if (badge) {
        badge.textContent = String(count);
        badge.hidden = count === 0;
      }
      cartBtn?.setAttribute('aria-label', `Carrito, ${count} ${count === 1 ? 'producto' : 'productos'}`);
    };
    const togglePressed = (btn: Element) =>
      btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    document.querySelectorAll('.add-btn').forEach((btn) =>
      btn.addEventListener(
        'click',
        () => {
          togglePressed(btn);
          updateCart();
        },
        { signal }
      )
    );
    document
      .querySelectorAll('.fav-btn')
      .forEach((btn) => btn.addEventListener('click', () => togglePressed(btn), { signal }));

    // Waitlist form.
    const form = byId<HTMLFormElement>('waitlist');
    const input = byId<HTMLInputElement>('email-lista');
    const error = byId('email-error');
    if (form && input && error) {
      form.addEventListener(
        'submit',
        (event) => {
          event.preventDefault();
          const value = input.value.trim();
          if (!EMAIL_PATTERN.test(value)) {
            error.hidden = false;
            input.setAttribute('aria-invalid', 'true');
            input.focus();
            return;
          }
          // TODO: send the email to a mailing list / CRM (nothing stores it yet).
          const shown = byId('waitlist-email');
          if (shown) shown.textContent = value;
          form.hidden = true;
          const ok = byId('waitlist-ok');
          if (ok) ok.hidden = false;
        },
        { signal }
      );
      input.addEventListener(
        'input',
        () => {
          error.hidden = true;
          input.removeAttribute('aria-invalid');
        },
        { signal }
      );
    }

    // FAQ: one open at a time (fallback for browsers without <details name>).
    const items = document.querySelectorAll<HTMLDetailsElement>('.faq-item');
    items.forEach((item) =>
      item.addEventListener(
        'toggle',
        () => {
          if (item.open) items.forEach((other) => other !== item && (other.open = false));
        },
        { signal }
      )
    );

    // Soft reveal on scroll (the `js` class on <html> hides .reveal sections until then).
    const reveals = document.querySelectorAll('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      reveals.forEach((el) => el.classList.add('is-visible'));
    } else {
      const observer = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          }),
        { rootMargin: '0px 0px -10% 0px', threshold: 0.08 }
      );
      reveals.forEach((el) => observer.observe(el));
      cleanups.push(() => observer.disconnect());
    }

    return () => {
      controller.abort();
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
};
