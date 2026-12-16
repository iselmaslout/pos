"use client";

import { useMemo, useState } from "react";
import { categories, filterProducts, formatMoney, products } from "@/lib/catalog";

type Cart = Record<string, number>;

export default function PosPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Cart>({ juice: 1, chocolate: 2 });

  const visibleProducts = useMemo(
    () => filterProducts(activeCategory, query),
    [activeCategory, query],
  );

  const cartItems = products
    .filter((product) => cart[product.id])
    .map((product) => ({ ...product, quantity: cart[product.id] }));
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  function addToCart(productId: string) {
    setCart((current) => ({ ...current, [productId]: (current[productId] ?? 0) + 1 }));
  }

  function updateQuantity(productId: string, change: number) {
    setCart((current) => {
      const nextQuantity = Math.max(0, (current[productId] ?? 0) + change);
      const next = { ...current };
      if (nextQuantity === 0) delete next[productId];
      else next[productId] = nextQuantity;
      return next;
    });
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="Navigation principale">
        <div className="brand-mark">A</div>
        <nav>
          <button className="nav-item active" aria-label="Point de vente">⌘</button>
          <button className="nav-item" aria-label="Tableau de bord">▥</button>
          <button className="nav-item" aria-label="Catalogue">▦</button>
          <button className="nav-item" aria-label="Clients">♙</button>
        </nav>
        <button className="profile" aria-label="Profil">IM</button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">POINT DE VENTE</p>
            <h1>Bonjour Ismail <span aria-hidden="true">👋</span></h1>
          </div>
          <div className="topbar-actions">
            <div className="status-pill"><span /> En ligne</div>
            <button className="icon-button" aria-label="Notifications">♢</button>
          </div>
        </header>

        <div className="store-strip">
          <div><span className="store-icon">⌂</span><strong>M3alam Store</strong><small>Casablanca</small></div>
          <div className="shift"><span className="live-dot" /> Quart ouvert <b>01:53 PM</b></div>
        </div>

        <div className="sales-layout">
          <section className="catalog-panel">
            <label className="search-box">
              <span aria-hidden="true">⌕</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher un produit ou scanner un code-barres..."
                aria-label="Rechercher un produit"
              />
              <kbd>⌘ K</kbd>
            </label>

            <div className="category-row" aria-label="Catégories">
              {categories.map((category) => {
                const count = category.id === "all"
                  ? products.length
                  : products.filter((product) => product.category === category.id).length;
                return (
                  <button
                    key={category.id}
                    className={activeCategory === category.id ? "category active" : "category"}
                    onClick={() => setActiveCategory(category.id)}
                  >
                    <span>{category.icon}</span>
                    <strong>{category.label}</strong>
                    <small>{count}</small>
                  </button>
                );
              })}
            </div>

            <div className="section-heading">
              <div><h2>Produits</h2><p>{visibleProducts.length} articles disponibles</p></div>
              <button className="view-button">▦</button>
            </div>

            <div className="product-grid">
              {visibleProducts.map((product) => (
                <button className="product-card" key={product.id} onClick={() => addToCart(product.id)}>
                  <span className="product-art" style={{ background: product.accent }} aria-hidden="true">
                    {product.emoji}
                  </span>
                  <span className="stock">{product.stock} en stock</span>
                  <strong>{product.name}</strong>
                  <span className="price">{formatMoney(product.price)}</span>
                  <span className="add-product">+</span>
                </button>
              ))}
            </div>
          </section>

          <aside className="cart-panel">
            <div className="cart-header">
              <div><p className="eyebrow">COMMANDE EN COURS</p><h2>Panier <span>{totalItems}</span></h2></div>
              <button className="ghost-button" onClick={() => setCart({})}>Vider</button>
            </div>

            <button className="customer-button"><span>♙</span><div><small>CLIENT</small><strong>Client de passage</strong></div><b>›</b></button>

            <div className="cart-items">
              {cartItems.length === 0 ? (
                <div className="empty-cart"><span>🛒</span><strong>Votre panier est vide</strong><p>Ajoutez un produit pour commencer.</p></div>
              ) : cartItems.map((item) => (
                <article className="cart-item" key={item.id}>
                  <span className="cart-thumb" style={{ background: item.accent }}>{item.emoji}</span>
                  <div className="cart-info"><strong>{item.name}</strong><small>{formatMoney(item.price)} / {item.unit}</small></div>
                  <div className="quantity-control">
                    <button onClick={() => updateQuantity(item.id, -1)} aria-label={`Retirer ${item.name}`}>−</button>
                    <b>{item.quantity}</b>
                    <button onClick={() => updateQuantity(item.id, 1)} aria-label={`Ajouter ${item.name}`}>+</button>
                  </div>
                  <strong className="line-total">{formatMoney(item.price * item.quantity)}</strong>
                </article>
              ))}
            </div>

            <div className="summary">
              <div><span>Sous-total</span><strong>{formatMoney(subtotal)}</strong></div>
              <div><span>TVA incluse</span><strong>{formatMoney(subtotal / 6)}</strong></div>
              <div className="total"><span>Total</span><strong>{formatMoney(subtotal)}</strong></div>
            </div>
            <button className="checkout" disabled={!totalItems}><span>Encaisser</span><strong>{formatMoney(subtotal)}</strong><b>→</b></button>
            <div className="payment-hints"><span>💵 Espèces</span><span>▣ Carte</span><span>⌁ Mixte</span></div>
          </aside>
        </div>
      </section>

      <nav className="mobile-nav" aria-label="Navigation mobile">
        <button className="active">⌘<small>Vendre</small></button>
        <button>▦<small>Catalogue</small></button>
        <button className="mobile-cart">🛒<i>{totalItems}</i><small>Panier</small></button>
        <button>▥<small>Rapports</small></button>
        <button>•••<small>Plus</small></button>
      </nav>
    </main>
  );
}

