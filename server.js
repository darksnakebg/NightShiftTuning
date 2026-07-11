const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const tls = require("tls");

const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(ROOT, "uploads");
const PRIVATE_DOWNLOAD_DIR = process.env.PRIVATE_DOWNLOAD_DIR || path.join(ROOT, "private-downloads");
const DB_FILE = path.join(DATA_DIR, "db.json");
const ENV_FILE = path.join(ROOT, ".env");
const SITE_ZIP_FILE = path.join(ROOT, "..", "NightShift_Tuning_Portal_READY.zip");
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_UPLOADS = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
  "application/octet-stream",
  "application/x-zip-compressed",
  "application/zip",
  "text/plain",
]);

loadEnv();

const config = {
  port: Number(process.env.PORT || 4173),
  adminEmail: (process.env.ADMIN_EMAIL || "dpenchev0301@gmail.com").toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || "NightShiftAdmin2026!",
  smtp: {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true") === "true",
    user: process.env.SMTP_USER || "dpenchev0301@gmail.com",
    pass: process.env.SMTP_PASS || "",
    from: process.env.MAIL_FROM || "NightShift Tuning <dpenchev0301@gmail.com>",
  },
};

const defaultCreditPackages = [
  { name: "Starter", credits: 10, price: "50 EUR", bonus: 0, description: "За единичен базов ECU файл." },
  { name: "Basic", credits: 25, price: "120 EUR", bonus: 1, description: "За клиенти с няколко заявки." },
  { name: "Pro", credits: 50, price: "225 EUR", bonus: 3, description: "Най-добър старт за активни проекти." },
  { name: "Dealer", credits: 100, price: "400 EUR", bonus: 8, description: "За партньори и малки сервизи." },
  { name: "Workshop", credits: 250, price: "950 EUR", bonus: 25, description: "Работилен пакет с приоритет." },
  { name: "Partner", credits: 500, price: "1800 EUR", bonus: 65, description: "Дилърски обем и най-добра стойност." },
];

const defaultProductPrices = {
  "NightShift Desktop App": 25,
  "BMW F30 Stage 1": 15,
  "VW Golf 7 Eco Torque": 10,
};

const defaultTuningOptions = [
  { id: "stage1", title: "Stage 1", credits: 10, active: true },
  { id: "stage2", title: "Stage 2", credits: 15, active: true },
  { id: "eco", title: "Eco tune", credits: 10, active: true },
  { id: "dpf", title: "DPF OFF", credits: 8, active: true },
  { id: "egr", title: "EGR OFF", credits: 8, active: true },
  { id: "adblue", title: "AdBlue/SCR OFF", credits: 10, active: true },
  { id: "dtc", title: "DTC remove", credits: 5, active: true },
  { id: "vmax", title: "Vmax OFF", credits: 6, active: true },
  { id: "startstop", title: "Start/Stop OFF", credits: 5, active: true },
  { id: "popbang", title: "Pop & Bang", credits: 12, active: true },
  { id: "launch", title: "Launch Control", credits: 12, active: true },
  { id: "hardcut", title: "Hard Cut", credits: 10, active: true },
  { id: "checksum", title: "Checksum", credits: 4, active: true },
  { id: "custom", title: "Custom Remap", credits: 20, active: true },
];

const defaultRoles = [
  ["owner", "Owner", "Пълен достъп до всичко."],
  ["super_admin", "Super Admin", "Достъп до всичко без системно изтриване."],
  ["admin", "Admin", "Потребители, заявки, оферти и продукти."],
  ["finance", "Finance", "Плащания и кредити."],
  ["tuner", "Tuner", "ECU заявки и готови файлове."],
  ["painter", "Painter", "Заявки за боя."],
  ["hydro", "Hydro Specialist", "Хидрографика заявки."],
  ["support", "Support", "Клиенти, заявки и коментари."],
  ["dealer", "Dealer", "Клиент с дилърски условия."],
  ["vip", "VIP Client", "Приоритет и отстъпки."],
  ["client", "Client", "Стандартен клиент."],
].map(([id, title, description]) => ({ id, title, description, active: true }));

const defaultEcuProducts = [
  { id: "ECUP-BMW-F30-ST1", title: "BMW F-series Stage 1", make: "BMW", model: "F10/F30", year: "2011-2018", engine: "2.0d / 3.0d", ecu: "EDC17", service: "Stage 1", credits: 10, eta: "1-3 часа", status: "active", description: "Баланс между мощност, надеждност и плавно поведение." },
  { id: "ECUP-VAG-DPF", title: "VAG DPF / EGR Solution", make: "VW/Audi/Skoda", model: "MQB", year: "2013-2020", engine: "TDI", ecu: "EDC17 / MD1", service: "DPF OFF", credits: 8, eta: "1-2 часа", status: "active", description: "Решение според прочита и конкретната конфигурация." },
  { id: "ECUP-CUSTOM", title: "Custom Remap Project", make: "Any", model: "Custom", year: "All", engine: "Petrol/Diesel", ecu: "Custom", service: "Custom Remap", credits: 20, eta: "до 24 часа", status: "inquiry", description: "Персонална обработка за нестандартни проекти." },
];

const defaultGallery = [
  { id: "GAL-ECU-001", category: "ECU", title: "BMW F10 Stage 1", vehicle: "BMW F10 530d", service: "Stage 1", date: "2026-06-20", tags: ["ECU", "diesel", "BMW"], description: "Оптимизация с фокус върху torque и daily drivability.", image: "assets/hero-car.png", published: true },
  { id: "GAL-PAINT-001", category: "Боя", title: "Gloss black detail", vehicle: "BMW detail", service: "Боя", date: "2026-06-18", tags: ["paint", "black"], description: "Детайл с дълбок гланц и UV защита.", image: "assets/business-card.png", published: true },
  { id: "GAL-HYDRO-001", category: "Хидрографика", title: "Carbon interior trim", vehicle: "Interior trim", service: "Карбон шарка", date: "2026-06-12", tags: ["hydro", "carbon"], description: "Интериорен детайл с карбон ефект.", image: "assets/price-banner.png", published: true },
];

const defaultSettings = {
  home: {
    eyebrow: "NightShift Tuning",
    title: "Софтуер. Мощност. Прецизност.",
    subtitle: "ECU tuning файлове, приложение, боя и хидрографика за автомобили, които трябва да се отличават.",
    primaryButton: "Разгледай ECU файлове",
    secondaryButton: "Купи кредити",
    thirdButton: "Изпрати запитване",
  },
  payment: {
    recipient: "NightShift Tuning Garage",
    iban: "BG00 NSTG 0000 0000 0000 00",
    bic: "NSTGBGSF",
    bank: "Demo Bank Bulgaria",
    revolut: "@nightshifttuning",
  },
  contact: {
    phone: "0879 866 988",
    facebook: "NightShift Tuning Garage",
    instagram: "nightshift_tuning_garage",
    location: "гр. София",
    workingHours: "Пон-Пет 10:00-18:00",
  },
  seo: {
    home: { title: "NightShift Tuning — Софтуер. Мощност. Прецизност.", description: "ECU tuning файлове, приложение, боя и хидрографика." },
    ecu: { title: "ECU файлове | NightShift Tuning", description: "Готови и custom ECU tuning решения." },
    app: { title: "NightShift Desktop App", description: "Софтуер за диагностика, логове и tuning workflow." },
    paint: { title: "Боя | NightShift Tuning", description: "Запитвания и оферти за автомобилна боя." },
    hydro: { title: "Хидрографика | NightShift Tuning", description: "Custom шарки и детайли." },
    gallery: { title: "Галерия | NightShift Tuning", description: "Завършени проекти преди и след." },
    contact: { title: "Контакти | NightShift Tuning", description: "Свържи се с NightShift Tuning." },
  },
};

const ecuStatusLabels = {
  waiting_for_turn: "WAITING FOR TURN",
  progress: "PROGRESS",
  pending: "PENDING",
  pending_development: "PENDING - IN DEVELOPMENT",
  pending_info: "PENDING - WAITING FOR CORRECT INFO",
  pending_confirmation: "PENDING - WAITING FOR CONFIRMATION",
  pending_read: "PENDING - WAITING FOR CORRECT READ OR ACM",
  uploaded: "UPLOADED",
  uploaded_locked: "UPLOADED - LOCKED",
  cancelled: "CANCELLED",
};

const ticketStatusLabels = {
  open: "OPEN",
  progress: "PROGRESS",
  closed: "CLOSE",
};

ensureStorage();
const db = loadDb();
seedAdmin(db);
migratePricing(db);
migratePortal(db);
migrateBusiness(db);
saveDb(db);

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/login-form") {
      await loginForm(req, res);
      return;
    }
    if (req.method === "POST" && req.url === "/register-form") {
      await registerForm(req, res);
      return;
    }
    if (req.method === "GET" && req.url === "/forgot-password") {
      return forgotPasswordPage(res);
    }
    if (req.method === "GET" && req.url === "/logout") {
      return logoutPage(req, res);
    }
    if (req.method === "GET" && req.url === "/whoami") {
      return whoamiPage(req, res);
    }
    if (req.method === "GET" && req.url === "/debug-registrations") {
      return debugRegistrationsPage(req, res);
    }
    if (req.url.startsWith("/api/")) {
      await handleApi(req, res);
      return;
    }
    if (req.url === "/download-site") {
      return downloadSiteZip(res);
    }
    serveStatic(req, res);
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { error: "Server error" });
  }
});

server.listen(config.port, () => {
  console.log(`NightShift Tuning is running at http://localhost:${config.port}`);
  console.log(`Admin email: ${config.adminEmail}`);
});

function loadEnv() {
  if (!fs.existsSync(ENV_FILE)) return;
  const lines = fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

function ensureStorage() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(defaultDb(), null, 2));
  }
}

function defaultDb() {
  return {
    users: [],
    sessions: {},
    creditPackages: defaultCreditPackages.map((pack) => ({ id: id("PKG"), ...pack, active: true })),
    products: [
      { id: id("PRD"), title: "NightShift Desktop App", type: "app", cost: 25 },
      { id: id("ECU"), title: "BMW F30 Stage 1", type: "ecu", cost: 15 },
      { id: id("ECU"), title: "VW Golf 7 Eco Torque", type: "ecu", cost: 10 },
    ],
    creditTransactions: [],
    orders: [],
    payments: [],
    inquiries: [],
    ecuOrders: [],
    tickets: [],
    tuningOptions: defaultTuningOptions,
    counters: { ecuOrder: 0, ticket: 0 },
    notifications: [],
    roles: defaultRoles,
    permissions: [],
    ecuProducts: defaultEcuProducts,
    appVersions: [],
    appProducts: [],
    paintRequests: [],
    hydroRequests: [],
    offers: [],
    uploadedFiles: [],
    galleryItems: defaultGallery,
    promoCodes: [],
    settings: defaultSettings,
    adminLogs: [],
    vehicles: [],
    licenses: [],
    newsPosts: [],
    forumTopics: [],
  };
}

function loadDb() {
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function saveDb(nextDb = db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(nextDb, null, 2));
}

function seedAdmin(nextDb) {
  const admin = nextDb.users.find((user) => user.email === config.adminEmail);
  if (admin) {
    admin.role = "admin";
    return;
  }

  const user = {
    id: id("USR"),
    name: "NightShift Admin",
    email: config.adminEmail,
    role: "admin",
    passwordHash: hashPassword(config.adminPassword),
    credits: 500,
    createdAt: now(),
  };
  nextDb.users.push(user);
  nextDb.creditTransactions.push({
    id: id("CR"),
    userId: user.id,
    userEmail: user.email,
    change: 500,
    reason: "РќР°С‡Р°Р»РµРЅ Р°РґРјРёРЅ Р±Р°Р»Р°РЅСЃ",
    status: "РџРѕС‚РІСЉСЂРґРµРЅРѕ",
    createdAt: now(),
  });
}

function migratePricing(nextDb) {
  nextDb.creditPackages = defaultCreditPackages.map((pack) => {
    const existing = nextDb.creditPackages.find((item) => item.credits === pack.credits);
    return { id: existing?.id || id("PKG"), ...pack, ...(existing || {}), active: existing?.active !== false };
  });

  for (const product of nextDb.products) {
    if (Object.prototype.hasOwnProperty.call(defaultProductPrices, product.title)) {
      product.cost = defaultProductPrices[product.title];
    }
  }
}

function migratePortal(nextDb) {
  nextDb.ecuOrders ||= [];
  nextDb.tickets ||= [];
  nextDb.counters ||= {};
  nextDb.counters.ecuOrder ||= nextDb.ecuOrders.length || 0;
  nextDb.counters.ticket ||= nextDb.tickets.length || 0;
  nextDb.tuningOptions ||= [];
  for (const option of defaultTuningOptions) {
    const existing = nextDb.tuningOptions.find((item) => item.id === option.id);
    if (!existing) nextDb.tuningOptions.push(option);
    else {
      existing.title ||= option.title;
      existing.credits = Number.isFinite(Number(existing.credits)) ? Number(existing.credits) : option.credits;
      existing.active = existing.active !== false;
    }
  }
  for (const order of nextDb.ecuOrders) {
    order.status ||= "waiting_for_turn";
    if (order.status === "new") order.status = "waiting_for_turn";
    if (order.status === "in_progress") order.status = "progress";
    if (order.status === "ready" || order.status === "delivered" || order.status === "completed") order.status = "uploaded";
    if (order.status === "refused") order.status = "cancelled";
    order.statusLabel = ecuStatusLabels[order.status] || order.statusLabel || order.status;
    order.creditsEstimated = Number(order.creditsEstimated ?? order.credits ?? 0);
    order.creditsDue = Number(order.creditsDue ?? order.creditsEstimated ?? 0);
    order.creditsCharged = Number(order.creditsCharged || 0);
    order.adminNotes ||= "";
    order.statusHistory ||= [];
    order.readyFiles ||= [];
  }
  for (const ticket of nextDb.tickets) {
    ticket.status ||= "open";
    if (ticket.status === "close") ticket.status = "closed";
    ticket.statusLabel = ticketStatusLabels[ticket.status] || ticket.status.toUpperCase();
    ticket.adminNotes ||= "";
  }
}

function migrateBusiness(nextDb) {
  nextDb.roles ||= defaultRoles;
  nextDb.permissions ||= [
    { id: "manage_users", title: "Manage users" },
    { id: "manage_credits", title: "Manage credits" },
    { id: "manage_payments", title: "Manage payments" },
    { id: "manage_ecu", title: "Manage ECU requests" },
    { id: "manage_content", title: "Manage content" },
  ];
  nextDb.ecuProducts ||= defaultEcuProducts;
  for (const product of defaultEcuProducts) {
    if (!nextDb.ecuProducts.some((item) => item.id === product.id)) nextDb.ecuProducts.push(product);
  }
  nextDb.appProducts ||= [{ id: "APP-NST-DESKTOP", title: "NightShift Desktop App", credits: 25, license: "12 месеца", active: true }];
  nextDb.appVersions ||= [
    { id: "APPV-100", version: "1.0.0", changelog: "Начална версия с ECU workflow, кредити и installer.", createdAt: now(), active: true },
  ];
  nextDb.paintRequests ||= nextDb.inquiries?.filter((item) => String(item.service || "").toLowerCase().includes("боя")) || [];
  nextDb.hydroRequests ||= nextDb.inquiries?.filter((item) => String(item.service || "").toLowerCase().includes("хидро")) || [];
  nextDb.offers ||= [
    { id: "OFF-DEMO-001", userEmail: config.adminEmail, service: "Custom ECU", description: "Примерна оферта за custom remap.", credits: 20, eta: "24 часа", status: "pending", createdAt: now() },
  ];
  nextDb.uploadedFiles ||= [];
  nextDb.galleryItems ||= defaultGallery;
  for (const item of defaultGallery) {
    if (!nextDb.galleryItems.some((galleryItem) => galleryItem.id === item.id)) nextDb.galleryItems.push(item);
  }
  nextDb.promoCodes ||= [
    { id: "PROMO-WELCOME", code: "WELCOME10", discountPercent: 10, bonusCredits: 0, validFrom: "2026-01-01", validTo: "2026-12-31", limit: 100, used: 0, active: true },
    { id: "PROMO-DEALER", code: "DEALERBONUS", discountPercent: 0, bonusCredits: 10, validFrom: "2026-01-01", validTo: "2026-12-31", limit: 25, used: 0, active: true },
  ];
  nextDb.settings ||= defaultSettings;
  nextDb.settings.home = { ...defaultSettings.home, ...(nextDb.settings.home || {}) };
  nextDb.settings.payment = { ...defaultSettings.payment, ...(nextDb.settings.payment || {}) };
  nextDb.settings.contact = { ...defaultSettings.contact, ...(nextDb.settings.contact || {}) };
  nextDb.settings.seo = { ...defaultSettings.seo, ...(nextDb.settings.seo || {}) };
  nextDb.adminLogs ||= [];
  nextDb.vehicles ||= [];
  nextDb.licenses ||= [];
  nextDb.newsPosts ||= [
    {
      id: "NEWS-WELCOME",
      title: "NightShift Tuning Portal",
      body: "Тук ще публикуваме новини, промоции и важни обновления за платформата.",
      authorEmail: config.adminEmail,
      likes: [],
      dislikes: [],
      comments: [],
      pinned: true,
      createdAt: now(),
    },
  ];
  nextDb.forumTopics ||= [];
  for (const user of nextDb.users || []) {
    if (user.role === "user") user.role = "client";
  }
  nextDb.counters.payment ||= nextDb.payments?.length || 0;
  nextDb.counters.offer ||= nextDb.offers?.length || 0;
  nextDb.counters.vehicle ||= nextDb.vehicles?.length || 0;
}

async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const route = `${req.method} ${url.pathname}`;

  if (route === "GET /api/health") return sendJson(res, 200, { ok: true });
  if (route === "GET /api/me") return sendJson(res, 200, { user: publicUser(getUserFromRequest(req)) });
  if (route === "GET /api/download/app-installer") return downloadAppInstaller(req, res);
  if (route === "POST /api/register") return register(req, res);
  if (route === "POST /api/login") return login(req, res);
  if (route === "POST /api/logout") return logout(req, res);
  if (route === "POST /api/change-password") return changePassword(req, res);
  if (route === "GET /api/state") return state(req, res);
  if (route === "POST /api/purchase") return purchase(req, res);
  if (route === "POST /api/vehicles") return vehicleCreate(req, res);
  if (route === "POST /api/profile/avatar") return profileAvatar(req, res);
  if (route === "POST /api/offers/respond") return offerRespond(req, res);
  if (route === "POST /api/ecu-orders") return ecuOrder(req, res);
  if (route === "POST /api/ecu-orders/unlock") return ecuOrderUnlock(req, res);
  if (route === "GET /api/ecu-orders/download") return ecuOrderDownload(req, res);
  if (route === "POST /api/tickets") return ticketCreate(req, res);
  if (route === "POST /api/tickets/reply") return ticketReply(req, res);
  if (route === "POST /api/tickets/status") return ticketStatus(req, res);
  if (route === "POST /api/notifications/read") return notificationRead(req, res);
  if (route === "POST /api/notifications/read-all") return notificationReadAll(req, res);
  if (route === "POST /api/notifications/clear") return notificationClear(req, res);
  if (route === "POST /api/payments") return payment(req, res);
  if (route === "POST /api/inquiries") return inquiry(req, res);
  if (route === "POST /api/forum/topics") return forumTopicCreate(req, res);
  if (route === "POST /api/forum/reply") return forumReply(req, res);
  if (route === "POST /api/news/react") return newsReact(req, res);
  if (route === "POST /api/news/comment") return newsComment(req, res);
  if (route === "POST /api/admin/ecu-orders/status") return adminEcuOrderStatus(req, res);
  if (route === "POST /api/admin/ecu-orders/upload") return adminEcuOrderUpload(req, res);
  if (route === "POST /api/admin/ecu-orders/notes") return adminEcuOrderNotes(req, res);
  if (route === "GET /api/admin/ecu-orders/source-file") return adminEcuOrderSourceFile(req, res);
  if (route === "POST /api/admin/tickets/status") return adminTicketStatus(req, res);
  if (route === "POST /api/admin/tickets/notes") return adminTicketNotes(req, res);
  if (route === "POST /api/admin/tuning-options") return adminTuningOption(req, res);
  if (route === "POST /api/admin/tickets/open-for-order") return adminOpenTicketForOrder(req, res);
  if (route === "GET /api/admin/users/detail") return adminUserDetail(req, res, url);
  if (route === "POST /api/admin/users/update") return adminUserUpdate(req, res);
  if (route === "POST /api/admin/generic-update") return adminGenericUpdate(req, res);
  if (route === "POST /api/admin/home") return adminHomeUpdate(req, res);
  if (route === "POST /api/admin/packages/update") return adminPackageUpdate(req, res);
  if (route === "POST /api/admin/products/update") return adminProductUpdate(req, res);
  if (route === "POST /api/admin/inquiries/reply") return adminInquiryReply(req, res);
  if (route === "POST /api/admin/news") return adminNewsPost(req, res);
  if (route === "POST /api/admin/credits") return adminCredits(req, res);
  if (route === "POST /api/admin/packages") return adminPackage(req, res);
  if (route === "POST /api/admin/payments/confirm") return adminConfirmPayment(req, res, true);
  if (route === "POST /api/admin/payments/reject") return adminConfirmPayment(req, res, false);

  return sendJson(res, 404, { error: "Not found" });
}

async function register(req, res) {
  const body = await readJson(req);
  const name = clean(body.name);
  const email = clean(body.email).toLowerCase();
  const phone = clean(body.phone);
  const password = String(body.password || "");
  const confirmPassword = String(body.confirmPassword || "");
  if (name.length < 2) return sendJson(res, 400, { error: "РРјРµС‚Рѕ Рµ С‚РІСЉСЂРґРµ РєСЂР°С‚РєРѕ." });
  if (!validEmail(email)) return sendJson(res, 400, { error: "РќРµРІР°Р»РёРґРµРЅ РёРјРµР№Р»." });
  if (phone.length < 6) return sendJson(res, 400, { error: "Телефонът е задължителен." });
  if (password.length < 8) return sendJson(res, 400, { error: "РџР°СЂРѕР»Р°С‚Р° С‚СЂСЏР±РІР° РґР° Рµ РїРѕРЅРµ 8 СЃРёРјРІРѕР»Р°." });
  if (confirmPassword && password !== confirmPassword) return sendJson(res, 400, { error: "Паролите не съвпадат." });
  if (db.users.some((user) => user.email === email)) return sendJson(res, 409, { error: "Р’РµС‡Рµ РёРјР° РїСЂРѕС„РёР» СЃ С‚РѕР·Рё РёРјРµР№Р»." });

  const user = {
    id: id("USR"),
    name,
    email,
    phone,
    role: "client",
    passwordHash: hashPassword(password),
    credits: 0,
    createdAt: now(),
  };
  db.users.push(user);
  notify(email, "Р РµРіРёСЃС‚СЂР°С†РёСЏ РІ NightShift Tuning", `Р—РґСЂР°РІРµР№С‚Рµ, ${name}. Р РµРіРёСЃС‚СЂР°С†РёСЏС‚Р° Рµ СѓСЃРїРµС€РЅР°.`);
  saveDb();
  createSession(res, user);
  sendJson(res, 201, { user: publicUser(user) });
}

function downloadAppInstaller(req, res) {
  const user = requireUser(req, res);
  if (!user) return;

  const hasAccess = user.role === "admin" || db.orders.some((order) => (
    order.userId === user.id
    && order.title === "NightShift Desktop App"
    && (order.statusKey === "paid_credits" || Number(order.credits) === 25)
  ));

  if (!hasAccess) {
    return sendJson(res, 403, { error: "РўСЂСЏР±РІР° РґР° РєСѓРїРёС‚Рµ РїСЂРёР»РѕР¶РµРЅРёРµС‚Рѕ СЃ РєСЂРµРґРёС‚Рё, РїСЂРµРґРё РґР° РіРѕ РёР·С‚РµРіР»РёС‚Рµ." });
  }

  const installerPath = path.join(PRIVATE_DOWNLOAD_DIR, "NightShift_Tuning_Setup.exe");
  if (!fs.existsSync(installerPath)) return sendJson(res, 404, { error: "Installer С„Р°Р№Р»СЉС‚ РЅРµ Рµ РЅР°РјРµСЂРµРЅ." });

  res.writeHead(200, {
    "Content-Type": "application/vnd.microsoft.portable-executable",
    "Content-Disposition": "attachment; filename=\"NightShift_Tuning_Setup.exe\"",
  });
  fs.createReadStream(installerPath).pipe(res);
}

async function login(req, res) {
  const body = await readJson(req);
  const email = clean(body.email).toLowerCase();
  const password = String(body.password || "");
  const user = db.users.find((item) => item.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return sendJson(res, 401, { error: "Р“СЂРµС€РµРЅ РёРјРµР№Р» РёР»Рё РїР°СЂРѕР»Р°." });
  }
  createSession(res, user);
  sendJson(res, 200, { user: publicUser(user) });
}

async function loginForm(req, res) {
  const body = await readForm(req);
  const email = clean(body.email).toLowerCase();
  const password = String(body.password || "");
  const user = db.users.find((item) => item.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return redirect(res, "/?auth=bad-login");
  }
  createSession(res, user);
  redirect(res, user.role === "admin" ? "/#admin" : "/#dashboard");
}

async function registerForm(req, res) {
  const body = await readForm(req);
  const name = clean(body.name);
  const email = clean(body.email).toLowerCase();
  const phone = clean(body.phone);
  const password = String(body.password || "");
  const confirmPassword = String(body.confirmPassword || "");
  if (name.length < 2 || !validEmail(email) || phone.length < 6 || password.length < 8 || password !== confirmPassword) {
    return redirect(res, "/?auth=bad-register");
  }
  if (db.users.some((user) => user.email === email)) {
    return redirect(res, "/?auth=exists");
  }
  const user = {
    id: id("USR"),
    name,
    email,
    phone,
    role: "client",
    passwordHash: hashPassword(password),
    credits: 0,
    createdAt: now(),
  };
  db.users.push(user);
  notify(email, "NightShift Tuning registration", `Hello, ${name}. Your registration is successful.`);
  saveDb();
  createSession(res, user);
  redirect(res, "/#dashboard");
}

function forgotPasswordPage(res) {
  const html = `<!doctype html>
<html lang="bg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Забравена парола | NightShift Tuning</title>
<link rel="stylesheet" href="/styles.css"></head>
<body class="portal-body"><main class="auth-gate"><section class="auth-card">
<div class="brand auth-brand"><span class="brand-mark">NS</span><span><strong>NightShift</strong><small>Tuning</small></span></div>
<h1>Забравена парола</h1>
<p>За смяна на парола пишете на администратора: dpenchev0301@gmail.com</p>
<a class="btn primary" href="/">Назад към вход</a>
</section></main></body></html>`;
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}

function logoutPage(req, res) {
  const token = getCookie(req, "nst_session");
  if (token) delete db.sessions[token];
  saveDb();
  res.writeHead(303, {
    Location: "/",
    "Set-Cookie": "nst_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
  });
  res.end();
}

function whoamiPage(req, res) {
  const user = getUserFromRequest(req);
  const html = pageShell("Current profile", `
    <h1>Current profile</h1>
    ${user ? `
      <p><b>Email:</b> ${escapeHtml(user.email)}</p>
      <p><b>Name:</b> ${escapeHtml(user.name || "")}</p>
      <p><b>Role:</b> ${escapeHtml(user.role)}</p>
      <p><b>Credits:</b> ${Number(user.credits || 0)}</p>
      <a class="btn primary" href="/#${user.role === "admin" ? "admin" : "dashboard"}">Open portal</a>
    ` : `<p>No active login session.</p><a class="btn primary" href="/">Go to login</a>`}
    <a class="btn ghost" href="/logout">Logout / clear session</a>
    <a class="btn ghost" href="/debug-registrations">View registrations</a>
  `);
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}

function debugRegistrationsPage(req, res) {
  if (!isLocalRequest(req)) return sendText(res, 403, "Localhost only");
  const rows = db.users.map((user) => `
    <tr>
      <td>${escapeHtml(user.name || "")}</td>
      <td>${escapeHtml(user.email)}</td>
      <td>${escapeHtml(user.phone || "")}</td>
      <td>${escapeHtml(user.role)}</td>
      <td>${Number(user.credits || 0)}</td>
      <td>${escapeHtml(user.createdAt || "")}</td>
    </tr>
  `).join("");
  const html = pageShell("Registrations", `
    <h1>Registrations</h1>
    <p>Local database: <code>outputs/nightshift-tuning-site/data/db.json</code></p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Credits</th><th>Created</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <a class="btn primary" href="/whoami">Current profile</a>
    <a class="btn ghost" href="/">Back to login</a>
  `);
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}

function pageShell(title, content) {
  return `<!doctype html>
<html lang="bg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)} | NightShift Tuning</title>
<link rel="stylesheet" href="/styles.css"></head>
<body class="portal-body"><main class="section"><section class="form-panel" style="max-width:1100px;margin:auto">
<div class="brand auth-brand"><span class="brand-mark">NS</span><span><strong>NightShift</strong><small>Tuning</small></span></div>
${content}
</section></main></body></html>`;
}

function isLocalRequest(req) {
  const host = String(req.headers.host || "").toLowerCase();
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
}

function logout(req, res) {
  const token = getCookie(req, "nst_session");
  if (token) delete db.sessions[token];
  saveDb();
  res.setHeader("Set-Cookie", "nst_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
  sendJson(res, 200, { ok: true });
}

async function changePassword(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");
  const confirmPassword = String(body.confirmPassword || "");

  if (!verifyPassword(currentPassword, user.passwordHash)) {
    return sendJson(res, 401, { error: "РЎС‚Р°СЂР°С‚Р° РїР°СЂРѕР»Р° РЅРµ Рµ РІСЏСЂРЅР°." });
  }
  if (newPassword.length < 10) {
    return sendJson(res, 400, { error: "РќРѕРІР°С‚Р° РїР°СЂРѕР»Р° С‚СЂСЏР±РІР° РґР° Рµ РїРѕРЅРµ 10 СЃРёРјРІРѕР»Р°." });
  }
  if (newPassword !== confirmPassword) {
    return sendJson(res, 400, { error: "РќРѕРІР°С‚Р° РїР°СЂРѕР»Р° Рё РїРѕРІС‚РѕСЂРµРЅРёРµС‚Рѕ РЅРµ СЃСЉРІРїР°РґР°С‚." });
  }
  if (currentPassword === newPassword) {
    return sendJson(res, 400, { error: "РќРѕРІР°С‚Р° РїР°СЂРѕР»Р° С‚СЂСЏР±РІР° РґР° Рµ СЂР°Р·Р»РёС‡РЅР° РѕС‚ СЃС‚Р°СЂР°С‚Р°." });
  }

  user.passwordHash = hashPassword(newPassword);
  user.passwordChangedAt = now();
  notify(user.email, "РЎРјРµРЅРµРЅР° РїР°СЂРѕР»Р°", "РџР°СЂРѕР»Р°С‚Р° Р·Р° NightShift Tuning РїСЂРѕС„РёР»Р° РІРё Р±РµС€Рµ СЃРјРµРЅРµРЅР°.");
  saveDb();
  sendJson(res, 200, { ok: true });
}

function state(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const payload = {
    user: publicUser(user),
    packages: db.creditPackages.filter((item) => item.active),
    products: db.products,
    creditHistory: db.creditTransactions.filter((item) => item.userId === user.id).slice(-50).reverse(),
    orders: db.orders.filter((item) => item.userId === user.id).slice(-50).reverse(),
    payments: db.payments.filter((item) => item.userId === user.id).slice(-50).reverse(),
    inquiries: db.inquiries.filter((item) => item.userId === user.id).slice(-50).reverse(),
    ecuOrders: db.ecuOrders.filter((item) => item.userId === user.id).slice(-100).reverse(),
    tickets: db.tickets.filter((item) => item.userId === user.id).slice(-100).reverse(),
    tuningOptions: db.tuningOptions.filter((item) => item.active),
    notifications: db.notifications.filter((item) => item.email === user.email).slice(-20).reverse(),
    ecuProducts: db.ecuProducts.filter((item) => item.status !== "hidden"),
    appProducts: db.appProducts.filter((item) => item.active !== false),
    appVersions: db.appVersions.slice(-10).reverse(),
    offers: db.offers.filter((item) => item.userEmail === user.email || item.userId === user.id).slice(-50).reverse(),
    vehicles: db.vehicles.filter((item) => item.userId === user.id).slice(-50).reverse(),
    galleryItems: db.galleryItems.filter((item) => item.published !== false),
    newsPosts: [...(db.newsPosts || [])].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || String(b.createdAt).localeCompare(String(a.createdAt))),
    forumTopics: [...(db.forumTopics || [])].sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt))),
    settings: db.settings,
  };
  if (user.role === "admin") {
    payload.admin = {
      users: db.users.map(publicUser),
      packages: db.creditPackages,
      transactions: db.creditTransactions.slice(-100).reverse(),
      orders: db.orders.slice(-100).reverse(),
      ecuOrders: db.ecuOrders.slice(-200),
      tickets: db.tickets.slice(-200),
      tuningOptions: db.tuningOptions,
      fileStats: buildFileStats(),
      payments: db.payments.slice(-100).reverse(),
      inquiries: db.inquiries.slice(-100).reverse(),
      notifications: db.notifications.slice(-100).reverse(),
      ecuProducts: db.ecuProducts,
      appProducts: db.appProducts,
      appVersions: db.appVersions,
      paintRequests: db.paintRequests,
      hydroRequests: db.hydroRequests,
      offers: db.offers,
      galleryItems: db.galleryItems,
      promoCodes: db.promoCodes,
      roles: db.roles,
      permissions: db.permissions,
      settings: db.settings,
      adminLogs: db.adminLogs.slice(-100).reverse(),
      vehicles: db.vehicles,
      licenses: db.licenses,
      newsPosts: db.newsPosts,
      forumTopics: db.forumTopics,
    };
  }
  sendJson(res, 200, payload);
}

async function ecuOrder(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const parsed = await readMultipart(req);
  const required = ["make", "model", "year", "engine", "horsepower", "torque"];
  for (const field of required) {
    if (!clean(parsed.fields[field])) return sendJson(res, 400, { error: `Missing field: ${field}` });
  }

  const optionIds = String(parsed.fields.options || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const selectedOptions = db.tuningOptions.filter((option) => option.active && optionIds.includes(option.id));
  if (!selectedOptions.length) return sendJson(res, 400, { error: "Select at least one tuning option." });
  if (!parsed.files.ecuFile?.length) return sendJson(res, 400, { error: "ECU file is required." });

  const credits = selectedOptions.reduce((sum, option) => sum + Number(option.credits || 0), 0);

  db.counters.ecuOrder = Number(db.counters.ecuOrder || 0) + 1;
  const ref = `NST-${String(db.counters.ecuOrder).padStart(6, "0")}`;

  const order = {
    id: id("ECUORD"),
    ref,
    userId: user.id,
    userEmail: user.email,
    car: {
      make: clean(parsed.fields.make),
      model: clean(parsed.fields.model),
      year: clean(parsed.fields.year),
      vin: clean(parsed.fields.vin),
      engine: clean(parsed.fields.engine),
      gearbox: clean(parsed.fields.gearbox),
      horsepower: clean(parsed.fields.horsepower),
      torque: clean(parsed.fields.torque),
      ecu: clean(parsed.fields.ecu),
      readMethod: clean(parsed.fields.readMethod),
    },
    options: selectedOptions.map((option) => ({ id: option.id, title: option.title, credits: Number(option.credits) })),
    credits,
    creditsEstimated: credits,
    creditsDue: credits,
    creditsCharged: 0,
    files: {
      ecuFile: parsed.files.ecuFile || [],
      ecu2File: parsed.files.ecu2File || [],
      supportFiles: parsed.files.supportFiles || [],
    },
    comment: clean(parsed.fields.comment),
    readyFiles: [],
    downloadUnlocked: false,
    adminNotes: "",
    status: "waiting_for_turn",
    statusLabel: ecuStatusLabels.waiting_for_turn,
    statusHistory: [{ status: "waiting_for_turn", label: ecuStatusLabels.waiting_for_turn, by: user.email, createdAt: now() }],
    createdAt: now(),
    updatedAt: now(),
  };

  db.ecuOrders.push(order);
  notify(user.email, "ECU order received", `${ref} is waiting for turn. Credits will be charged when the tuned file is ready.`);
  notify(config.adminEmail, "New ECU order", `${ref} from ${user.email}.`);
  saveDb();
  sendJson(res, 201, { order, user: publicUser(user) });
}

function downloadSiteZip(res) {
  if (!fs.existsSync(SITE_ZIP_FILE)) return sendText(res, 404, "Site zip not found. Please create the production archive first.");
  res.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": "attachment; filename=\"NightShift_Tuning_Portal_READY.zip\"",
  });
  fs.createReadStream(SITE_ZIP_FILE).pipe(res);
}

async function vehicleCreate(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const parsed = await readMultipart(req);
  const make = clean(parsed.fields.make);
  const model = clean(parsed.fields.model);
  if (!make || !model) return sendJson(res, 400, { error: "Марка и модел са задължителни." });
  db.counters.vehicle = Number(db.counters.vehicle || 0) + 1;
  const vehicle = {
    id: `VEH-${String(db.counters.vehicle).padStart(6, "0")}`,
    userId: user.id,
    userEmail: user.email,
    make,
    model,
    year: clean(parsed.fields.year),
    vin: clean(parsed.fields.vin),
    engine: clean(parsed.fields.engine),
    gearbox: clean(parsed.fields.gearbox),
    ecu: clean(parsed.fields.ecu),
    plate: clean(parsed.fields.plate),
    photo: parsed.files.photo?.[0] || null,
    createdAt: now(),
  };
  db.vehicles.push(vehicle);
  saveDb();
  sendJson(res, 201, { vehicle });
}

async function profileAvatar(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const parsed = await readMultipart(req);
  const avatar = parsed.files.avatar?.[0];
  if (!avatar) return sendJson(res, 400, { error: "Avatar image is required." });
  if (!String(avatar.mime || "").startsWith("image/")) return sendJson(res, 400, { error: "Profile photo must be an image." });
  user.avatar = avatar.path;
  user.updatedAt = now();
  saveDb();
  sendJson(res, 200, { user: publicUser(user) });
}

async function offerRespond(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const offer = db.offers.find((item) => item.id === clean(body.offerId));
  if (!offer) return sendJson(res, 404, { error: "Offer not found." });
  if (user.role !== "admin" && offer.userEmail !== user.email && offer.userId !== user.id) return sendJson(res, 403, { error: "No access to offer." });
  const action = clean(body.action);
  if (!["accept", "reject"].includes(action)) return sendJson(res, 400, { error: "Invalid action." });
  if (action === "reject") {
    offer.status = "rejected";
    offer.respondedAt = now();
    notify(config.adminEmail, "Offer rejected", `${offer.id} was rejected by ${user.email}.`, { type: "offer", ref: offer.id });
    saveDb();
    return sendJson(res, 200, { offer, user: publicUser(user) });
  }
  const credits = Number(offer.credits || 0);
  if (user.credits < credits) return sendJson(res, 400, { error: `Need ${credits} credits to accept this offer.` });
  user.credits -= credits;
  offer.status = "accepted";
  offer.paidAt = now();
  db.creditTransactions.push({
    id: id("CR"),
    userId: user.id,
    userEmail: user.email,
    change: -credits,
    reason: `Offer ${offer.id}`,
    status: "Paid with credits",
    createdAt: now(),
  });
  notify(config.adminEmail, "Offer accepted", `${offer.id} was accepted by ${user.email}.`, { type: "offer", ref: offer.id });
  saveDb();
  sendJson(res, 200, { offer, user: publicUser(user) });
}

async function ticketCreate(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const orderRef = clean(body.orderRef);
  const subject = clean(body.subject) || (orderRef ? `Ticket for ${orderRef}` : "Support ticket");
  const message = clean(body.message);
  if (!message) return sendJson(res, 400, { error: "Message is required." });
  const ticket = createTicket({ user, orderRef, subject, message, openedBy: user.role });
  saveDb();
  sendJson(res, 201, { ticket });
}

async function ticketReply(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const ticket = db.tickets.find((item) => item.id === clean(body.ticketId));
  if (!ticket) return sendJson(res, 404, { error: "Ticket not found." });
  if (user.role !== "admin" && ticket.userId !== user.id) return sendJson(res, 403, { error: "No access to ticket." });
  const message = clean(body.message);
  if (!message) return sendJson(res, 400, { error: "Message is required." });
  ticket.messages.push({ id: id("MSG"), by: user.role, email: user.email, message, createdAt: now() });
  if (user.role === "admin") {
    ticket.status = ticket.status === "closed" ? "closed" : "progress";
  } else {
    ticket.status = "open";
  }
  ticket.statusLabel = ticketStatusLabels[ticket.status] || ticket.status.toUpperCase();
  ticket.updatedAt = now();
  notify(user.role === "admin" ? ticket.userEmail : config.adminEmail, "Ticket update", `${ticket.ref}: ${message}`);
  saveDb();
  sendJson(res, 200, { ticket });
}

async function adminEcuOrderStatus(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const order = db.ecuOrders.find((item) => item.id === clean(body.orderId) || item.ref === clean(body.orderRef));
  if (!order) return sendJson(res, 404, { error: "Order not found." });
  const status = clean(body.status);
  if (!ecuStatusLabels[status]) return sendJson(res, 400, { error: "Invalid status." });
  if (status === "cancelled" && clean(body.cancelReason)) order.cancelReason = clean(body.cancelReason);
  if (status.startsWith("pending")) {
    order.pendingReason = status;
    if (body.message !== false) {
      const text = pendingMessage(status, order);
      if (text) notify(order.userEmail, "ECU order pending", `${order.ref}: ${text}`, { type: "ecu-order", ref: order.ref });
    }
  }
  order.status = status;
  order.statusLabel = ecuStatusLabels[status];
  order.updatedAt = now();
  order.statusHistory ||= [];
  order.statusHistory.push({ status, label: ecuStatusLabels[status], by: admin.email, createdAt: now() });
  notify(order.userEmail, "ECU order status", `${order.ref}: ${ecuStatusLabels[status]}`, { type: "ecu-order", ref: order.ref });
  saveDb();
  sendJson(res, 200, { order });
}

async function adminEcuOrderUpload(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const parsed = await readMultipart(req);
  const order = db.ecuOrders.find((item) => item.id === clean(parsed.fields.orderId) || item.ref === clean(parsed.fields.orderRef));
  if (!order) return sendJson(res, 404, { error: "Order not found." });
  const readyFile = parsed.files.readyFile?.[0];
  if (!readyFile) return sendJson(res, 400, { error: "Ready file is required." });

  const total = Number(parsed.fields.creditsDue);
  const creditsDue = Number.isFinite(total) && total >= 0 ? total : Number(order.creditsDue || order.creditsEstimated || 0);
  order.creditsDue = creditsDue;
  order.readyFiles ||= [];
  order.readyFiles.push({ ...readyFile, uploadedAt: now(), uploadedBy: admin.email });
  order.adminNotes = clean(parsed.fields.adminNotes) || order.adminNotes || "";
  applyExtraOptions(order, parsed.fields.extraOptions);

  const user = db.users.find((item) => item.id === order.userId);
  if (!user) return sendJson(res, 404, { error: "User not found." });
  const remaining = Math.max(0, creditsDue - Number(order.creditsCharged || 0));
  if (remaining > 0 && user.credits >= remaining) {
    chargeForOrder(order, user, remaining, admin.email);
    order.downloadUnlocked = true;
    order.status = "uploaded";
    order.statusLabel = ecuStatusLabels.uploaded;
    notify(user.email, "File ready", `${order.ref}: your tuned file is ready and unlocked.`, { type: "ecu-order", ref: order.ref });
  } else if (remaining > 0) {
    order.downloadUnlocked = false;
    order.status = "uploaded_locked";
    order.statusLabel = ecuStatusLabels.uploaded_locked;
    order.requiredCredits = remaining;
    notify(user.email, "File ready - credits needed", `${order.ref}: your file is ready. Add ${remaining} credits and press Unlock file.`, { type: "ecu-order", ref: order.ref });
  } else {
    order.downloadUnlocked = true;
    order.status = "uploaded";
    order.statusLabel = ecuStatusLabels.uploaded;
    notify(user.email, "File ready", `${order.ref}: your tuned file is ready for download.`, { type: "ecu-order", ref: order.ref });
  }
  order.updatedAt = now();
  order.statusHistory ||= [];
  order.statusHistory.push({ status: order.status, label: order.statusLabel, by: admin.email, createdAt: now() });
  saveDb();
  sendJson(res, 200, { order, user: publicUser(user) });
}

async function ecuOrderUnlock(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const order = db.ecuOrders.find((item) => item.id === clean(body.orderId) || item.ref === clean(body.orderRef));
  if (!order) return sendJson(res, 404, { error: "Order not found." });
  if (user.role !== "admin" && order.userId !== user.id) return sendJson(res, 403, { error: "No access to order." });
  const remaining = Math.max(0, Number(order.creditsDue || 0) - Number(order.creditsCharged || 0));
  if (!order.readyFiles?.length) return sendJson(res, 400, { error: "File is not uploaded yet." });
  if (remaining > 0) {
    if (user.credits < remaining) return sendJson(res, 400, { error: `Need ${remaining} more credits to unlock this file.` });
    chargeForOrder(order, user, remaining, user.email);
  }
  order.downloadUnlocked = true;
  order.status = "uploaded";
  order.statusLabel = ecuStatusLabels.uploaded;
  order.updatedAt = now();
  notify(order.userEmail, "File unlocked", `${order.ref}: download is available.`, { type: "ecu-order", ref: order.ref });
  saveDb();
  sendJson(res, 200, { order, user: publicUser(user) });
}

function ecuOrderDownload(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const url = new URL(req.url, `http://${req.headers.host}`);
  const order = db.ecuOrders.find((item) => item.id === clean(url.searchParams.get("id")) || item.ref === clean(url.searchParams.get("ref")));
  if (!order) return sendText(res, 404, "Order not found");
  if (user.role !== "admin" && order.userId !== user.id) return sendText(res, 403, "Forbidden");
  if (user.role !== "admin" && !order.downloadUnlocked) return sendText(res, 403, "File is locked");
  const file = order.readyFiles?.[order.readyFiles.length - 1];
  if (!file) return sendText(res, 404, "File not uploaded");
  const resolved = path.resolve(PRIVATE_DOWNLOAD_DIR, file.storedName);
  if (!resolved.startsWith(PRIVATE_DOWNLOAD_DIR) || !fs.existsSync(resolved)) return sendText(res, 404, "File missing");
  res.writeHead(200, {
    "Content-Type": file.mime || "application/octet-stream",
    "Content-Disposition": `attachment; filename="${encodeURIComponent(file.originalName || `${order.ref}.bin`)}"`,
  });
  fs.createReadStream(resolved).pipe(res);
}

async function adminEcuOrderNotes(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const order = db.ecuOrders.find((item) => item.id === clean(body.orderId) || item.ref === clean(body.orderRef));
  if (!order) return sendJson(res, 404, { error: "Order not found." });
  order.adminNotes = clean(body.notes);
  order.updatedAt = now();
  saveDb();
  sendJson(res, 200, { order });
}

function adminEcuOrderSourceFile(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const url = new URL(req.url, `http://${req.headers.host}`);
  const order = db.ecuOrders.find((item) => item.id === clean(url.searchParams.get("orderId")) || item.ref === clean(url.searchParams.get("orderRef")));
  if (!order) return sendText(res, 404, "Order not found");
  const group = clean(url.searchParams.get("group"));
  const index = Number(url.searchParams.get("index") || 0);
  const allowed = new Set(["ecuFile", "ecu2File", "supportFiles"]);
  if (!allowed.has(group)) return sendText(res, 400, "Invalid file group");
  const file = order.files?.[group]?.[index];
  if (!file) return sendText(res, 404, "File not found");
  if (order.status === "waiting_for_turn") {
    order.status = "progress";
    order.statusLabel = ecuStatusLabels.progress;
    order.updatedAt = now();
    order.statusHistory ||= [];
    order.statusHistory.push({ status: "progress", label: ecuStatusLabels.progress, by: admin.email, createdAt: now(), reason: "Source file downloaded" });
    notify(order.userEmail, "ECU order status", `${order.ref}: ${ecuStatusLabels.progress}`, { type: "ecu-order", ref: order.ref });
    saveDb();
  }
  const resolved = path.resolve(UPLOAD_DIR, file.storedName);
  if (!resolved.startsWith(UPLOAD_DIR) || !fs.existsSync(resolved)) return sendText(res, 404, "File missing");
  res.writeHead(200, {
    "Content-Type": file.mime || "application/octet-stream",
    "Content-Disposition": `attachment; filename="${encodeURIComponent(file.originalName || `${order.ref}.bin`)}"`,
  });
  fs.createReadStream(resolved).pipe(res);
}

async function adminTuningOption(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const option = db.tuningOptions.find((item) => item.id === clean(body.id));
  if (!option) return sendJson(res, 404, { error: "Option not found." });
  const credits = Number(body.credits);
  if (!Number.isFinite(credits) || credits < 0) return sendJson(res, 400, { error: "Invalid credits." });
  option.credits = credits;
  option.active = body.active !== false;
  option.updatedAt = now();
  saveDb();
  sendJson(res, 200, { option });
}

function chargeForOrder(order, user, credits, by) {
  const amount = Number(credits || 0);
  if (amount <= 0) return;
  user.credits -= amount;
  order.creditsCharged = Number(order.creditsCharged || 0) + amount;
  order.requiredCredits = Math.max(0, Number(order.creditsDue || 0) - Number(order.creditsCharged || 0));
  db.creditTransactions.push({
    id: id("CR"),
    userId: user.id,
    userEmail: user.email,
    change: -amount,
    reason: `ECU file unlock ${order.ref}`,
    status: "Paid with credits",
    createdAt: now(),
    by,
  });
}

function applyExtraOptions(order, value) {
  const ids = String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (!ids.length) return;
  order.options ||= [];
  for (const idValue of ids) {
    if (order.options.some((item) => item.id === idValue)) continue;
    const option = db.tuningOptions.find((item) => item.id === idValue);
    if (option) order.options.push({ id: option.id, title: option.title, credits: Number(option.credits || 0), addedByAdmin: true });
  }
}

function pendingMessage(status, order) {
  const car = `${order.car?.make || ""} ${order.car?.model || ""}`.trim();
  const messages = {
    pending_development: `For ${car || order.ref}, we do not currently have a fully developed version for this exact setup. We are moving the file to development and need additional time to prepare and verify a stable solution.`,
    pending_info: "We need more correct vehicle/project information before we can continue safely. Please reply in the ticket with the requested details.",
    pending_confirmation: "We are waiting for your confirmation before continuing with this file.",
    pending_read: "The uploaded read is not suitable for final tuning, or we need the correct ECU/ACM/DCU read. Please upload a correct read so we can continue.",
    pending: "Your order is pending while we verify the next step.",
  };
  return messages[status] || messages.pending;
}

async function adminTicketStatus(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const ticket = db.tickets.find((item) => item.id === clean(body.ticketId) || item.ref === clean(body.ticketRef));
  if (!ticket) return sendJson(res, 404, { error: "Ticket not found." });
  const status = clean(body.status);
  if (!ticketStatusLabels[status]) return sendJson(res, 400, { error: "Invalid status." });
  ticket.status = status;
  ticket.statusLabel = ticketStatusLabels[status];
  ticket.updatedAt = now();
  notify(ticket.userEmail, "Ticket status", `${ticket.ref}: ${ticket.statusLabel}`, { type: "ticket", ref: ticket.ref });
  saveDb();
  sendJson(res, 200, { ticket });
}

async function ticketStatus(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const ticket = db.tickets.find((item) => item.id === clean(body.ticketId) || item.ref === clean(body.ticketRef));
  if (!ticket) return sendJson(res, 404, { error: "Ticket not found." });
  if (user.role !== "admin" && ticket.userId !== user.id) return sendJson(res, 403, { error: "No access to ticket." });
  if (user.role !== "admin" && clean(body.status) !== "open") return sendJson(res, 403, { error: "Only admin can set this status." });
  ticket.status = clean(body.status) || "open";
  ticket.statusLabel = ticketStatusLabels[ticket.status] || "OPEN";
  ticket.updatedAt = now();
  saveDb();
  sendJson(res, 200, { ticket });
}

async function adminTicketNotes(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const ticket = db.tickets.find((item) => item.id === clean(body.ticketId) || item.ref === clean(body.ticketRef));
  if (!ticket) return sendJson(res, 404, { error: "Ticket not found." });
  ticket.adminNotes = clean(body.notes);
  ticket.updatedAt = now();
  saveDb();
  sendJson(res, 200, { ticket });
}

async function notificationRead(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const notification = db.notifications.find((item) => item.id === clean(body.id) && item.email === user.email);
  if (!notification) return sendJson(res, 404, { error: "Notification not found." });
  notification.read = true;
  saveDb();
  sendJson(res, 200, { notification });
}

async function notificationReadAll(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  for (const notification of db.notifications) {
    if (notification.email === user.email) notification.read = true;
  }
  saveDb();
  sendJson(res, 200, { ok: true });
}

async function notificationClear(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const before = db.notifications.length;
  db.notifications = db.notifications.filter((notification) => notification.email !== user.email);
  saveDb();
  sendJson(res, 200, { ok: true, removed: before - db.notifications.length });
}

async function adminOpenTicketForOrder(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const order = db.ecuOrders.find((item) => item.id === clean(body.orderId) || item.ref === clean(body.orderRef));
  if (!order) return sendJson(res, 404, { error: "Order not found." });
  const user = db.users.find((item) => item.id === order.userId);
  if (!user) return sendJson(res, 404, { error: "User not found." });
  const ticket = createTicket({
    user,
    orderRef: order.ref,
    subject: clean(body.subject) || `Р’СЉРїСЂРѕСЃ РїРѕ ${order.ref}`,
    message: clean(body.message) || `РћС‚РІРѕСЂРµРЅ С‚РёРєРµС‚ РїРѕ РїРѕСЂСЉС‡РєР° ${order.ref}.`,
    openedBy: "admin",
  });
  saveDb();
  sendJson(res, 201, { ticket });
}

function createTicket({ user, orderRef, subject, message, openedBy }) {
  db.counters.ticket = Number(db.counters.ticket || 0) + 1;
  const ticket = {
    id: id("TCK"),
    ref: `TCK-${String(db.counters.ticket).padStart(6, "0")}`,
    orderRef,
    userId: user.id,
    userEmail: user.email,
    subject,
    status: "open",
    openedBy,
    messages: [{ id: id("MSG"), by: openedBy, email: openedBy === "admin" ? config.adminEmail : user.email, message, createdAt: now() }],
    createdAt: now(),
    updatedAt: now(),
  };
  db.tickets.push(ticket);
  notify(user.email, "РќРѕРІ С‚РёРєРµС‚", `${ticket.ref}: ${subject}`);
  if (openedBy !== "admin") notify(config.adminEmail, "РќРѕРІ РєР»РёРµРЅС‚СЃРєРё С‚РёРєРµС‚", `${ticket.ref}: ${subject}`);
  return ticket;
}

function buildFileStats() {
  const nowDate = new Date();
  const startOfDay = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const startOfYesterday = new Date(startOfDay); startOfYesterday.setDate(startOfYesterday.getDate() - 1);
  const startOfWeek = new Date(startOfDay); startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7));
  const startOfLastWeek = new Date(startOfWeek); startOfLastWeek.setDate(startOfLastWeek.getDate() - 7);
  const startOfMonth = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1);
  const startOfLastMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() - 1, 1);
  const startOfNextMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 1);
  const countBetween = (start, end) => db.ecuOrders.filter((order) => {
    const date = new Date(order.createdAt);
    return date >= start && date < end;
  }).length;
  return {
    today: countBetween(startOfDay, new Date(startOfDay.getTime() + 86400000)),
    yesterday: countBetween(startOfYesterday, startOfDay),
    thisWeek: countBetween(startOfWeek, new Date(startOfWeek.getTime() + 7 * 86400000)),
    lastWeek: countBetween(startOfLastWeek, startOfWeek),
    thisMonth: countBetween(startOfMonth, startOfNextMonth),
    lastMonth: countBetween(startOfLastMonth, startOfMonth),
  };
}

async function purchase(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const title = clean(body.title);
  const cost = Number(body.cost);
  if (!title || !Number.isFinite(cost) || cost <= 0) return sendJson(res, 400, { error: "РќРµРІР°Р»РёРґРЅР° РїРѕРєСѓРїРєР°." });
  if (user.credits < cost) return sendJson(res, 400, { error: "РќРµРґРѕСЃС‚Р°С‚СЉС‡РµРЅ РєСЂРµРґРёС‚РµРЅ Р±Р°Р»Р°РЅСЃ." });

  user.credits -= cost;
  const order = {
    id: id("BUY"),
    userId: user.id,
    userEmail: user.email,
    title,
    credits: cost,
    statusKey: "paid_credits",
    status: "РџР»Р°С‚РµРЅРѕ СЃ РєСЂРµРґРёС‚Рё",
    createdAt: now(),
  };
  db.orders.push(order);
  db.creditTransactions.push({
    id: id("CR"),
    userId: user.id,
    userEmail: user.email,
    change: -cost,
    reason: title,
    status: "РџР»Р°С‚РµРЅРѕ СЃ РєСЂРµРґРёС‚Рё",
    createdAt: now(),
  });
  notify(user.email, "РЈСЃРїРµС€РЅР° РїРѕРєСѓРїРєР°", `РџРѕРєСѓРїРєР°С‚Р° "${title}" Рµ РїР»Р°С‚РµРЅР° СЃ ${cost} РєСЂРµРґРёС‚Р°.`);
  saveDb();
  sendJson(res, 200, { user: publicUser(user), order });
}

async function payment(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const parsed = await readMultipart(req);
  const packageId = clean(parsed.fields.packageId);
  const pack = db.creditPackages.find((item) => item.id === packageId && item.active);
  if (!pack) return sendJson(res, 400, { error: "РР·Р±РµСЂРµС‚Рµ РІР°Р»РёРґРµРЅ РєСЂРµРґРёС‚РµРЅ РїР°РєРµС‚." });
  const file = parsed.files.document?.[0];
  if (!file) return sendJson(res, 400, { error: "РљР°С‡РµС‚Рµ РїР»Р°С‚РµР¶РµРЅ РґРѕРєСѓРјРµРЅС‚." });

  const paymentOrder = {
    id: id("PAY"),
    userId: user.id,
    userEmail: user.email,
    packageId: pack.id,
    credits: pack.credits,
    bonus: Number(pack.bonus || 0),
    price: pack.price,
    packageLabel: `${pack.name || "Пакет"} · ${pack.credits} кредита`,
    status: "РћС‡Р°РєРІР° РїРѕС‚РІСЉСЂР¶РґРµРЅРёРµ",
    document: file,
    createdAt: now(),
  };
  db.payments.push(paymentOrder);
  notify(user.email, "РџР»Р°С‰Р°РЅРµ РѕС‡Р°РєРІР° РїРѕС‚РІСЉСЂР¶РґРµРЅРёРµ", `РџРѕСЂСЉС‡РєР° ${paymentOrder.id} РѕС‡Р°РєРІР° Р°РґРјРёРЅ РїСЂРµРіР»РµРґ.`);
  notify(config.adminEmail, "РќРѕРІРѕ РїР»Р°С‰Р°РЅРµ Р·Р° РїРѕС‚РІСЉСЂР¶РґРµРЅРёРµ", `РџРѕС‚СЂРµР±РёС‚РµР» ${user.email} РєР°С‡Рё РґРѕРєСѓРјРµРЅС‚ Р·Р° ${pack.credits} РєСЂРµРґРёС‚Р°.`);
  saveDb();
  sendJson(res, 201, { payment: paymentOrder });
}

async function inquiry(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const parsed = await readMultipart(req);
  const service = clean(parsed.fields.service);
  const part = clean(parsed.fields.part);
  const description = clean(parsed.fields.description);
  if (!service || !part || !description) return sendJson(res, 400, { error: "РџРѕРїСЉР»РЅРµС‚Рµ СѓСЃР»СѓРіР°С‚Р°, РґРµС‚Р°Р№Р»Р° Рё РѕРїРёСЃР°РЅРёРµС‚Рѕ." });

  const request = {
    id: id("REQ"),
    userId: user.id,
    userEmail: user.email,
    name: clean(parsed.fields.name) || user.name,
    phone: clean(parsed.fields.phone),
    service,
    part,
    description,
    photos: parsed.files.photos || [],
    offerCredits: null,
    status: "Р’ РїСЂРѕС†РµСЃ",
    createdAt: now(),
  };
  db.inquiries.push(request);
  if (service.toLowerCase().includes("хидро")) db.hydroRequests.push(request);
  else if (service.toLowerCase().includes("боя")) db.paintRequests.push(request);
  notify(user.email, "РР·РїСЂР°С‚РµРЅРѕ Р·Р°РїРёС‚РІР°РЅРµ", `Р—Р°РїРёС‚РІР°РЅРµ ${request.id} Рµ РёР·РїСЂР°С‚РµРЅРѕ РєСЉРј NightShift Tuning.`);
  notify(config.adminEmail, "РќРѕРІРѕ Р·Р°РїРёС‚РІР°РЅРµ", `${user.email} РёР·РїСЂР°С‚Рё Р·Р°РїРёС‚РІР°РЅРµ Р·Р° ${service}.`);
  saveDb();
  sendJson(res, 201, { inquiry: request });
}

async function adminCredits(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const email = clean(body.email).toLowerCase();
  const change = Number(body.change);
  const reason = clean(body.reason) || "Р СЉС‡РЅР° Р°РґРјРёРЅ РєРѕСЂРµРєС†РёСЏ";
  const user = db.users.find((item) => item.email === email);
  if (!user) return sendJson(res, 404, { error: "РџРѕС‚СЂРµР±РёС‚РµР»СЏС‚ РЅРµ Рµ РЅР°РјРµСЂРµРЅ." });
  if (!Number.isFinite(change) || change === 0) return sendJson(res, 400, { error: "РќРµРІР°Р»РёРґРЅР° РїСЂРѕРјСЏРЅР° РЅР° РєСЂРµРґРёС‚Рё." });
  if (user.credits + change < 0) return sendJson(res, 400, { error: "Р‘Р°Р»Р°РЅСЃСЉС‚ РЅРµ РјРѕР¶Рµ РґР° СЃС‚Р°РЅРµ РѕС‚СЂРёС†Р°С‚РµР»РµРЅ." });

  user.credits += change;
  db.creditTransactions.push({
    id: id("CR"),
    userId: user.id,
    userEmail: user.email,
    adminId: admin.id,
    change,
    reason,
    status: "РџРѕС‚РІСЉСЂРґРµРЅРѕ",
    createdAt: now(),
  });
  notify(user.email, "РџСЂРѕРјСЏРЅР° РЅР° РєСЂРµРґРёС‚РµРЅ Р±Р°Р»Р°РЅСЃ", `Р‘Р°Р»Р°РЅСЃСЉС‚ РІРё Рµ РїСЂРѕРјРµРЅРµРЅ СЃ ${change} РєСЂРµРґРёС‚Р°. РџСЂРёС‡РёРЅР°: ${reason}.`);
  saveDb();
  sendJson(res, 200, { user: publicUser(user) });
}

function adminUserDetail(req, res, url) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const userId = clean(url.searchParams.get("userId"));
  const email = clean(url.searchParams.get("email")).toLowerCase();
  const user = db.users.find((item) => item.id === userId || item.email === email);
  if (!user) return sendJson(res, 404, { error: "User not found." });
  sendJson(res, 200, {
    user: publicUser(user),
    creditHistory: db.creditTransactions.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    payments: db.payments.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    orders: db.orders.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    ecuOrders: db.ecuOrders.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    tickets: db.tickets.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    inquiries: db.inquiries.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    offers: db.offers.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    vehicles: db.vehicles.filter((item) => item.userId === user.id || item.userEmail === user.email).slice(-100).reverse(),
    notifications: db.notifications.filter((item) => item.email === user.email).slice(-100).reverse(),
  });
}

async function adminUserUpdate(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const user = db.users.find((item) => item.id === clean(body.userId) || item.email === clean(body.email).toLowerCase());
  if (!user) return sendJson(res, 404, { error: "User not found." });

  const oldSnapshot = { name: user.name, phone: user.phone, role: user.role, credits: Number(user.credits || 0) };
  if (typeof body.name === "string") user.name = clean(body.name);
  if (typeof body.phone === "string") user.phone = clean(body.phone);
  if (typeof body.role === "string") user.role = clean(body.role) || user.role;

  if (body.credits !== undefined && body.credits !== "") {
    const nextCredits = Number(body.credits);
    if (!Number.isFinite(nextCredits) || nextCredits < 0) return sendJson(res, 400, { error: "Invalid credit balance." });
    const previousCredits = Number(user.credits || 0);
    const change = nextCredits - previousCredits;
    if (change !== 0) {
      user.credits = nextCredits;
      db.creditTransactions.push({
        id: id("CR"),
        userId: user.id,
        userEmail: user.email,
        adminId: admin.id,
        change,
        reason: clean(body.reason) || "Admin balance correction",
        status: "Confirmed",
        createdAt: now(),
      });
      notify(user.email, "Credit balance updated", `Your balance was changed by ${change} credits. Reason: ${clean(body.reason) || "Admin correction"}.`);
    }
  }

  user.updatedAt = now();
  addAdminLog(admin, "user.update", {
    targetUserId: user.id,
    targetEmail: user.email,
    before: oldSnapshot,
    after: { name: user.name, phone: user.phone, role: user.role, credits: Number(user.credits || 0) },
  });
  saveDb();
  sendJson(res, 200, { user: publicUser(user) });
}

async function adminGenericUpdate(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const type = clean(body.type);
  const itemId = clean(body.id);
  const next = body.data;
  if (!next || typeof next !== "object" || Array.isArray(next)) return sendJson(res, 400, { error: "Invalid data." });
  if (["adminLogs", "users"].includes(type)) return sendJson(res, 400, { error: "This record type is read only here." });

  const replaceIn = (collection) => {
    const index = collection.findIndex((item) => String(item.id) === String(itemId));
    if (index === -1) return false;
    collection[index] = { ...collection[index], ...next, id: collection[index].id };
    return true;
  };

  let updated = false;
  if (type === "settings") {
    db.settings ||= {};
    if (!itemId) return sendJson(res, 400, { error: "Missing settings key." });
    db.settings[itemId] = { ...(db.settings[itemId] || {}), ...next };
    updated = true;
  } else {
    const map = {
      payments: [db.payments],
      inquiries: [db.inquiries, db.paintRequests, db.hydroRequests],
      offers: [db.offers],
      ecuProducts: [db.ecuProducts],
      appVersions: [db.appVersions, db.appProducts],
      galleryItems: [db.galleryItems],
      promoCodes: [db.promoCodes],
      notifications: [db.notifications],
    };
    const collections = map[type];
    if (!collections) return sendJson(res, 400, { error: "Unsupported record type." });
    collections.filter(Array.isArray).forEach((collection) => {
      updated = replaceIn(collection) || updated;
    });
  }

  if (!updated) return sendJson(res, 404, { error: "Record not found." });
  addAdminLog(admin, "generic.update", { type, id: itemId });
  saveDb();
  sendJson(res, 200, { ok: true });
}

async function adminHomeUpdate(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  db.settings.home = {
    ...db.settings.home,
    eyebrow: clean(body.eyebrow),
    title: clean(body.title),
    subtitle: clean(body.subtitle),
    primaryButton: clean(body.primaryButton),
    secondaryButton: clean(body.secondaryButton),
    thirdButton: clean(body.thirdButton),
  };
  addAdminLog(admin, "home.update", db.settings.home);
  saveDb();
  sendJson(res, 200, { settings: db.settings });
}

async function adminPackageUpdate(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const pack = db.creditPackages.find((item) => item.id === clean(body.id));
  if (!pack) return sendJson(res, 404, { error: "Package not found." });
  pack.name = clean(body.name) || pack.name;
  pack.credits = Number(body.credits || pack.credits);
  pack.price = clean(body.price) || pack.price;
  pack.bonus = Number(body.bonus || 0);
  pack.description = clean(body.description);
  pack.active = body.active !== false && body.active !== "false";
  addAdminLog(admin, "package.update", { id: pack.id });
  saveDb();
  sendJson(res, 200, { package: pack });
}

async function adminProductUpdate(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const type = clean(body.type);
  const list = type === "app" ? db.appProducts : db.ecuProducts;
  const item = list.find((entry) => entry.id === clean(body.id));
  if (!item) return sendJson(res, 404, { error: "Product not found." });
  item.title = clean(body.title) || item.title;
  item.description = clean(body.description) || item.description || "";
  item.credits = Number(body.credits || item.credits || 0);
  item.status = clean(body.status) || item.status || "active";
  item.active = item.status !== "hidden";
  if (type === "ecu") {
    item.make = clean(body.make) || item.make;
    item.model = clean(body.model) || item.model;
    item.engine = clean(body.engine) || item.engine;
    item.service = clean(body.service) || item.service;
    item.eta = clean(body.eta) || item.eta;
  } else {
    item.license = clean(body.license) || item.license;
  }
  addAdminLog(admin, "product.update", { type, id: item.id });
  saveDb();
  sendJson(res, 200, { product: item });
}

async function adminInquiryReply(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const inquiry = [...db.inquiries, ...db.paintRequests, ...db.hydroRequests].find((item) => item.id === clean(body.inquiryId));
  if (!inquiry) return sendJson(res, 404, { error: "Inquiry not found." });
  inquiry.status = clean(body.status) || inquiry.status || "В процес";
  inquiry.adminReply = clean(body.reply);
  inquiry.offerCredits = body.offerCredits === "" || body.offerCredits === undefined ? inquiry.offerCredits : Number(body.offerCredits);
  inquiry.updatedAt = now();
  if (inquiry.userEmail) notify(inquiry.userEmail, "Отговор по запитване", inquiry.adminReply || `Запитване ${inquiry.id}: ${inquiry.status}`, { type: "inquiry", ref: inquiry.id });
  addAdminLog(admin, "inquiry.reply", { id: inquiry.id, status: inquiry.status });
  saveDb();
  sendJson(res, 200, { inquiry });
}

async function adminNewsPost(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const { fields, files } = await readPostInput(req);
  const body = fields;
  const title = clean(body.title);
  const postBody = clean(body.body);
  if (!title || !postBody) return sendJson(res, 400, { error: "Title and text are required." });
  const post = {
    id: id("NEWS"),
    title,
    body: postBody,
    authorEmail: admin.email,
    likes: [],
    dislikes: [],
    comments: [],
    media: files.media || [],
    pinned: body.pinned === true || body.pinned === "true",
    createdAt: now(),
  };
  db.newsPosts.push(post);
  addAdminLog(admin, "news.create", { id: post.id });
  saveDb();
  sendJson(res, 201, { post });
}

async function forumTopicCreate(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const { fields, files } = await readPostInput(req);
  const body = fields;
  const title = clean(body.title);
  const text = clean(body.body);
  const blocked = blockedPublicText(`${title} ${text}`);
  if (blocked) return sendJson(res, 400, { error: blocked });
  if (!title || !text) return sendJson(res, 400, { error: "Попълнете заглавие и текст." });
  const topic = {
    id: id("FORUM"),
    title,
    body: text,
    userId: user.id,
    userEmail: user.email,
    authorName: user.name || user.email,
    media: files.media || [],
    replies: [],
    createdAt: now(),
    updatedAt: now(),
  };
  db.forumTopics.push(topic);
  saveDb();
  sendJson(res, 201, { topic });
}

async function forumReply(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const topic = db.forumTopics.find((item) => item.id === clean(body.topicId));
  if (!topic) return sendJson(res, 404, { error: "Topic not found." });
  const text = clean(body.message);
  const blocked = blockedPublicText(text);
  if (blocked) return sendJson(res, 400, { error: blocked });
  if (!text) return sendJson(res, 400, { error: "Напишете съобщение." });
  topic.replies ||= [];
  topic.replies.push({ id: id("REP"), userId: user.id, userEmail: user.email, authorName: user.name || user.email, message: text, createdAt: now() });
  topic.updatedAt = now();
  saveDb();
  sendJson(res, 201, { topic });
}

async function newsReact(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const post = db.newsPosts.find((item) => item.id === clean(body.postId));
  if (!post) return sendJson(res, 404, { error: "Post not found." });
  post.likes ||= [];
  post.dislikes ||= [];
  post.likes = post.likes.filter((idValue) => idValue !== user.id);
  post.dislikes = post.dislikes.filter((idValue) => idValue !== user.id);
  if (body.reaction === "like") post.likes.push(user.id);
  if (body.reaction === "dislike") post.dislikes.push(user.id);
  saveDb();
  sendJson(res, 200, { post });
}

async function newsComment(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readJson(req);
  const post = db.newsPosts.find((item) => item.id === clean(body.postId));
  if (!post) return sendJson(res, 404, { error: "Post not found." });
  const message = clean(body.message);
  const blocked = blockedPublicText(message);
  if (blocked) return sendJson(res, 400, { error: blocked });
  if (!message) return sendJson(res, 400, { error: "Напишете коментар." });
  post.comments ||= [];
  post.comments.push({ id: id("COM"), userId: user.id, userEmail: user.email, authorName: user.name || user.email, message, createdAt: now() });
  saveDb();
  sendJson(res, 201, { post });
}

async function adminPackage(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const credits = Number(body.credits);
  const price = clean(body.price);
  if (!Number.isFinite(credits) || credits <= 0 || !price) return sendJson(res, 400, { error: "РќРµРІР°Р»РёРґРµРЅ РїР°РєРµС‚." });
  const pack = { id: id("PKG"), credits, price, active: true };
  db.creditPackages.push(pack);
  saveDb();
  sendJson(res, 201, { package: pack });
}

async function adminConfirmPayment(req, res, accepted) {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const body = await readJson(req);
  const payment = db.payments.find((item) => item.id === clean(body.paymentId));
  if (!payment) return sendJson(res, 404, { error: "РџР»Р°С‰Р°РЅРµС‚Рѕ РЅРµ Рµ РЅР°РјРµСЂРµРЅРѕ." });
  const paymentStatus = String(payment.status || "").toLowerCase();
  if (payment.reviewedAt) return sendJson(res, 400, { error: "Плащането вече е обработено." });
  if (["потвърдено", "confirmed", "paid", "отказано", "rejected"].includes(paymentStatus)) return sendJson(res, 400, { error: "Плащането вече е обработено." });
  const user = db.users.find((item) => item.id === payment.userId);
  if (!user) return sendJson(res, 404, { error: "РџРѕС‚СЂРµР±РёС‚РµР»СЏС‚ РЅРµ Рµ РЅР°РјРµСЂРµРЅ." });

  payment.reviewedBy = admin.id;
  payment.reviewedAt = now();
  payment.status = accepted ? "РџРѕС‚РІСЉСЂРґРµРЅРѕ" : "РћС‚РєР°Р·Р°РЅРѕ";
  if (accepted) {
    const totalCredits = Number(payment.credits || 0) + Number(payment.bonus || 0);
    user.credits += totalCredits;
    db.creditTransactions.push({
      id: id("CR"),
      userId: user.id,
      userEmail: user.email,
      adminId: admin.id,
      change: totalCredits,
      reason: `РџРѕС‚РІСЉСЂРґРµРЅРѕ РїР»Р°С‰Р°РЅРµ ${payment.id}`,
      status: "РџРѕС‚РІСЉСЂРґРµРЅРѕ",
      createdAt: now(),
    });
  }
  notify(user.email, accepted ? "РџСЂРёРµС‚Рѕ РїР»Р°С‰Р°РЅРµ" : "РћС‚РєР°Р·Р°РЅРѕ РїР»Р°С‰Р°РЅРµ", `РџР»Р°С‰Р°РЅРµ ${payment.id}: ${payment.status}.`);
  saveDb();
  sendJson(res, 200, { payment, user: publicUser(user) });
}

function createSession(res, user) {
  const token = crypto.randomBytes(32).toString("hex");
  db.sessions[token] = { userId: user.id, createdAt: now() };
  saveDb();
  res.setHeader("Set-Cookie", `nst_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 14}`);
}

function getUserFromRequest(req) {
  const token = getCookie(req, "nst_session");
  const session = token ? db.sessions[token] : null;
  if (!session) return null;
  return db.users.find((user) => user.id === session.userId) || null;
}

function requireUser(req, res) {
  const user = getUserFromRequest(req);
  if (!user) sendJson(res, 401, { error: "РўСЂСЏР±РІР° РґР° РІР»РµР·РµС‚Рµ РІ РїСЂРѕС„РёР»Р° СЃРё." });
  return user;
}

function requireAdmin(req, res) {
  const user = requireUser(req, res);
  if (!user) return null;
  if (!["owner", "super_admin", "admin"].includes(user.role)) {
    sendJson(res, 403, { error: "РќСЏРјР°С‚Рµ Р°РґРјРёРЅ РґРѕСЃС‚СЉРї." });
    return null;
  }
  return user;
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    avatar: user.avatar || "",
    role: user.role,
    credits: user.credits,
    createdAt: user.createdAt,
  };
}

function notify(email, subject, message, meta = {}) {
  const notification = {
    id: id("MAIL"),
    email,
    subject,
    message,
    type: meta.type || "general",
    ref: meta.ref || "",
    read: false,
    status: config.smtp.pass && config.smtp.pass !== "PUT_GMAIL_APP_PASSWORD_HERE" ? "Р“РѕС‚РѕРІРѕ Р·Р° SMTP" : "Р—Р°РїРёСЃР°РЅРѕ Р»РѕРєР°Р»РЅРѕ",
    createdAt: now(),
  };
  db.notifications.push(notification);

  if (config.smtp.pass && config.smtp.pass !== "PUT_GMAIL_APP_PASSWORD_HERE") {
    sendMail(email, subject, message)
      .then(() => {
        notification.status = "РР·РїСЂР°С‚РµРЅРѕ";
        notification.sentAt = now();
        saveDb();
      })
      .catch((error) => {
        notification.status = "SMTP РіСЂРµС€РєР°";
        notification.error = error.message;
        saveDb();
      });
  }
}

function addAdminLog(admin, action, details = {}) {
  db.adminLogs ||= [];
  db.adminLogs.push({
    id: id("LOG"),
    action,
    by: admin.email,
    adminId: admin.id,
    details,
    createdAt: now(),
  });
}

function blockedPublicText(value) {
  const text = String(value || "");
  if (/https?:\/\/|www\.|[a-z0-9-]+\.[a-z]{2,}/i.test(text)) return "Във форума не са разрешени линкове.";
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) return "Във форума не са разрешени имейли.";
  if (/(?:\+?\d[\s().-]*){7,}/.test(text)) return "Във форума не са разрешени телефонни номера.";
  return "";
}

async function readPostInput(req) {
  const header = String(req.headers["content-type"] || "");
  if (header.includes("multipart/form-data")) return readMultipart(req);
  return { fields: await readJson(req), files: {} };
}

function sendMail(to, subject, message) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(config.smtp.port, config.smtp.host, { servername: config.smtp.host });
    let buffer = "";
    let step = 0;
    const commands = [
      () => writeSmtp(socket, `EHLO localhost`),
      () => writeSmtp(socket, `AUTH LOGIN`),
      () => writeSmtp(socket, Buffer.from(config.smtp.user).toString("base64")),
      () => writeSmtp(socket, Buffer.from(config.smtp.pass).toString("base64")),
      () => writeSmtp(socket, `MAIL FROM:<${extractEmail(config.smtp.from) || config.smtp.user}>`),
      () => writeSmtp(socket, `RCPT TO:<${to}>`),
      () => writeSmtp(socket, `DATA`),
      () => writeSmtp(socket, buildEmail(to, subject, message)),
      () => writeSmtp(socket, `QUIT`),
    ];

    socket.setTimeout(15000);
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/).filter(Boolean);
      const last = lines[lines.length - 1] || "";
      if (!/^\d{3} /.test(last)) return;
      const code = Number(last.slice(0, 3));
      if (code >= 400) {
        socket.destroy();
        reject(new Error(last));
        return;
      }
      buffer = "";
      if (step < commands.length) {
        commands[step++]();
      } else {
        socket.end();
        resolve();
      }
    });
    socket.on("timeout", () => {
      socket.destroy();
      reject(new Error("SMTP timeout"));
    });
    socket.on("error", reject);
  });
}

function writeSmtp(socket, command) {
  socket.write(`${command}\r\n`);
}

function buildEmail(to, subject, message) {
  return [
    `From: ${config.smtp.from}`,
    `To: ${to}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    message,
    ".",
  ].join("\r\n");
}

function extractEmail(value) {
  return (String(value).match(/<([^>]+)>/) || [])[1] || value;
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  let filePath = decodeURIComponent(url.pathname);
  if (filePath === "/") filePath = "/index.html";
  if (filePath.startsWith("/private-downloads/")) return sendText(res, 403, "Forbidden");
  const resolved = path.resolve(ROOT, `.${filePath}`);
  if (!resolved.startsWith(ROOT)) return sendText(res, 403, "Forbidden");
  fs.readFile(resolved, (error, data) => {
    if (error) return sendText(res, 404, "Not found");
    res.writeHead(200, { "Content-Type": contentType(resolved) });
    res.end(data);
  });
}

function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  return {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
  }[ext] || "application/octet-stream";
}

async function readJson(req) {
  const text = await readBody(req, 1024 * 1024);
  return text ? JSON.parse(text) : {};
}

async function readForm(req) {
  const text = await readBody(req, 1024 * 1024);
  const params = new URLSearchParams(text);
  return Object.fromEntries(params.entries());
}

function redirect(res, location) {
  res.writeHead(303, { Location: location });
  res.end();
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(new Error("Request too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function readBuffer(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(new Error("Request too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readMultipart(req) {
  const contentTypeHeader = req.headers["content-type"] || "";
  const boundaryMatch = contentTypeHeader.match(/boundary=(.+)$/);
  if (!boundaryMatch) return { fields: {}, files: {} };
  const boundary = Buffer.from(`--${boundaryMatch[1]}`);
  const body = await readBuffer(req, MAX_UPLOAD_BYTES);
  const parts = splitBuffer(body, boundary).slice(1, -1);
  const fields = {};
  const files = {};

  for (const part of parts) {
    const cleanPart = trimMultipartPart(part);
    const headerEnd = cleanPart.indexOf(Buffer.from("\r\n\r\n"));
    if (headerEnd === -1) continue;
    const rawHeaders = cleanPart.slice(0, headerEnd).toString("utf8");
    const content = cleanPart.slice(headerEnd + 4);
    const name = (rawHeaders.match(/name="([^"]+)"/) || [])[1];
    const filename = (rawHeaders.match(/filename="([^"]*)"/) || [])[1];
    const mime = (rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i) || [])[1];
    if (!name) continue;
    if (!filename) {
      fields[name] = content.toString("utf8");
      continue;
    }
    if (!filename || content.length === 0) continue;
    const isEcuUpload = ["ecuFile", "ecu2File", "supportFiles", "readyFile"].includes(name);
    if (!isEcuUpload && !ALLOWED_UPLOADS.has(mime)) throw new Error("Unsupported file type");
    const safeName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${path.extname(filename).toLowerCase()}`;
    const targetDir = name === "readyFile" ? PRIVATE_DOWNLOAD_DIR : UPLOAD_DIR;
    const uploadPath = path.join(targetDir, safeName);
    fs.writeFileSync(uploadPath, content);
    files[name] ||= [];
    files[name].push({
      originalName: path.basename(filename),
      storedName: safeName,
      path: name === "readyFile" ? `/api/ecu-orders/download` : `/uploads/${safeName}`,
      mime,
      size: content.length,
    });
  }
  return { fields, files };
}

function splitBuffer(buffer, separator) {
  const result = [];
  let start = 0;
  let index = buffer.indexOf(separator);
  while (index !== -1) {
    result.push(buffer.slice(start, index));
    start = index + separator.length;
    index = buffer.indexOf(separator, start);
  }
  result.push(buffer.slice(start));
  return result;
}

function trimMultipartPart(part) {
  let start = 0;
  let end = part.length;
  while (part[start] === 13 || part[start] === 10) start += 1;
  while (part[end - 1] === 13 || part[end - 1] === 10 || part[end - 1] === 45) end -= 1;
  return part.slice(start, end);
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function getCookie(req, name) {
  const cookies = req.headers.cookie || "";
  return cookies
    .split(";")
    .map((part) => part.trim().split("="))
    .find(([key]) => key === name)?.[1];
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), test);
}

function id(prefix) {
  return `${prefix}-${new Date().toISOString().slice(2, 10).replaceAll("-", "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function now() {
  return new Date().toISOString();
}

function clean(value) {
  return String(value || "").trim().slice(0, 1000);
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
