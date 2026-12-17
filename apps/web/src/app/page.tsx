"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { categories, filterProducts, formatMoney, products } from "@/lib/catalog";

type Cart = Record<string, number>;
type PaymentMethod = "cash" | "card" | "mixed";
type AppView = "sell" | "reports" | "catalog" | "customers";

type CompletedSale = {
  receipt: string;
  items: Array<{ id: string; name: string; price: number; quantity: number }>;
  paymentMethod: PaymentMethod;
  total: number;
};

const paymentLabels: Record<PaymentMethod, string> = {
  cash: "Espèces",
  card: "Carte",
  mixed: "Mixte",
};

const viewTitles: Record<AppView, { eyebrow: string; title: string }> = {
  sell: { eyebrow: "CAISSE PRINCIPALE · #01", title: "Nouvelle vente" },
  reports: { eyebrow: "PILOTAGE · AUJOURD’HUI", title: "Tableau de bord" },
  catalog: { eyebrow: "GESTION · 8 RÉFÉRENCES", title: "Catalogue produits" },
  customers: { eyebrow: "RELATION CLIENT", title: "Clients" },
};

const customers = [
  { name: "Client de passage", orders: 0, total: 0, tag: "Standard" },
  { name: "Sara El Amrani", orders: 18, total: 2840, tag: "Fidèle" },
  { name: "Café Central", orders: 31, total: 7650, tag: "Professionnel" },
  { name: "Youssef Benali", orders: 9, total: 1120, tag: "Standard" },
];

export default function PosPage() {
  const [activeView, setActiveView] = useState<AppView>("sell");
  const [activeCategory, setActiveCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Cart>({ juice: 1, chocolate: 2 });
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [completedSale, setCompletedSale] = useState<CompletedSale | null>(null);
  const [receiptSequence, setReceiptSequence] = useState(1);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState("Client de passage");
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const visibleProducts = useMemo(
    () => filterProducts(activeCategory, query),
    [activeCategory, query],
  );

  const cartItems = products
    .filter((product) => cart[product.id])
    .map((product) => ({ ...product, quantity: cart[product.id] }));
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const lastAddedProduct = products.find((product) => product.id === lastAddedId);

  useEffect(() => {
    if (!lastAddedId) return;
    const timer = window.setTimeout(() => setLastAddedId(null), 2200);
    return () => window.clearTimeout(timer);
  }, [lastAddedId]);

  function addToCart(productId: string) {
    setCart((current) => ({ ...current, [productId]: (current[productId] ?? 0) + 1 }));
    setLastAddedId(productId);
  }

  function openView(view: AppView) {
    setActiveView(view);
    setMobileCartOpen(false);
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

  function completeSale() {
    if (!totalItems) return;

    setCompletedSale({
      receipt: `T-${String(receiptSequence).padStart(6, "0")}`,
      items: cartItems.map(({ id, name, price, quantity }) => ({ id, name, price, quantity })),
      paymentMethod,
      total: subtotal,
    });
    setCart({});
    setReceiptSequence((current) => current + 1);
    setCheckoutOpen(false);
    setMobileCartOpen(false);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="Navigation principale">
        <div className="brand-mark"><span>A</span><small>Atlas</small></div>
        <nav>
          <button className={activeView === "sell" ? "nav-item active" : "nav-item"} onClick={() => openView("sell")} aria-label="Point de vente"><b>⌘</b><span>Vendre</span></button>
          <button className={activeView === "reports" ? "nav-item active" : "nav-item"} onClick={() => openView("reports")} aria-label="Tableau de bord"><b>▥</b><span>Rapports</span></button>
          <button className={activeView === "catalog" ? "nav-item active" : "nav-item"} onClick={() => openView("catalog")} aria-label="Catalogue"><b>▦</b><span>Articles</span></button>
          <button className={activeView === "customers" ? "nav-item active" : "nav-item"} onClick={() => openView("customers")} aria-label="Clients"><b>♙</b><span>Clients</span></button>
        </nav>
        <button className="profile" onClick={() => setProfileOpen(true)} aria-label="Profil"><span>IM</span><small>Ismail</small></button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{viewTitles[activeView].eyebrow}</p>
            <h1>{viewTitles[activeView].title}</h1>
          </div>
          <div className="topbar-actions">
            <div className="status-pill"><span /> Synchronisé</div>
            <button className="cashier-chip" onClick={() => setProfileOpen(true)} aria-label="Profil"><span>IM</span><strong>Ismail</strong></button>
          </div>
        </header>

        {activeView === "sell" && <><div className="store-strip">
          <div><span className="store-icon">⌂</span><strong>M3alam Store</strong><small>Casablanca · Entrepôt principal</small></div>
          <div className="shift"><span className="live-dot" /> Caisse ouverte <b>depuis 08:42</b></div>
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
              <div><h2>Choisir un produit</h2><p>{visibleProducts.length} articles disponibles · Touchez une carte pour l’ajouter</p></div>
              <span className="keyboard-hint">Scanner prêt <b>●</b></span>
            </div>

            <div className="product-grid">
              {visibleProducts.map((product) => (
                <button className={lastAddedId === product.id ? "product-card just-added" : "product-card"} key={product.id} onClick={() => addToCart(product.id)} aria-label={`Ajouter ${product.name}`}>
                  <span className="product-art" style={{ background: product.accent }}>
                    <Image src={product.image} alt={product.name} fill loading={product.id === "water" ? "eager" : "lazy"} sizes="(max-width: 640px) 45vw, (max-width: 1180px) 25vw, 220px" style={{ objectPosition: product.imagePosition }} />
                    <span className={product.stock <= 12 ? "stock low" : "stock"}>{product.stock} en stock</span>
                    {lastAddedId === product.id && <span className="added-badge">✓ Ajouté</span>}
                  </span>
                  <span className="product-copy">
                    <small>{product.sku} · {product.unit}</small>
                    <strong>{product.name}</strong>
                    <span className="price-row"><b>{formatMoney(product.price)}</b><i>Ajouter <strong>＋</strong></i></span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <aside className={mobileCartOpen ? "cart-panel mobile-open" : "cart-panel"}>
            <div className="cart-header">
              <div><p className="eyebrow">TICKET #00421</p><h2>Commande <span>{totalItems}</span></h2></div>
              <div className="cart-header-actions">
                <button className="ghost-button" onClick={() => setCart({})}>Vider</button>
                <button className="close-cart" onClick={() => setMobileCartOpen(false)} aria-label="Fermer le panier">×</button>
              </div>
            </div>

            <button className="customer-button" onClick={() => setCustomerPickerOpen(true)}><span>♙</span><span className="customer-copy"><small>CLIENT</small><strong>{selectedCustomer}</strong></span><b>Modifier</b></button>

            <div className="cart-items">
              {cartItems.length === 0 ? (
                <div className="empty-cart"><span>🛒</span><strong>Votre panier est vide</strong><p>Ajoutez un produit pour commencer.</p></div>
              ) : cartItems.map((item) => (
                <article className="cart-item" key={item.id}>
                  <span className="cart-thumb" style={{ background: item.accent }}><Image src={item.image} alt="" fill sizes="56px" style={{ objectPosition: item.imagePosition }} /></span>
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
            <button className="checkout" disabled={!totalItems} onClick={() => setCheckoutOpen(true)}><span>Encaisser</span><strong>{formatMoney(subtotal)}</strong><b>→</b></button>
            <div className="payment-hints"><span>💵 Espèces</span><span>▣ Carte</span><span>⌁ Mixte</span></div>
          </aside>
        </div>
        </>}

        {activeView === "reports" && (
          <section className="management-page" aria-labelledby="reports-title">
            <div className="page-intro"><div><h2 id="reports-title">Performance du magasin</h2><p>Les chiffres de démonstration réagissent maintenant à la navigation.</p></div><button onClick={() => openView("sell")}>＋ Nouvelle vente</button></div>
            <div className="metric-grid">
              <article><span>Chiffre d’affaires</span><strong>12 840 MAD</strong><small className="positive">↑ 12,4% aujourd’hui</small></article>
              <article><span>Tickets encaissés</span><strong>184</strong><small>Panier moyen · 69,78 MAD</small></article>
              <article><span>Marge estimée</span><strong>4 365 MAD</strong><small className="positive">34% du chiffre d’affaires</small></article>
              <article><span>Stock faible</span><strong>3 articles</strong><small className="warning">À réapprovisionner</small></article>
            </div>
            <div className="dashboard-grid">
              <article className="chart-card"><div className="card-title"><div><h3>Ventes par heure</h3><p>Activité de la caisse aujourd’hui</p></div><b>12 840 MAD</b></div><div className="bar-chart" aria-label="Graphique des ventes"><span style={{height:"28%"}}/><span style={{height:"44%"}}/><span style={{height:"35%"}}/><span style={{height:"68%"}}/><span style={{height:"84%"}}/><span style={{height:"60%"}}/><span style={{height:"92%"}}/><span style={{height:"72%"}}/></div><div className="chart-labels"><span>08h</span><span>10h</span><span>12h</span><span>14h</span><span>16h</span><span>18h</span><span>20h</span><span>22h</span></div></article>
              <article className="activity-card"><div className="card-title"><div><h3>Dernières ventes</h3><p>Synchronisées en temps réel</p></div></div>{["T-000184 · 84,00 MAD","T-000183 · 126,40 MAD","T-000182 · 42,60 MAD","T-000181 · 219,00 MAD"].map((sale, index) => <div className="activity-line" key={sale}><span>✓</span><div><strong>{sale}</strong><small>Il y a {index * 3 + 2} min · Espèces</small></div></div>)}</article>
            </div>
          </section>
        )}

        {activeView === "catalog" && (
          <section className="management-page" aria-labelledby="catalog-title">
            <div className="page-intro"><div><h2 id="catalog-title">Tous les articles</h2><p>{products.length} produits · stock et prix de vente</p></div><button onClick={() => openView("sell")}>Ouvrir la caisse</button></div>
            <div className="catalog-list">{products.map((product) => <article key={product.id}><span className="list-thumb" style={{background:product.accent}}><Image src={product.image} alt="" fill sizes="72px" style={{objectPosition:product.imagePosition}}/></span><div className="list-main"><small>{product.sku}</small><strong>{product.name}</strong><span>{product.category} · {product.unit}</span></div><div className="list-stat"><small>STOCK</small><strong>{product.stock}</strong></div><div className="list-stat"><small>PRIX</small><strong>{formatMoney(product.price)}</strong></div><button onClick={() => { addToCart(product.id); openView("sell"); }}>Vendre cet article</button></article>)}</div>
          </section>
        )}

        {activeView === "customers" && (
          <section className="management-page" aria-labelledby="customers-title">
            <div className="page-intro"><div><h2 id="customers-title">Fichier clients</h2><p>{customers.length} profils disponibles dans cette démonstration</p></div><button onClick={() => openView("sell")}>＋ Nouvelle vente</button></div>
            <div className="customer-grid">{customers.map((customer) => <article key={customer.name}><span>{customer.name.split(" ").map((part) => part[0]).slice(0,2).join("")}</span><div><strong>{customer.name}</strong><small>{customer.tag}</small></div><div><small>COMMANDES</small><strong>{customer.orders}</strong></div><div><small>TOTAL ACHATS</small><strong>{formatMoney(customer.total)}</strong></div><button onClick={() => { setSelectedCustomer(customer.name); openView("sell"); }}>Sélectionner</button></article>)}</div>
          </section>
        )}
      </section>

      <nav className="mobile-nav" aria-label="Navigation mobile">
        <button className={activeView === "sell" ? "active" : ""} onClick={() => openView("sell")}>⌘<small>Vendre</small></button>
        <button className={activeView === "catalog" ? "active" : ""} onClick={() => openView("catalog")}>▦<small>Catalogue</small></button>
        <button className="mobile-cart" onClick={() => setMobileCartOpen(true)}>🛒<i>{totalItems}</i><small>Panier</small></button>
        <button className={activeView === "reports" ? "active" : ""} onClick={() => openView("reports")}>▥<small>Rapports</small></button>
        <button onClick={() => setProfileOpen(true)}>•••<small>Plus</small></button>
      </nav>

      {lastAddedProduct && <div className="action-toast" role="status"><span>✓</span><div><strong>{lastAddedProduct.name} ajouté</strong><small>Panier · {totalItems} article{totalItems > 1 ? "s" : ""}</small></div></div>}

      {customerPickerOpen && <div className="modal-backdrop" role="presentation"><section className="picker-dialog" role="dialog" aria-modal="true" aria-labelledby="customer-picker-title"><div className="dialog-heading"><div><p className="eyebrow">CLIENT DU TICKET</p><h2 id="customer-picker-title">Choisir un client</h2></div><button onClick={() => setCustomerPickerOpen(false)} aria-label="Fermer la sélection client">×</button></div><div className="picker-list">{customers.map((customer) => <button key={customer.name} onClick={() => { setSelectedCustomer(customer.name); setCustomerPickerOpen(false); }}><span>{customer.name.slice(0,2).toUpperCase()}</span><div><strong>{customer.name}</strong><small>{customer.tag} · {customer.orders} commandes</small></div><b>›</b></button>)}</div></section></div>}

      {profileOpen && <div className="modal-backdrop" role="presentation"><section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title"><button className="dialog-close" onClick={() => setProfileOpen(false)} aria-label="Fermer le profil">×</button><span className="profile-avatar">IM</span><p className="eyebrow">CAISSIER CONNECTÉ</p><h2 id="profile-title">Ismail M3alam</h2><p>Session ouverte depuis 08:42 · Caisse #01</p><div className="profile-details"><span><small>RÔLE</small><strong>Administrateur</strong></span><span><small>MAGASIN</small><strong>M3alam Store</strong></span></div><button className="confirm-payment" onClick={() => setProfileOpen(false)}>Continuer la session</button></section></div>}

      {checkoutOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="checkout-dialog" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
            <div className="dialog-heading">
              <div><p className="eyebrow">PAIEMENT</p><h2 id="checkout-title">Encaisser la commande</h2></div>
              <button onClick={() => setCheckoutOpen(false)} aria-label="Fermer le paiement">×</button>
            </div>
            <div className="amount-due"><span>Montant à payer</span><strong>{formatMoney(subtotal)}</strong></div>
            <fieldset className="payment-methods">
              <legend>Mode de paiement</legend>
              {(Object.keys(paymentLabels) as PaymentMethod[]).map((method) => (
                <button
                  type="button"
                  key={method}
                  className={paymentMethod === method ? "active" : ""}
                  onClick={() => setPaymentMethod(method)}
                  aria-pressed={paymentMethod === method}
                >
                  <span>{method === "cash" ? "💵" : method === "card" ? "▣" : "⌁"}</span>
                  {paymentLabels[method]}
                </button>
              ))}
            </fieldset>
            <div className="dialog-actions">
              <button className="secondary-action" onClick={() => setCheckoutOpen(false)}>Annuler</button>
              <button className="confirm-payment" onClick={completeSale}>Confirmer {formatMoney(subtotal)}</button>
            </div>
          </section>
        </div>
      )}

      {completedSale && (
        <div className="modal-backdrop" role="presentation">
          <section className="receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
            <div className="success-mark">✓</div>
            <p className="eyebrow">PAIEMENT ACCEPTÉ</p>
            <h2 id="receipt-title">Vente encaissée</h2>
            <p className="receipt-number">Ticket {completedSale.receipt}</p>
            <div className="receipt-lines">
              {completedSale.items.map((item) => (
                <div key={item.id}><span>{item.quantity} × {item.name}</span><strong>{formatMoney(item.price * item.quantity)}</strong></div>
              ))}
            </div>
            <div className="receipt-total"><span>Total · {paymentLabels[completedSale.paymentMethod]}</span><strong>{formatMoney(completedSale.total)}</strong></div>
            <div className="dialog-actions receipt-actions">
              <button className="secondary-action" onClick={() => window.print()}>Imprimer le ticket</button>
              <button className="confirm-payment" onClick={() => setCompletedSale(null)}>Nouvelle vente</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

