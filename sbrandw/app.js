/* ============================================================
   ســـBrandـــو — Storefront & Admin Dashboard Application
   Products: Supabase (public.products + photos bucket) — visible to all visitors.
   Admin: separate unlinked page /admin.html, password set on first use per device.
   Cart/favorites/settings/orders: local to the device (IndexedDB/localStorage).
   ============================================================ */

(function () {
  "use strict";

  const DB_NAME = "soBrandBoutiqueDB";
  const DB_VERSION = 1;
  const STORE_NAME = "state";
  const STATE_KEY = "soBrandAppState_v1";
  const SUPABASE_URL = "https://pnasikvjvrdktioctiwk.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuYXNpa3ZqdnJka3Rpb2N0aXdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1NDA1MzAsImV4cCI6MjExNDExNjUzMH0.r7zZzLfmKPJrhI6GOW94gNW923CnzLBh3fVVwnI9-64";
  const IS_ADMIN_PAGE = /\/admin(\.html)?\/?$/.test(window.location.pathname);
  const ADMIN_HASH_KEY = "sbrandw_admin_hash_v2";

  // Allow self-contained builds to inject base64 assets via window.SO_BRAND_ASSETS
  const ASSETS = window.SO_BRAND_ASSETS || {
    logo_emblem: "assets/logo_emblem.jpg",
    hero: "assets/hero.jpg",
    prod_burgundy: "assets/prod_burgundy.jpg",
    prod_blush: "assets/prod_blush.jpg",
    prod_cream: "assets/prod_cream.jpg",
    prod_mauve: "assets/prod_mauve.jpg",
  };

  const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free Size"];

  const GOVERNORATES = [
    { name: "القاهرة", zone: "cairo" },
    { name: "الجيزة", zone: "cairo" },
    { name: "الإسكندرية", zone: "other" },
    { name: "القليوبية", zone: "other" },
    { name: "الدقهلية", zone: "other" },
    { name: "الشرقية", zone: "other" },
    { name: "الغربية", zone: "other" },
    { name: "المنوفية", zone: "other" },
    { name: "البحيرة", zone: "other" },
    { name: "كفر الشيخ", zone: "other" },
    { name: "دمياط", zone: "other" },
    { name: "بورسعيد", zone: "other" },
    { name: "الإسماعيلية", zone: "other" },
    { name: "السويس", zone: "other" },
    { name: "الفيوم", zone: "other" },
    { name: "بني سويف", zone: "other" },
    { name: "المنيا", zone: "other" },
    { name: "أسيوط", zone: "other" },
    { name: "سوهاج", zone: "other" },
    { name: "قنا", zone: "other" },
    { name: "الأقصر", zone: "other" },
    { name: "أسوان", zone: "other" },
    { name: "مطروح", zone: "other" },
    { name: "البحر الأحمر", zone: "other" },
    { name: "الوادي الجديد", zone: "other" },
    { name: "شمال سيناء", zone: "other" },
    { name: "جنوب سيناء", zone: "other" },
  ];

  const DEFAULT_STATE = () => ({
    settings: {
      brandNameArPrefix: "ســـ",
      brandNameLatin: "Brand",
      brandNameArSuffix: "ـــو",
      tagline: "Fashion Wear",
      announcement: "شحن لجميع محافظات مصر • اختيارات متنوعة لإطلالة أجمل • اطلبي دلوقتي بكل سهولة",
      heroEyebrow: "Fashion Wear • ســـBrandـــو",
      heroTitle: "هنا الأناقة ليها حكاية مختلفة",
      heroDesc:
        "اختاري أناقتك مع ســـBrandـــو — قطع مميزة، تفاصيل أنيقة، واختيارات تناسب ذوقك وتكون إضافة جميلة لدولابك.",
      storyTitle: "أهلاً بيكم في عالم ســـBrandـــو",
      storyP1:
        "اختيارات متنوعة من الملابس، وموديلات تناسب أذواق مختلفة، وكل قطعة بنختارها علشان تكون إضافة جميلة لدولابك.",
      storyP2: "هدفنا نوفرلك اختيارات تحبيها وتستمتعي بيها، وتكون أناقتك مختلفة في كل إطلالة.",
      footerDesc: "ســـBrandـــو.. أناقتك تبدأ من هنا. قطع مميزة، تفاصيل أنيقة، وشحن لجميع محافظات مصر.",
      logoUrl: ASSETS.logo_emblem,
      heroUrl: ASSETS.hero,
      facebookUrl: "https://www.facebook.com/share/1FiaEd72SZ/",
      tiktokUrl: "https://www.tiktok.com/@somayaelready",
      whatsappGroupUrl: "https://chat.whatsapp.com/Doka3XkLGiOBfuq5z0FFLM?s=cl&p=a&iam=2",
      whatsappPhone: "201152664206",
      shippingCairo: 55,
      shippingOther: 80,
      freeShippingThreshold: 2000,
    },
    categories: ["فساتين", "طقوم وخروج", "بليزرات وجاكيتات", "عبايات وكارديجان"],
    products: [],
    orders: [],
    favorites: [],
    cart: [],
  });

  // ==================== IndexedDB Persistence ====================
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadPersistedState() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      try {
        const raw = localStorage.getItem(STATE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (__) {
        return null;
      }
    }
  }

  async function savePersistedState(data) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(data, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify(data));
      } catch (__) {
        showToast("مساحة التخزين ممتلئة — جربي ضغط الصور أو حذف قطع قديمة", "error");
      }
    }
  }

  // ==================== App State ====================
  let state = DEFAULT_STATE();
  let viewMode = "store"; // 'store' | 'admin'
  let adminAuthed = false;
  let adminTab = "overview"; // 'overview' | 'products' | 'orders' | 'categories' | 'settings'
  let activeCategory = "الكل";
  let searchQuery = "";
  let sortBy = "newest";
  let showOnlyFavorites = false;
  let adminProductFilter = "الكل";
  let adminProductSearch = "";
  let editingProductId = null;
  let modalProductDraft = {
    image: "",
    images: [],
    sizes: ["S", "M", "L", "XL"],
    colors: [{ name: "عنابي", hex: "#5C1D24" }],
  };
  let activeDetail = {
    productId: null,
    size: "",
    color: "",
    qty: 1,
    imageIndex: 0,
  };

  // ==================== Utility Helpers ====================
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, fallback = "#") {
    const val = String(url || "").trim();
    if (!val) return fallback;
    if (/^(https?:\/\/|data:image\/|assets\/|#)/i.test(val)) return val;
    return fallback;
  }

  function formatPrice(num) {
    const n = Number(num) || 0;
    return `${n.toLocaleString("en-US")} ج.م`;
  }

  function formatDate(ts) {
    try {
      return new Intl.DateTimeFormat("ar-EG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(ts));
    } catch (_) {
      return "";
    }
  }

  function calcDiscount(price, oldPrice) {
    const p = Number(price);
    const old = Number(oldPrice);
    if (!old || old <= p || p <= 0) return 0;
    return Math.round(((old - p) / old) * 100);
  }

  function getShippingCost(govName) {
    const sub = getCartSubtotal();
    const freeThreshold = Number(state.settings.freeShippingThreshold) || 0;
    if (freeThreshold > 0 && sub >= freeThreshold) return 0;
    const gov = GOVERNORATES.find((g) => g.name === govName);
    if (gov && gov.zone === "cairo") return Number(state.settings.shippingCairo) || 0;
    return Number(state.settings.shippingOther) || 0;
  }

  function getCartSubtotal() {
    return state.cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  }

  function getCartCount() {
    return state.cart.reduce((sum, item) => sum + Number(item.qty), 0);
  }

  function sanitizePhoneForWA(phone) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("01") && digits.length === 11) {
      digits = "2" + digits;
    }
    return digits;
  }

  function buildWhatsAppOrderLink(message) {
    const phone = sanitizePhoneForWA(state.settings.whatsappPhone);
    const encoded = encodeURIComponent(message);
    if (phone) {
      return `https://wa.me/${phone}?text=${encoded}`;
    }
    return `https://wa.me/201152664206?text=${encoded}`;
  }

  function statusMeta(status) {
    if (status === "low") return { label: "كمية محدودة", cls: "status-low" };
    if (status === "out") return { label: "نفذت الكمية", cls: "status-out" };
    return { label: "متوفر", cls: "status-available" };
  }

  function orderStatusMeta(status) {
    const map = {
      new: { label: "جديد", cls: "status-low" },
      preparing: { label: "جاري التجهيز", cls: "status-low" },
      shipped: { label: "تم الشحن", cls: "status-available" },
      done: { label: "مكتمل", cls: "status-available" },
      cancelled: { label: "ملغي", cls: "status-out" },
    };
    return map[status] || map.new;
  }

  function brandWordmarkHtml() {
    const s = state.settings;
    return `${escapeHtml(s.brandNameArPrefix)}<span class="latin">${escapeHtml(
      s.brandNameLatin
    )}</span>${escapeHtml(s.brandNameArSuffix)}`;
  }

  function showToast(msg, type = "info") {
    const wrap = document.getElementById("toastContainer");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 2900);
  }

  async function persist() {
    const { products, ...localOnly } = state; // products live in Supabase
    await savePersistedState(localOnly);
    queueSettingsPush();
  }

  // ==================== Supabase (products) ====================
  const SESSION_KEY = "sbrandw_admin_session";
  let session = null;
  let adminOrders = [];
  let adminVisits = []; // تواريخ زيارات المتجر (صفوف __visit__ في orders، مخفية من الطلبات)
  if (IS_ADMIN_PAGE) {
    try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (_) {}
  }
  function setSession(data) {
    session = data ? { access: data.access_token, refresh: data.refresh_token, exp: Date.now() + data.expires_in * 1000 } : null;
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }
  function authRequest(grant, body) {
    return fetch(SUPABASE_URL + "/auth/v1/token?grant_type=" + grant, {
      method: "POST", headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  }
  let refreshing = null;
  function ensureSession() {
    if (!session || session.exp > Date.now() + 60000) return Promise.resolve();
    refreshing = refreshing || authRequest("refresh_token", { refresh_token: session.refresh })
      .then(async (r) => {
        if (r.ok) setSession(await r.json());
        else if (r.status < 500 && r.status !== 429) { setSession(null); adminAuthed = false; renderApp(); openAdminAccess(); }
      })
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  async function loadOrders() {
    const rows = await sbFetch("/rest/v1/orders?select=*&order=created_at.desc");
    adminVisits = (rows || []).filter((o) => o.name === "__visit__").map((o) => o.created_at);
    adminOrders = (rows || []).filter((o) => o.name !== "__visit__").map((o) => {
      const [gov, ...rest] = String(o.address).split(" - ");
      return { rowId: o.id, id: "#" + o.id, customerName: o.name, phone: o.phone, governorate: gov, address: rest.join(" - "),
        items: o.items, total: o.total, status: o.done ? "done" : "new", createdAt: o.created_at };
    });
  }
  // عدّاد زوار بسيط: زيارة واحدة لكل جلسة، من غير أي بيانات شخصية.
  // بتتسجل كصف __visit__ في orders (الإدخال المجهول مسموح هناك، والقراءة للأدمن بس)
  // وبتتفلتر من كل شاشات الطلبات. لو اتعمل جدول visits مخصوص بعدين، انقل التسجيل له.
  let visitRecorded = false;
  async function recordVisit() {
    if (IS_ADMIN_PAGE || visitRecorded) return;
    try { if (sessionStorage.getItem("sbrandw_visit_counted")) return; } catch (_) {}
    visitRecorded = true;
    try {
      const r = await fetch(SUPABASE_URL + "/rest/v1/orders", {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: "__visit__", phone: "00000000", address: "زيارة - المتجر", items: "زيارة", total: 0, done: false }),
      });
      if (r.ok) { try { sessionStorage.setItem("sbrandw_visit_counted", "1"); } catch (_) {} }
    } catch (_) {}
  }
  function sbHeaders(extra) {
    return { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + (session ? session.access : SUPABASE_ANON_KEY), ...(extra || {}) };
  }
  async function sbFetch(path, opts) {
    await ensureSession();
    const r = await fetch(SUPABASE_URL + path, { cache: "no-store", ...(opts || {}), headers: sbHeaders((opts || {}).headers) });
    if (!r.ok) throw new Error("Supabase " + r.status);
    const txt = await r.text();
    return txt ? JSON.parse(txt) : null;
  }
  const splitList = (v) =>
    Array.isArray(v) ? v : String(v || "").split(/[،,]/).map((x) => x.trim()).filter(Boolean);
  function rowImages(row) {
    let a = [];
    if (Array.isArray(row.images)) a = row.images;
    else if (typeof row.images === "string" && row.images.trim()) {
      try { const j = JSON.parse(row.images); a = Array.isArray(j) ? j : [row.images]; }
      catch (_) { a = row.images.split(",").map((x) => x.trim()).filter(Boolean); }
    }
    a = [...new Set(a.filter(Boolean))];
    if (row.image_url && !a.includes(row.image_url)) a.unshift(row.image_url);
    return a;
  }
  const COLOR_HEX = { "أسود": "#1c1c1c", "اسود": "#1c1c1c", "أبيض": "#ffffff", "ابيض": "#ffffff", "أوف وايت": "#f5f0e6", "بيج": "#d9c3a0", "كريمي": "#f1e6cf", "بني": "#6f4a32", "كافيه": "#8a6a4f", "جملي": "#b98a55", "رمادي": "#8c8c8c", "رصاصي": "#6e6e73", "أحمر": "#c0262c", "احمر": "#c0262c", "نبيتي": "#6d1a2a", "عنابي": "#5c1d24", "بينك": "#e88fac", "وردي": "#e88fac", "روز": "#c98f96", "موف": "#9b7a9e", "بنفسجي": "#6b3fa0", "لبني": "#9ecbe8", "أزرق": "#2456a6", "ازرق": "#2456a6", "كحلي": "#1d2a4d", "أخضر": "#2f6f4e", "اخضر": "#2f6f4e", "زيتي": "#5d6532", "منت": "#a8d8c0", "أصفر": "#e8c531", "اصفر": "#e8c531", "مستردة": "#c99a2e", "برتقالي": "#e0762c" };
  function parseColor(entry) {
    const [name, hex] = String(entry).split("|");
    return { name: name.trim(), hex: /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : COLOR_HEX[name.trim()] || "#cfc4c1" };
  }
  function rowToProduct(row) {
    const colors = splitList(row.colors);
    return {
      id: row.id,
      name: row.name || "منتج",
      category: row.category || "أخرى",
      price: Number(row.price) || 0,
      oldPrice: row.old_price ? Number(row.old_price) : null,
      badge: row.badge || "",
      status: row.sold_out ? "out" : row.low_stock ? "low" : "available",
      featured: Boolean(row.featured),
      sizes: splitList(row.sizes).length ? splitList(row.sizes) : ["Free Size"],
      colors: colors.length ? colors.map(parseColor) : [{ name: "الافتراضي", hex: "#5C1D24" }],
      image: rowImages(row)[0] || ASSETS.prod_burgundy,
      images: rowImages(row),
      description: row.description || "",
      createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    };
  }
  function productToRow(p) {
    return {
      name: p.name,
      category: p.category,
      price: Number(p.price) || 0,
      old_price: p.oldPrice ? Number(p.oldPrice) : null,
      description: p.description || "",
      sizes: (p.sizes || []).join(", "),
      colors: (p.colors || []).map((c) => c.name + "|" + c.hex).join(", "),
      image_url: (p.images && p.images[0]) || p.image || null,
      images: p.images && p.images.length ? [...new Set(p.images.filter(Boolean))] : p.image ? [p.image] : [],
      available: true,
      sold_out: p.status === "out",
      low_stock: p.status === "low",
      badge: p.badge || "",
      featured: Boolean(p.featured),
    };
  }
  const SETTINGS_ROW_NAME = "__site_settings__";
  let settingsRowId = null;
  let lastSettingsJson = "";
  function applyRemoteSettings(row) {
    if (!row || !row.description) return;
    if (row.description === lastSettingsJson) return;
    try {
      const data = JSON.parse(row.description);
      if (data.settings) state.settings = { ...DEFAULT_STATE().settings, ...data.settings };
      if (Array.isArray(data.categories) && data.categories.length) state.categories = data.categories;
      lastSettingsJson = row.description;
    } catch (_) {}
  }
  async function pushSettingsToSupabase() {
    const payload = JSON.stringify({ settings: state.settings, categories: state.categories, updatedAt: Date.now() });
    if (payload === lastSettingsJson) return;
    const row = { name: SETTINGS_ROW_NAME, category: "__system__", price: 0, description: payload, available: false, sold_out: true, sizes: "", colors: "", images: [], image_url: null };
    let rows;
    if (settingsRowId) {
      rows = await sbFetch("/rest/v1/products?id=eq." + encodeURIComponent(settingsRowId), { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(row) });
    } else {
      rows = await sbFetch("/rest/v1/products", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(row) });
    }
    if (rows && rows[0]) { settingsRowId = rows[0].id; lastSettingsJson = payload; }
  }
  let pushTimer = null;
  function queueSettingsPush() {
    if (!IS_ADMIN_PAGE || !adminAuthed) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushSettingsToSupabase().catch(() => {}); }, 600);
  }
  async function loadProductsFromSupabase() {
    const rows = await sbFetch("/rest/v1/products?select=*&order=created_at.desc");
    const settingsRow = (rows || []).find((r) => r.name === SETTINGS_ROW_NAME);
    if (settingsRow) { settingsRowId = settingsRow.id; applyRemoteSettings(settingsRow); }
    state.products = (rows || []).filter((r) => r.available !== false && r.name !== SETTINGS_ROW_NAME).map(rowToProduct);
    for (const p of state.products) {
      if (p.category && !state.categories.includes(p.category)) state.categories.push(p.category);
    }
    return state.products;
  }
  async function uploadImageToSupabase(dataUrl) {
    const blob = await (await fetch(dataUrl)).blob();
    await ensureSession();
    const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
    const name = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())) + "." + ext;
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(SUPABASE_URL + "/storage/v1/object/photos/" + name, {
          method: "POST",
          headers: sbHeaders({ "Content-Type": blob.type || "image/jpeg" }),
          body: blob,
        });
        if (!r.ok) throw new Error("رفع الصورة فشل (" + r.status + ")");
        return SUPABASE_URL + "/storage/v1/object/public/photos/" + name;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("رفع الصورة فشل");
  }
  async function saveProductToSupabase(payload, existing) {
    let imgs = Array.isArray(payload.images) ? payload.images.filter(Boolean) : [];
    if (!imgs.length && payload.image) imgs = [payload.image];
    const uploaded = [];
    for (const im of imgs) {
      uploaded.push(im.startsWith("data:") ? await uploadImageToSupabase(im) : im);
    }
    payload.images = [...new Set(uploaded)];
    payload.image = payload.images[0] || payload.image || "";
    const row = productToRow(payload);
    let rows;
    if (existing) {
      rows = await sbFetch("/rest/v1/products?id=eq." + encodeURIComponent(existing.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify(row),
      });
      if (!rows || !rows.length) throw new Error("التعديل ما اتحفظش");
    } else {
      rows = await sbFetch("/rest/v1/products", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify(row),
      });
      if (!rows || !rows.length) throw new Error("المنتج ما اتحفظش");
    }
    const saved = rowToProduct(rows[0]);
    return saved;
  }
  async function patchProductInSupabase(p) {
    const rows = await sbFetch("/rest/v1/products?id=eq." + encodeURIComponent(p.id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({
        price: Number(p.price) || 0,
        old_price: p.oldPrice ? Number(p.oldPrice) : null,
        sold_out: p.status === "out",
        low_stock: p.status === "low",
        available: true,
      }),
    });
    if (!rows || !rows.length) throw new Error("التحديث ما اتحفظش");
  }
  async function deleteProductFromSupabase(id) {
    try {
      const rows = await sbFetch("/rest/v1/products?id=eq." + encodeURIComponent(id), {
        method: "DELETE",
        headers: { Prefer: "return=representation" },
      });
      if (rows && rows.length) return;
    } catch (_) { /* fall through to soft delete */ }
    const rows = await sbFetch("/rest/v1/products?id=eq." + encodeURIComponent(id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ available: false, sold_out: true }),
    });
    if (!rows || !rows.length) throw new Error("الحذف ما تمش");
  }
  async function hashPassword(value) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }

  // Compress uploaded images cleanly via Canvas
  function compressImageFile(file, maxDim, quality = 0.95) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        // صور المنتجات تترفع زي ما هي من غير أي ضغط
        if (!maxDim && /^image\/(jpeg|png|webp)$/.test(file.type) && file.size <= 5242880) return resolve(e.target.result);
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (maxDim && (width > maxDim || height > maxDim)) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => reject(new Error("صيغة الصورة غير مدعومة"));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error("تعذّر قراءة الصورة"));
      reader.readAsDataURL(file);
    });
  }

  // ==================== SVG Icons ====================
  const ICONS = {
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/></svg>`,
    heartFill: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/></svg>`,
    bag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
    close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
    sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
    truck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7z"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/></svg>`,
    sparkles: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="M19 3v3M20.5 4.5h-3M5 17v3M6.5 18.5h-3"/></svg>`,
    refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
    whatsapp: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.46 15.04L2 22l5.12-1.52A9.9 9.9 0 1 0 12.04 2Zm5.78 14.08c-.24.68-1.4 1.3-1.94 1.38-.5.08-1.12.11-1.82-.11a16.5 16.5 0 0 1-1.66-.61c-2.92-1.26-4.82-4.2-4.96-4.4-.15-.2-1.18-1.58-1.18-3.01s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36h.57c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.15.31-.29.48-.15.17-.31.38-.44.51-.15.14-.3.3-.13.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.14.27.1 1.7.8 1.99.95.29.15.48.22.55.34.07.12.07.7-.17 1.38Z"/></svg>`,
    facebook: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-8.2h2.75l.4-3.2H13.5V7.55c0-.93.26-1.56 1.59-1.56h1.7V3.13A22.7 22.7 0 0 0 14.3 3c-2.46 0-4.14 1.5-4.14 4.25v2.35H7.4v3.2h2.76V21h3.34Z"/></svg>`,
    tiktok: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.3 0 .59.04.86.12V9.4a6.33 6.33 0 0 0-.86-.06A6.34 6.34 0 0 0 3.14 15.7a6.34 6.34 0 0 0 10.82 4.48 6.27 6.27 0 0 0 1.86-4.48V8.78a8.26 8.26 0 0 0 4.84 1.55V6.9a4.8 4.8 0 0 1-1.07-.21Z"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
    upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    box: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>`,
    orders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M9 15h6M9 11h2"/></svg>`,
    tag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
    store: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1-5h16l1 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    bow: `<svg width="26" height="16" viewBox="0 0 32 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 9C12 4 6 2 4 6c-1.5 3 2.5 5 12 3Z"/><path d="M16 9c4-5 10-7 12-3 1.5 3-2.5 5-12 3Z"/><path d="M16 9l-5 8M16 9l5 8"/><circle cx="16" cy="9" r="1.8" fill="currentColor"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  };

  // ==================== Storefront Rendering ====================
  function renderApp() {
    const storeRoot = document.getElementById("storeView");
    const adminRoot = document.getElementById("adminView");

    if (IS_ADMIN_PAGE && !adminAuthed) {
      storeRoot.hidden = true;
      adminRoot.hidden = true;
      return;
    }
    if (viewMode === "admin" && adminAuthed) {
      storeRoot.hidden = true;
      adminRoot.hidden = false;
      renderAdminView();
    } else {
      adminRoot.hidden = true;
      storeRoot.hidden = false;
      renderStoreView();
    }
  }

  function getFilteredProducts() {
    let list = [...state.products];

    if (showOnlyFavorites) {
      list = list.filter((p) => state.favorites.includes(p.id));
    } else if (activeCategory === "الأكثر مبيعاً") {
      list = list.filter((p) => p.featured || p.badge === "الأكثر مبيعاً");
    } else if (activeCategory === "عروض خاصة") {
      list = list.filter((p) => p.oldPrice && Number(p.oldPrice) > Number(p.price));
    } else if (activeCategory !== "الكل") {
      list = list.filter((p) => p.category === activeCategory);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
      );
    }

    if (sortBy === "price-asc") {
      list.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortBy === "discount") {
      list.sort((a, b) => calcDiscount(b.price, b.oldPrice) - calcDiscount(a.price, a.oldPrice));
    } else {
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    return list;
  }

  function renderStoreView() {
    const s = state.settings;
    const favCount = state.favorites.length;
    const cartCount = getCartCount();
    const waGeneralLink = buildWhatsAppOrderLink(
      `أهلاً ${s.brandNameArPrefix}${s.brandNameLatin}${s.brandNameArSuffix}، عايزة أستفسر عن الموديلات والأسعار المتاحة`
    );

    const storeRoot = document.getElementById("storeView");
    storeRoot.innerHTML = `
      <div class="announcement-bar">${escapeHtml(s.announcement)}</div>

      <header class="site-header" id="siteHeader">
        <div class="container header-inner">
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <button class="icon-btn mobile-menu-btn" id="openMobileMenu" aria-label="القائمة">
              ${ICONS.menu}
            </button>
            <a href="#top" class="brand-link">
              <img src="${escapeHtml(safeUrl(s.logoUrl, ASSETS.logo_emblem))}" alt="شعار البراند" class="brand-avatar" />
              <div class="brand-text">
                <span class="brand-name">${brandWordmarkHtml()}</span>
                <span class="brand-sub">${escapeHtml(s.tagline)}</span>
              </div>
            </a>
          </div>

          <nav class="main-nav" aria-label="التنقل الرئيسي">
            <a href="#top" class="nav-link active">الرئيسية</a>
            <a href="#collection" class="nav-link">المجموعة</a>
            <a href="#story" class="nav-link">عن البراند</a>
            <a href="#contact" class="nav-link">تواصلي معانا</a>
          </nav>

          <div class="header-actions">
            <button class="icon-btn" id="toggleSearchBtn" aria-label="بحث">
              ${ICONS.search}
            </button>
            <button class="icon-btn" id="toggleFavFilterBtn" aria-label="المفضلة" title="المفضلة">
              ${showOnlyFavorites ? ICONS.heartFill : ICONS.heart}
              ${favCount ? `<span class="count-badge">${favCount}</span>` : ""}
            </button>
            <button class="icon-btn" id="openCartBtn" aria-label="سلة الطلبات" title="سلة الطلبات">
              ${ICONS.bag}
              ${cartCount ? `<span class="count-badge">${cartCount}</span>` : ""}
            </button>
          </div>
        </div>

        <div class="header-search-bar" id="headerSearchBar" ${searchQuery ? "" : "hidden"}>
          <div class="container header-search-inner">
            <div class="search-input-wrap">
              ${ICONS.search}
              <input type="search" id="storeSearchInput" placeholder="ابحثي عن فستان، طقم، بليزر..." value="${escapeHtml(searchQuery)}" />
            </div>
            <button class="btn btn-soft btn-sm" id="clearSearchBtn">إلغاء</button>
          </div>
        </div>
      </header>

      <main id="top">
        <!-- Hero Banner -->
        <section class="hero">
          <img src="${escapeHtml(safeUrl(s.heroUrl, ASSETS.hero))}" alt="مجموعة ملابس ســـBrandـــو" class="hero-bg" />
          <div class="hero-overlay"></div>
          <div class="container hero-content">
            <div class="hero-copy">
              <div class="hero-eyebrow">${escapeHtml(s.heroEyebrow)}</div>
              <h1 class="hero-title">${escapeHtml(s.heroTitle)}</h1>
              <p class="hero-desc">${escapeHtml(s.heroDesc)}</p>
              <div class="hero-actions">
                <a href="#collection" class="btn btn-primary">تصفحي المجموعة</a>
                <a href="${escapeHtml(waGeneralLink)}" target="_blank" rel="noopener" class="btn btn-outline">
                  ${ICONS.whatsapp}
                  <span>اطلبي عبر واتساب</span>
                </a>
              </div>
              <div class="hero-meta">
                <span>${ICONS.truck} شحن لجميع محافظات مصر</span>
                <span>${ICONS.sparkles} خامات وتقفيل مميز</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Trust Strip -->
        <section class="trust-strip" aria-label="مميزات المتجر">
          <div class="container trust-grid">
            <div class="trust-item">
              <div class="trust-icon">${ICONS.truck}</div>
              <div>
                <p class="trust-title">شحن لكل مصر</p>
                <p class="trust-desc">توصيل سريع لجميع المحافظات</p>
              </div>
            </div>
            <div class="trust-item">
              <div class="trust-icon">${ICONS.sparkles}</div>
              <div>
                <p class="trust-title">قطع مختارة بعناية</p>
                <p class="trust-desc">تفاصيل أنيقة تناسب ذوقك</p>
              </div>
            </div>
            <div class="trust-item">
              <div class="trust-icon">${ICONS.refresh}</div>
              <div>
                <p class="trust-title">استبدال مرن</p>
                <p class="trust-desc">تبديل المقاس بكل سهولة</p>
              </div>
            </div>
            <div class="trust-item">
              <div class="trust-icon">${ICONS.whatsapp}</div>
              <div>
                <p class="trust-title">طلب وتواصل مباشر</p>
                <p class="trust-desc">رد سريع على واتساب وفيسبوك</p>
              </div>
            </div>
          </div>
        </section>

        <!-- Catalog Section -->
        <section class="section" id="collection">
          <div class="container">
            <div class="section-header">
              <span class="section-kicker">مجموعتنا المختارة</span>
              <h2 class="section-title">اختيارات متنوعة لإطلالة أجمل</h2>
              <p class="section-subtitle">تصفحي أحدث الموديلات والأسعار، واضغطي على أي قطعة لمعرفة التفاصيل والمقاسات المتاحة</p>
              <div class="bow-divider">${ICONS.bow}</div>
            </div>

            <div class="catalog-toolbar">
              <div class="category-pills" id="categoryPills"></div>
              <div class="sort-wrap">
                <label for="sortSelect">ترتيب:</label>
                <select id="sortSelect" class="select-control">
                  <option value="newest" ${sortBy === "newest" ? "selected" : ""}>الأحدث</option>
                  <option value="price-asc" ${sortBy === "price-asc" ? "selected" : ""}>الأقل سعراً</option>
                  <option value="price-desc" ${sortBy === "price-desc" ? "selected" : ""}>الأعلى سعراً</option>
                  <option value="discount" ${sortBy === "discount" ? "selected" : ""}>أعلى خصم</option>
                </select>
              </div>
            </div>

            <div class="catalog-status" id="catalogStatus"></div>
            <div class="products-grid" id="productsGrid"></div>
          </div>
        </section>

        <!-- Brand Story Section -->
        <section class="story-section" id="story">
          <div class="container story-grid">
            <div class="story-visual">
              <div class="story-emblem-frame">
                <img src="${escapeHtml(safeUrl(s.logoUrl, ASSETS.logo_emblem))}" alt="شعار ${escapeHtml(s.brandNameLatin)}" />
              </div>
            </div>
            <div class="story-copy">
              <span class="section-kicker">حكاية البراند</span>
              <h2>${escapeHtml(s.storyTitle)}</h2>
              <p>${escapeHtml(s.storyP1)}</p>
              <p>${escapeHtml(s.storyP2)}</p>
              <div class="story-highlights">
                <div class="story-highlight">${ICONS.sparkles} قطع مميزة بتفاصيل أنيقة</div>
                <div class="story-highlight">${ICONS.truck} شحن لجميع محافظات مصر</div>
                <div class="story-highlight">${ICONS.bag} اختيارات تناسب كل الأذواق</div>
                <div class="story-highlight">${ICONS.whatsapp} متابعة ودعم للطلب خطوة بخطوة</div>
              </div>
              <div class="social-row">
                <a href="${escapeHtml(safeUrl(s.facebookUrl))}" target="_blank" rel="noopener" class="social-pill">
                  ${ICONS.facebook}<span>فيسبوك</span>
                </a>
                <a href="${escapeHtml(safeUrl(s.tiktokUrl))}" target="_blank" rel="noopener" class="social-pill">
                  ${ICONS.tiktok}<span>تيك توك</span>
                </a>
                <a href="${escapeHtml(safeUrl(s.whatsappGroupUrl))}" target="_blank" rel="noopener" class="social-pill">
                  ${ICONS.whatsapp}<span>جروب الواتساب</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer class="site-footer" id="contact">
        <div class="container">
          <div class="footer-grid">
            <div>
              <div class="footer-brand">
                <img src="${escapeHtml(safeUrl(s.logoUrl, ASSETS.logo_emblem))}" alt="شعار البراند" />
                <div>
                  <div class="brand-name">${brandWordmarkHtml()}</div>
                  <div class="brand-sub">${escapeHtml(s.tagline)}</div>
                </div>
              </div>
              <p class="footer-desc">${escapeHtml(s.footerDesc)}</p>
            </div>
            <div>
              <h3 class="footer-title">روابط سريعة</h3>
              <ul class="footer-links">
                <li><a href="#top">الرئيسية</a></li>
                <li><a href="#collection">المجموعة والأسعار</a></li>
                <li><a href="#story">عن البراند</a></li>
                </ul>
            </div>
            <div>
              <h3 class="footer-title">تابعينا واطلبي من هنا</h3>
              <ul class="footer-links">
                <li><a href="${escapeHtml(safeUrl(s.facebookUrl))}" target="_blank" rel="noopener">${ICONS.facebook} صفحتنا على فيسبوك</a></li>
                <li><a href="${escapeHtml(safeUrl(s.tiktokUrl))}" target="_blank" rel="noopener">${ICONS.tiktok} حسابنا على تيك توك</a></li>
                <li><a href="${escapeHtml(safeUrl(s.whatsappGroupUrl))}" target="_blank" rel="noopener">${ICONS.whatsapp} جروب الواتساب</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© ${new Date().getFullYear()} ${brandWordmarkHtml()} — جميع الحقوق محفوظة</span>
            <span>شحن لجميع محافظات مصر</span>
          </div>
        </div>
      </footer>

      <a href="${escapeHtml(waGeneralLink)}" target="_blank" rel="noopener" class="floating-wa" aria-label="تواصلي عبر واتساب" title="تواصلي عبر واتساب">
        ${ICONS.whatsapp}
      </a>
    `;

    renderCategoryPills();
    renderProductsGrid();
    bindStoreEvents();
  }

  function renderCategoryPills() {
    const pillsWrap = document.getElementById("categoryPills");
    if (!pillsWrap) return;
    const catsWithProducts = state.categories.filter((c) => state.products.some((p) => p.category === c));
    const pills = ["الكل", ...catsWithProducts, "الأكثر مبيعاً", "عروض خاصة"];
    pillsWrap.innerHTML = pills
      .map(
        (cat) => `
        <button class="pill-btn ${!showOnlyFavorites && activeCategory === cat ? "active" : ""}" data-cat="${escapeHtml(cat)}">
          ${escapeHtml(cat)}
        </button>`
      )
      .join("");

    pillsWrap.querySelectorAll(".pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        showOnlyFavorites = false;
        activeCategory = btn.dataset.cat;
        renderCategoryPills();
        renderProductsGrid();
        const favBtn = document.getElementById("toggleFavFilterBtn");
        if (favBtn) favBtn.innerHTML = `${ICONS.heart}${state.favorites.length ? `<span class="count-badge">${state.favorites.length}</span>` : ""}`;
      });
    });
  }

  function renderProductsGrid() {
    const grid = document.getElementById("productsGrid");
    const status = document.getElementById("catalogStatus");
    if (!grid || !status) return;

    const list = getFilteredProducts();
    const label = showOnlyFavorites
      ? `القطع المفضلة (${list.length})`
      : activeCategory === "الكل"
      ? `عرض ${list.length} قطعة`
      : `${activeCategory} — ${list.length} قطعة`;

    status.innerHTML = `
      <span>${escapeHtml(label)}${searchQuery ? ` لنتائج "${escapeHtml(searchQuery)}"` : ""}</span>
      ${
        showOnlyFavorites || activeCategory !== "الكل" || searchQuery
          ? `<button class="btn btn-soft btn-sm" id="resetFiltersBtn">عرض الكل</button>`
          : ""
      }
    `;
    const resetBtn = document.getElementById("resetFiltersBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        showOnlyFavorites = false;
        activeCategory = "الكل";
        searchQuery = "";
        renderStoreView();
      });
    }

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state">
          ${ICONS.bag}
          <h3>${showOnlyFavorites ? "قائمة المفضلة فاضية حالياً" : "مفيش قطع مطابقة للبحث"}</h3>
          <p>${
            showOnlyFavorites
              ? "اضغطي على علامة القلب على أي قطعة تعجبك علشان تتحفظ هنا."
              : "جربي تختاري قسم تاني أو امسحي كلمة البحث."
          }</p>
          <button class="btn btn-primary btn-sm" id="emptyResetBtn">عرض كل القطع</button>
        </div>
      `;
      const btn = document.getElementById("emptyResetBtn");
      if (btn) {
        btn.addEventListener("click", () => {
          showOnlyFavorites = false;
          activeCategory = "الكل";
          searchQuery = "";
          renderStoreView();
        });
      }
      return;
    }

    grid.innerHTML = list
      .map((p) => {
        const isFav = state.favorites.includes(p.id);
        const discount = calcDiscount(p.price, p.oldPrice);
        const isOut = p.status === "out";
        const badges = [];
        if (isOut) badges.push(`<span class="badge badge-out">نفذت الكمية</span>`);
        else if (discount > 0) badges.push(`<span class="badge badge-sale">خصم ${discount}%</span>`);
        if (!isOut && p.badge) {
          const bCls = p.badge === "جديد" ? "badge-new" : p.badge === "كمية محدودة" ? "badge-low" : "badge-best";
          badges.push(`<span class="badge ${bCls}">${escapeHtml(p.badge)}</span>`);
        }

        const dots = (p.colors || [])
          .slice(0, 4)
          .map((c) => `<span class="color-dot" style="background:${escapeHtml(c.hex)}" title="${escapeHtml(c.name)}"></span>`)
          .join("");
        const sizesTxt = (p.sizes || []).slice(0, 4).join(" · ");

        return `
          <article class="product-card" data-id="${escapeHtml(p.id)}">
            <div class="product-media ${isOut ? "out-of-stock" : ""}" data-open-detail="${escapeHtml(p.id)}">
              <img src="${escapeHtml(safeUrl(p.image, ASSETS.prod_burgundy))}" alt="${escapeHtml(p.name)}" loading="lazy" />
              <div class="product-badges">${badges.join("")}</div>
              ${p.images && p.images.length > 1 ? `<span class="photo-count">${p.images.length} صور</span>` : ""}
              <button class="fav-btn ${isFav ? "active" : ""}" data-fav="${escapeHtml(p.id)}" aria-label="أضيفي للمفضلة">
                ${isFav ? ICONS.heartFill : ICONS.heart}
              </button>
              ${
                !isOut
                  ? `<div class="quick-add-bar">
                      <button class="quick-add-btn" data-quick-add="${escapeHtml(p.id)}">أضيفي للسلة بسرعة</button>
                    </div>`
                  : ""
              }
            </div>
            <div class="product-body">
              <span class="product-cat">${escapeHtml(p.category)}</span>
              <h3 class="product-title" data-open-detail="${escapeHtml(p.id)}">${escapeHtml(p.name)}</h3>
              <div class="product-price-row">
                <span class="price-current">${formatPrice(p.price)}</span>
                ${
                  p.oldPrice && Number(p.oldPrice) > Number(p.price)
                    ? `<span class="price-old">${formatPrice(p.oldPrice)}</span>`
                    : ""
                }
              </div>
              <div class="product-meta-row">
                <div class="color-dots">${dots}</div>
                <span class="sizes-hint">${escapeHtml(sizesTxt)}</span>
              </div>
              <button class="btn btn-soft btn-sm card-order-btn" data-open-detail="${escapeHtml(p.id)}">
                ${isOut ? "عرض التفاصيل" : "اختاري المقاس واطلبي"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-open-detail]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-fav]") || e.target.closest("[data-quick-add]")) return;
        openProductDetail(el.dataset.openDetail);
      });
    });

    grid.querySelectorAll("[data-fav]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await toggleFavorite(btn.dataset.fav);
      });
    });

    grid.querySelectorAll("[data-quick-add]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const prod = state.products.find((x) => x.id === btn.dataset.quickAdd);
        if (!prod || prod.status === "out") return;
        const size = (prod.sizes && prod.sizes[0]) || "Free Size";
        const color = (prod.colors && prod.colors[0] && prod.colors[0].name) || "اللون الافتراضي";
        await addToCart(prod, size, color, 1);
      });
    });
  }

  function bindStoreEvents() {
    const header = document.getElementById("siteHeader");
    window.onscroll = () => {
      if (header) header.classList.toggle("scrolled", window.scrollY > 12);
    };

    const sortSelect = document.getElementById("sortSelect");
    if (sortSelect) {
      sortSelect.addEventListener("change", (e) => {
        sortBy = e.target.value;
        renderProductsGrid();
      });
    }

    const toggleSearchBtn = document.getElementById("toggleSearchBtn");
    const searchBar = document.getElementById("headerSearchBar");
    const searchInput = document.getElementById("storeSearchInput");
    if (toggleSearchBtn && searchBar) {
      toggleSearchBtn.addEventListener("click", () => {
        searchBar.hidden = !searchBar.hidden;
        if (!searchBar.hidden && searchInput) searchInput.focus();
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        renderProductsGrid();
      });
    }
    const clearSearchBtn = document.getElementById("clearSearchBtn");
    if (clearSearchBtn && searchBar) {
      clearSearchBtn.addEventListener("click", () => {
        searchQuery = "";
        if (searchInput) searchInput.value = "";
        searchBar.hidden = true;
        renderProductsGrid();
      });
    }

    const favFilterBtn = document.getElementById("toggleFavFilterBtn");
    if (favFilterBtn) {
      favFilterBtn.addEventListener("click", () => {
        showOnlyFavorites = !showOnlyFavorites;
        renderStoreView();
        document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" });
      });
    }

    document.getElementById("openCartBtn")?.addEventListener("click", openCartDrawer);
    document.getElementById("openMobileMenu")?.addEventListener("click", openMobileNav);
  }

  function openMobileNav() {
    const s = state.settings;
    const host = document.getElementById("modalHost");
    host.innerHTML = `
      <div class="mobile-nav" id="mobileNavLayer">
        <div class="mobile-nav-backdrop" id="closeMobileNavBg"></div>
        <div class="mobile-nav-panel">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="brand-name">${brandWordmarkHtml()}</span>
            <button class="icon-btn" id="closeMobileNavBtn" aria-label="إغلاق">${ICONS.close}</button>
          </div>
          <div class="mobile-nav-links">
            <a href="#top" data-mnav>الرئيسية</a>
            <a href="#collection" data-mnav>المجموعة والأسعار</a>
            <a href="#story" data-mnav>عن البراند</a>
            <a href="#contact" data-mnav>تواصلي معانا</a>
          </div>
          <div style="margin-top:auto;display:flex;gap:0.5rem;">
            <a href="${escapeHtml(safeUrl(s.facebookUrl))}" target="_blank" rel="noopener" class="social-pill" style="flex:1;justify-content:center;">${ICONS.facebook}</a>
            <a href="${escapeHtml(safeUrl(s.tiktokUrl))}" target="_blank" rel="noopener" class="social-pill" style="flex:1;justify-content:center;">${ICONS.tiktok}</a>
            <a href="${escapeHtml(safeUrl(s.whatsappGroupUrl))}" target="_blank" rel="noopener" class="social-pill" style="flex:1;justify-content:center;">${ICONS.whatsapp}</a>
          </div>
        </div>
      </div>
    `;
    const close = () => (host.innerHTML = "");
    document.getElementById("closeMobileNavBg").addEventListener("click", close);
    document.getElementById("closeMobileNavBtn").addEventListener("click", close);
    host.querySelectorAll("[data-mnav]").forEach((a) => a.addEventListener("click", close));
  }

  async function toggleFavorite(id) {
    const idx = state.favorites.indexOf(id);
    if (idx === -1) {
      state.favorites.push(id);
      showToast("اتحفظت في المفضلة", "success");
    } else {
      state.favorites.splice(idx, 1);
      showToast("اتشالت من المفضلة");
    }
    await persist();
    renderStoreView();
  }

  async function addToCart(product, size, color, qty = 1) {
    const existing = state.cart.find(
      (i) => i.productId === product.id && i.size === size && i.color === color
    );
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({
        productId: product.id,
        name: product.name,
        price: Number(product.price),
        image: product.image,
        size,
        color,
        qty,
      });
    }
    await persist();
    renderStoreView();
    showToast(`اتضاف "${product.name}" للسلة`, "success");
  }

  // ==================== Product Detail Modal ====================
  function openProductDetail(productId) {
    const p = state.products.find((x) => x.id === productId);
    if (!p) return;
    activeDetail = {
      productId: p.id,
      size: (p.sizes && p.sizes[0]) || "Free Size",
      color: (p.colors && p.colors[0] && p.colors[0].name) || "اللون الافتراضي",
      qty: 1,
      imageIndex: 0,
    };
    renderDetailModal(p);
  }

  function renderDetailModal(p) {
    const host = document.getElementById("modalHost");
    const isOut = p.status === "out";
    const discount = calcDiscount(p.price, p.oldPrice);
    const st = statusMeta(p.status);
    const gallery = (p.images && p.images.length ? p.images : [p.image]).filter(Boolean);
    if (activeDetail.imageIndex >= gallery.length) activeDetail.imageIndex = 0;
    if (activeDetail.imageIndex < 0) activeDetail.imageIndex = gallery.length - 1;
    const galleryIdx = activeDetail.imageIndex;
    const waMsg = `أهلاً ${state.settings.brandNameArPrefix}${state.settings.brandNameLatin}${state.settings.brandNameArSuffix}، عايزة أطلب القطعة دي:\n• ${p.name}\n• المقاس: ${activeDetail.size}\n• اللون: ${activeDetail.color}\n• الكمية: ${activeDetail.qty}\n• السعر: ${formatPrice(p.price)}`;

    host.innerHTML = `
      <div class="modal-backdrop" id="detailBackdrop">
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(p.name)}">
          <button class="modal-close" id="closeModalBtn" aria-label="إغلاق">${ICONS.close}</button>
          <div class="detail-grid">
            <div class="detail-gallery">
              <div class="detail-media">
                <img id="detailGalleryImg" src="${escapeHtml(safeUrl(gallery[galleryIdx], ASSETS.prod_burgundy))}" alt="${escapeHtml(p.name)} — صورة ${galleryIdx + 1}" />
                ${
                  gallery.length > 1
                    ? `<button type="button" class="gallery-arrow gallery-prev" data-gallery-step="-1" aria-label="الصورة السابقة">›</button>
                       <button type="button" class="gallery-arrow gallery-next" data-gallery-step="1" aria-label="الصورة التالية">‹</button>
                       <span class="gallery-counter" dir="ltr">${galleryIdx + 1} / ${gallery.length}</span>`
                    : ""
                }
              </div>
              ${
                gallery.length > 1
                  ? `<div class="gallery-thumbs">
                      ${gallery
                        .map(
                          (im, i) =>
                            `<button type="button" class="gallery-thumb ${i === galleryIdx ? "active" : ""}" data-gallery-idx="${i}" aria-label="عرض الصورة ${i + 1}"><img src="${escapeHtml(safeUrl(im, ASSETS.prod_burgundy))}" alt="" loading="lazy" /></button>`
                        )
                        .join("")}
                    </div>
                    <div class="gallery-dots">
                      ${gallery.map((_, i) => `<span class="gallery-dot ${i === galleryIdx ? "active" : ""}"></span>`).join("")}
                    </div>`
                  : ""
              }
            </div>
            <div class="detail-info">
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <span class="product-cat">${escapeHtml(p.category)}</span>
                <span class="status-pill ${st.cls}">${st.label}</span>
                ${discount > 0 ? `<span class="badge badge-sale">خصم ${discount}%</span>` : ""}
              </div>
              <h2 class="detail-title">${escapeHtml(p.name)}</h2>
              <div class="detail-price">
                <span class="price-current">${formatPrice(p.price)}</span>
                ${p.oldPrice && Number(p.oldPrice) > Number(p.price) ? `<span class="price-old">${formatPrice(p.oldPrice)}</span>` : ""}
              </div>
              <p class="detail-desc">${escapeHtml(p.description || "قطعة مميزة بتفاصيل أنيقة تناسب ذوقك.")}</p>

              ${
                p.sizes && p.sizes.length
                  ? `<div>
                      <span class="option-label">اختاري المقاس:</span>
                      <div class="size-chips">
                        ${p.sizes
                          .map(
                            (sz) =>
                              `<button class="size-chip ${activeDetail.size === sz ? "selected" : ""}" data-sz="${escapeHtml(sz)}">${escapeHtml(sz)}</button>`
                          )
                          .join("")}
                      </div>
                    </div>`
                  : ""
              }

              ${
                p.colors && p.colors.length
                  ? `<div>
                      <span class="option-label">اختاري اللون:</span>
                      <div class="color-chips">
                        ${p.colors
                          .map(
                            (c) =>
                              `<button class="color-chip ${activeDetail.color === c.name ? "selected" : ""}" data-cl="${escapeHtml(c.name)}">
                                <span class="color-dot" style="background:${escapeHtml(c.hex)}"></span>
                                <span>${escapeHtml(c.name)}</span>
                              </button>`
                          )
                          .join("")}
                      </div>
                    </div>`
                  : ""
              }

              <div>
                <span class="option-label">الكمية:</span>
                <div class="qty-control">
                  <button type="button" id="qtyMinus">-</button>
                  <span id="qtyDisplay">${activeDetail.qty}</span>
                  <button type="button" id="qtyPlus">+</button>
                </div>
              </div>

              <div class="detail-actions">
                <button class="btn btn-primary btn-block" id="detailAddBtn" ${isOut ? "disabled style='opacity:0.5;cursor:not-allowed;'" : ""}>
                  ${ICONS.bag}
                  <span>${isOut ? "نفذت الكمية حالياً" : `أضيفي للسلة — ${formatPrice(p.price * activeDetail.qty)}`}</span>
                </button>
                <a href="${escapeHtml(buildWhatsAppOrderLink(waMsg))}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-block">
                  ${ICONS.whatsapp}
                  <span>اطلبي القطعة دي على واتساب</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const close = () => (host.innerHTML = "");
    document.getElementById("closeModalBtn").addEventListener("click", close);
    document.getElementById("detailBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "detailBackdrop") close();
    });
    host.querySelectorAll("[data-gallery-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDetail.imageIndex = (galleryIdx + Number(btn.dataset.galleryStep) + gallery.length) % gallery.length;
        renderDetailModal(p);
      });
    });
    host.querySelectorAll("[data-gallery-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDetail.imageIndex = Number(btn.dataset.galleryIdx);
        renderDetailModal(p);
      });
    });

    host.querySelectorAll("[data-sz]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDetail.size = btn.dataset.sz;
        renderDetailModal(p);
      });
    });
    host.querySelectorAll("[data-cl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDetail.color = btn.dataset.cl;
        renderDetailModal(p);
      });
    });
    document.getElementById("qtyMinus").addEventListener("click", () => {
      if (activeDetail.qty > 1) {
        activeDetail.qty--;
        renderDetailModal(p);
      }
    });
    document.getElementById("qtyPlus").addEventListener("click", () => {
      activeDetail.qty++;
      renderDetailModal(p);
    });
    document.getElementById("detailAddBtn").addEventListener("click", async () => {
      if (isOut) return;
      await addToCart(p, activeDetail.size, activeDetail.color, activeDetail.qty);
      close();
      openCartDrawer();
    });
  }

  // ==================== Cart Drawer & Checkout ====================
  function openCartDrawer(step = "cart") {
    const host = document.getElementById("modalHost");
    const subtotal = getCartSubtotal();

    if (step === "checkout") {
      const defaultGov = "القاهرة";
      const shipping = getShippingCost(defaultGov);
      const total = subtotal + shipping;

      host.innerHTML = `
        <div class="drawer-backdrop" id="cartBackdrop">
          <div class="drawer-panel">
            <div class="drawer-header">
              <h3>إتمام الطلب</h3>
              <button class="icon-btn" id="closeCartBtn" aria-label="إغلاق">${ICONS.close}</button>
            </div>
            <form id="checkoutForm" class="drawer-body">
              <div class="form-group">
                <label>الاسم بالكامل *</label>
                <input required name="customerName" class="form-control" placeholder="اكتبي اسمك الثنائي أو الثلاثي" />
              </div>
              <div class="form-group">
                <label>رقم الموبايل / الواتساب *</label>
                <input required name="phone" type="tel" class="form-control" placeholder="010XXXXXXXX" dir="ltr" style="text-align:right;" />
              </div>
              <div class="form-group">
                <label>المحافظة *</label>
                <select name="governorate" id="checkoutGov" class="form-control">
                  ${GOVERNORATES.map((g) => `<option value="${escapeHtml(g.name)}">${escapeHtml(g.name)}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label>العنوان بالتفصيل *</label>
                <textarea required name="address" class="form-control" placeholder="المنطقة، الشارع، رقم العمارة والشقة..."></textarea>
              </div>
              <div class="form-group">
                <label>ملاحظات إضافية (اختياري)</label>
                <input name="notes" class="form-control" placeholder="معاد التسليم المفضل مثلاً" />
              </div>
              <div class="info-note" id="checkoutPriceNote">
                إجمالي المنتجات: <strong>${formatPrice(subtotal)}</strong><br/>
                مصاريف الشحن (${defaultGov}): <strong>${shipping === 0 ? "مجاني!" : formatPrice(shipping)}</strong><br/>
                الإجمالي المطلوب عند الاستلام: <strong>${formatPrice(total)}</strong>
              </div>
              <div style="display:flex;gap:0.5rem;">
                <button type="button" class="btn btn-soft" id="backToCartBtn">رجوع للسلة</button>
                <button type="submit" class="btn btn-primary" style="flex:1;">تأكيد الطلب</button>
              </div>
            </form>
          </div>
        </div>
      `;

      document.getElementById("closeCartBtn").addEventListener("click", () => (host.innerHTML = ""));
      document.getElementById("cartBackdrop").addEventListener("click", (e) => {
        if (e.target.id === "cartBackdrop") host.innerHTML = "";
      });
      document.getElementById("backToCartBtn").addEventListener("click", () => openCartDrawer("cart"));

      const govSelect = document.getElementById("checkoutGov");
      govSelect.addEventListener("change", () => {
        const g = govSelect.value;
        const sh = getShippingCost(g);
        document.getElementById("checkoutPriceNote").innerHTML = `
          إجمالي المنتجات: <strong>${formatPrice(subtotal)}</strong><br/>
          مصاريف الشحن (${escapeHtml(g)}): <strong>${sh === 0 ? "مجاني!" : formatPrice(sh)}</strong><br/>
          الإجمالي المطلوب عند الاستلام: <strong>${formatPrice(subtotal + sh)}</strong>
        `;
      });

      document.getElementById("checkoutForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const gov = String(fd.get("governorate") || "القاهرة");
        const sh = getShippingCost(gov);
        const orderNum = `SB-${String(Date.now()).slice(-6)}`;
        const order = {
          id: orderNum,
          customerName: String(fd.get("customerName")).trim(),
          phone: String(fd.get("phone")).trim(),
          governorate: gov,
          address: String(fd.get("address")).trim(),
          notes: String(fd.get("notes") || "").trim(),
          items: state.cart.map((i) => ({ ...i })),
          subtotal,
          shipping: sh,
          total: subtotal + sh,
          status: "new",
          createdAt: Date.now(),
        };

        const btn = e.target.querySelector("[type=submit]");
        if (btn.disabled) return;
        btn.disabled = true;
        let items = order.items.map((i) => `• ${i.name} (${i.color} - ${i.size}) × ${i.qty}`).join("\n");
        if (order.notes) items += "\nملاحظات: " + order.notes;
        try {
          await sbFetch("/rest/v1/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
            body: JSON.stringify({ name: order.customerName, phone: order.phone, address: `${gov} - ${order.address}`.slice(0, 300), items: items.slice(0, 2000), total: order.total }),
          });
        } catch (_) {
          btn.disabled = false;
          showToast("الطلب ما اتبعتش، راجعي الاسم والموبايل (8 أرقام على الأقل) والنت", "error");
          return;
        }
        state.orders.unshift(order);
        state.cart = [];
        await persist();
        renderStoreView();
        showOrderSuccessModal(order);
      });
      return;
    }

    host.innerHTML = `
      <div class="drawer-backdrop" id="cartBackdrop">
        <div class="drawer-panel">
          <div class="drawer-header">
            <h3>سلة الطلبات (${getCartCount()})</h3>
            <button class="icon-btn" id="closeCartBtn" aria-label="إغلاق">${ICONS.close}</button>
          </div>
          <div class="drawer-body" id="cartBody">
            ${state.orders.length ? `<details class="info-note" style="flex-shrink:0"><summary><strong>طلباتي (${state.orders.length})</strong></summary>${state.orders.map((o) => `<p>${escapeHtml(o.id)} • ${formatDate(o.createdAt)} • ${formatPrice(o.total)}<br>${(o.items || []).map((i) => `${escapeHtml(i.name)} × ${i.qty}`).join("، ")}</p>`).join("")}</details>` : ""}
            ${
              state.cart.length === 0
                ? `<div style="text-align:center;margin:auto;padding:2rem 1rem;color:var(--ink-muted);">
                    <div style="width:46px;height:46px;margin:0 auto 0.75rem;color:var(--rose);">${ICONS.bag}</div>
                    <p style="font-weight:700;color:var(--primary);margin:0 0 0.3rem;">سلتك فاضية حالياً</p>
                    <p style="font-size:0.86rem;margin:0 0 1rem;">اختاري القطع اللي تعجبك من المجموعة وابدئي طلبك.</p>
                    <button class="btn btn-primary btn-sm" id="shopNowBtn">تصفحي المجموعة</button>
                  </div>`
                : state.cart
                    .map(
                      (item, idx) => `
                  <div class="cart-item">
                    <img src="${escapeHtml(safeUrl(item.image, ASSETS.prod_burgundy))}" alt="${escapeHtml(item.name)}" />
                    <div class="cart-item-info">
                      <h4 class="cart-item-title">${escapeHtml(item.name)}</h4>
                      <div class="cart-item-meta">${escapeHtml(item.color)} • مقاس ${escapeHtml(item.size)}</div>
                      <div class="cart-item-bottom">
                        <div class="qty-control">
                          <button type="button" data-cminus="${idx}">-</button>
                          <span>${item.qty}</span>
                          <button type="button" data-cplus="${idx}">+</button>
                        </div>
                        <strong style="color:var(--primary);font-size:0.92rem;">${formatPrice(item.price * item.qty)}</strong>
                      </div>
                      <button type="button" class="cart-remove" data-crem="${idx}" style="margin-top:0.35rem;">حذف</button>
                    </div>
                  </div>`
                    )
                    .join("")
            }
          </div>
          ${
            state.cart.length > 0
              ? `<div class="drawer-footer">
                  <div class="summary-row"><span>إجمالي المنتجات</span><strong>${formatPrice(subtotal)}</strong></div>
                  <div class="summary-row"><span>الشحن</span><span>يُحسب عند اختيار المحافظة</span></div>
                  ${
                    Number(state.settings.freeShippingThreshold) > 0 &&
                    subtotal < Number(state.settings.freeShippingThreshold)
                      ? `<div class="info-note" style="margin-bottom:0.8rem;font-size:0.78rem;">
                          باقي ${formatPrice(Number(state.settings.freeShippingThreshold) - subtotal)} على الشحن المجاني!
                        </div>`
                      : Number(state.settings.freeShippingThreshold) > 0
                      ? `<div class="info-note" style="margin-bottom:0.8rem;font-size:0.78rem;background:var(--success-bg);color:var(--success);">
                          مبروك! طلبك مؤهل للشحن المجاني.
                        </div>`
                      : ""
                  }
                  <div class="summary-row total"><span>المجموع الفرعي</span><span>${formatPrice(subtotal)}</span></div>
                  <button class="btn btn-primary btn-block" id="goCheckoutBtn">متابعة لإتمام الطلب</button>
                </div>`
              : ""
          }
        </div>
      </div>
    `;

    const close = () => (host.innerHTML = "");
    document.getElementById("closeCartBtn").addEventListener("click", close);
    document.getElementById("cartBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "cartBackdrop") close();
    });
    document.getElementById("shopNowBtn")?.addEventListener("click", () => {
      close();
      document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" });
    });
    document.getElementById("goCheckoutBtn")?.addEventListener("click", () => openCartDrawer("checkout"));

    host.querySelectorAll("[data-cminus]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const i = Number(btn.dataset.cminus);
        if (state.cart[i].qty > 1) state.cart[i].qty--;
        else state.cart.splice(i, 1);
        await persist();
        renderStoreView();
        openCartDrawer("cart");
      });
    });
    host.querySelectorAll("[data-cplus]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const i = Number(btn.dataset.cplus);
        state.cart[i].qty++;
        await persist();
        renderStoreView();
        openCartDrawer("cart");
      });
    });
    host.querySelectorAll("[data-crem]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.cart.splice(Number(btn.dataset.crem), 1);
        await persist();
        renderStoreView();
        openCartDrawer("cart");
      });
    });
  }

  function showOrderSuccessModal(order) {
    const itemsText = order.items
      .map((i) => `• ${i.name} (${i.color} - ${i.size}) × ${i.qty} = ${formatPrice(i.price * i.qty)}`)
      .join("\n");
    const msg = `طلب جديد رقم ${order.id}\nالاسم: ${order.customerName}\nالموبايل: ${order.phone}\nالمحافظة: ${order.governorate}\nالعنوان: ${order.address}${order.notes ? `\nملاحظات: ${order.notes}` : ""}\n\nالمنتجات:\n${itemsText}\n\nالشحن: ${order.shipping === 0 ? "مجاني" : formatPrice(order.shipping)}\nالإجمالي: ${formatPrice(order.total)}`;

    const host = document.getElementById("modalHost");
    host.innerHTML = `
      <div class="modal-backdrop" id="successBg">
        <div class="modal-card modal-card-sm">
          <div class="modal-body" style="text-align:center;padding:2rem 1.5rem;">
            <div style="width:56px;height:56px;border-radius:50%;background:var(--success-bg);color:var(--success);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;">
              ${ICONS.check}
            </div>
            <h3 style="margin:0 0 0.4rem;color:var(--primary);font-size:1.28rem;">تم تسجيل طلبك بنجاح!</h3>
            <p style="margin:0 0 1rem;color:var(--ink-muted);font-size:0.9rem;">
              رقم الطلب: <strong style="color:var(--primary);">${escapeHtml(order.id)}</strong><br/>
              الإجمالي: <strong>${formatPrice(order.total)}</strong>
            </p>
            <div class="info-note" style="margin-bottom:1.15rem;text-align:right;">
              تم حفظ الطلب في لوحة التحكم. اضغطي بالأسفل لإرسال تفاصيل الطلب فوراً على واتساب أو انسخي الرسالة وأرسليها على فيسبوك.
            </div>
            <div style="display:flex;flex-direction:column;gap:0.6rem;">
              <a href="${escapeHtml(buildWhatsAppOrderLink(msg))}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-block">
                ${ICONS.whatsapp}<span>إرسال الطلب عبر واتساب</span>
              </a>
              <button class="btn btn-soft btn-block" id="copyOrderBtn">نسخ تفاصيل الطلب</button>
              <button class="btn btn-outline btn-block" id="doneOrderBtn">العودة للمتجر</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.getElementById("doneOrderBtn").addEventListener("click", () => (host.innerHTML = ""));
    document.getElementById("copyOrderBtn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(msg);
        showToast("تم نسخ تفاصيل الطلب", "success");
      } catch (_) {
        showToast("تعذّر النسخ التلقائي — يمكنك استخدام زر واتساب", "error");
      }
    });
  }

  // ==================== Admin Login & Dashboard ====================
  function openAdminAccess() {
    if (!IS_ADMIN_PAGE) return;
    const host = document.getElementById("modalHost");
    if (session) {
      adminAuthed = true;
      viewMode = "admin";
      host.innerHTML = "";
      renderApp();
      loadOrders().then(renderApp).catch(() => showToast("مش قادرين نحمّل الطلبات", "error"));
      return;
    }
    host.innerHTML = `
      <div class="modal-backdrop"><div class="modal-card modal-card-sm">
        <div class="modal-header"><h3>دخول لوحة التحكم</h3></div>
        <form class="modal-body" id="adminLoginForm">
          <div class="form-group"><label>الإيميل</label><input id="adminEmail" type="email" class="form-control" autocomplete="username" required /></div>
          <div class="form-group"><label>كلمة السر</label><input id="adminPinInput" type="password" class="form-control" autocomplete="current-password" required /></div>
          <p id="loginErr" style="color:var(--danger)" hidden></p>
          <button type="submit" class="btn btn-primary btn-block">دخول</button>
          <a href="/" class="btn btn-soft btn-block">رجوع للمتجر</a>
        </form>
      </div></div>`;
    const err = (msg) => {
      const el = document.getElementById("loginErr");
      el.textContent = msg;
      el.hidden = false;
    };
    document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const r = await authRequest("password", { email: document.getElementById("adminEmail").value.trim(), password: document.getElementById("adminPinInput").value });
        if (!r.ok) return err("الإيميل أو كلمة السر غلط");
        setSession(await r.json());
        if ((await sbFetch("/rest/v1/rpc/is_admin", { method: "POST" })) !== true) { setSession(null); return err("الحساب ده مش أدمن"); }
        openAdminAccess();
      } catch (_) { err("مشكلة في الاتصال، جربي تاني"); }
    });
  }

  function renderAdminView() {
    const adminRoot = document.getElementById("adminView");
    const newOrdersCount = adminOrders.filter((o) => o.status === "new").length;
    const tabs = [
      { id: "overview", label: "نظرة عامة", icon: ICONS.sliders, count: null },
      { id: "products", label: "المنتجات والأسعار", icon: ICONS.box, count: state.products.length },
      { id: "orders", label: "الطلبات", icon: ICONS.orders, count: newOrdersCount || null },
      { id: "categories", label: "الأقسام", icon: ICONS.tag, count: state.categories.length },
      { id: "settings", label: "الإعدادات والنسخ الاحتياطي", icon: ICONS.settings, count: null },
    ];

    adminRoot.innerHTML = `
      <div class="admin-mobile-tabs">
        ${tabs
          .map(
            (t) => `<button class="admin-nav-btn ${adminTab === t.id ? "active" : ""}" data-atab="${t.id}">
              ${t.icon}<span>${t.label}</span>
            </button>`
          )
          .join("")}
        <button class="admin-nav-btn" id="mobileExitAdminBtn">${ICONS.store}<span>المتجر</span></button>
      </div>

      <div class="admin-shell">
        <aside class="admin-sidebar">
          <div class="admin-brand">
            <img src="${escapeHtml(safeUrl(state.settings.logoUrl, ASSETS.logo_emblem))}" alt="شعار" />
            <div>
              <div class="admin-brand-title">${brandWordmarkHtml()}</div>
              <div class="admin-brand-sub">لوحة التحكم</div>
            </div>
          </div>
          <nav class="admin-nav">
            ${tabs
              .map(
                (t) => `<button class="admin-nav-btn ${adminTab === t.id ? "active" : ""}" data-atab="${t.id}">
                  ${t.icon}
                  <span>${t.label}</span>
                  ${t.count !== null ? `<span class="admin-nav-count">${t.count}</span>` : ""}
                </button>`
              )
              .join("")}
          </nav>
          <div class="admin-sidebar-foot">
            <button class="admin-nav-btn" id="exitToStoreBtn">${ICONS.store}<span>عرض المتجر</span></button>
            <button class="admin-nav-btn" id="logoutAdminBtn">${ICONS.lock}<span>تسجيل الخروج</span></button>
          </div>
        </aside>

        <main class="admin-main" id="adminMainContent"></main>
      </div>
    `;

    adminRoot.querySelectorAll("[data-atab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        adminTab = btn.dataset.atab;
        renderAdminView();
      });
    });

    const exitToStore = () => { window.location.href = "/"; };
    document.getElementById("exitToStoreBtn")?.addEventListener("click", exitToStore);
    document.getElementById("mobileExitAdminBtn")?.addEventListener("click", exitToStore);
    document.getElementById("logoutAdminBtn")?.addEventListener("click", () => {
      setSession(null);
      adminAuthed = false;
      viewMode = "store";
      renderApp();
      showToast("تم تسجيل الخروج");
      openAdminAccess();
    });

    const content = document.getElementById("adminMainContent");
    if (adminTab === "overview") renderAdminOverview(content);
    else if (adminTab === "products") renderAdminProducts(content);
    else if (adminTab === "orders") renderAdminOrders(content);
    else if (adminTab === "categories") renderAdminCategories(content);
    else if (adminTab === "settings") renderAdminSettings(content);
  }

  function salesDashboardHtml() {
    const day = (d) => new Date(d).setHours(0, 0, 0, 0);
    const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return day(d); };
    const sum = (list) => list.reduce((a, o) => a + (Number(o.total) || 0), 0);
    const since = (t) => adminOrders.filter((o) => new Date(o.createdAt).getTime() >= t);
    const card = (label, val) => `<div class="kpi-card"><div><div class="kpi-label">${label}</div><div class="kpi-val">${val}</div></div></div>`;
    const govs = {}, items = {};
    adminOrders.forEach((o) => {
      govs[o.governorate] = (govs[o.governorate] || 0) + 1;
      String(o.items).split("\n").forEach((line) => {
        const m = line.match(/^• (.+) \(.*\) × (\d+)$/);
        if (m) items[m[1]] = (items[m[1]] || 0) + Number(m[2]);
      });
    });
    const bars = (rows, unit) => {
      const max = Math.max(1, ...rows.map((r) => r[1]));
      return rows.map(([name, n]) => `<div class="cat-bar-row"><div class="cat-bar-head"><span>${escapeHtml(name)}</span><span>${n} ${unit}</span></div><div class="cat-bar-track"><div class="cat-bar-fill" style="width:${(n / max) * 100}%"></div></div></div>`).join("") || "<p>لسه مفيش بيانات</p>";
    };
    const top = (map) => Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const week = [6, 5, 4, 3, 2, 1, 0].map((n) => [
      new Date(daysAgo(n)).toLocaleDateString("ar-EG", { weekday: "long" }),
      adminOrders.filter((o) => day(o.createdAt) === daysAgo(n)).length,
    ]);
    const panel = (title, body) => `<div class="panel-card"><div class="panel-head"><h2>${title}</h2></div><div class="panel-body">${body}</div></div>`;
    return `
      <div class="kpi-grid">
        ${card("مبيعات النهارده", formatPrice(sum(since(daysAgo(0)))))}
        ${card("آخر 7 أيام", formatPrice(sum(since(daysAgo(6)))))}
        ${card("الشهر ده", formatPrice(sum(since(day(new Date(new Date().setDate(1)))))))}
        ${card("متوسط الطلب", formatPrice(adminOrders.length ? Math.round(sum(adminOrders) / adminOrders.length) : 0))}
      </div>
      ${panel("الطلبات في آخر 7 أيام", bars(week, "طلب"))}
      ${panel("أكتر القطع طلبًا", bars(top(items), "قطعة"))}
      ${panel("أكتر المحافظات طلبًا", bars(top(govs), "طلب"))}`;
  }

  function renderAdminOverview(container) {
    const totalProducts = state.products.length;
    const availProducts = state.products.filter((p) => p.status !== "out").length;
    const newOrders = adminOrders.filter((o) => o.status === "new").length;
    const totalOrders = adminOrders.length;

    const maxCatCount = Math.max(
      1,
      ...state.categories.map((c) => state.products.filter((p) => p.category === c).length)
    );

    container.innerHTML = `
      <div class="admin-topbar">
        <div>
          <h1>لوحة التحكم — نظرة عامة</h1>
          <p>أضيفي شغلك الجديد، عدّلي الأسعار، وتابعي الطلبات بسهولة من مكان واحد.</p>
        </div>
        <div style="display:flex;gap:0.55rem;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" id="ovAddProdBtn">${ICONS.plus}<span>إضافة قطعة جديدة</span></button>
          <button class="btn btn-outline btn-sm" id="ovExportBtn">تصدير نسخة احتياطية</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon">${ICONS.box}</div>
          <div><div class="kpi-label">إجمالي القطع</div><div class="kpi-val">${totalProducts}</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon">${ICONS.check}</div>
          <div><div class="kpi-label">متوفر للبيع</div><div class="kpi-val">${availProducts}</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon">${ICONS.orders}</div>
          <div><div class="kpi-label">إجمالي الطلبات</div><div class="kpi-val">${totalOrders}</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon">${ICONS.sparkles}</div>
          <div><div class="kpi-label">طلبات جديدة</div><div class="kpi-val">${newOrders}</div></div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div><div class="kpi-label">زوار النهارده</div><div class="kpi-val">${adminVisits.filter((d) => new Date(d).setHours(0,0,0,0) === new Date().setHours(0,0,0,0)).length}</div></div></div>
        <div class="kpi-card"><div><div class="kpi-label">زوار آخر 7 أيام</div><div class="kpi-val">${adminVisits.filter((d) => new Date(d).getTime() >= new Date().setHours(0,0,0,0) - 6 * 864e5).length}</div></div></div>
        <div class="kpi-card"><div><div class="kpi-label">إجمالي الزوار</div><div class="kpi-val">${adminVisits.length}</div></div></div>
      </div>

      ${salesDashboardHtml()}

      <div class="admin-overview-grid">
        <div class="panel-card">
          <div class="panel-head">
            <h2>أحدث الطلبات</h2>
            <button class="mini-btn" id="ovSeeOrdersBtn">كل الطلبات</button>
          </div>
          <div class="table-scroll">
            ${
              adminOrders.length === 0
                ? `<div style="padding:2rem;text-align:center;color:var(--ink-muted);">مفيش طلبات لسه</div>`
                : `<table class="data-table" style="min-width:480px;">
                    <thead><tr><th>رقم الطلب</th><th>العميلة</th><th>المحافظة</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
                    <tbody>
                      ${adminOrders
                        .slice(0, 5)
                        .map((o) => {
                          const st = orderStatusMeta(o.status);
                          return `<tr>
                            <td><strong>${escapeHtml(o.id)}</strong></td>
                            <td>${escapeHtml(o.customerName)}</td>
                            <td>${escapeHtml(o.governorate)}</td>
                            <td><strong>${formatPrice(o.total)}</strong></td>
                            <td><span class="status-pill ${st.cls}">${st.label}</span></td>
                          </tr>`;
                        })
                        .join("")}
                    </tbody>
                  </table>`
            }
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head"><h2>توزيع الأقسام</h2></div>
          <div class="panel-body">
            ${state.categories
              .map((cat) => {
                const count = state.products.filter((p) => p.category === cat).length;
                const pct = Math.round((count / maxCatCount) * 100);
                return `
                  <div class="cat-bar-row">
                    <div class="cat-bar-head"><span>${escapeHtml(cat)}</span><span>${count} قطعة</span></div>
                    <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;

    document.getElementById("ovAddProdBtn").addEventListener("click", () => openProductModal(null));
    document.getElementById("ovExportBtn").addEventListener("click", exportBackupJson);
    document.getElementById("ovSeeOrdersBtn").addEventListener("click", () => {
      adminTab = "orders";
      renderAdminView();
    });
  }

  function renderAdminProducts(container) {
    let list = [...state.products].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (adminProductFilter !== "الكل") {
      list = list.filter((p) => p.category === adminProductFilter);
    }
    const q = adminProductSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    }

    container.innerHTML = `
      <div class="admin-topbar">
        <div>
          <h1>إدارة المنتجات والأسعار</h1>
          <p>عدّلي السعر أو الحالة مباشرة من الجدول، أو ارفعي قطع جديدة بصورها من موبايلك أو جهازك.</p>
        </div>
        <button class="btn btn-primary btn-sm" id="addNewProdBtn">${ICONS.plus}<span>إضافة قطعة جديدة</span></button>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div style="display:flex;gap:0.65rem;flex-wrap:wrap;align-items:center;flex:1;">
            <input type="search" id="adminProdSearchInput" class="form-control" style="max-width:260px;" placeholder="ابحثي باسم القطعة..." value="${escapeHtml(adminProductSearch)}" />
            <select id="adminProdCatFilter" class="select-control">
              <option value="الكل">كل الأقسام</option>
              ${state.categories
                .map((c) => `<option value="${escapeHtml(c)}" ${adminProductFilter === c ? "selected" : ""}>${escapeHtml(c)}</option>`)
                .join("")}
            </select>
          </div>
          <span style="font-size:0.82rem;color:var(--ink-muted);font-weight:600;">${list.length} قطعة</span>
        </div>

        <div class="table-scroll">
          ${
            list.length === 0
              ? `<div style="padding:2.5rem;text-align:center;color:var(--ink-muted);">مفيش قطع في القسم ده حالياً.</div>`
              : `<table class="data-table">
                  <thead>
                    <tr>
                      <th>القطعة</th>
                      <th>القسم</th>
                      <th>السعر (ج.م)</th>
                      <th>قبل الخصم</th>
                      <th>الحالة</th>
                      <th>إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list
                      .map(
                        (p) => `
                      <tr>
                        <td>
                          <div class="table-product">
                            <img src="${escapeHtml(safeUrl(p.image, ASSETS.prod_burgundy))}" alt="${escapeHtml(p.name)}" />
                            <div>
                              <strong style="display:block;color:var(--ink);">${escapeHtml(p.name)}</strong>
                              <span style="font-size:0.74rem;color:var(--ink-muted);">${escapeHtml((p.sizes || []).join(" · "))}${p.images && p.images.length > 1 ? ` · ${p.images.length} صور` : ""}</span>
                            </div>
                          </div>
                        </td>
                        <td>${escapeHtml(p.category)}</td>
                        <td>
                          <input type="number" min="0" class="inline-price-input" value="${Number(p.price)}" data-inline-price="${escapeHtml(p.id)}" title="عدّلي السعر واضغطي Enter أو بره الخانة" />
                        </td>
                        <td>
                          <input type="number" min="0" class="inline-price-input" placeholder="—" value="${p.oldPrice ? Number(p.oldPrice) : ""}" data-inline-old="${escapeHtml(p.id)}" title="السعر قبل الخصم (اختياري)" />
                        </td>
                        <td>
                          <select class="select-control" style="padding:0.35rem 0.65rem;font-size:0.78rem;" data-inline-status="${escapeHtml(p.id)}">
                            <option value="available" ${p.status === "available" ? "selected" : ""}>متوفر</option>
                            <option value="low" ${p.status === "low" ? "selected" : ""}>كمية محدودة</option>
                            <option value="out" ${p.status === "out" ? "selected" : ""}>نفذت الكمية</option>
                          </select>
                        </td>
                        <td>
                          <div class="action-btns">
                            <button class="mini-btn" data-edit-prod="${escapeHtml(p.id)}">تعديل</button>
                            <button class="mini-btn" data-dup-prod="${escapeHtml(p.id)}">نسخ</button>
                            <button class="mini-btn danger" data-del-prod="${escapeHtml(p.id)}">حذف</button>
                          </div>
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </div>
    `;

    document.getElementById("addNewProdBtn").addEventListener("click", () => openProductModal(null));
    document.getElementById("adminProdSearchInput").addEventListener("input", (e) => {
      adminProductSearch = e.target.value;
      renderAdminProducts(container);
    });
    document.getElementById("adminProdCatFilter").addEventListener("change", (e) => {
      adminProductFilter = e.target.value;
      renderAdminProducts(container);
    });

    container.querySelectorAll("[data-inline-price]").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const p = state.products.find((x) => x.id === inp.dataset.inlinePrice);
        const val = Number(inp.value);
        if (p && val >= 0) {
          p.price = val;
          try {
            await patchProductInSupabase(p);
            showToast(`تم تحديث سعر "${p.name}"`, "success");
          } catch (_) {
            showToast("السعر ما اتحفظش، جرّبي تاني", "error");
            await loadProductsFromSupabase().catch(() => {});
            renderAdminView();
          }
        }
      });
    });

    container.querySelectorAll("[data-inline-old]").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const p = state.products.find((x) => x.id === inp.dataset.inlineOld);
        if (p) {
          const val = Number(inp.value);
          p.oldPrice = val > 0 ? val : null;
          try {
            await patchProductInSupabase(p);
            showToast(`تم تحديث سعر الخصم لـ "${p.name}"`, "success");
          } catch (_) {
            showToast("التحديث ما اتحفظش، جرّبي تاني", "error");
            await loadProductsFromSupabase().catch(() => {});
            renderAdminView();
          }
        }
      });
    });

    container.querySelectorAll("[data-inline-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const p = state.products.find((x) => x.id === sel.dataset.inlineStatus);
        if (p) {
          p.status = sel.value;
          try {
            await patchProductInSupabase(p);
            showToast("تم تحديث حالة التوفر", "success");
          } catch (_) {
            showToast("التحديث ما اتحفظش، جرّبي تاني", "error");
            await loadProductsFromSupabase().catch(() => {});
            renderAdminView();
          }
        }
      });
    });

    container.querySelectorAll("[data-edit-prod]").forEach((btn) => {
      btn.addEventListener("click", () => openProductModal(btn.dataset.editProd));
    });

    container.querySelectorAll("[data-dup-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const src = state.products.find((x) => x.id === btn.dataset.dupProd);
        if (!src) return;
        const copy = {
          ...src,
          name: `${src.name} (نسخة)`,
          colors: (src.colors || []).map((c) => ({ ...c })),
          sizes: [...(src.sizes || [])],
          images: [...(src.images && src.images.length ? src.images : src.image ? [src.image] : [])],
          createdAt: Date.now(),
        };
        try {
          const saved = await saveProductToSupabase(copy, null);
          state.products.unshift(saved);
          renderAdminView();
          showToast("تم نسخ القطعة — عدّلي بياناتها بسهولة", "success");
        } catch (_) {
          showToast("النسخ ما تمش، جرّبي تاني", "error");
        }
      });
    });

    container.querySelectorAll("[data-del-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.delProd;
        const p = state.products.find((x) => x.id === id);
        if (!p) return;
        if (confirm(`متأكدة إنك عايزة تحذفي "${p.name}"؟`)) {
          try {
            await deleteProductFromSupabase(id);
            state.products = state.products.filter((x) => x.id !== id);
            state.cart = state.cart.filter((i) => i.productId !== id);
            state.favorites = state.favorites.filter((fid) => fid !== id);
            await persist();
            renderAdminView();
            showToast("تم حذف القطعة");
          } catch (_) {
            showToast("الحذف ما تمش، جرّبي تاني", "error");
          }
        }
      });
    });
  }

  // Add / Edit Product Modal (with Drag & Drop Image Upload + Compression)
  function openProductModal(productId) {
    editingProductId = productId;
    const existing = productId ? state.products.find((p) => p.id === productId) : null;

    modalProductDraft = {
      image: existing ? existing.image : "",
      images: existing ? [...(existing.images && existing.images.length ? existing.images : existing.image ? [existing.image] : [])] : [],
      sizes: existing ? [...(existing.sizes || [])] : ["S", "M", "L", "XL"],
      colors: existing ? (existing.colors || []).map((c) => ({ ...c })) : [{ name: "عنابي", hex: "#5C1D24" }],
    };

    const host = document.getElementById("modalHost");
    host.innerHTML = `
      <div class="modal-backdrop" id="prodModalBg">
        <div class="modal-card modal-card-md">
          <div class="modal-header">
            <h3>${existing ? "تعديل بيانات القطعة" : "إضافة قطعة جديدة"}</h3>
            <button class="icon-btn" id="closeProdModalBtn" aria-label="إغلاق">${ICONS.close}</button>
          </div>
          <form class="modal-body" id="productForm">
            <div class="form-group full" style="margin-bottom:1.1rem;">
              <label>صور القطعة — كولكشن صور لنفس المنتج *</label>
              <div class="upload-zone" id="uploadZone">
                <input type="file" id="prodImageInput" accept="image/*" multiple />
                <div id="uploadZoneInner"></div>
              </div>
              <div style="display:flex;gap:0.5rem;margin-top:0.5rem;">
                <input type="url" id="prodImageUrlInput" class="form-control" placeholder="أو الصقي رابط صورة مباشر واضغطي إضافة (اختياري)..." value="" />
                <button type="button" class="btn btn-soft btn-sm" id="addImageUrlBtn" style="white-space:nowrap;">إضافة رابط</button>
              </div>
              <p style="margin:0.45rem 0 0;font-size:0.78rem;color:var(--ink-muted);">تقدري تختاري كذا صورة مرة واحدة. أول صورة هي الرئيسية اللي بتظهر في كارت المنتج، ورتّبي الصور بالأسهم أو احذفي أي صورة بـ ×.</p>
            </div>

            <div class="form-grid">
              <div class="form-group full">
                <label>اسم القطعة *</label>
                <input required name="name" class="form-control" placeholder="مثال: فستان ساتان عنابي" value="${existing ? escapeHtml(existing.name) : ""}" />
              </div>

              <div class="form-group">
                <label>القسم *</label>
                <select name="category" class="form-control">
                  ${state.categories
                    .map(
                      (c) =>
                        `<option value="${escapeHtml(c)}" ${existing && existing.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
                    )
                    .join("")}
                </select>
              </div>

              <div class="form-group">
                <label>حالة التوفر</label>
                <select name="status" class="form-control">
                  <option value="available" ${!existing || existing.status === "available" ? "selected" : ""}>متوفر</option>
                  <option value="low" ${existing && existing.status === "low" ? "selected" : ""}>كمية محدودة</option>
                  <option value="out" ${existing && existing.status === "out" ? "selected" : ""}>نفذت الكمية</option>
                </select>
              </div>

              <div class="form-group">
                <label>السعر الحالي (ج.م) *</label>
                <input required type="number" min="0" name="price" class="form-control" placeholder="950" value="${existing ? Number(existing.price) : ""}" />
              </div>

              <div class="form-group">
                <label>السعر قبل الخصم (اختياري)</label>
                <input type="number" min="0" name="oldPrice" class="form-control" placeholder="سيبيه فاضي لو مفيش خصم" value="${existing && existing.oldPrice ? Number(existing.oldPrice) : ""}" />
              </div>

              <div class="form-group">
                <label>شارة مميزة</label>
                <select name="badge" class="form-control">
                  <option value="" ${!existing || !existing.badge ? "selected" : ""}>بدون شارة</option>
                  <option value="جديد" ${existing && existing.badge === "جديد" ? "selected" : ""}>جديد</option>
                  <option value="الأكثر مبيعاً" ${existing && existing.badge === "الأكثر مبيعاً" ? "selected" : ""}>الأكثر مبيعاً</option>
                  <option value="عرض خاص" ${existing && existing.badge === "عرض خاص" ? "selected" : ""}>عرض خاص</option>
                  <option value="كمية محدودة" ${existing && existing.badge === "كمية محدودة" ? "selected" : ""}>كمية محدودة</option>
                </select>
              </div>

              <div class="form-group" style="justify-content:flex-end;">
                <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;padding:0.65rem 0;">
                  <input type="checkbox" name="featured" ${existing && existing.featured ? "checked" : ""} />
                  <span>تمييز القطعة في "الأكثر مبيعاً"</span>
                </label>
              </div>

              <div class="form-group full">
                <label>المقاسات المتاحة</label>
                <div class="chip-group" id="adminSizeChips"></div>
              </div>

              <div class="form-group full">
                <label>الألوان المتاحة</label>
                <div id="adminColorList" style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.5rem;"></div>
                <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
                  <input type="color" id="newColorHex" value="#D8A7B1" style="width:42px;height:36px;border:1px solid var(--border-strong);border-radius:6px;padding:2px;cursor:pointer;" />
                  <input type="text" id="newColorName" class="form-control" style="max-width:190px;" placeholder="اسم اللون (مثال: كشمير)" />
                  <button type="button" class="btn btn-soft btn-sm" id="addColorBtn">+ إضافة لون</button>
                </div>
              </div>

              <div class="form-group full">
                <label>وصف القطعة والتفاصيل</label>
                <textarea name="description" class="form-control" placeholder="الخامة، القصة، طول القطعة، أو أي تفاصيل تهم العميلة...">${existing ? escapeHtml(existing.description || "") : ""}</textarea>
              </div>
            </div>

            <div style="display:flex;gap:0.65rem;margin-top:1.35rem;justify-content:flex-end;">
              <button type="button" class="btn btn-soft" id="cancelProdModalBtn">إلغاء</button>
              <button type="submit" class="btn btn-primary">${existing ? "حفظ التعديلات" : "نشر القطعة في المتجر"}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => (host.innerHTML = "");
    document.getElementById("closeProdModalBtn").addEventListener("click", close);
    document.getElementById("cancelProdModalBtn").addEventListener("click", close);
    document.getElementById("prodModalBg").addEventListener("click", (e) => {
      if (e.target.id === "prodModalBg") close();
    });

    function renderUploadPreview() {
      const inner = document.getElementById("uploadZoneInner");
      const imgs = modalProductDraft.images || [];
      modalProductDraft.image = imgs[0] || "";
      if (imgs.length) {
        inner.innerHTML = `
          <div class="admin-gallery-grid">
            ${imgs
              .map(
                (im, i) => `
              <div class="admin-gallery-item">
                <img src="${escapeHtml(safeUrl(im))}" alt="صورة ${i + 1}" />
                ${i === 0 ? `<span class="admin-gallery-main">الرئيسية</span>` : ""}
                <button type="button" class="admin-gallery-del" data-img-action="del" data-img-idx="${i}" aria-label="حذف الصورة ${i + 1}">×</button>
                <div class="admin-gallery-move">
                  <button type="button" data-img-action="right" data-img-idx="${i}" ${i === 0 ? "disabled" : ""} aria-label="تقديم الصورة">›</button>
                  <button type="button" data-img-action="left" data-img-idx="${i}" ${i === imgs.length - 1 ? "disabled" : ""} aria-label="تأخير الصورة">‹</button>
                </div>
              </div>`
              )
              .join("")}
            <div class="admin-gallery-add">
              <div style="color:var(--rose-deep);width:28px;height:28px;margin:0 auto 0.35rem;">${ICONS.upload}</div>
              <span>إضافة صور تانية</span>
            </div>
          </div>
          <p style="margin:0.6rem 0 0;font-weight:700;color:var(--primary);font-size:0.85rem;">${imgs.length} ${imgs.length === 1 ? "صورة" : "صور"} للمنتج — اضغطي لإضافة المزيد</p>
        `;
        inner.querySelectorAll("[data-img-action]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const idx = Number(btn.dataset.imgIdx);
            const arr = modalProductDraft.images;
            if (btn.dataset.imgAction === "del") arr.splice(idx, 1);
            else if (btn.dataset.imgAction === "right" && idx > 0) [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
            else if (btn.dataset.imgAction === "left" && idx < arr.length - 1) [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
            renderUploadPreview();
          });
        });
      } else {
        inner.innerHTML = `
          <div style="color:var(--rose-deep);width:36px;height:36px;margin:0 auto 0.5rem;">${ICONS.upload}</div>
          <p style="margin:0;font-weight:700;color:var(--primary);font-size:0.9rem;">اضغطي هنا لرفع صور من جهازك أو اسحبيها — تقدري تختاري كذا صورة مرة واحدة</p>
          <p style="margin:0.2rem 0 0;font-size:0.78rem;color:var(--ink-muted);">يتم ضغط الصور تلقائياً علشان المتجر يفضل سريع</p>
        `;
      }
    }

    function renderSizeChips() {
      const wrap = document.getElementById("adminSizeChips");
      wrap.innerHTML = DEFAULT_SIZES.map(
        (sz) =>
          `<button type="button" class="toggle-chip ${modalProductDraft.sizes.includes(sz) ? "active" : ""}" data-asz="${sz}">${sz}</button>`
      ).join("");
      wrap.querySelectorAll("[data-asz]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sz = btn.dataset.asz;
          const idx = modalProductDraft.sizes.indexOf(sz);
          if (idx === -1) modalProductDraft.sizes.push(sz);
          else modalProductDraft.sizes.splice(idx, 1);
          renderSizeChips();
        });
      });
    }

    function renderColorList() {
      const wrap = document.getElementById("adminColorList");
      wrap.innerHTML = modalProductDraft.colors
        .map(
          (c, i) => `
          <span class="color-chip selected">
            <span class="color-dot" style="background:${escapeHtml(c.hex)}"></span>
            <span>${escapeHtml(c.name)}</span>
            <button type="button" data-rmcol="${i}" style="color:var(--danger);font-weight:800;margin-inline-start:2px;">×</button>
          </span>`
        )
        .join("");
      wrap.querySelectorAll("[data-rmcol]").forEach((b) => {
        b.addEventListener("click", () => {
          modalProductDraft.colors.splice(Number(b.dataset.rmcol), 1);
          renderColorList();
        });
      });
    }

    renderUploadPreview();
    renderSizeChips();
    renderColorList();

    const uploadZone = document.getElementById("uploadZone");
    const fileInput = document.getElementById("prodImageInput");
    async function addImageFiles(fileList) {
      const files = [...(fileList || [])].filter((f) => f && f.type && f.type.startsWith("image/"));
      if (!files.length) {
        showToast("اختاري صور بس", "error");
        return;
      }
      let added = 0;
      for (const file of files) {
        try {
          modalProductDraft.images.push(await compressImageFile(file));
          added++;
        } catch (err) {
          showToast(err.message || "خطأ في رفع صورة", "error");
        }
      }
      renderUploadPreview();
      if (added) showToast(added === 1 ? "تم تجهيز الصورة" : `تم تجهيز ${added} صور`, "success");
    }
    uploadZone.addEventListener("click", (e) => {
      if (e.target.closest("[data-img-action]")) return;
      fileInput.click();
    });
    uploadZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      uploadZone.classList.add("dragover");
    });
    uploadZone.addEventListener("dragleave", () => uploadZone.classList.remove("dragover"));
    uploadZone.addEventListener("drop", async (e) => {
      e.preventDefault();
      uploadZone.classList.remove("dragover");
      await addImageFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener("change", async (e) => {
      await addImageFiles(e.target.files);
      e.target.value = "";
    });

    document.getElementById("addImageUrlBtn").addEventListener("click", () => {
      const input = document.getElementById("prodImageUrlInput");
      const val = input.value.trim();
      if (!val) return;
      if (!/^https?:\/\//i.test(val)) {
        showToast("الرابط لازم يبدأ بـ http", "error");
        return;
      }
      modalProductDraft.images.push(val);
      input.value = "";
      renderUploadPreview();
      showToast("تمت إضافة الصورة", "success");
    });

    document.getElementById("addColorBtn").addEventListener("click", () => {
      const name = document.getElementById("newColorName").value.trim();
      const hex = document.getElementById("newColorHex").value;
      if (!name) return;
      modalProductDraft.colors.push({ name, hex });
      document.getElementById("newColorName").value = "";
      renderColorList();
    });

    document.getElementById("productForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const imagesFinal = modalProductDraft.images && modalProductDraft.images.length ? [...modalProductDraft.images] : [ASSETS.prod_burgundy];
      const imageFinal = imagesFinal[0];
      const oldPriceRaw = Number(fd.get("oldPrice"));

      const payload = {
        id: existing ? existing.id : "sb-" + Date.now(),
        name: String(fd.get("name")).trim(),
        category: String(fd.get("category")),
        status: String(fd.get("status")),
        price: Number(fd.get("price")) || 0,
        oldPrice: oldPriceRaw > 0 ? oldPriceRaw : null,
        badge: String(fd.get("badge") || ""),
        featured: Boolean(fd.get("featured")),
        sizes: modalProductDraft.sizes.length ? [...modalProductDraft.sizes] : ["Free Size"],
        colors: modalProductDraft.colors.length
          ? modalProductDraft.colors.map((c) => ({ ...c }))
          : [{ name: "الافتراضي", hex: "#5C1D24" }],
        image: imageFinal,
        images: imagesFinal,
        description: String(fd.get("description") || "").trim(),
        createdAt: existing ? existing.createdAt : Date.now(),
      };

      const submitBtn = e.target.querySelector('button[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "جاري الحفظ..."; }
      try {
        const saved = await saveProductToSupabase(payload, existing);
        if (existing) {
          const idx = state.products.findIndex((p) => p.id === existing.id);
          if (idx >= 0) state.products[idx] = saved;
          showToast("تم حفظ تعديلات القطعة", "success");
        } else {
          state.products.unshift(saved);
          showToast("تم نشر القطعة في المتجر بنجاح!", "success");
        }
        if (!state.categories.includes(saved.category)) state.categories.push(saved.category);
        close();
        adminTab = "products";
        renderAdminView();
      } catch (err) {
        showToast("الحفظ ما تمش — اتأكدي من النت وجرّبي تاني", "error");
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = existing ? "حفظ التعديلات" : "نشر القطعة في المتجر"; }
      }
    });
  }

  function renderAdminOrders(container) {
    container.innerHTML = `
      <div class="admin-topbar"><h1>الطلبات</h1></div>
      ${adminOrders.length ? adminOrders.map((o) => `
        <div class="panel-card"><div class="panel-body">
          <strong>${escapeHtml(o.id)} • ${escapeHtml(o.customerName)}</strong> <span class="status-pill ${orderStatusMeta(o.status).cls}">${orderStatusMeta(o.status).label}</span><br>
          <a href="tel:${escapeHtml(o.phone)}" dir="ltr">${escapeHtml(o.phone)}</a><br>
          ${escapeHtml(o.governorate)} - ${escapeHtml(o.address)}
          <p style="white-space:pre-line">${escapeHtml(o.items)}</p>
          <strong>${formatPrice(o.total)}</strong> • ${formatDate(o.createdAt)}<br>
          <button class="mini-btn" data-done="${o.rowId}">${o.status === "done" ? "رجّعه جديد" : "تم"}</button>
          <button class="mini-btn danger" data-remove="${o.rowId}">حذف</button>
        </div></div>`).join("") : "<p>مفيش طلبات لسه</p>"}`;
    container.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("متأكدة إنك عايزة تحذفي الطلب نهائياً؟")) return;
        try {
          const rows = await sbFetch("/rest/v1/orders?id=eq." + btn.dataset.remove, { method: "DELETE", headers: { Prefer: "return=representation" } });
          if (!rows || !rows.length) throw new Error();
          await loadOrders();
          renderAdminView();
          showToast("تم حذف الطلب");
        } catch (_) { showToast("الحذف ما تمش", "error"); }
      });
    });
    container.querySelectorAll("[data-done]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const o = adminOrders.find((x) => String(x.rowId) === btn.dataset.done);
        try {
          await sbFetch("/rest/v1/orders?id=eq." + o.rowId, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ done: o.status !== "done" }) });
          await loadOrders();
          renderAdminView();
        } catch (_) { showToast("التحديث ما تمش", "error"); }
      });
    });
  }

  function renderAdminCategories(container) {
    container.innerHTML = `
      <div class="admin-topbar">
        <div>
          <h1>إدارة الأقسام</h1>
          <p>أضيفي أقسام جديدة لتنظيم شغلك (مثل: شتوي، سواريه، كاجوال، طرح). القسم بيظهر للزوار لما يبقى فيه منتجات.</p>
        </div>
      </div>

      <div class="panel-card" style="max-width:640px;">
        <div class="panel-head"><h2>إضافة قسم جديد</h2></div>
        <div class="panel-body">
          <form id="addCatForm" style="display:flex;gap:0.65rem;flex-wrap:wrap;margin-bottom:1.25rem;">
            <input required id="newCatInput" class="form-control" style="flex:1;min-width:190px;" placeholder="اسم القسم الجديد..." />
            <button type="submit" class="btn btn-primary btn-sm">${ICONS.plus}<span>إضافة</span></button>
          </form>

          <div>
            ${state.categories
              .map((cat) => {
                const cnt = state.products.filter((p) => p.category === cat).length;
                return `
                  <div class="cat-list-item">
                    <div>
                      <strong>${escapeHtml(cat)}</strong>
                      <span style="font-size:0.78rem;color:var(--ink-muted);margin-inline-start:0.5rem;">(${cnt} قطعة)</span>
                    </div>
                    <button class="mini-btn danger" data-del-cat="${escapeHtml(cat)}">حذف</button>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;

    document.getElementById("addCatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = document.getElementById("newCatInput").value.trim();
      if (!val) return;
      if (state.categories.includes(val)) {
        showToast("القسم موجود بالفعل", "error");
        return;
      }
      state.categories.push(val);
      await persist();
      renderAdminView();
      showToast("تم إضافة القسم بنجاح", "success");
    });

    container.querySelectorAll("[data-del-cat]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const cat = btn.dataset.delCat;
        const used = state.products.filter((p) => p.category === cat).length;
        if (used > 0) {
          showToast(`القسم ده فيه ${used} قطعة — انقليهم الأول قبل الحذف`, "error");
          return;
        }
        state.categories = state.categories.filter((c) => c !== cat);
        await persist();
        renderAdminView();
        showToast("تم حذف القسم");
      });
    });
  }

  function renderAdminSettings(container) {
    const s = state.settings;
    container.innerHTML = `
      <div class="admin-topbar">
        <div>
          <h1>إعدادات المتجر والنسخ الاحتياطي</h1>
          <p>تحكمي في نصوص الواجهة، روابط السوشيال ميديا، رقم الواتساب، مصاريف الشحن، وكلمة المرور. ملحوظة: الإعدادات دي بتتحفظ على الجهاز ده، والمنتجات بس هي اللي بتظهر لكل الزوار.</p>
        </div>
      </div>

      <form id="settingsForm">
        <div class="panel-card">
          <div class="panel-head"><h2>هوية البراند والواجهة</h2></div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="form-group full" style="flex-direction:row;align-items:center;gap:1rem;flex-wrap:wrap;">
                <img src="${escapeHtml(safeUrl(s.logoUrl, ASSETS.logo_emblem))}" id="settingsLogoPreview" style="width:68px;height:68px;border-radius:50%;object-fit:cover;border:1.5px solid var(--gold);" />
                <div>
                  <label class="btn btn-soft btn-sm" style="cursor:pointer;">
                    ${ICONS.upload}<span>رفع شعار جديد</span>
                    <input type="file" id="settingsLogoInput" accept="image/*" hidden />
                  </label>
                  <button type="button" class="mini-btn" id="resetLogoBtn" style="margin-inline-start:0.4rem;">استرجاع الشعار الافتراضي</button>
                </div>
              </div>
              <div class="form-group full">
                <label>نص شريط الإعلانات العلوي</label>
                <input name="announcement" class="form-control" value="${escapeHtml(s.announcement)}" />
              </div>
              <div class="form-group">
                <label>عنوان الهيرو الرئيسي</label>
                <input name="heroTitle" class="form-control" value="${escapeHtml(s.heroTitle)}" />
              </div>
              <div class="form-group">
                <label>الوصف المختصر (Tagline)</label>
                <input name="tagline" class="form-control" value="${escapeHtml(s.tagline)}" />
              </div>
              <div class="form-group full">
                <label>وصف الهيرو</label>
                <textarea name="heroDesc" class="form-control">${escapeHtml(s.heroDesc)}</textarea>
              </div>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head"><h2>التواصل وروابط السوشيال ميديا</h2></div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="form-group">
                <label>رقم واتساب لاستلام الطلبات (اختياري)</label>
                <input name="whatsappPhone" class="form-control" dir="ltr" placeholder="مثال: 201012345678" value="${escapeHtml(s.whatsappPhone || "")}" />
                <span class="form-hint">لو ضفتي رقمك، زر الطلب على واتساب هيبعت تفاصيل الأوردر لرقمك مباشرة.</span>
              </div>
              <div class="form-group">
                <label>رابط جروب الواتساب</label>
                <input name="whatsappGroupUrl" class="form-control" dir="ltr" value="${escapeHtml(s.whatsappGroupUrl)}" />
              </div>
              <div class="form-group">
                <label>رابط صفحة الفيسبوك</label>
                <input name="facebookUrl" class="form-control" dir="ltr" value="${escapeHtml(s.facebookUrl)}" />
              </div>
              <div class="form-group">
                <label>رابط حساب تيك توك</label>
                <input name="tiktokUrl" class="form-control" dir="ltr" value="${escapeHtml(s.tiktokUrl)}" />
              </div>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head"><h2>الشحن والأمان</h2></div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="form-group">
                <label>مصاريف الشحن (القاهرة والجيزة) ج.م</label>
                <input type="number" min="0" name="shippingCairo" class="form-control" value="${Number(s.shippingCairo)}" />
              </div>
              <div class="form-group">
                <label>مصاريف الشحن (باقي المحافظات) ج.م</label>
                <input type="number" min="0" name="shippingOther" class="form-control" value="${Number(s.shippingOther)}" />
              </div>
              <div class="form-group">
                <label>حد الشحن المجاني (ج.م) — 0 لإلغاءه</label>
                <input type="number" min="0" name="freeShippingThreshold" class="form-control" value="${Number(s.freeShippingThreshold || 0)}" />
              </div>
            </div>
            <div style="margin-top:1.25rem;display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">حفظ كل الإعدادات</button>
            </div>
          </div>
        </div>
      </form>

      <div class="panel-card">
        <div class="panel-head"><h2>النسخ الاحتياطي واستعادة البيانات</h2></div>
        <div class="panel-body">
          <p style="margin:0 0 1rem;font-size:0.88rem;color:var(--ink-soft);">
            المنتجات محفوظة على Supabase وبتظهر لكل الزوار. النسخة الاحتياطية دي للإعدادات والطلبات المحلية على الجهاز ده.
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
            <button type="button" class="btn btn-primary btn-sm" id="exportJsonBtn">تحميل نسخة احتياطية JSON</button>
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">
              استعادة من ملف JSON
              <input type="file" id="importJsonInput" accept="application/json" hidden />
            </label>
            <button type="button" class="btn btn-danger btn-sm" id="resetDefaultBtn">استعادة البيانات الافتراضية</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("settingsLogoInput").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 360, 0.85);
        state.settings.logoUrl = dataUrl;
        document.getElementById("settingsLogoPreview").src = dataUrl;
        await persist();
        showToast("تم تحديث شعار البراند", "success");
      } catch (err) {
        showToast(err.message || "خطأ في رفع الشعار", "error");
      }
    });

    document.getElementById("resetLogoBtn").addEventListener("click", async () => {
      state.settings.logoUrl = ASSETS.logo_emblem;
      document.getElementById("settingsLogoPreview").src = ASSETS.logo_emblem;
      await persist();
      showToast("تم استرجاع الشعار الافتراضي");
    });

    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      state.settings.announcement = String(fd.get("announcement")).trim();
      state.settings.heroTitle = String(fd.get("heroTitle")).trim();
      state.settings.tagline = String(fd.get("tagline")).trim();
      state.settings.heroDesc = String(fd.get("heroDesc")).trim();
      state.settings.whatsappPhone = String(fd.get("whatsappPhone")).trim();
      state.settings.whatsappGroupUrl = String(fd.get("whatsappGroupUrl")).trim();
      state.settings.facebookUrl = String(fd.get("facebookUrl")).trim();
      state.settings.tiktokUrl = String(fd.get("tiktokUrl")).trim();
      state.settings.shippingCairo = Number(fd.get("shippingCairo")) || 0;
      state.settings.shippingOther = Number(fd.get("shippingOther")) || 0;
      state.settings.freeShippingThreshold = Number(fd.get("freeShippingThreshold")) || 0;
      await persist();
      renderAdminView();
      showToast("تم حفظ كل الإعدادات بنجاح", "success");
    });

    document.getElementById("exportJsonBtn").addEventListener("click", exportBackupJson);
    document.getElementById("importJsonInput").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const txt = await file.text();
        const parsed = JSON.parse(txt);
        if (!parsed.settings) throw new Error("ملف النسخة الاحتياطية غير صحيح");
        const keepProducts = state.products;
        state = { ...DEFAULT_STATE(), ...parsed, products: keepProducts };
        await persist();
        renderAdminView();
        showToast("تم استعادة البيانات بنجاح", "success");
      } catch (err) {
        showToast(err.message || "فشل استعادة الملف", "error");
      }
    });

    document.getElementById("resetDefaultBtn").addEventListener("click", async () => {
      if (confirm("متأكدة إنك عايزة تسترجعي البيانات الافتراضية وتمسحي التعديلات الحالية؟")) {
        const keepProducts = state.products;
        state = { ...DEFAULT_STATE(), products: keepProducts };
        await persist();
        renderAdminView();
        showToast("تم استعادة البيانات الافتراضية");
      }
    });
  }

  function exportBackupJson() {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `so-brand-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("تم تحميل النسخة الاحتياطية", "success");
    } catch (_) {
      showToast("تعذّر تحميل الملف", "error");
    }
  }

  // ==================== Boot ====================
  async function init() {
    // الصورة كلها تبان جوه الإطار من غير قص ولا زوم
    const fit = document.createElement("style");
    fit.textContent = ".product-media img,.detail-media img,.gallery-thumb img,.admin-gallery-item>img,.cart-item img,.table-product img{object-fit:contain!important}.product-card:hover .product-media img{transform:none}.detail-gallery,.detail-info{min-width:0}@media(max-width:860px){.detail-media{aspect-ratio:3/4;max-height:65vh;width:100%}}";
    document.head.appendChild(fit);
    const saved = await loadPersistedState();
    if (saved && saved.settings) {
      const { adminPin, ...savedSettings } = saved.settings;
      state = {
        ...DEFAULT_STATE(),
        ...saved,
        products: [],
        orders: saved.orders || [],
        settings: { ...DEFAULT_STATE().settings, ...savedSettings },
      };
    }
    renderApp();
    try {
      await loadProductsFromSupabase();
    } catch (_) {
      showToast("مش قادرين نحمّل المنتجات دلوقتي، جرّبي تاني بعد شوية", "error");
    }
    renderApp();
    recordVisit();
    if (IS_ADMIN_PAGE) openAdminAccess();
    const refreshFromSupabase = async () => {
      const ae = document.activeElement;
      if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;
      if (document.getElementById("modalHost")?.children.length) return;
      if (IS_ADMIN_PAGE && !adminAuthed) return;
      try { await loadProductsFromSupabase(); if (adminAuthed) await loadOrders(); renderApp(); } catch (_) {}
    };
    setInterval(refreshFromSupabase, 20000);
    window.addEventListener("focus", refreshFromSupabase);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshFromSupabase(); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
