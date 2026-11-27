// Zajednički dijelovi svih stranica (header, footer, košarica, pretraga, mobilni izbornik).
// Generiraju se iz js/data/site.js da se ne ponavljaju u svakom HTML-u.

import { ANNOUNCEMENTS, NAV, MEGA, FOOTER, VALUES } from "../data/site.js";
import { byId } from "../data/products.js";
import { icon } from "../ui/icons.js";
import { packshot } from "../ui/packshot.js";
import { productUrl } from "../ui/card.js";

const logo = (cls = "") => `<a href="index.html" class="logo ${cls}" aria-label="L’ADRIA naslovnica">L’ADRIA</a>`;

function header(page) {
  const featured = byId("eye-patches");
  const nav = NAV.map((n) => {
    const current = n.page === page && !n.href.includes("?") ? ' aria-current="page"' : "";
    if (n.mega) {
      return `<li class="nav-item has-mega">
        <a href="${n.href}" class="nav-link"${current} data-mega-trigger aria-expanded="false" aria-controls="mega">${n.label}${icon.chevron}</a>
      </li>`;
    }
    return `<li class="nav-item"><a href="${n.href}" class="nav-link"${current}>${n.label}</a></li>`;
  }).join("");

  const mega = MEGA.map((col) => `
    <div class="mega-col">
      <p class="mega-title">${col.title}</p>
      <ul>${col.links.map(([l, h]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul>
    </div>`).join("");

  return `
  <a class="skip-link" href="#main">Preskoči na sadržaj</a>
  <div class="site-header" data-header>
    <div class="announce" data-marquee data-speed="40" aria-label="Aktualne ponude">
      <div class="marquee-track">${ANNOUNCEMENTS.map((a) => `<span class="marquee-item">${a}</span><span class="marquee-dot" aria-hidden="true">${icon.wave}</span>`).join("")}</div>
    </div>
    <div class="header-bar">
      <div class="container header-inner">
        <button class="icon-btn menu-btn" type="button" data-menu-open aria-label="Otvori izbornik" aria-controls="mobile-menu" aria-expanded="false">${icon.menu}</button>
        <nav class="main-nav" aria-label="Glavni izbornik"><ul>${nav}</ul></nav>
        ${logo()}
        <div class="header-actions">
          <button class="lang" type="button" aria-label="Jezik: hrvatski">HR <span>/ EN</span></button>
          <button class="icon-btn" type="button" data-search-open aria-label="Pretraži">${icon.search}</button>
          <a class="icon-btn hide-sm" href="#" data-prototype="Korisnički račun" aria-label="Moj račun">${icon.user}</a>
          <button class="icon-btn cart-btn" type="button" data-cart-open aria-label="Košarica">
            <span class="cart-icon">${icon.bag}</span><span class="cart-count" data-cart-count>0</span>
          </button>
        </div>
      </div>
      <div class="mega" id="mega" data-mega hidden>
        <div class="container mega-inner">
          ${mega}
          <a class="mega-feature" href="${productUrl(featured)}">
            <div class="mega-feature-media">${packshot(featured)}</div>
            <span class="eyebrow">Bestseller</span>
            <span class="mega-feature-title">${featured.name}</span>
            <span class="mega-feature-cta">Otkrij ${icon.arrow}</span>
          </a>
        </div>
      </div>
    </div>
  </div>`;
}

function overlays() {
  const mobileLinks = NAV.map((n) => `<li><a href="${n.href}">${n.label}</a></li>`).join("");
  const mobileCats = MEGA.map((col) => `
    <details class="m-group">
      <summary>${col.title}${icon.chevron}</summary>
      <ul>${col.links.map(([l, h]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul>
    </details>`).join("");

  return `
  <div class="mobile-menu" id="mobile-menu" data-menu hidden>
    <div class="mobile-menu-head">
      ${logo("logo--light")}
      <button class="icon-btn" type="button" data-menu-close aria-label="Zatvori izbornik">${icon.close}</button>
    </div>
    <div class="mobile-menu-body" data-lenis-prevent>
      <ul class="m-links">${mobileLinks}</ul>
      <div class="m-groups">${mobileCats}</div>
      <div class="m-foot"><a href="mailto:${FOOTER.email}">${FOOTER.email}</a><a href="tel:${FOOTER.phone.replace(/\s/g, "")}">${FOOTER.phone}</a></div>
    </div>
  </div>

  <div class="search" data-search hidden>
    <div class="search-backdrop" data-search-close></div>
    <div class="search-panel" role="dialog" aria-modal="true" aria-label="Pretraga">
      <div class="container">
        <div class="search-field">
          ${icon.search}
          <input type="search" placeholder="Što tražiš? npr. serum, suha koža…" aria-label="Pretraži proizvode" data-search-input autocomplete="off">
          <button class="icon-btn" type="button" data-search-close aria-label="Zatvori pretragu">${icon.close}</button>
        </div>
        <p class="search-label" data-search-label>Popularno</p>
        <div class="search-results" data-search-results data-lenis-prevent></div>
      </div>
    </div>
  </div>

  <div class="cart" data-cart hidden>
    <div class="cart-backdrop" data-cart-close></div>
    <aside class="cart-panel" role="dialog" aria-modal="true" aria-labelledby="cart-title">
      <header class="cart-head">
        <h2 id="cart-title">Košarica <span class="cart-head-count" data-cart-count>0</span></h2>
        <button class="icon-btn" type="button" data-cart-close aria-label="Zatvori košaricu">${icon.close}</button>
      </header>
      <div class="cart-tiers" data-cart-tiers></div>
      <div class="cart-body" data-cart-body data-lenis-prevent></div>
      <footer class="cart-foot" data-cart-foot>
        <div class="cart-total"><span>Ukupno</span><strong data-cart-total>€0,00</strong></div>
        <p class="cart-note">Dostava i loyalty bodovi obračunavaju se na blagajni.</p>
        <button class="btn btn--primary btn--block" type="button" data-prototype="Blagajna" data-magnetic>Na blagajnu ${icon.arrow}</button>
      </footer>
    </aside>
  </div>

  <div class="toasts" data-toasts aria-live="polite"></div>
  <div class="visually-hidden" aria-live="polite" data-announcer></div>`;
}

function footer() {
  const col = (title, links) => `
    <div class="f-col">
      <p class="f-title">${title}</p>
      <ul>${links.map(([l, h]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul>
    </div>`;
  return `
  <footer class="site-footer" data-header-theme="dark">
    <div class="f-waves" aria-hidden="true">
      <svg viewBox="0 0 2880 120" preserveAspectRatio="none" class="f-wave f-wave--1"><path d="M0 60 C 240 20 480 100 720 60 S 1200 20 1440 60 S 1920 100 2160 60 S 2640 20 2880 60 V120 H0 Z"/></svg>
      <svg viewBox="0 0 2880 120" preserveAspectRatio="none" class="f-wave f-wave--2"><path d="M0 70 C 240 40 480 100 720 70 S 1200 40 1440 70 S 1920 100 2160 70 S 2640 40 2880 70 V120 H0 Z"/></svg>
      <svg viewBox="0 0 2880 120" preserveAspectRatio="none" class="f-wave f-wave--3"><path d="M0 84 C 240 64 480 104 720 84 S 1200 64 1440 84 S 1920 104 2160 84 S 2640 64 2880 84 V120 H0 Z"/></svg>
    </div>
    <div class="f-inner">
      <div class="container">
        <ul class="f-values">${VALUES.map((v) => `<li>${icon.wave}<span>${v}</span></li>`).join("")}</ul>
        <div class="f-grid">
          <div class="f-news">
            <span class="eyebrow eyebrow--light">Newsletter</span>
            <h3 class="f-news-title">Ostani u valu: novosti, rituali i ponude prvi dobivaju pretplatnici.</h3>
            <form class="f-form" data-newsletter novalidate>
              <label class="visually-hidden" for="nl-email">E-mail adresa</label>
              <input id="nl-email" type="email" placeholder="E-mail adresa" autocomplete="email" required>
              <button class="btn btn--light" type="submit" data-magnetic>Pretplati se</button>
            </form>
            <p class="f-small">Pretplatom prihvaćate <a href="#">Politiku privatnosti</a>.</p>
          </div>
          ${col("Izbornik", FOOTER.menu)}
          ${col("Uvjeti", FOOTER.terms)}
          <div class="f-col">
            <p class="f-title">Pratite nas</p>
            <ul class="f-social">${FOOTER.social.map(([l, h, i]) => `<li><a href="${h}" target="_blank" rel="noopener">${icon[i]}<span>${l}</span></a></li>`).join("")}</ul>
            <p class="f-contact"><a href="mailto:${FOOTER.email}">${FOOTER.email}</a><br><a href="tel:${FOOTER.phone.replace(/\s/g, "")}">${FOOTER.phone}</a></p>
          </div>
        </div>
      </div>
      <div class="f-wordmark" aria-hidden="true" data-wordmark>L’ADRIA</div>
      <div class="container f-bottom">
        <span>© ${new Date().getFullYear()} L’ADRIA. Sva prava pridržana.</span>
        <span>Visa · Mastercard · Maestro · Visa Secure</span>
        <span>Osobni redizajn · prototip</span>
      </div>
    </div>
  </footer>`;
}

export function renderShell(page) {
  const slot = (name, html) => {
    const el = document.querySelector(`[data-shell="${name}"]`);
    if (el) el.outerHTML = html;
  };
  slot("header", header(page));
  slot("footer", footer());
  document.body.insertAdjacentHTML("beforeend", overlays());
}
