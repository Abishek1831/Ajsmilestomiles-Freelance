# AJ Smiles For Miles — Sample Storefront

The original storefront (same layout, pages, cart, checkout and behaviour), rebranded for **AJ Smiles For Miles** — "Your One-Stop Custom Gifting Store" (Photo Frames | Custom Gifts | Corporate & Return Gifts).

- **No Firebase / backend.** Cart, wishlist, orders and login live in the browser's localStorage.
- **10 sample photo-frame products** in `js/data.js` (5 categories). Images are generated SVGs in `assets/products`, `assets/categories`, `assets/banners` — replace with real photos.
- Checkout (COD + simulated online payment) → "Order Placed Successfully" popup → Track Order all work as a demo. No money moves.

## Run
```
python3 -m http.server 8000
```
Open http://localhost:8000 (or upload the folder to any static host).

## Edit
- `js/site-config.js` — WhatsApp number (917598942203), Facebook, hero banners, headings, marquee, trust bar, shipping.
- `js/data.js` — products, categories, occasions, price tiers, reviews, FAQs, policies.
- `css/style.css` — original base styles.
- `css/aj-redesign.css` — the red & white redesign layer (loaded after `style.css`): colour/type tokens at the top of `:root`, then header, hero, categories, cards, footer, effects.
- `js/fx.js` — small cosmetic effects (scroll progress bar, floating header state, tap ripple, pointer light). Honors `prefers-reduced-motion`.
- `assets/` — logo, favicon, share image.

## Before going live
Sample prices, reviews and photos are placeholders; payments and orders are simulated; real orders need a backend or payment gateway.
