import { useEffect, useMemo, useRef, useState } from "react";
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

const APP_OWNER = {
  name: "Daniel Amisi",
  email: "danielamisi774@gmail.com",
  phone: "0859886065",
  whatsappPhone: "243859886065"
};

const getLocalDateKey = (value) => new Intl.DateTimeFormat("en-CA").format(new Date(value));

const getUsdValue = (record, fallbackField = "total") => {
  if (typeof record?.totalUsd === "number") {
    return Number(record.totalUsd);
  }
  if (record?.currency === "CDF" && record?.exchangeRate) {
    return Number(record[fallbackField] || 0) / Number(record.exchangeRate);
  }
  return Number(record?.[fallbackField] || 0);
};

const getCdfValue = (record, fallbackField = "total", rate = 2850) => {
  if (typeof record?.totalCdf === "number") {
    return Number(record.totalCdf);
  }
  if (record?.currency === "CDF") {
    return Number(record?.[fallbackField] || 0);
  }
  return Number(record?.[fallbackField] || 0) * Number(record?.exchangeRate || rate);
};

const formatNumber = (value, fractionDigits) => {
  const amount = Number(value || 0);
  const fixed = amount.toFixed(fractionDigits);
  const [integerPart, decimalPart] = fixed.split(".");
  const sign = integerPart.startsWith("-") ? "-" : "";
  const rawInteger = sign ? integerPart.slice(1) : integerPart;
  const groupedInteger = rawInteger.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return decimalPart ? `${sign}${groupedInteger}.${decimalPart}` : `${sign}${groupedInteger}`;
};

const formatPaymentMethodLabel = (paymentMethod) => (paymentMethod === "credit" ? "Credit" : "Espece");

function Shell() {
  const { user, boot, setBoot, loading, login, logout } = useAuth();
  const sidebarRef = useRef(null);
  const menuButtonRef = useRef(null);
  const audioContextRef = useRef(null);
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
  const [showProductForm, setShowProductForm] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [stockQuery, setStockQuery] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [sellerSignature, setSellerSignature] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [restockForm, setRestockForm] = useState({});
  const [currency, setCurrency] = useState("USD");
  const [exchangeRate, setExchangeRate] = useState(2850);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alarmSettings, setAlarmSettings] = useState({ alarmEnabled: true, defaultMinStock: 5, defaultAlarmSound: "ringtone-01" });
  const [lastAlarmKey, setLastAlarmKey] = useState("");
  const [alarmMuted, setAlarmMuted] = useState(false);
  const [alarmPlaying, setAlarmPlaying] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [workDateSaving, setWorkDateSaving] = useState(false);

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

  useEffect(() => {
    const currentWorkDate = boot?.settings?.currentWorkDate;
    if (!currentWorkDate) {
      return;
    }
    setFilters((current) => {
      if (current.startDate === currentWorkDate && current.endDate === currentWorkDate) {
        return current;
      }
      if (!current.startDate && !current.endDate) {
        return { startDate: currentWorkDate, endDate: currentWorkDate };
      }
      return current;
    });
  }, [boot?.settings?.currentWorkDate]);

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const displayPrice = currency === "CDF" ? Math.round(item.salePrice * exchangeRate) : item.salePrice;
        return sum + displayPrice * item.quantity;
      }, 0),
    [cart, currency, exchangeRate]
  );

  const formatMoney = (value, money = currency) => {
    const amount = Number(value || 0);
    const fractionDigits = money === "CDF" ? 0 : Number.isInteger(amount) ? 0 : 2;
    return `${formatNumber(amount, fractionDigits)} ${money === "CDF" ? "FC" : "USD"}`;
  };

  const convertFromUsd = (usd) => (currency === "CDF" ? Math.round(Number(usd || 0) * Number(exchangeRate || 1)) : Number(usd || 0));

  const stopAlarmSound = async () => {
    if (!audioContextRef.current) {
      setAlarmPlaying(false);
      return;
    }
    try {
      await audioContextRef.current.close();
    } catch (_error) {
    } finally {
      audioContextRef.current = null;
      setAlarmPlaying(false);
    }
  };

  const playAlarmSound = (soundName) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
      const context = new AudioCtx();
      audioContextRef.current = context;
      setAlarmPlaying(true);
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
      window.setTimeout(() => {
        if (audioContextRef.current === context) {
          context.close().catch(() => {});
          audioContextRef.current = null;
          setAlarmPlaying(false);
        }
      }, 31000);
    } catch (_error) {
      setAlarmPlaying(false);
    }
  };

  useEffect(() => () => {
    stopAlarmSound();
  }, []);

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
    setAlarmMuted(false);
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

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    const handlePointerDown = (event) => {
      if (window.innerWidth > 760) {
        return;
      }
      if (sidebarRef.current?.contains(event.target) || menuButtonRef.current?.contains(event.target)) {
        return;
      }
      setMobileMenuOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileMenuOpen]);

  const products = boot?.products || [];
  const lowStock = products.filter((product) => product.needsRestock);
  const latestSales = sales.slice(0, 6);
  const todayDate = getLocalDateKey(new Date());
  const workDate = boot?.settings?.currentWorkDate || todayDate;
  const workDayLabel = new Date(`${workDate}T00:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
  const dashboardSummary = useMemo(() => {
    const currentSales = boot?.sales || [];
    const currentExpenses = boot?.expenses || [];
    const currentProducts = boot?.products || [];
    const currentDate = workDate;
    const revenueTodayUsd = currentSales
      .filter((sale) => getLocalDateKey(sale.createdAt) === currentDate)
      .reduce((sum, sale) => sum + getUsdValue(sale), 0);
    const revenueTodayCdf = currentSales
      .filter((sale) => getLocalDateKey(sale.createdAt) === currentDate)
      .reduce((sum, sale) => sum + getCdfValue(sale, "total", boot?.settings?.defaultExchangeRate || 2850), 0);
    const cashOutTodayUsd = currentExpenses
      .filter((expense) => getLocalDateKey(expense.createdAt) === currentDate)
      .reduce((sum, expense) => sum + getUsdValue(expense, "totalCost"), 0);
    const cashOutTodayCdf = currentExpenses
      .filter((expense) => getLocalDateKey(expense.createdAt) === currentDate)
      .reduce((sum, expense) => sum + getCdfValue(expense, "totalCost", boot?.settings?.defaultExchangeRate || 2850), 0);

    return {
      revenueTodayUsd,
      revenueTodayCdf,
      cashOutTodayUsd,
      cashOutTodayCdf,
      netTodayUsd: revenueTodayUsd - cashOutTodayUsd,
      netTodayCdf: revenueTodayCdf - cashOutTodayCdf,
      outOfStockCount: currentProducts.filter((product) => Number(product.stock) <= 0).length
    };
  }, [boot, workDate]);
  const filteredProducts = useMemo(() => {
    const query = stockQuery.trim().toLowerCase();
    if (!query) {
      return products;
    }
    return products.filter((product) =>
      [product.name, product.category, product.barcode]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [products, stockQuery]);
  const filteredSales = useMemo(() => {
    const query = historyQuery.trim().toLowerCase();
    if (!query) {
      return sales;
    }
    return sales.filter((sale) =>
      [
        sale.invoiceNumber,
        sale.customerName,
        sale.sellerSignature,
        sale.items.map((item) => item.name).join(" ")
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [sales, historyQuery]);

  if (loading) {
    return <div className="loading-screen">Chargement...</div>;
  }

  if (!user) {
    return <LoginPage onLogin={login} />;
  }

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
    setShowProductForm(false);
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
    setShowProductForm(true);
  };

  const startNewWorkDay = async () => {
    try {
      setWorkDateSaving(true);
      await api.saveSettings({ currentWorkDate: todayDate });
      setFilters({ startDate: todayDate, endDate: todayDate });
      setMessage(`Nouvelle journee de travail ouverte pour le ${todayDate}.`);
      await refresh();
      setActive("history");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setWorkDateSaving(false);
    }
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
      paymentMethod,
      items: cart.map((item) => ({
        productId: item.id,
        quantity: item.quantity
      }))
    });

    setCart([]);
    setCustomerName("");
    setSellerSignature(user.fullName);
    setPaymentMethod("cash");
    setMessage(`Facture ${sale.invoiceNumber} creee.`);
    window.open(`http://localhost:4000${sale.invoiceUrl}`, "_blank");
    await refresh();
    setActive("history");
  };

  const clearCart = () => {
    setCart([]);
    setMessage("Panier vide.");
  };

  const createDailyReport = async () => {
    try {
      setReportLoading(true);
      const response = await api.generateDailyReport({ date: workDate });
      window.open(`http://localhost:4000${response.url}`, "_blank");
      setMessage(
        `Rapport du ${response.report.reportDate} cree. ${response.report.salesCount} vente(s), solde ${formatMoney(
          currency === "CDF" ? response.report.netCdf : response.report.netUsd,
          currency === "CDF" ? "CDF" : "USD"
        )}.`
      );

      window.setTimeout(() => {
        window.close();
      }, 500);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setReportLoading(false);
    }
  };

  const restockProduct = async (product) => {
    const current = restockForm[product.id] || { quantity: "", unitCost: product.purchasePrice };
    await api.restockProduct(product.id, {
      quantity: Number(current.quantity),
      unitCost: Number(current.unitCost),
      currency: "USD",
      exchangeRate
    });
    setRestockForm((forms) => ({ ...forms, [product.id]: { quantity: "", unitCost: product.purchasePrice } }));
    setMessage(`Stock ajoute pour ${product.name}. La sortie d'argent a ete enregistree.`);
    await refresh();
  };

  const removeProduct = async (product) => {
    const confirmed = window.confirm(`Supprimer la marchandise "${product.name}" ?`);
    if (!confirmed) {
      return;
    }
    try {
      await api.deleteProduct(product.id);
      setMessage(`Marchandise ${product.name} supprimee.`);
      await refresh();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const removeSale = async (sale) => {
    const confirmed = window.confirm(`Supprimer la facture ${sale.invoiceNumber} ? Le stock sera remis automatiquement.`);
    if (!confirmed) {
      return;
    }
    try {
      await api.deleteSale(sale.id);
      setMessage(`Facture ${sale.invoiceNumber} supprimee.`);
      await refresh();
    } catch (error) {
      setMessage(error.message);
    }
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

  const openWhatsApp = () => {
    const text = encodeURIComponent("Bonjour Daniel, je vous contacte depuis l'application Best Power.");
    window.open(`https://wa.me/${APP_OWNER.whatsappPhone}?text=${text}`, "_blank");
  };

  const openEmail = () => {
    const subject = encodeURIComponent("A propos de l'application Best Power");
    const body = encodeURIComponent("Bonjour Daniel,\n\nJe vous contacte au sujet de l'application Best Power.");
    window.location.href = `mailto:${APP_OWNER.email}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="app-shell">
      <aside ref={sidebarRef} className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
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
          <button ref={menuButtonRef} className="mobile-menu-button" onClick={() => setMobileMenuOpen((value) => !value)}>
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div>
            <h1>{menu.find((item) => item.key === active)?.label || "Accueil"}</h1>
            <p className="soft-text">
              {`Entrees: ${formatMoney(currency === "CDF" ? dashboardSummary.revenueTodayCdf : dashboardSummary.revenueTodayUsd)} | Sorties: ${formatMoney(
                currency === "CDF" ? dashboardSummary.cashOutTodayCdf : dashboardSummary.cashOutTodayUsd
              )} | Solde du jour: ${formatMoney(currency === "CDF" ? dashboardSummary.netTodayCdf : dashboardSummary.netTodayUsd)}`}
            </p>
            <p className="soft-text">Journee active: {workDayLabel}</p>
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
                  <button className="secondary-button" onClick={startNewWorkDay} disabled={workDateSaving}>
                    {workDateSaving ? "Ouverture..." : "Commencer une nouvelle journee"}
                  </button>
                </div>
              </div>
              <img className="hero-image" src={heroImage} alt="Illustration boutique electronique" />
            </div>

            <div className="card about-card">
              <button type="button" className="about-toggle" onClick={() => setShowAbout((value) => !value)}>
                <div>
                  <h3>A propos de l'application</h3>
                  <p className="soft-text">Informations de support et contact.</p>
                </div>
                <span className="tag ok">{showAbout ? "Masquer" : "Afficher"}</span>
              </button>
              {showAbout ? (
                <div className="about-content">
                  <p className="soft-text">Best Power aide a suivre le stock, les ventes, les rapports journaliers et les alertes de reapprovisionnement.</p>
                  <div className="contact-grid">
                    <div className="contact-line">
                      <span>Nom</span>
                      <strong>{APP_OWNER.name}</strong>
                    </div>
                    <div className="contact-line">
                      <span>Email</span>
                      <strong>{APP_OWNER.email}</strong>
                    </div>
                    <div className="contact-line">
                      <span>Telephone</span>
                      <strong>{APP_OWNER.phone}</strong>
                    </div>
                  </div>
                  <div className="hero-actions">
                    <button type="button" className="primary-button" onClick={openWhatsApp}>WhatsApp</button>
                    <button type="button" className="secondary-button" onClick={openEmail}>Envoyer un email</button>
                  </div>
                </div>
              ) : null}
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
              <div className="alarm-action-row">
                <button className="secondary-button" type="button" onClick={stopAlarmSound} disabled={!alarmPlaying}>
                  Arreter la sonnerie
                </button>
                <button className="secondary-button" type="button" onClick={() => setAlarmMuted((value) => !value)}>
                {alarmMuted ? "Reactiver l'alarme" : "Couper l'alarme"}
                </button>
              </div>
              <p className="soft-text">40 sonneries integrees sont disponibles. Chaque sonnerie dure environ 30 secondes.</p>
              <button className="secondary-button" onClick={saveAlarmSettings}>Enregistrer l'alarme par defaut</button>
            </div>

            <div className="stats-grid">
              <StatCard
                label="Argent entre"
                value={formatMoney(currency === "CDF" ? dashboardSummary.revenueTodayCdf : dashboardSummary.revenueTodayUsd)}
                hint={currency === "CDF" ? formatMoney(dashboardSummary.revenueTodayUsd, "USD") : formatMoney(dashboardSummary.revenueTodayCdf, "CDF")}
              />
              <StatCard
                label="Argent sort"
                value={formatMoney(currency === "CDF" ? dashboardSummary.cashOutTodayCdf : dashboardSummary.cashOutTodayUsd)}
                hint={currency === "CDF" ? formatMoney(dashboardSummary.cashOutTodayUsd, "USD") : formatMoney(dashboardSummary.cashOutTodayCdf, "CDF")}
              />
              <StatCard label="Stock faible" value={lowStock.length} hint="Produits a surveiller" />
              <StatCard label="Rupture" value={dashboardSummary.outOfStockCount || 0} hint="Produits a recommander" />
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
                    <div className="list-row-meta">
                      <small>{formatPaymentMethodLabel(sale.paymentMethod)}</small>
                      <strong>{formatMoney(sale.total, sale.currency)}</strong>
                    </div>
                  </div>
                )) : <p>Aucune facture pour le moment.</p>}
              </div>
            </div>
          </section>
        ) : null}

        {active === "stock" ? (
          <section className="page-grid">
            {showProductForm ? (
              <form className="card form-grid stock-form-card" onSubmit={saveProduct}>
                <div className="section-head">
                  <h3>{editingId ? "Modifier le produit" : "Ajouter un produit"}</h3>
                  <button type="button" className="secondary-button" onClick={() => { setShowProductForm(false); setEditingId(""); setProductForm(emptyProduct); }}>
                    Cacher
                  </button>
                </div>
                <div className="stock-form-intro">
                  <p className="soft-text">Centralisez ici les nouveaux articles, les prix, les seuils d'alerte et les codes-barres.</p>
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
            ) : (
              <div className="card stock-toggle-card">
                <div>
                  <h3>Ajouter une marchandise</h3>
                  <p className="soft-text">Le formulaire reste masque jusqu'au moment ou vous voulez ajouter un article.</p>
                </div>
                <button className="primary-button" type="button" onClick={() => setShowProductForm(true)}>
                  <PlusCircle size={18} />
                  Ajouter une marchandise
                </button>
              </div>
            )}

            <div className="card">
              <div className="section-head stock-head">
                <div>
                  <h3>Stock de la boutique</h3>
                  <p className="soft-text">Vue d'ensemble moderne des quantites, prix et besoins de reapprovisionnement.</p>
                  <p className="soft-text">Journee de travail active: {workDayLabel}</p>
                </div>
                <div className="stock-summary-badges">
                  <div className="stock-summary-pill">
                    <span>Produits</span>
                    <strong>{products.length}</strong>
                  </div>
                  <div className="stock-summary-pill warning">
                    <span>Stock faible</span>
                    <strong>{lowStock.length}</strong>
                  </div>
                </div>
              </div>
              <input
                placeholder="Rechercher une marchandise par nom, categorie ou code-barres"
                value={stockQuery}
                onChange={(e) => setStockQuery(e.target.value)}
              />
              <div className="table">
                {filteredProducts.map((product) => {
                  const form = restockForm[product.id] || { quantity: "", unitCost: product.purchasePrice };
                  return (
                    <div key={product.id} className="stock-row">
                      <div className="stock-main">
                        <div className="stock-product-overview">
                          <div className="stock-title-row">
                            <div>
                              <strong>{product.name}</strong>
                              <span>{product.category}</span>
                            </div>
                            {product.needsRestock ? <span className="tag warning">Stock faible</span> : <span className="tag ok">Stock bon</span>}
                          </div>
                          <div className="stock-meta-grid">
                            <div className="stock-meta-card">
                              <span>En stock</span>
                              <strong>{product.stock}</strong>
                            </div>
                            <div className="stock-meta-card">
                              <span>Prix de vente</span>
                              <strong>{formatMoney(convertFromUsd(product.salePrice))}</strong>
                            </div>
                            <div className="stock-meta-card">
                              <span>Prix d'achat</span>
                              <strong>{formatMoney(convertFromUsd(product.purchasePrice))}</strong>
                            </div>
                          </div>
                        </div>

                        <div className="stock-detail-panel">
                          <div className="stock-detail-row">
                            <span>Seuil d'alerte</span>
                            <strong>{product.usesDefaultMinStock ? `Defaut (${product.appliedMinStock})` : `Personnalise (${product.appliedMinStock})`}</strong>
                          </div>
                          <div className="stock-detail-row">
                            <span>Sonnerie</span>
                            <strong>{product.alarmSound || alarmSettings.defaultAlarmSound}</strong>
                          </div>
                          <div className="stock-detail-row">
                            <span>Code-barres</span>
                            <strong>{product.barcode || "Non renseigne"}</strong>
                          </div>
                        </div>

                        <div className="stock-actions-panel">
                          <button type="button" className="secondary-button" onClick={() => startEdit(product)}>Modifier le produit</button>
                          <button type="button" className="danger-button" onClick={() => removeProduct(product)}>Supprimer</button>
                          <small className="soft-text">Mettez a jour les informations ou preparez un reappro rapide.</small>
                        </div>
                      </div>

                      <div className="restock-shell">
                        <div className="restock-shell-head">
                          <h4>Reapprovisionnement</h4>
                          <span className="soft-text">Ajoutez rapidement des unites a ce produit.</span>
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
                          <button className="primary-button" onClick={() => restockProduct(product)}>Ajouter dans le stock</button>
                        </div>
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
              <div className="payment-method-panel">
                <button
                  type="button"
                  className={paymentMethod === "cash" ? "payment-method-button active" : "payment-method-button"}
                  onClick={() => setPaymentMethod("cash")}
                >
                  Paiement en espece
                </button>
                <button
                  type="button"
                  className={paymentMethod === "credit" ? "payment-method-button active" : "payment-method-button"}
                  onClick={() => setPaymentMethod("credit")}
                >
                  Paiement a credit
                </button>
              </div>
              {!cart.length ? <p>Le panier est vide.</p> : null}
              {cart.length ? (
                <div className="invoice-table-card">
                  <div className="invoice-table invoice-table-head">
                    <span>Produit</span>
                    <span>Prix</span>
                    <span>Qte</span>
                    <span>Montant</span>
                  </div>
                  {cart.map((item) => {
                    const unitPrice = currency === "CDF" ? Math.round(item.salePrice * exchangeRate) : item.salePrice;
                    const lineTotal = unitPrice * item.quantity;
                    return (
                      <div key={item.id} className="invoice-table invoice-table-row">
                        <div className="invoice-product-cell">
                          <strong>{item.name}</strong>
                          <small>{item.category}</small>
                        </div>
                        <span>{formatMoney(unitPrice)}</span>
                        <div className="qty-box">
                          <button type="button" onClick={() => updateCartQuantity(item.id, -1)}>-</button>
                          <span>{item.quantity}</span>
                          <button type="button" onClick={() => updateCartQuantity(item.id, 1)}>+</button>
                        </div>
                        <strong>{formatMoney(lineTotal)}</strong>
                      </div>
                    );
                  })}
                </div>
              ) : null}
              <div className="mini-invoice">
                <p><strong>Boutique:</strong> Best Power</p>
                <p><strong>Personne:</strong> {customerName || "Client comptoir"}</p>
                <p><strong>Vendeur:</strong> {sellerSignature || user.fullName}</p>
                <p><strong>Paiement:</strong> {formatPaymentMethodLabel(paymentMethod)}</p>
                <p><strong>Devise:</strong> {currency === "CDF" ? "Franc congolais (FC)" : "Dollar americain (USD)"}</p>
                <p><strong>Taux:</strong> 1 USD = {exchangeRate} FC</p>
              </div>
              <div className="total-box big-total">
                <span>Total a payer</span>
                <strong>{formatMoney(cartTotal)}</strong>
              </div>
              <button type="button" className="secondary-button" onClick={clearCart}>Vider le panier</button>
              <button className="primary-button large-button" onClick={createSale}>Valider et imprimer la facture</button>
            </div>
          </section>
        ) : null}

        {active === "history" ? (
          <section className="card">
            <div className="section-head history-head">
              <div>
                <h3>Factures et ventes</h3>
                <p className="soft-text">Journee affichee: {workDayLabel}</p>
              </div>
              <div className="filters history-controls">
                <input
                  type="date"
                  value={filters.startDate || workDate}
                  onChange={(e) => setFilters({ startDate: e.target.value, endDate: e.target.value })}
                />
                <input
                  placeholder="Rechercher une facture ou un client"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                />
                <button className="secondary-button" type="button" onClick={startNewWorkDay} disabled={workDateSaving}>
                  {workDateSaving ? "Ouverture..." : "Nouvelle journee"}
                </button>
                <button className="primary-button" onClick={createDailyReport} disabled={reportLoading}>
                  {reportLoading ? "Creation du rapport..." : "Rapport fin de journee"}
                </button>
              </div>
            </div>
            <div className="history-table-card">
              <div className="history-table history-table-head">
                <span>Facture</span>
                <span>Client</span>
                <span>Paiement</span>
                <span>Total</span>
                <span>Action</span>
              </div>
              {filteredSales.map((sale) => (
                <div className="history-table history-table-row" key={sale.id}>
                  <div className="history-cell-stack">
                    <strong>{sale.invoiceNumber}</strong>
                    <small>{new Date(sale.createdAt).toLocaleString("fr-FR")}</small>
                  </div>
                  <div className="history-cell-stack">
                    <span>{sale.customerName || "Client comptoir"}</span>
                    <small>{sale.items.map((item) => `${item.name} x${item.quantity}`).join(", ")}</small>
                  </div>
                  <span className={sale.paymentMethod === "credit" ? "tag credit" : "tag ok"}>
                    {formatPaymentMethodLabel(sale.paymentMethod)}
                  </span>
                  <strong>{formatMoney(sale.total, sale.currency)}</strong>
                  <div className="history-actions">
                    {sale.invoiceUrl ? <button type="button" className="secondary-button" onClick={() => window.open(`http://localhost:4000${sale.invoiceUrl}`, "_blank")}>Imprimer</button> : <span className="soft-text">Indisponible</span>}
                    <button type="button" className="danger-button" onClick={() => removeSale(sale)}>Supprimer</button>
                  </div>
                </div>
              ))}
            </div>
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
