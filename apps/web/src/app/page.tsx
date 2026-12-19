"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { filterProductList, formatMoney, type Category, type Product } from "@/lib/catalog";
import {
  getPosBootstrap,
  isAuthenticationError,
  login,
  mapBootstrapToCatalog,
  priceCart,
  submitCheckout,
  type PosBootstrap,
  type PricedCart,
} from "@/lib/erpnext";

type Cart = Record<string, number>;
type PaymentMethod = string;
type AppView = "sell" | "reports" | "catalog" | "customers";
type BrowseMode = "categories" | "products";
type LayoutDirection = "ltr" | "rtl";
type ConnectionState = "loading" | "authentication" | "ready" | "error";

type CompletedSale = {
  receipt: string;
  items: Array<{ id: string; name: string; price: number; quantity: number }>;
  paymentMethod: PaymentMethod;
  total: number;
};

const viewTitles: Record<AppView, string> = {
  sell: "Nouvelle vente",
  reports: "Tableau de bord",
  catalog: "Catalogue produits",
  customers: "Clients",
};

function paymentLabel(method: string) {
  const labels: Record<string, string> = { Cash: "Espèces", Card: "Carte", Mixed: "Mixte" };
  return labels[method] ?? method;
}

function paymentIcon(method: string) {
  if (method === "Cash") return "💵";
  if (method === "Card") return "▣";
  return "⌁";
}

function createClientReference() {
  const suffix = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `atlas-${suffix}`;
}

const customers = [
  { name: "Client de passage", orders: 0, total: 0, tag: "Standard" },
  { name: "Sara El Amrani", orders: 18, total: 2840, tag: "Fidèle" },
  { name: "Café Central", orders: 31, total: 7650, tag: "Professionnel" },
  { name: "Youssef Benali", orders: 9, total: 1120, tag: "Standard" },
];

const categoryImages: Record<string, string> = {
  bakery: "/products/biscuit.png",
  drinks: "/products/water.png",
  snacks: "/products/snacks.png",
  grocery: "/products/grocery.png",
  juice: "/products/drinks.png",
  "hot-drinks": "/products/coffee.png",
  hygiene: "/products/soap.png",
  home: "/products/home.png",
  Boissons: "/products/drinks.png",
  Snacks: "/products/snacks.png",
  "Épicerie": "/products/grocery.png",
  "Hygiène": "/products/soap.png",
  Maison: "/products/home.png",
};

export default function PosPage() {
  const [activeView, setActiveView] = useState<AppView>("sell");
  const [browseMode, setBrowseMode] = useState<BrowseMode>("categories");
  const [layoutDirection, setLayoutDirection] = useState<LayoutDirection>("ltr");
  const [activeCategory, setActiveCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const [selectedCartItemId, setSelectedCartItemId] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [orderLocked, setOrderLocked] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [completedSale, setCompletedSale] = useState<CompletedSale | null>(null);
  const [receiptSequence, setReceiptSequence] = useState(1);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState("Client de passage");
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [posProfile, setPosProfile] = useState<PosBootstrap["profile"] | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [connectionState, setConnectionState] = useState<ConnectionState>("loading");
  const [connectionError, setConnectionError] = useState("");
  const [username, setUsername] = useState("Administrator");
  const [password, setPassword] = useState("");
  const [loginPending, setLoginPending] = useState(false);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutReference, setCheckoutReference] = useState<string | null>(null);
  const [pricedCart, setPricedCart] = useState<PricedCart | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const applyBootstrap = useCallback((bootstrap: PosBootstrap) => {
    const catalog = mapBootstrapToCatalog(bootstrap);
    setCategories(catalog.categories);
    setProducts(catalog.products);
    setPosProfile(bootstrap.profile);
    setCsrfToken(bootstrap.csrf_token);
    setPaymentMethod((current) => (
      bootstrap.profile.payment_methods.includes(current)
        ? current
        : bootstrap.profile.payment_methods[0] ?? "Cash"
    ));
    if (bootstrap.profile.customer) setSelectedCustomer(bootstrap.profile.customer);
    setConnectionState("ready");
  }, []);

  const loadCatalog = useCallback(async (signal?: AbortSignal) => {
    try {
      const bootstrap = await getPosBootstrap(signal);
      applyBootstrap(bootstrap);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (isAuthenticationError(error)) {
        setConnectionState("authentication");
        return;
      }
      setConnectionError(error instanceof Error ? error.message : "Impossible de charger ERPNext.");
      setConnectionState("error");
    }
  }, [applyBootstrap]);

  useEffect(() => {
    const controller = new AbortController();
    void getPosBootstrap(controller.signal)
      .then((bootstrap) => {
        applyBootstrap(bootstrap);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (isAuthenticationError(error)) {
          setConnectionState("authentication");
          return;
        }
        setConnectionError(error instanceof Error ? error.message : "Impossible de charger ERPNext.");
        setConnectionState("error");
      });
    return () => controller.abort();
  }, [applyBootstrap]);

  const saleCategories = categories.filter((category) => category.id !== "all");
  const visibleProducts = useMemo(
    () => filterProductList(products, activeCategory, query),
    [activeCategory, products, query],
  );
  const cartItems = useMemo(
    () => products
      .filter((product) => cart[product.id])
      .map((product) => ({ ...product, quantity: cart[product.id] })),
    [cart, products],
  );
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const lastAddedProduct = products.find((product) => product.id === lastAddedId);
  const selectedCartItem = cartItems.find((item) => item.id === selectedCartItemId);
  const activeCategoryLabel = categories.find((category) => category.id === activeCategory)?.label ?? "Tous les produits";

  useEffect(() => {
    if (!lastAddedId) return;
    const timer = window.setTimeout(() => setLastAddedId(null), 2200);
    return () => window.clearTimeout(timer);
  }, [lastAddedId]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const savedDirection = window.localStorage.getItem("atlas-pos-direction");
    if (savedDirection === "ltr" || savedDirection === "rtl") {
      const frame = window.requestAnimationFrame(() => setLayoutDirection(savedDirection));
      return () => window.cancelAnimationFrame(frame);
    }
  }, []);

  const openPayment = useCallback(async (method?: PaymentMethod) => {
    if (!totalItems || orderLocked || !posProfile || !csrfToken) return;
    const clientReference = checkoutReference ?? createClientReference();
    setCheckoutReference(clientReference);
    setCheckoutError("");
    setPricedCart(null);
    setCheckoutOpen(true);
    setCheckoutPending(true);
    try {
      const quote = await priceCart({
        pos_profile: posProfile.name,
        customer: selectedCustomer,
        items: cartItems.map((item) => ({ item_code: item.sku, quantity: item.quantity })),
      }, csrfToken);
      setPricedCart(quote);
      setPaymentMethod((current) => {
        if (method && quote.payment_methods.includes(method)) return method;
        if (quote.payment_methods.includes(current)) return current;
        return quote.payment_methods[0] ?? "Cash";
      });
    } catch (error) {
      if (isAuthenticationError(error)) {
        setCheckoutOpen(false);
        setConnectionState("authentication");
      } else {
        setCheckoutError(error instanceof Error ? error.message : "Le panier n’a pas pu être calculé.");
      }
    } finally {
      setCheckoutPending(false);
    }
  }, [cartItems, checkoutReference, csrfToken, orderLocked, posProfile, selectedCustomer, totalItems]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.key === "F10" && totalItems && !orderLocked) {
        event.preventDefault();
        void openPayment();
      }
      if (event.key === "F12" && totalItems && !orderLocked) {
        event.preventDefault();
        void openPayment("Cash");
      }
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
        setMobileCartOpen(false);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [openPayment, orderLocked, totalItems]);

  function addToCart(productId: string) {
    if (orderLocked) return;
    setCart((current) => ({ ...current, [productId]: (current[productId] ?? 0) + 1 }));
    setSelectedCartItemId(productId);
    setLastAddedId(productId);
  }

  function updateQuantity(productId: string, change: number) {
    if (orderLocked) return;
    setCart((current) => {
      const nextQuantity = Math.max(0, (current[productId] ?? 0) + change);
      const next = { ...current };
      if (nextQuantity === 0) {
        delete next[productId];
        setSelectedCartItemId(null);
      } else {
        next[productId] = nextQuantity;
      }
      return next;
    });
  }

  function openView(view: AppView) {
    setActiveView(view);
    setMenuOpen(false);
    setMobileCartOpen(false);
  }

  function startNewSale() {
    setCart({});
    setSelectedCartItemId(null);
    setBrowseMode("categories");
    setActiveCategory("all");
    setQuery("");
    setOrderLocked(false);
    setCompletedSale(null);
    setCheckoutError("");
    setCheckoutReference(null);
    setPricedCart(null);
    openView("sell");
  }

  function showNotice(message: string) {
    setNotice(message);
  }

  function openCategory(categoryId: string) {
    setActiveCategory(categoryId);
    setBrowseMode("products");
    setQuery("");
  }

  function showTopSellers() {
    setActiveCategory("all");
    setBrowseMode("products");
    setQuery("");
  }

  function setDirection(direction: LayoutDirection) {
    setLayoutDirection(direction);
    window.localStorage.setItem("atlas-pos-direction", direction);
    showNotice(direction === "rtl" ? "Affichage droite à gauche activé" : "Affichage gauche à droite activé");
  }

  async function completeSale() {
    if (!totalItems || !posProfile || !csrfToken || !pricedCart || checkoutPending) return;
    const clientReference = checkoutReference ?? createClientReference();
    setCheckoutReference(clientReference);
    setCheckoutPending(true);
    setCheckoutError("");
    try {
      const sale = await submitCheckout({
        client_request_id: clientReference,
        pos_profile: posProfile.name,
        customer: selectedCustomer,
        payment_method: paymentMethod,
        expected_total: pricedCart.grand_total,
        items: cartItems.map((item) => ({ item_code: item.sku, quantity: item.quantity })),
      }, csrfToken);
      setCompletedSale({
        receipt: sale.invoice,
        items: sale.items.map((item) => ({
          id: item.item_code,
          name: item.name,
          price: item.rate,
          quantity: item.quantity,
        })),
        paymentMethod: sale.payment_method,
        total: sale.grand_total,
      });
      setCart({});
      setSelectedCartItemId(null);
      setReceiptSequence((current) => current + 1);
      setCheckoutOpen(false);
      setMobileCartOpen(false);
      setPricedCart(null);
      void loadCatalog();
    } catch (error) {
      if (isAuthenticationError(error)) {
        setCheckoutOpen(false);
        setConnectionState("authentication");
      } else {
        setCheckoutError(error instanceof Error ? error.message : "La vente n’a pas pu être enregistrée.");
      }
    } finally {
      setCheckoutPending(false);
    }
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginPending(true);
    setConnectionError("");
    try {
      await login(username, password);
      setPassword("");
      setConnectionState("loading");
      await loadCatalog();
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "Connexion refusée.");
      setConnectionState("authentication");
    } finally {
      setLoginPending(false);
    }
  }

  if (connectionState !== "ready") {
    return (
      <main className="connection-shell">
        <section className="connection-card" aria-live="polite">
          <span className="connection-logo">AP</span>
          <p>ATLAS POS · ERPNEXT</p>
          {connectionState === "loading" ? (
            <>
              <h1>Chargement du point de vente</h1>
              <p className="connection-copy">Connexion au catalogue, aux prix et au stock ERPNext…</p>
              <div className="connection-progress" />
            </>
          ) : connectionState === "authentication" ? (
            <>
              <h1>Connexion caisse</h1>
              <p className="connection-copy">Utilisez votre compte ERPNext autorisé pour Main POS.</p>
              <form onSubmit={handleLogin}>
                <label>Utilisateur<input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required /></label>
                <label>Mot de passe<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></label>
                {connectionError && <strong className="connection-error">{connectionError}</strong>}
                <button disabled={loginPending}>{loginPending ? "Connexion…" : "Se connecter"}</button>
              </form>
            </>
          ) : (
            <>
              <h1>ERPNext indisponible</h1>
              <p className="connection-copy">{connectionError || "Le catalogue ne peut pas être chargé."}</p>
              <button onClick={() => { setConnectionState("loading"); setConnectionError(""); void loadCatalog(); }}>Réessayer</button>
            </>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell" dir={layoutDirection}>
      <header className="pos-toolbar">
        <nav className="toolbar-actions" aria-label="Barre d’actions">
          <button className="tool-button menu-tool" onClick={() => setMenuOpen((current) => !current)} aria-expanded={menuOpen}><span>☰</span><small>Menu</small></button>
          <button className="tool-button" onClick={() => { setSearchOpen(true); openView("sell"); }}><span>⌕</span><small>Rechercher</small></button>
          <button className="tool-button" onClick={() => setCustomerPickerOpen(true)}><span>♙</span><small>Client</small></button>
          <button className="tool-button secondary-tool" onClick={() => showNotice("Transfert de ticket prêt")}><span>⇄</span><small>Transférer</small></button>
          <button className="tool-button secondary-tool" onClick={() => showNotice(selectedCartItem ? `Remise prête pour ${selectedCartItem.name}` : "Sélectionnez un article pour appliquer une remise")}><span>％</span><small>Remise</small></button>
          <button className="tool-button secondary-tool" onClick={() => showNotice("Commentaire du ticket prêt à être saisi")}><span>▣</span><small>Commentaire</small></button>
          <button className="tool-button" onClick={startNewSale}><span>＋</span><small>Nouvelle vente</small></button>
          <button className="tool-button secondary-tool" onClick={() => showNotice("Sélectionnez une vente finalisée à rembourser")}><span>↶</span><small>Rembourser</small></button>
          <button className="tool-button secondary-tool" onClick={() => showNotice("Tiroir-caisse ouvert en mode démonstration")}><span>▤</span><small>Tiroir</small></button>
          <button className="tool-button save-tool desktop-order-tool" disabled={!totalItems} onClick={() => { setOrderLocked(true); showNotice("Vente enregistrée et mise en attente"); }}><kbd>F9</kbd><small>Enregistrer</small></button>
          <button className="tool-button primary desktop-order-tool" disabled={!totalItems || orderLocked} onClick={() => void openPayment()}><kbd>F10</kbd><small>Paiement</small></button>
          <button className="tool-button desktop-order-tool" disabled={!totalItems || orderLocked} onClick={() => void openPayment("Cash")}><kbd>F12</kbd><small>Espèces</small></button>
        </nav>
        <div className="register-info"><span className="live-dot" /><strong>{posProfile?.company}</strong><i>/</i><span>{posProfile?.name}</span><button onClick={() => setProfileOpen(true)} aria-label="Profil Ismail">IM</button></div>
        <button className="mobile-cart-trigger" onClick={() => setMobileCartOpen(true)} aria-label={`Panier ${totalItems} articles`}>🛒<b>{totalItems}</b></button>
      </header>

      {menuOpen && (
        <>
          <button className="menu-backdrop" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu" />
          <nav className="main-menu" aria-label="Menu principal" dir="ltr" data-testid="main-sidebar">
            <div className="menu-heading"><div><span>AP</span><div><strong>Atlas POS</strong><small>{posProfile?.company} · {posProfile?.name}</small></div></div><button onClick={() => setMenuOpen(false)} aria-label="Fermer la barre latérale">×</button></div>
            <div className="menu-links">
              <button onClick={() => openView("sell")}><span>⌘</span><div><strong>Point de vente</strong><small>Créer une nouvelle vente</small></div></button>
              <button onClick={() => openView("reports")}><span>▥</span><div><strong>Tableau de bord</strong><small>Ventes et performances</small></div></button>
              <button onClick={() => openView("catalog")}><span>▦</span><div><strong>Catalogue</strong><small>Produits et inventaire</small></div></button>
              <button onClick={() => openView("customers")}><span>♙</span><div><strong>Clients</strong><small>Profils et fidélité</small></div></button>
            </div>
            <section className="mobile-register-actions" aria-labelledby="mobile-actions-title">
              <p id="mobile-actions-title">ACTIONS DE CAISSE</p>
              <div className="mobile-action-grid">
                <button onClick={startNewSale}><span>＋</span><small>Nouvelle vente</small></button>
                <button onClick={() => { setMenuOpen(false); showNotice("Transfert de ticket prêt"); }}><span>⇄</span><small>Transférer</small></button>
                <button onClick={() => { setMenuOpen(false); showNotice(selectedCartItem ? `Remise prête pour ${selectedCartItem.name}` : "Sélectionnez un article pour appliquer une remise"); }}><span>％</span><small>Remise</small></button>
                <button onClick={() => { setMenuOpen(false); showNotice("Commentaire du ticket prêt à être saisi"); }}><span>▣</span><small>Commentaire</small></button>
                <button onClick={() => { setMenuOpen(false); showNotice("Sélectionnez une vente finalisée à rembourser"); }}><span>↶</span><small>Rembourser</small></button>
                <button onClick={() => { setMenuOpen(false); showNotice("Tiroir-caisse ouvert en mode démonstration"); }}><span>▤</span><small>Tiroir</small></button>
                <button className="save-action" disabled={!totalItems} onClick={() => { setOrderLocked(true); setMenuOpen(false); showNotice("Vente enregistrée et mise en attente"); }}><span>F9</span><small>Enregistrer</small></button>
                <button className="pay-action" disabled={!totalItems || orderLocked} onClick={() => { setMenuOpen(false); void openPayment(); }}><span>F10</span><small>Paiement</small></button>
                <button disabled={!totalItems || orderLocked} onClick={() => { setMenuOpen(false); void openPayment("Cash"); }}><span>F12</span><small>Espèces</small></button>
              </div>
            </section>
            <section className="menu-settings" aria-labelledby="direction-title">
              <p>PARAMÈTRES</p>
              <div className="setting-heading"><div><strong id="direction-title">Direction de l’interface</strong><small>Choisissez le sens d’affichage du POS</small></div><span>{layoutDirection.toUpperCase()}</span></div>
              <div className="direction-options" role="group" aria-label="Direction de l’interface">
                <button className={layoutDirection === "ltr" ? "active" : ""} aria-pressed={layoutDirection === "ltr"} onClick={() => setDirection("ltr")}><b>LTR</b><small>Gauche → droite</small></button>
                <button className={layoutDirection === "rtl" ? "active" : ""} aria-pressed={layoutDirection === "rtl"} onClick={() => setDirection("rtl")}><b>RTL</b><small>Droite ← gauche</small></button>
              </div>
            </section>
          </nav>
        </>
      )}

      {activeView === "sell" ? (
        <div className="pos-workbench" data-testid="pos-workbench">
          <section className="browse-panel" data-testid="browse-panel">
            <div className={searchOpen ? "catalog-controlbar focused" : "catalog-controlbar"}>
              <button className="filter-icon active" onClick={() => { setActiveCategory("all"); setBrowseMode("products"); }} aria-label="Afficher tous les produits">✦</button>
              <button className="filter-icon" onClick={() => setBrowseMode("categories")} aria-label="Afficher les catégories">▦</button>
              <label><span>⌕</span><input ref={searchRef} value={query} onFocus={() => setSearchOpen(true)} onBlur={() => setSearchOpen(false)} onChange={(event) => { setQuery(event.target.value); setBrowseMode("products"); setActiveCategory("all"); }} placeholder="Rechercher par nom, SKU ou code-barres…" aria-label="Rechercher un produit"/><kbd>⌨</kbd></label>
            </div>
            <div className="sale-heading">
              <div><p>VENTE EN COURS · TICKET #{String(421 + receiptSequence).padStart(5, "0")}</p><h1>Nouvelle vente</h1>{lastAddedProduct && <small>{lastAddedProduct.name} ajouté au panier</small>}</div>
              <button onClick={showTopSellers}>★ Meilleures ventes</button>
            </div>

            {browseMode === "categories" ? (
              <>
                <div className="browse-title"><div><h2>Parcourir les catégories</h2><p>Sélectionnez une famille de produits</p></div><span>{saleCategories.length} catégories</span></div>
                <div className="category-gallery">
                  {saleCategories.map((category) => (
                    <button key={category.id} onClick={() => openCategory(category.id)} aria-label={`Ouvrir ${category.label}`}>
                      <span className="category-photo"><Image src={categoryImages[category.id] ?? "/products/grocery.png"} alt="" fill sizes="(max-width: 700px) 46vw, 230px"/></span>
                      <span className="category-name"><strong>{category.label}</strong><small>{products.filter((product) => product.category === category.id).length} articles</small></span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="product-browser-heading"><button onClick={() => { setBrowseMode("categories"); setActiveCategory("all"); setQuery(""); }}>{layoutDirection === "rtl" ? "→" : "←"} Retour aux catégories</button><div><h2>{query ? "Résultats de recherche" : activeCategoryLabel}</h2><p>{visibleProducts.length} articles disponibles</p></div></div>
                <div className="reference-product-grid">
                  {visibleProducts.map((product) => (
                    <button className={lastAddedId === product.id ? "reference-product added" : "reference-product"} key={product.id} disabled={orderLocked} onClick={() => addToCart(product.id)} aria-label={`Ajouter ${product.name}`}>
                      <span className="reference-product-photo" style={{ background: product.accent }}><Image src={product.image} alt={product.name} fill sizes="(max-width: 700px) 46vw, 230px" style={{ objectPosition: product.imagePosition }}/>{lastAddedId === product.id && <b>✓ Ajouté</b>}</span>
                      <span className="reference-product-info"><strong>{product.name}</strong><small>{product.stock} en stock</small><b>{formatMoney(product.price)}</b></span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>

          <aside className={mobileCartOpen ? "order-panel mobile-open" : "order-panel"} aria-label="Commande">
            <div className="order-tools">
              <button disabled={!selectedCartItem || orderLocked} onClick={() => selectedCartItem && updateQuantity(selectedCartItem.id, -selectedCartItem.quantity)}>Supprimer</button>
              <button disabled={!selectedCartItem || orderLocked} onClick={() => selectedCartItem && updateQuantity(selectedCartItem.id, 1)}>Quantité +1</button>
              <span>{selectedCartItem ? "Ismail · 1 sélectionné" : "Caissier · Ismail"}</span>
              <button className="close-order" onClick={() => setMobileCartOpen(false)} aria-label="Fermer le panier">×</button>
            </div>
            <button className="order-customer" onClick={() => setCustomerPickerOpen(true)}><span>♙</span><div><small>CLIENT</small><strong>{selectedCustomer}</strong></div><b>Modifier</b></button>
            <div className="order-lines">
              {cartItems.length === 0 ? (
                <div className="order-empty"><span>🛍</span><strong>Aucun article</strong><p>Choisissez un produit pour l’ajouter à cette vente.</p></div>
              ) : cartItems.map((item, index) => (
                <article className={selectedCartItemId === item.id ? "order-line selected" : "order-line"} key={item.id}>
                  <button className="order-line-main" onClick={() => setSelectedCartItemId(item.id)}><div><strong>{item.name}</strong><small>#{index + 1} · {formatMoney(item.price)} · {formatMoney(item.price * item.quantity)}</small></div><b>{item.quantity}</b></button>
                  <div className="line-stepper"><button disabled={orderLocked} onClick={() => updateQuantity(item.id, -1)} aria-label={`Retirer ${item.name}`}>−</button><span>{item.quantity}</span><button disabled={orderLocked} onClick={() => updateQuantity(item.id, 1)} aria-label={`Ajouter ${item.name}`}>＋</button></div>
                </article>
              ))}
            </div>
            <div className="order-summary"><div><span>Sous-total</span><strong>{formatMoney(subtotal)}</strong></div><div><span>Taxe (0%)</span><strong>{formatMoney(0)}</strong></div><div className="order-total"><span>Total</span><strong>{formatMoney(subtotal)}</strong></div></div>
            <div className="order-actions"><button className="void-order" disabled={!totalItems || orderLocked} onClick={() => { setCart({}); setSelectedCartItemId(null); }}>⌫<span>Annuler</span></button><button onClick={() => setOrderLocked((current) => !current)}>⌑<span>{orderLocked ? "Déverrouiller" : "Verrouiller"}</span></button><button className="pay-order" disabled={!totalItems || orderLocked} onClick={() => void openPayment()}>F10<span>Paiement</span></button></div>
          </aside>
        </div>
      ) : (
        <section className="management-shell">
          <div className="management-heading"><div><p>M3ALAM STORE · CAISSE 01</p><h1>{viewTitles[activeView]}</h1></div><button onClick={() => openView("sell")}>＋ Nouvelle vente</button></div>
          {activeView === "reports" && <ReportsView />}
          {activeView === "catalog" && (
            <CatalogView products={products} onSell={(productId) => { addToCart(productId); openView("sell"); setBrowseMode("products"); }}/>
          )}
          {activeView === "customers" && (
            <CustomersView onSelect={(customer) => { setSelectedCustomer(customer); openView("sell"); }}/>
          )}
        </section>
      )}

      {(notice || lastAddedProduct) && <div className="action-toast" role="status"><span>{notice ? "i" : "✓"}</span><div><strong>{notice ?? `${lastAddedProduct?.name} ajouté`}</strong><small>{notice ? "Action de démonstration" : `Panier · ${totalItems} article${totalItems > 1 ? "s" : ""}`}</small></div></div>}

      {customerPickerOpen && <div className="modal-backdrop" role="presentation"><section className="picker-dialog" role="dialog" aria-modal="true" aria-labelledby="customer-picker-title"><div className="dialog-heading"><div><p>CLIENT DU TICKET</p><h2 id="customer-picker-title">Choisir un client</h2></div><button onClick={() => setCustomerPickerOpen(false)} aria-label="Fermer la sélection client">×</button></div><div className="picker-list">{customers.map((customer) => <button key={customer.name} onClick={() => { setSelectedCustomer(customer.name); setCustomerPickerOpen(false); }}><span>{customer.name.slice(0, 2).toUpperCase()}</span><div><strong>{customer.name}</strong><small>{customer.tag} · {customer.orders} commandes</small></div><b>›</b></button>)}</div></section></div>}

      {profileOpen && <div className="modal-backdrop" role="presentation"><section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title"><button className="dialog-close" onClick={() => setProfileOpen(false)} aria-label="Fermer le profil">×</button><span className="profile-avatar">IM</span><p>CAISSIER CONNECTÉ</p><h2 id="profile-title">Ismail M3alam</h2><small>Session ouverte depuis 08:42 · Caisse 01</small><div className="profile-details"><span><small>RÔLE</small><strong>Administrateur</strong></span><span><small>MAGASIN</small><strong>M3alam Store</strong></span></div><button className="confirm-payment" onClick={() => setProfileOpen(false)}>Continuer la session</button></section></div>}

      {checkoutOpen && <div className="modal-backdrop" role="presentation"><section className="checkout-dialog" role="dialog" aria-modal="true" aria-labelledby="checkout-title"><div className="dialog-heading"><div><p>PAIEMENT · F10</p><h2 id="checkout-title">Encaisser la commande</h2></div><button disabled={checkoutPending} onClick={() => setCheckoutOpen(false)} aria-label="Fermer le paiement">×</button></div><div className="amount-due"><span>Montant à payer</span><strong>{formatMoney(pricedCart?.grand_total ?? subtotal)}</strong></div><fieldset className="payment-methods" disabled={checkoutPending || !pricedCart}><legend>Mode de paiement</legend>{(pricedCart?.payment_methods ?? []).map((method) => <button type="button" key={method} className={paymentMethod === method ? "active" : ""} onClick={() => { setPaymentMethod(method); setCheckoutError(""); }} aria-pressed={paymentMethod === method}><span>{paymentIcon(method)}</span>{paymentLabel(method)}</button>)}</fieldset>{checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}<div className="dialog-actions"><button className="secondary-action" disabled={checkoutPending} onClick={() => setCheckoutOpen(false)}>Annuler</button><button className="confirm-payment" disabled={checkoutPending || !pricedCart} onClick={() => void completeSale()}>{checkoutPending ? (pricedCart ? "Enregistrement ERPNext…" : "Calcul ERPNext…") : `Confirmer ${formatMoney(pricedCart?.grand_total ?? subtotal)}`}</button></div></section></div>}

      {completedSale && <div className="modal-backdrop" role="presentation"><section className="receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="receipt-title"><div className="success-mark">✓</div><p>PAIEMENT ACCEPTÉ</p><h2 id="receipt-title">Vente encaissée</h2><small>Facture ERPNext {completedSale.receipt}</small><div className="receipt-lines">{completedSale.items.map((item) => <div key={item.id}><span>{item.quantity} × {item.name}</span><strong>{formatMoney(item.price * item.quantity)}</strong></div>)}</div><div className="receipt-total"><span>Total · {paymentLabel(completedSale.paymentMethod)}</span><strong>{formatMoney(completedSale.total)}</strong></div><div className="dialog-actions"><button className="secondary-action" onClick={() => window.print()}>Imprimer le ticket</button><button className="confirm-payment" onClick={startNewSale}>Nouvelle vente</button></div></section></div>}
    </main>
  );
}

function ReportsView() {
  return <><div className="metric-grid"><article><span>Chiffre d’affaires</span><strong>12 840 MAD</strong><small>↑ 12,4% aujourd’hui</small></article><article><span>Tickets encaissés</span><strong>184</strong><small>Panier moyen · 69,78 MAD</small></article><article><span>Marge estimée</span><strong>4 365 MAD</strong><small>34% du chiffre d’affaires</small></article><article><span>Stock faible</span><strong>3 articles</strong><small>À réapprovisionner</small></article></div><div className="dashboard-grid"><article className="chart-card"><h2>Ventes par heure</h2><p>Activité de la caisse aujourd’hui</p><div className="bar-chart"><span style={{height:"28%"}}/><span style={{height:"44%"}}/><span style={{height:"35%"}}/><span style={{height:"68%"}}/><span style={{height:"84%"}}/><span style={{height:"60%"}}/><span style={{height:"92%"}}/><span style={{height:"72%"}}/></div></article><article className="activity-card"><h2>Dernières ventes</h2>{["T-000184 · 84,00 MAD","T-000183 · 126,40 MAD","T-000182 · 42,60 MAD","T-000181 · 219,00 MAD"].map((sale) => <div key={sale}><span>✓</span><strong>{sale}</strong></div>)}</article></div></>;
}

function CatalogView({ products, onSell }: { products: Product[]; onSell: (productId: string) => void }) {
  return <div className="catalog-list">{products.map((product) => <article key={product.id}><span className="list-thumb" style={{background:product.accent}}><Image src={product.image} alt="" fill sizes="72px" style={{objectPosition:product.imagePosition}}/></span><div><small>{product.sku}</small><strong>{product.name}</strong><span>{product.unit}</span></div><div><small>STOCK</small><strong>{product.stock}</strong></div><div><small>PRIX</small><strong>{formatMoney(product.price)}</strong></div><button onClick={() => onSell(product.id)}>Vendre cet article</button></article>)}</div>;
}

function CustomersView({ onSelect }: { onSelect: (customer: string) => void }) {
  return <div className="customer-grid">{customers.map((customer) => <article key={customer.name}><span>{customer.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><div><strong>{customer.name}</strong><small>{customer.tag}</small></div><div><small>COMMANDES</small><strong>{customer.orders}</strong></div><div><small>TOTAL ACHATS</small><strong>{formatMoney(customer.total)}</strong></div><button onClick={() => onSelect(customer.name)}>Sélectionner</button></article>)}</div>;
}
