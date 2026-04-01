import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  ClipboardList,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Printer,
  ScanLine,
  ShoppingCart,
  Sparkles,
  SunMedium,
  X
} from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { api } from "./services/api";
import { LoginPage } from "./pages/LoginPage";
import { StatCard } from "./components/StatCard";
import heroImage from "./assets/best-power-hero.svg";

const menu = [
  { key: "home", label: "Accueil", icon: Sparkles },
  { key: "stock", label: "Stock", icon: Boxes },
  { key: "sell", label: "Vente", icon: ShoppingCart },
  { key: "history", label: "Factures", icon: ClipboardList }
];

const alarmSounds = Array.from({ length: 40 }, (_, index) => ({
  value: `ringtone-${String(index + 1).padStart(2, "0")}`,
  label: `Sonnerie ${String(index + 1).padStart(2, "0")}`
}));

const emptyProduct = {
  name: "",
  category: "Chargeurs",
  purchasePrice: "",
  salePrice: "",
  stock: "",
  minStock: "",
  barcode: "",
  alarmSound: ""
};

function Shell() {
  const { user, boot, setBoot, loading, login, logout } = useAuth();
  const [active, setActive] = useState("home");
  const [dashboard, setDashboard] = useState(null);
  const [sales, setSales] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [filters, setFilters] = useState({ startDate: "", endDate: "" });
  const [message, setMessage] = useState("");
  const [cart, setCart] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem("best-power-theme") || "light");
  const [productForm, setProductForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [sellerSignature, setSellerSignature] = useState("");
  const [restockForm, setRestockForm] = useState({});
  const [currency, setCurrency] = useState("USD");
  const [exchangeRate, setExchangeRate] = useState(2850);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alarmSettings, setAlarmSettings] = useState({ alarmEnabled: true, defaultMinStock: 5, defaultAlarmSound: "ringtone-01" });
  const [lastAlarmKey, setLastAlarmKey] = useState("");
  const [alarmMuted, setAlarmMuted] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("best-power-theme", theme);
  }, [theme]);

  const refresh = async () => {
    const [bootstrap, dash, saleHistory, stockAlerts] = await Promise.all([
      api.bootstrap(),
      api.dashboard(),
      api.getSales(filters),
      api.getAlerts()
    ]);
    setBoot(bootstrap);
    setDashboard(dash);
    setSales(saleHistory);
    setAlerts(stockAlerts);
    setExchangeRate(bootstrap.settings.defaultExchangeRate || 2850);
    setAlarmSettings({
      alarmEnabled: bootstrap.settings.alarmEnabled !== false,
      defaultMinStock: bootstrap.settings.defaultMinStock || 5,
      defaultAlarmSound: bootstrap.settings.defaultAlarmSound || "ringtone-01"
    });
    if (!sellerSignature) {
      setSellerSignature(bootstrap.user.fullName);
    }
  };

  useEffect(() => {
    if (!user) {
      return;
    }
    refresh().catch((error) => setMessage(error.message));
  }, [user]);

  useEffect(() => {
    if (!user) {
      return;
    }
    api.getSales(filters).then(setSales).catch(() => {});
  }, [filters.startDate, filters.endDate]);

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const displayPrice = currency === "CDF" ? Math.round(item.salePrice * exchangeRate) : item.salePrice;
        return sum + displayPrice * item.quantity;
      }, 0),
    [cart, currency, exchangeRate]
  );

  const formatMoney = (value, money = currency) =>
    `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: money === "USD" ? 2 : 0 }).format(Number(value || 0))} ${money === "CDF" ? "FC" : "USD"}`;

  const convertFromUsd = (usd) => (currency === "CDF" ? Math.round(Number(usd || 0) * Number(exchangeRate || 1)) : Number(usd || 0));

  const playAlarmSound = (soundName) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      const context = new AudioCtx();
      const number = Math.max(1, Number(String(soundName || "ringtone-01").split("-")[1] || 1));
      const base = 260 + number * 11;
      let startAt = context.currentTime;
      for (let index = 0; index < 60; index += 1) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = index % 3 === 0 ? "triangle" : index % 3 === 1 ? "sine" : "square";
        oscillator.frequency.setValueAtTime(base + ((index + number) % 6) * 45 + (index % 2 === 0 ? 0 : 20), startAt);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.16, startAt + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.42);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(startAt);
        oscillator.stop(startAt + 0.45);
        startAt += 0.5;
      }
    } catch (_error) {
    }
  };

  useEffect(() => {
    if (!alarmSettings.alarmEnabled || !alerts.length || alarmMuted) {
      return;
    }
    const firstAlert = alerts[0];
    const alertKey = alerts.map((alert) => `${alert.id}:${alert.stock}`).join("|");
    if (alertKey === lastAlarmKey) {
      return;
    }
    setLastAlarmKey(alertKey);
    playAlarmSound(firstAlert.alarmSound || alarmSettings.defaultAlarmSound || "ringtone-01");
  }, [alerts, alarmSettings.alarmEnabled, alarmSettings.defaultAlarmSound, lastAlarmKey, alarmMuted]);

  useEffect(() => {
    if (!alarmSettings.alarmEnabled || !alerts.length || alarmMuted) {
      return;
    }
    const firstAlert = alerts[0];
    const interval = window.setInterval(() => {
      playAlarmSound(firstAlert.alarmSound || alarmSettings.defaultAlarmSound || "ringtone-01");
    }, 30 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [alerts, alarmSettings.alarmEnabled, alarmSettings.defaultAlarmSound, alarmMuted]);

  if (loading) {
    return <div className="loading-screen">Chargement...</div>;
  }

  if (!user) {
    return <LoginPage onLogin={login} />;
  }

  const products = boot?.products || [];
  const lowStock = products.filter((product) => product.needsRestock);
  const latestSales = sales.slice(0, 6);

  const saveProduct = async (event) => {
    event.preventDefault();
    const payload = {
      ...productForm,
      purchasePrice: Number(productForm.purchasePrice),
      salePrice: Number(productForm.salePrice),
      stock: Number(productForm.stock),
      minStock: productForm.minStock === "" ? null : Number(productForm.minStock),
      alarmSound: productForm.alarmSound || null
    };
    await api.saveProduct(payload, editingId || undefined);
    setProductForm(emptyProduct);
    setEditingId("");
    setMessage(editingId ? "Produit modifie." : "Produit ajoute au stock.");
    await refresh();
  };

  const startEdit = (product) => {
    setEditingId(product.id);
    setProductForm({
      name: product.name,
      category: product.category,
      purchasePrice: product.purchasePrice,
      salePrice: product.salePrice,
      stock: product.stock,
      minStock: product.minStock ?? "",
      barcode: product.barcode || "",
      alarmSound: product.alarmSound || ""
    });
    setActive("stock");
  };

  const saveAlarmSettings = async () => {
    await api.saveSettings({
      alarmEnabled: alarmSettings.alarmEnabled,
      defaultMinStock: Number(alarmSettings.defaultMinStock || 5),
      defaultAlarmSound: alarmSettings.defaultAlarmSound || "ringtone-01"
    });
    setMessage("Reglage d'alarme enregistre.");
    await refresh();
  };

  const addToCart = (product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) => (item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
      }
      return [...current, { ...product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId, delta) => {
    setCart((current) =>
      current
        .map((item) => (item.id === productId ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const createSale = async () => {
    if (!cart.length) {
      setMessage("Ajoutez au moins un produit avant de valider.");
      return;
    }

    const sale = await api.createSale({
      customerName: customerName || "Client comptoir",
      sellerSignature: sellerSignature || user.fullName,
      currency,
      exchangeRate,
      paymentMethod: "cash",
      items: cart.map((item) => ({
        productId: item.id,
        quantity: item.quantity
      }))
    });

    setCart([]);
    setCustomerName("");
    setSellerSignature(user.fullName);
    setMessage(`Facture ${sale.invoiceNumber} creee.`);
    window.open(`http://localhost:4000${sale.invoiceUrl}`, "_blank");
    await refresh();
    setActive("history");
  };

  const restockProduct = async (product) => {
    const current = restockForm[product.id] || { quantity: "", unitCost: product.purchasePrice, note: "" };
    await api.restockProduct(product.id, {
      quantity: Number(current.quantity),
      unitCost: Number(current.unitCost),
      currency: "USD",
      exchangeRate,
      note: current.note || "Ajout de stock"
    });
    setRestockForm((forms) => ({ ...forms, [product.id]: { quantity: "", unitCost: product.purchasePrice, note: "" } }));
    setMessage(`Stock ajoute pour ${product.name}. La sortie d'argent a ete enregistree.`);
    await refresh();
  };

  const scanBarcode = () => {
    const code = window.prompt("Scannez ou entrez le code-barres");
    if (!code) {
      return;
    }
    const product = products.find((item) => item.barcode === code);
    if (!product) {
      setMessage("Aucun produit ne correspond a ce code-barres.");
      return;
    }
    addToCart(product);
    setMessage(`${product.name} ajoute a la vente.`);
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
        <div className="brand-block">
          <p className="eyebrow">Boutique electronique</p>
          <h2>Best Power</h2>
          <p>{user.fullName}</p>
        </div>

        <nav className="simple-nav">
          {menu.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={active === item.key ? "nav-button active" : "nav-button"}
                onClick={() => {
                  setActive(item.key);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button className="theme-button" onClick={() => setTheme((value) => (value === "light" ? "dark" : "light"))}>
          {theme === "light" ? <Moon size={18} /> : <SunMedium size={18} />}
          <span>{theme === "light" ? "Mode sombre" : "Mode clair"}</span>
        </button>

        <button className="nav-button logout" onClick={logout}>
          <LogOut size={18} />
          <span>Deconnexion</span>
        </button>
      </aside>

      <main className="content">
        <header className="topbar">
          <button className="mobile-menu-button" onClick={() => setMobileMenuOpen((value) => !value)}>
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div>
            <h1>{menu.find((item) => item.key === active)?.label || "Accueil"}</h1>
            <p className="soft-text">
              {dashboard
                ? `Entrees: ${formatMoney(currency === "CDF" ? dashboard.revenueTodayCdf : dashboard.revenueTodayUsd)} | Sorties: ${formatMoney(
                    currency === "CDF" ? dashboard.cashOutTodayCdf : dashboard.cashOutTodayUsd
                  )} | Solde du jour: ${formatMoney(currency === "CDF" ? dashboard.netTodayCdf : dashboard.netTodayUsd)}`
                : ""}
            </p>
          </div>
          {message ? <div className="info-badge">{message}</div> : null}
        </header>

        {active === "home" ? (
          <section className="page-grid">
            <div className="hero-card">
              <div className="hero-copy">
                <p className="eyebrow">Gestion simple</p>
                <h3>Une application claire pour suivre le stock et les ventes de Best Power</h3>
                <p>Ajoutez du stock, encaissez une vente, imprimez la facture, et voyez ce qui entre ou sort de la caisse.</p>
                <div className="hero-actions">
                  <button className="primary-button" onClick={() => setActive("sell")}>Nouvelle vente</button>
                  <button className="secondary-button" onClick={() => setActive("stock")}>Gerer le stock</button>
                </div>
              </div>
              <img className="hero-image" src={heroImage} alt="Illustration boutique electronique" />
            </div>

            <div className="card currency-card">
              <div className="section-head">
                <h3>Devise de travail</h3>
                <span className="soft-text">Le vendeur choisit la devise et le taux du jour.</span>
              </div>
              <div className="currency-grid">
                <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="USD">Dollar americain (USD)</option>
                  <option value="CDF">Franc congolais (FC)</option>
                </select>
                <input type="number" value={exchangeRate} onChange={(e) => setExchangeRate(Number(e.target.value || 0))} placeholder="Taux du jour" />
              </div>
            </div>

            <div className="card currency-card">
              <div className="section-head">
                <h3>Alarme de stock</h3>
                <span className="soft-text">Choisissez un seuil par defaut et activez ou non les alertes.</span>
              </div>
              <div className="currency-grid">
                <select
                  value={alarmSettings.alarmEnabled ? "on" : "off"}
                  onChange={(e) => setAlarmSettings((value) => ({ ...value, alarmEnabled: e.target.value === "on" }))}
                >
                  <option value="on">Alarme activee</option>
                  <option value="off">Alarme desactivee</option>
                </select>
                <input
                  type="number"
                  value={alarmSettings.defaultMinStock}
                  onChange={(e) => setAlarmSettings((value) => ({ ...value, defaultMinStock: Number(e.target.value || 0) }))}
                  placeholder="Seuil par defaut"
                />
              </div>
              <div className="currency-grid">
                <select
                  value={alarmSettings.defaultAlarmSound}
                  onChange={(e) => setAlarmSettings((value) => ({ ...value, defaultAlarmSound: e.target.value }))}
                >
                  {alarmSounds.map((sound) => (
                    <option key={sound.value} value={sound.value}>{sound.label}</option>
                  ))}
                </select>
                <button className="secondary-button" onClick={() => playAlarmSound(alarmSettings.defaultAlarmSound)}>
                  Tester la sonnerie
                </button>
              </div>
              <button className="secondary-button" onClick={() => setAlarmMuted((value) => !value)}>
                {alarmMuted ? "Reactiver l'alarme" : "Couper l'alarme"}
              </button>
              <p className="soft-text">40 sonneries integrees sont disponibles. Chaque sonnerie dure environ 30 secondes.</p>
              <button className="secondary-button" onClick={saveAlarmSettings}>Enregistrer l'alarme par defaut</button>
            </div>

            <div className="stats-grid">
              <StatCard
                label="Argent entre"
                value={formatMoney(currency === "CDF" ? dashboard?.revenueTodayCdf : dashboard?.revenueTodayUsd)}
                hint={currency === "CDF" ? formatMoney(dashboard?.revenueTodayUsd, "USD") : formatMoney(dashboard?.revenueTodayCdf, "CDF")}
              />
              <StatCard
                label="Argent sort"
                value={formatMoney(currency === "CDF" ? dashboard?.cashOutTodayCdf : dashboard?.cashOutTodayUsd)}
                hint={currency === "CDF" ? formatMoney(dashboard?.cashOutTodayUsd, "USD") : formatMoney(dashboard?.cashOutTodayCdf, "CDF")}
              />
              <StatCard label="Stock faible" value={lowStock.length} hint="Produits a surveiller" />
              <StatCard label="Rupture" value={dashboard?.outOfStockCount || 0} hint="Produits a recommander" />
            </div>

            <div className="card two-panels">
              <div>
                <h3>Alertes stock</h3>
                {alerts.length ? alerts.slice(0, 5).map((alert) => (
                  <div key={alert.id} className="alert-row">
                    <strong>{alert.name}</strong>
                    <span>{alert.suggestion}</span>
                  </div>
                )) : <p>Tout va bien pour le moment.</p>}
              </div>
              <div>
                <h3>Dernieres factures</h3>
                {latestSales.length ? latestSales.map((sale) => (
                  <div key={sale.id} className="list-row">
                    <span>{sale.invoiceNumber}</span>
                    <strong>{formatMoney(sale.total, sale.currency)}</strong>
                  </div>
                )) : <p>Aucune facture pour le moment.</p>}
              </div>
            </div>
          </section>
        ) : null}

        {active === "stock" ? (
          <section className="page-grid">
            <form className="card form-grid" onSubmit={saveProduct}>
              <div className="section-head">
                <h3>{editingId ? "Modifier le produit" : "Ajouter un produit"}</h3>
                <PlusCircle size={18} />
              </div>
              <input placeholder="Nom du produit" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required />
              <input placeholder="Categorie" value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })} required />
              <input type="number" placeholder="Prix d'achat" value={productForm.purchasePrice} onChange={(e) => setProductForm({ ...productForm, purchasePrice: e.target.value })} required />
              <input type="number" placeholder="Prix de vente" value={productForm.salePrice} onChange={(e) => setProductForm({ ...productForm, salePrice: e.target.value })} required />
              <input type="number" placeholder="Quantite actuelle" value={productForm.stock} onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })} required />
              <input type="number" placeholder={`Seuil personnalise (vide = defaut ${alarmSettings.defaultMinStock})`} value={productForm.minStock} onChange={(e) => setProductForm({ ...productForm, minStock: e.target.value })} />
              <input placeholder="Code-barres" value={productForm.barcode} onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })} />
              <select value={productForm.alarmSound} onChange={(e) => setProductForm({ ...productForm, alarmSound: e.target.value })}>
                <option value="">Sonnerie par defaut</option>
                {alarmSounds.map((sound) => (
                  <option key={sound.value} value={sound.value}>{sound.label}</option>
                ))}
              </select>
              <button className="primary-button" type="submit">{editingId ? "Enregistrer la modification" : "Ajouter au stock"}</button>
            </form>

            <div className="card">
              <h3>Stock de la boutique</h3>
              <div className="table">
                {products.map((product) => {
                  const form = restockForm[product.id] || { quantity: "", unitCost: product.purchasePrice, note: "" };
                  return (
                    <div key={product.id} className="stock-row">
                      <div className="stock-main">
                        <div>
                          <strong>{product.name}</strong>
                          <span>{product.category}</span>
                        </div>
                        <div>
                          <span>{product.stock} en stock</span>
                          <strong>{formatMoney(convertFromUsd(product.salePrice))}</strong>
                          <small className="soft-text">
                            Alarme: {product.usesDefaultMinStock ? `defaut (${product.appliedMinStock})` : `personnalisee (${product.appliedMinStock})`}
                          </small>
                          <small className="soft-text">
                            Son: {product.alarmSound || alarmSettings.defaultAlarmSound}
                          </small>
                        </div>
                        <div className="stock-tags">
                          {product.needsRestock ? <span className="tag warning">Stock faible</span> : <span className="tag ok">Stock bon</span>}
                          <button className="secondary-button" onClick={() => startEdit(product)}>Modifier</button>
                        </div>
                      </div>

                      <div className="restock-panel">
                        <input
                          type="number"
                          placeholder="Quantite a ajouter"
                          value={form.quantity}
                          onChange={(e) => setRestockForm((value) => ({ ...value, [product.id]: { ...form, quantity: e.target.value } }))}
                        />
                        <input
                          type="number"
                          placeholder="Prix achat unite (USD)"
                          value={form.unitCost}
                          onChange={(e) => setRestockForm((value) => ({ ...value, [product.id]: { ...form, unitCost: e.target.value } }))}
                        />
                        <input
                          placeholder="Note"
                          value={form.note}
                          onChange={(e) => setRestockForm((value) => ({ ...value, [product.id]: { ...form, note: e.target.value } }))}
                        />
                        <button className="primary-button" onClick={() => restockProduct(product)}>Ajouter dans le stock</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {active === "sell" ? (
          <section className="sales-layout">
            <div className="card">
              <div className="section-head">
                <div>
                  <h3>Produits disponibles</h3>
                  <p className="soft-text">Cliquez sur un produit pour l'ajouter a la vente.</p>
                </div>
                <button className="secondary-button" onClick={scanBarcode}>
                  <ScanLine size={16} />
                  Scanner
                </button>
              </div>
              <div className="currency-grid sale-currency-grid">
                <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="USD">Vendre en USD</option>
                  <option value="CDF">Vendre en FC</option>
                </select>
                <input type="number" value={exchangeRate} onChange={(e) => setExchangeRate(Number(e.target.value || 0))} placeholder="Taux manuel du jour" />
              </div>
              <div className="catalog-grid">
                {products.map((product) => (
                  <button key={product.id} className="product-tile" onClick={() => addToCart(product)}>
                    <strong>{product.name}</strong>
                    <span>{product.category}</span>
                    <span>{product.stock} disponible(s)</span>
                    <em>{formatMoney(convertFromUsd(product.salePrice))}</em>
                  </button>
                ))}
              </div>
            </div>

            <div className="card invoice-card">
              <div className="section-head">
                <h3>Facture rapide</h3>
                <Printer size={18} />
              </div>
              <input placeholder="Nom de la personne" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              <input placeholder="Signature du vendeur" value={sellerSignature} onChange={(e) => setSellerSignature(e.target.value)} />
              {!cart.length ? <p>Le panier est vide.</p> : null}
              {cart.map((item) => (
                <div key={item.id} className="cart-row">
                  <div>
                    <strong>{item.name}</strong>
                    <span>{formatMoney((currency === "CDF" ? Math.round(item.salePrice * exchangeRate) : item.salePrice) * item.quantity)}</span>
                  </div>
                  <div className="qty-box">
                    <button onClick={() => updateCartQuantity(item.id, -1)}>-</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => updateCartQuantity(item.id, 1)}>+</button>
                  </div>
                </div>
              ))}
              <div className="mini-invoice">
                <p><strong>Boutique:</strong> Best Power</p>
                <p><strong>Personne:</strong> {customerName || "Client comptoir"}</p>
                <p><strong>Vendeur:</strong> {sellerSignature || user.fullName}</p>
                <p><strong>Devise:</strong> {currency === "CDF" ? "Franc congolais (FC)" : "Dollar americain (USD)"}</p>
                <p><strong>Taux:</strong> 1 USD = {exchangeRate} FC</p>
              </div>
              <div className="total-box big-total">
                <span>Total a payer</span>
                <strong>{formatMoney(cartTotal)}</strong>
              </div>
              <button className="primary-button large-button" onClick={createSale}>Valider et imprimer la facture</button>
            </div>
          </section>
        ) : null}

        {active === "history" ? (
          <section className="card">
            <div className="section-head history-head">
              <div>
                <h3>Factures et ventes</h3>
                <p className="soft-text">Ouvrez une facture pour l'imprimer a nouveau.</p>
              </div>
              <div className="filters">
                <input type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} />
                <input type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} />
              </div>
            </div>
            {sales.map((sale) => (
              <div className="history-row" key={sale.id}>
                <div>
                  <strong>{sale.invoiceNumber}</strong>
                  <span>{new Date(sale.createdAt).toLocaleString("fr-FR")}</span>
                </div>
                <div>
                  <span>{sale.customerName || "Client comptoir"}</span>
                  <small>{sale.items.map((item) => `${item.name} x${item.quantity}`).join(", ")}</small>
                </div>
                <div className="history-actions">
                  <strong>{formatMoney(sale.total, sale.currency)}</strong>
                  {sale.invoiceUrl ? <button className="secondary-button" onClick={() => window.open(`http://localhost:4000${sale.invoiceUrl}`, "_blank")}>Imprimer</button> : null}
                </div>
              </div>
            ))}
          </section>
        ) : null}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
