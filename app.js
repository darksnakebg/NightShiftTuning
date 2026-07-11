const api = {
  async request(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers: options.body instanceof FormData
        ? options.headers
        : { "Content-Type": "application/json", ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Грешка при заявката.");
    return data;
  },
  get(path) { return this.request(path); },
  post(path, body) { return this.request(path, { method: "POST", body: JSON.stringify(body) }); },
  upload(path, body) { return this.request(path, { method: "POST", body }); },
};

const state = {
  data: null,
  selectedPackageId: "",
  wizardStep: 0,
  adminOrderSearch: "",
  adminTicketSearch: "",
  showOrderHistory: false,
  showTicketHistory: false,
  activeOrderId: "",
  activeTicketId: "",
  activeAdminUserDetail: null,
  forumTab: "news",
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const els = {
  authGate: $("#authGate"),
  toast: $("#toast"),
  userLabel: $("#userLabel"),
  menuBtn: $("#menuBtn"),
  menuDropdown: $("#menuDropdown"),
  avatarForm: $("#avatarForm"),
  profilePhotoPreview: $("#profilePhotoPreview"),
  balance: $("#creditBalance"),
  packages: $("#creditPackages"),
  paymentReason: $("#paymentReason"),
  appDownload: $("#appDownloadBtn"),
  tuningOptions: $("#tuningOptions"),
  orderTotal: $("#orderTotal"),
  clientOrders: $("#clientOrders"),
  ticketList: $("#ticketList"),
  homeStats: $("#homeStats"),
  homeTitle: $("#homeTitle"),
  homeSubtitle: $("#homeSubtitle"),
  homePrimaryButton: $("#homePrimaryButton"),
  homeSecondaryButton: $("#homeSecondaryButton"),
  homeThirdButton: $("#homeThirdButton"),
  ecuCatalog: $("#ecuCatalog"),
  ecuSearch: $("#ecuSearch"),
  ecuServiceFilter: $("#ecuServiceFilter"),
  clientOrderSummary: $("#clientOrderSummary"),
  offersList: $("#offersList"),
  profileDashboard: $("#profileDashboard"),
  vehicleForm: $("#vehicleForm"),
  vehicleList: $("#vehicleList"),
  creditsOverview: $("#creditsOverview"),
  creditHistory: $("#creditHistory"),
  vehicleSelect: $("#vehicleSelect"),
  appInfoGrid: $("#appInfoGrid"),
  hydroForm: $("#hydroForm"),
  galleryFilter: $("#galleryFilter"),
  galleryGrid: $("#galleryGrid"),
  adminKpis: $("#adminKpis"),
  adminDashboardTables: $("#adminDashboardTables"),
  adminOrders: $("#adminOrders"),
  adminTickets: $("#adminTickets"),
  adminOptions: $("#adminOptions"),
  fileStats: $("#fileStats"),
  adminUsers: $("#adminUsers"),
  adminPayments: $("#adminPayments"),
  adminInquiries: $("#adminInquiries"),
  adminOffers: $("#adminOffers"),
  adminEcuProducts: $("#adminEcuProducts"),
  adminAppVersions: $("#adminAppVersions"),
  adminGallery: $("#adminGallery"),
  adminPromos: $("#adminPromos"),
  adminSettings: $("#adminSettings"),
  adminHomeForm: $("#adminHomeForm"),
  adminCreditPackages: $("#adminCreditPackages"),
  adminNewsForm: $("#adminNewsForm"),
  newsList: $("#newsList"),
  forumList: $("#forumList"),
  forumTopicForm: $("#forumTopicForm"),
  newsPanel: $("#newsPanel"),
  forumPanel: $("#forumPanel"),
  adminLogs: $("#adminLogs"),
  notificationBtn: $("#notificationBtn"),
  notificationCount: $("#notificationCount"),
  notificationMenu: $("#notificationMenu"),
  adminModal: $("#adminModal"),
  adminModalContent: $("#adminModalContent"),
};

const ecuStatuses = [
  ["waiting_for_turn", "WAITING FOR TURN"],
  ["progress", "PROGRESS"],
  ["pending_development", "PENDING: in development"],
  ["pending_info", "PENDING: waiting for correct info"],
  ["pending_confirmation", "PENDING: waiting for confirmation"],
  ["pending_read", "PENDING: correct read or ACM"],
  ["uploaded", "UPLOADED"],
  ["cancelled", "CANCEL"],
];

const ticketStatuses = [
  ["open", "OPEN"],
  ["progress", "PROGRESS"],
  ["closed", "CLOSE"],
];

function showToast(message) {
  if (!els.toast) {
    alert(message);
    return;
  }
  els.toast.textContent = message;
  els.toast.classList.add("show");
  setTimeout(() => els.toast.classList.remove("show"), 4200);
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString("bg-BG") : "-";
}

function showView(name, updateHash = true) {
  $$(".portal-view").forEach((view) => view.classList.remove("active"));
  $(`#view-${name}`)?.classList.add("active");
  $$("[data-view-link]").forEach((button) => {
    button.classList.toggle("active", button.dataset.viewLink === name);
  });
  $(".main-nav")?.classList.remove("open");
  if (updateHash && location.hash !== `#${name}`) history.replaceState(null, "", `#${name}`);
}

async function loadState() {
  try {
    state.data = await api.get("/api/state");
    document.body.classList.remove("auth-required");
    els.authGate.classList.add("hidden");
    renderAll();
    const requested = location.hash.replace("#", "");
    if (requested && (requested !== "admin" || state.data.user.role === "admin")) showView(requested, false);
    else showView(state.data.user.role === "admin" ? "admin" : "dashboard");
  } catch {
    state.data = null;
    document.body.classList.add("auth-required");
    els.authGate.classList.remove("hidden");
  }
}

async function finishAuth() {
  await loadState();
  if (!state.data?.user) return;
  const target = state.data.user.role === "admin" ? "admin" : "dashboard";
  history.replaceState(null, "", `#${target}`);
  showView(target, false);
  showToast("Входът е успешен.");
}

function bindAuthEvents() {
  if (document.body.dataset.authBound === "true") return;
  document.body.dataset.authBound = "true";

  $$("[data-auth-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      $$("[data-auth-tab]").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      $("#loginForm")?.classList.toggle("hidden", button.dataset.authTab !== "login");
      $("#registerForm")?.classList.toggle("hidden", button.dataset.authTab !== "register");
    });
  });
}

function renderAll() {
  const { user } = state.data;
  renderUserAvatar();
  els.userLabel.title = `${user.name || user.email} · ${user.role === "admin" ? "Админ" : "Клиент"}`;
  els.balance.textContent = user.credits;
  document.body.classList.toggle("is-admin", user.role === "admin");
  renderNotifications();
  renderPackages();
  renderHomeStats();
  renderEcuCatalog();
  renderTuningOptions();
  renderAppDownload();
  renderAppInfo();
  renderClientOrders();
  renderClientOrderSummary();
  renderOffers();
  renderTickets();
  renderProfile();
  renderVehicles();
  renderCreditsOverview();
  renderGallery();
  renderHomeContent();
  renderForum();
  if (user.role === "admin") renderAdmin();
}

function renderHomeContent() {
  const home = state.data.settings?.home || {};
  if (els.homeTitle) els.homeTitle.innerHTML = escapeHtml(home.title || "Софтуер. Мощност. Прецизност.").replace("Прецизност.", "<span>Прецизност.</span>");
  if (els.homeSubtitle) els.homeSubtitle.textContent = home.subtitle || "";
  if (els.homePrimaryButton) els.homePrimaryButton.textContent = home.primaryButton || "Разгледай ECU файлове";
  if (els.homeSecondaryButton) els.homeSecondaryButton.textContent = home.secondaryButton || "Купи кредити";
  if (els.homeThirdButton) els.homeThirdButton.textContent = home.thirdButton || "Изпрати запитване";
}

function renderUserAvatar() {
  const avatar = state.data.user.avatar;
  const content = avatar ? `<img src="${escapeHtml(avatar)}" alt="Профил" />` : "♙";
  if (els.userLabel) els.userLabel.innerHTML = content;
  if (els.profilePhotoPreview) els.profilePhotoPreview.innerHTML = content;
}

function renderNotifications() {
  const notifications = state.data.notifications || [];
  const unread = notifications.filter((item) => !item.read).length;
  els.notificationCount.textContent = unread;
  els.notificationCount.hidden = unread === 0;
  els.notificationMenu.innerHTML = notifications.length ? `
    <div class="notification-actions">
      <strong>Известия</strong>
      <button class="btn small ghost" id="clearNotificationsBtn" type="button">Изчисти</button>
    </div>
    ${notifications.map((item) => `
      <button class="notification-item ${item.read ? "" : "unread"}" data-notification="${item.id}" data-type="${escapeHtml(item.type)}" data-ref="${escapeHtml(item.ref)}" type="button">
        <strong>${escapeHtml(item.subject)}</strong>
        <span>${escapeHtml(item.message)}</span>
        <small>${formatDate(item.createdAt)}</small>
      </button>
    `).join("")}
  ` : `<p class="empty">Няма известия.</p>`;
  $("#clearNotificationsBtn", els.notificationMenu)?.addEventListener("click", async () => {
    await api.post("/api/notifications/clear", {});
    await loadState();
    els.notificationMenu.classList.add("hidden");
  });
  $$("[data-notification]", els.notificationMenu).forEach((button) => {
    button.addEventListener("click", async () => {
      await api.post("/api/notifications/read", { id: button.dataset.notification }).catch(() => {});
      els.notificationMenu.classList.add("hidden");
      await loadState();
      if (state.data.user.role === "admin") {
        showView("admin");
        openAdminRef(button.dataset.type, button.dataset.ref);
      } else if (button.dataset.type === "ticket") {
        showView("tickets");
        highlightRef(button.dataset.ref);
      } else if (button.dataset.type === "ecu-order") {
        showView("my-orders");
        highlightRef(button.dataset.ref);
      }
    });
  });
}
function openAdminRef(type, ref) {
  if (!ref || !state.data?.admin) return;
  if (type === "ticket") {
    state.adminTicketSearch = ref;
    state.showTicketHistory = true;
    renderAdminTickets(state.data.admin.tickets || []);
    const ticket = (state.data.admin.tickets || []).find((item) => item.ref === ref);
    if (ticket) openAdminTicketModal(ticket);
  }
  if (type === "ecu-order") {
    state.adminOrderSearch = ref;
    state.showOrderHistory = true;
    renderAdminOrders(state.data.admin.ecuOrders || []);
    const order = (state.data.admin.ecuOrders || []).find((item) => item.ref === ref);
    if (order) openAdminOrderModal(order);
  }
}

function highlightRef(ref) {
  setTimeout(() => {
    const card = $(`[data-ref="${CSS.escape(ref)}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("highlight");
    setTimeout(() => card.classList.remove("highlight"), 1800);
  }, 150);
}

function hasAppAccess() {
  const { user, orders } = state.data || {};
  if (!user) return false;
  if (user.role === "admin") return true;
  return (orders || []).some((order) => (
    order.title === "NightShift Desktop App"
    && (order.statusKey === "paid_credits" || Number(order.credits) === 25)
  ));
}

function renderAppDownload() {
  if (!els.appDownload) return;
  if (!hasAppAccess()) {
    els.appDownload.textContent = "Отключва се след покупка";
    els.appDownload.classList.add("locked-download");
    els.appDownload.setAttribute("aria-disabled", "true");
    return;
  }
  els.appDownload.textContent = "Изтегли installer";
  els.appDownload.classList.remove("locked-download");
  els.appDownload.removeAttribute("aria-disabled");
}

function renderPackages() {
  if (!els.packages) return;
  els.packages.innerHTML = state.data.packages.map((pack) => `
    <article class="product-card credit-card">
      <span class="status">${pack.active === false ? "Неактивен" : "Пакет"}</span>
      <strong>${escapeHtml(pack.name || "Пакет")} · ${pack.credits} кредита</strong>
      <p class="price">${escapeHtml(pack.price)}</p>
      <p>${escapeHtml(pack.description || "")}</p>
      ${Number(pack.bonus || 0) ? `<small>Бонус: +${Number(pack.bonus)} кредита</small>` : `<small>Без бонус кредити</small>`}
      <button class="btn small primary" data-package-id="${pack.id}" type="button">Избери</button>
    </article>
  `).join("");
  $$("[data-package-id]", els.packages).forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedPackageId = button.dataset.packageId;
      const pack = state.data.packages.find((item) => item.id === state.selectedPackageId);
      els.paymentReason.textContent = `Пакет ${pack.credits} кредита`;
      showToast(`Избран пакет: ${pack.credits} кредита.`);
    });
  });
}

function renderHomeStats() {
  if (!els.homeStats) return;
  const ecuOrders = state.data.ecuOrders || [];
  const completed = ecuOrders.filter((item) => ["uploaded", "completed", "finished"].includes(item.status)).length;
  const active = ecuOrders.filter((item) => !["uploaded", "uploaded_locked", "cancelled"].includes(item.status)).length
    + (state.data.inquiries || []).filter((item) => !["Завършено", "Отказано", "completed", "cancelled"].includes(item.status)).length;
  const ecuFiles = state.data.ecuProducts?.length || state.data.tuningOptions?.length || 0;
  const clients = state.data.admin?.users?.filter((item) => item.role !== "admin").length || 1;
  els.homeStats.innerHTML = [
    ["Завършени проекти", completed],
    ["Доволни клиенти", clients],
    ["ECU файлове", ecuFiles],
    ["Активни заявки", active],
  ].map(([label, value]) => `<article><span>${label}</span><strong>${value}</strong><small>NightShift Tuning</small></article>`).join("");
}

function renderEcuCatalog() {
  if (!els.ecuCatalog) return;
  const query = String(els.ecuSearch?.value || "").trim().toLowerCase();
  const service = String(els.ecuServiceFilter?.value || "").trim().toLowerCase();
  const products = (state.data.ecuProducts || []).filter((item) => {
    const haystack = `${item.title} ${item.make} ${item.model} ${item.year} ${item.engine} ${item.ecu} ${item.service}`.toLowerCase();
    return (!query || haystack.includes(query)) && (!service || String(item.service || "").toLowerCase() === service);
  });
  els.ecuCatalog.innerHTML = products.length ? products.map((product) => `
    <article class="product-card catalog-card">
      <span class="status">${escapeHtml(product.service || "ECU")}</span>
      <h3>${escapeHtml(product.title)}</h3>
      <p>${escapeHtml(product.description)}</p>
      <div class="spec-grid">
        <span>Марка <b>${escapeHtml(product.make)}</b></span>
        <span>Модел <b>${escapeHtml(product.model)}</b></span>
        <span>Година <b>${escapeHtml(product.year)}</b></span>
        <span>Двигател <b>${escapeHtml(product.engine)}</b></span>
        <span>ECU <b>${escapeHtml(product.ecu)}</b></span>
        <span>Срок <b>${escapeHtml(product.eta)}</b></span>
      </div>
      <div class="price-line"><strong>${Number(product.credits || 0)}</strong><span>кредита</span></div>
      <div class="card-actions">
        <button class="btn small primary" data-ecu-product="${escapeHtml(product.id)}" type="button">Изпрати custom заявка</button>
        <button class="btn small ghost" data-view-link="tickets" type="button">Изпрати запитване</button>
      </div>
    </article>
  `).join("") : `<p class="empty">Няма ECU услуги по този филтър.</p>`;
  $$("[data-ecu-product]", els.ecuCatalog).forEach((button) => {
    button.addEventListener("click", () => {
      const product = (state.data.ecuProducts || []).find((item) => item.id === button.dataset.ecuProduct);
      showView("ecu-order");
      const comment = $("#ecuOrderForm [name='comment']");
      if (comment && product) comment.value = `Избрана услуга от каталога: ${product.title} (${product.service})`;
    });
  });
  $$("[data-view-link]", els.ecuCatalog).forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.viewLink));
  });
}

function renderTuningOptions() {
  els.tuningOptions.innerHTML = state.data.tuningOptions.map((option) => `
    <label class="check-card">
      <input type="checkbox" name="tuningOption" value="${option.id}" data-credits="${option.credits}" />
      <span>${escapeHtml(option.title)}</span>
      <b>${option.credits} кр.</b>
    </label>
  `).join("");
  $$("input[name='tuningOption']", els.tuningOptions).forEach((input) => {
    input.addEventListener("change", updateOrderTotal);
  });
  updateOrderTotal();
}

function selectedOptionIds() {
  return $$("input[name='tuningOption']:checked", els.tuningOptions).map((input) => input.value);
}

function updateOrderTotal() {
  const total = $$("input[name='tuningOption']:checked", els.tuningOptions)
    .reduce((sum, input) => sum + Number(input.dataset.credits || 0), 0);
  els.orderTotal.textContent = total;
}

function renderClientOrders() {
  const orders = state.data.ecuOrders || [];
  if (!orders.length) {
    els.clientOrders.innerHTML = `<p class="empty">Все още няма ECU поръчки.</p>`;
    return;
  }
  els.clientOrders.innerHTML = orders.map((order) => {
    const locked = order.status === "uploaded_locked" && !order.downloadUnlocked;
    const canDownload = order.readyFiles?.length && order.downloadUnlocked;
    return `
      <article class="order-card" data-ref="${escapeHtml(order.ref)}">
        <div>
          <strong>${escapeHtml(order.ref)}</strong>
          <span>${escapeHtml(order.car.make)} ${escapeHtml(order.car.model)} · ${escapeHtml(order.car.engine)}</span>
        </div>
        <b>${escapeHtml(order.statusLabel || order.status)}</b>
        <p>${(order.options || []).map((item) => escapeHtml(item.title)).join(", ")}</p>
        <p>Цена: ${Number(order.creditsDue ?? order.creditsEstimated ?? order.credits ?? 0)} кредита · Платено: ${Number(order.creditsCharged || 0)}</p>
        ${locked ? `<p class="locked-note">Файлът е готов. За отключване са нужни още ${Number(order.requiredCredits || order.creditsDue || 0)} кредита.</p>` : ""}
        <div class="card-actions">
          <button class="btn small ghost" data-ticket-order="${escapeHtml(order.ref)}" type="button">Пиши тикет</button>
          ${locked ? `<button class="btn small primary" data-unlock-order="${order.id}" type="button">Unlock file</button>` : ""}
          ${canDownload ? `<a class="btn small primary" href="/api/ecu-orders/download?id=${encodeURIComponent(order.id)}">Download file</a>` : ""}
        </div>
      </article>
    `;
  }).join("");
  $$("[data-ticket-order]", els.clientOrders).forEach((button) => {
    button.addEventListener("click", () => {
      showView("tickets");
      $("#newTicketForm [name='orderRef']").value = button.dataset.ticketOrder;
      $("#newTicketForm [name='subject']").value = `Въпрос по ${button.dataset.ticketOrder}`;
    });
  });
  $$("[data-unlock-order]", els.clientOrders).forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await api.post("/api/ecu-orders/unlock", { orderId: button.dataset.unlockOrder });
        await loadState();
        showView("my-orders");
      } catch (error) {
        showToast(error.message);
      }
    });
  });
}

function renderClientOrderSummary() {
  if (!els.clientOrderSummary) return;
  const ecuOrders = state.data.ecuOrders || [];
  const appOrders = state.data.orders || [];
  const inquiries = state.data.inquiries || [];
  const active = ecuOrders.filter((item) => !["uploaded", "uploaded_locked", "cancelled"].includes(item.status)).length;
  els.clientOrderSummary.innerHTML = [
    ["ECU поръчки", ecuOrders.length, "Всички файлови заявки"],
    ["Покупки", appOrders.length, "Приложение и продукти"],
    ["Запитвания", inquiries.length, "Боя и хидрографика"],
    ["Активни", active, "В процес или чакащи"],
  ].map(([title, value, text]) => `<article><span>${title}</span><strong>${value}</strong><small>${text}</small></article>`).join("");
}

function renderOffers() {
  if (!els.offersList) return;
  const offers = state.data.offers || [];
  if (!offers.length) {
    els.offersList.innerHTML = `<p class="empty">Няма активни оферти.</p>`;
    return;
  }
  els.offersList.innerHTML = offers.map((offer) => `
    <article class="order-card" data-ref="${escapeHtml(offer.id)}">
      <div>
        <strong>${escapeHtml(offer.service || "Оферта")} · ${escapeHtml(offer.id)}</strong>
        <span>${escapeHtml(offer.description || "")}</span>
      </div>
      <b>${escapeHtml(offer.status || "pending")}</b>
      <p>Цена: ${Number(offer.credits || 0)} кредита · Срок: ${escapeHtml(offer.eta || "-")}</p>
      ${offer.adminComment ? `<p>Коментар: ${escapeHtml(offer.adminComment)}</p>` : ""}
      ${offer.status === "pending" ? `
        <div class="card-actions">
          <button class="btn small primary" data-offer-action="accept" data-offer-id="${escapeHtml(offer.id)}" type="button">Приеми</button>
          <button class="btn small ghost" data-offer-action="reject" data-offer-id="${escapeHtml(offer.id)}" type="button">Откажи</button>
        </div>
      ` : ""}
    </article>
  `).join("");
  $$("[data-offer-action]", els.offersList).forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await api.post("/api/offers/respond", { offerId: button.dataset.offerId, action: button.dataset.offerAction });
        await loadState();
        showView("my-orders");
      } catch (error) {
        showToast(error.message);
      }
    });
  });
}

function renderForum() {
  $("[data-forum-tab='news']")?.classList.toggle("active", state.forumTab === "news");
  $("[data-forum-tab='forum']")?.classList.toggle("active", state.forumTab === "forum");
  els.newsPanel?.classList.toggle("active", state.forumTab === "news");
  els.forumPanel?.classList.toggle("active", state.forumTab === "forum");
  if (els.newsList) {
    const posts = state.data.newsPosts || [];
    els.newsList.innerHTML = posts.length ? posts.map((post) => `
      <article class="feed-card">
        <div class="feed-head"><div class="feed-avatar">NS</div><div><strong>NightShift Tuning</strong><span>${formatDate(post.createdAt)}</span></div></div>
        <h3>${escapeHtml(post.title)}</h3>
        <p>${escapeHtml(post.body)}</p>
        ${renderPostMedia(post.media)}
        <div class="feed-actions">
          <button class="btn small ghost" data-news-react="like" data-post-id="${escapeHtml(post.id)}" type="button">Like ${post.likes?.length || 0}</button>
          <button class="btn small ghost" data-news-react="dislike" data-post-id="${escapeHtml(post.id)}" type="button">Dislike ${post.dislikes?.length || 0}</button>
        </div>
        <div class="feed-comments">
          ${(post.comments || []).slice(-5).map((comment) => `<small><b>${escapeHtml(comment.authorName || "Клиент")}</b>: ${escapeHtml(comment.message)}</small>`).join("")}
        </div>
        <form class="inline-reply" data-news-comment="${escapeHtml(post.id)}">
          <input name="message" placeholder="Коментар..." required />
          <button class="btn small primary" type="submit">Коментирай</button>
        </form>
      </article>
    `).join("") : `<p class="empty">Все още няма новини.</p>`;
  }
  if (els.forumList) {
    const topics = state.data.forumTopics || [];
    els.forumList.innerHTML = topics.length ? topics.map((topic) => `
      <article class="feed-card">
        <div class="feed-head"><div class="feed-avatar">${escapeHtml(initials(topic.authorName || topic.userEmail))}</div><div><strong>${escapeHtml(topic.authorName || "Клиент")}</strong><span>${formatDate(topic.createdAt)}</span></div></div>
        <h3>${escapeHtml(topic.title)}</h3>
        <p>${escapeHtml(topic.body)}</p>
        ${renderPostMedia(topic.media)}
        <div class="feed-comments">
          ${(topic.replies || []).slice(-5).map((reply) => `<small><b>${escapeHtml(reply.authorName || "Клиент")}</b>: ${escapeHtml(reply.message)}</small>`).join("")}
        </div>
        <form class="inline-reply" data-forum-reply="${escapeHtml(topic.id)}">
          <input name="message" placeholder="Отговор..." required />
          <button class="btn small primary" type="submit">Отговори</button>
        </form>
      </article>
    `).join("") : `<p class="empty">Все още няма форум теми.</p>`;
  }
  bindForumEvents();
}

function renderPostMedia(media = []) {
  if (!media.length) return "";
  return `<div class="post-media">${media.map((file) => {
    const src = escapeHtml(file.path || "");
    const name = escapeHtml(file.originalName || "media");
    return String(file.mime || "").startsWith("video/")
      ? `<video controls src="${src}"></video>`
      : `<img src="${src}" alt="${name}" />`;
  }).join("")}</div>`;
}

function initials(value) {
  return String(value || "NS").trim().slice(0, 2).toUpperCase();
}

function renderProfile() {
  if (!els.profileDashboard) return;
  const { user } = state.data;
  const pendingOffers = (state.data.offers || []).filter((item) => item.status === "pending").length;
  const pendingPayments = (state.data.payments || []).filter((item) => String(item.status || "").includes("Очаква")).length;
  const activeRequests = (state.data.ecuOrders || []).filter((item) => !["uploaded", "uploaded_locked", "cancelled"].includes(item.status)).length;
  els.profileDashboard.innerHTML = `
    <article class="profile-card wide">
      <span class="eyebrow">Добре дошъл</span>
      <h3>${escapeHtml(user.name || user.email)}</h3>
      <p>Твоят портал за ECU файлове, кредити, оферти и tuning заявки е готов за работа.</p>
      <div class="card-actions">
        <button class="btn small primary" data-view-link="credits" type="button">Купи кредити</button>
        <button class="btn small ghost" data-view-link="ecu-order" type="button">Нова ECU заявка</button>
        <button class="btn small ghost" data-view-link="paint" type="button">Боя / Хидрографика</button>
      </div>
    </article>
    <article class="profile-card"><span>Баланс</span><strong>${Number(user.credits || 0)}</strong><small>кредита</small></article>
    <article class="profile-card"><span>Активни заявки</span><strong>${activeRequests}</strong><small>в обработка</small></article>
    <article class="profile-card"><span>Чакащи оферти</span><strong>${pendingOffers}</strong><small>за решение</small></article>
    <article class="profile-card"><span>Чакащи плащания</span><strong>${pendingPayments}</strong><small>за потвърждение</small></article>
  `;
  $$("[data-view-link]", els.profileDashboard).forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.viewLink));
  });
}

function renderVehicles() {
  if (els.vehicleSelect) {
    const vehicles = state.data.vehicles || [];
    els.vehicleSelect.innerHTML = `<option value="">Избери или попълни ръчно</option>${vehicles.map((vehicle) => `
      <option value="${escapeHtml(vehicle.id)}">${escapeHtml(vehicle.make)} ${escapeHtml(vehicle.model)} ${escapeHtml(vehicle.year || "")} · ${escapeHtml(vehicle.engine || "")}</option>
    `).join("")}`;
  }
  if (!els.vehicleList) return;
  const vehicles = state.data.vehicles || [];
  els.vehicleList.innerHTML = vehicles.length ? vehicles.map((vehicle) => `
    <article class="clean-item">
      <strong>${escapeHtml(vehicle.make)} ${escapeHtml(vehicle.model)} ${escapeHtml(vehicle.year || "")}</strong>
      <span>${escapeHtml(vehicle.engine || "-")} · ${escapeHtml(vehicle.ecu || "-")} · VIN ${escapeHtml(vehicle.vin || "-")}</span>
    </article>
  `).join("") : `<p class="empty">Няма добавени автомобили.</p>`;
}

function renderCreditsOverview() {
  if (!els.creditsOverview || !els.creditHistory) return;
  const history = state.data.creditHistory || [];
  const bought = history.filter((item) => Number(item.change) > 0).reduce((sum, item) => sum + Number(item.change || 0), 0);
  const used = Math.abs(history.filter((item) => Number(item.change) < 0).reduce((sum, item) => sum + Number(item.change || 0), 0));
  const bonus = history.filter((item) => String(item.reason || "").toLowerCase().includes("bonus")).reduce((sum, item) => sum + Math.max(0, Number(item.change || 0)), 0);
  els.creditsOverview.innerHTML = `
    <div class="mini-stats">
      <span>Баланс <b>${Number(state.data.user.credits || 0)}</b></span>
      <span>Купени <b>${bought}</b></span>
      <span>Използвани <b>${used}</b></span>
      <span>Бонус <b>${bonus}</b></span>
    </div>
  `;
  els.creditHistory.innerHTML = history.length ? history.map((item) => `
    <article class="clean-item">
      <strong>${Number(item.change || 0) > 0 ? "+" : ""}${Number(item.change || 0)} кредита · ${escapeHtml(item.reason)}</strong>
      <span>${escapeHtml(item.status || "-")} · ${formatDate(item.createdAt)} · ${escapeHtml(item.id)}</span>
    </article>
  `).join("") : `<p class="empty">Няма движения по кредити.</p>`;
}

function renderAppInfo() {
  if (!els.appInfoGrid) return;
  const app = (state.data.appProducts || [])[0] || { credits: 25, license: "12 месеца" };
  const versions = state.data.appVersions || [];
  els.appInfoGrid.innerHTML = `
    <article class="service-card"><h3>Функции</h3><p>Диагностика, логове, статуси, клиентски файлове и оптимизиран workflow за tuning проекти.</p></article>
    <article class="service-card"><h3>Лиценз</h3><p>${escapeHtml(app.license || "12 месеца")} · ${Number(app.credits || 25)} кредита · достъп до защитено изтегляне след покупка.</p></article>
    <article class="service-card"><h3>Changelog</h3><p>${versions.map((item) => `${escapeHtml(item.version)}: ${escapeHtml(item.changelog)}`).join("<br>") || "Очаква версия."}</p></article>
    <article class="service-card"><h3>Системни изисквания</h3><p>Windows 10/11, интернет връзка и активен NightShift профил.</p></article>
  `;
}

function renderGallery() {
  if (!els.galleryGrid) return;
  const category = String(els.galleryFilter?.value || "");
  const items = (state.data.galleryItems || []).filter((item) => !category || item.category === category);
  els.galleryGrid.innerHTML = items.length ? items.map((item) => `
    <article class="gallery-card">
      <img src="${escapeHtml(item.image || "assets/hero-car.png")}" alt="${escapeHtml(item.title)}" />
      <div>
        <span class="status">${escapeHtml(item.category)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description || "")}</p>
        <small>${escapeHtml(item.vehicle || "")} · ${escapeHtml(item.service || "")} · ${escapeHtml(item.date || "")}</small>
      </div>
    </article>
  `).join("") : `<p class="empty">Няма проекти в тази категория.</p>`;
}

function renderTickets() {
  const tickets = state.data.tickets || [];
  if (!tickets.length) {
    els.ticketList.innerHTML = `<p class="empty">Няма тикети.</p>`;
    return;
  }
  els.ticketList.innerHTML = tickets.map(ticketTemplate).join("");
  bindTicketReplies(els.ticketList);
}

function ticketTemplate(ticket) {
  const messages = (ticket.messages || []).map((msg) => `
    <div class="ticket-message ${msg.by === "admin" ? "admin-msg" : ""}">
      <strong>${msg.by === "admin" ? "Админ" : "Клиент"} · ${formatDate(msg.createdAt)}</strong>
      <p>${escapeHtml(msg.message)}</p>
    </div>
  `).join("");
  return `
    <article class="ticket-card" data-ref="${escapeHtml(ticket.ref)}">
      <div class="ticket-head"><strong>${escapeHtml(ticket.ref)}</strong><b>${escapeHtml(ticket.statusLabel || ticket.status)}</b></div>
      <p>${escapeHtml(ticket.subject)} ${ticket.orderRef ? `· ${escapeHtml(ticket.orderRef)}` : ""}</p>
      ${messages}
      <form class="ticket-reply" data-ticket-reply="${ticket.id}">
        <input name="message" placeholder="Отговор..." required />
        <button class="btn small primary" type="submit">Изпрати</button>
      </form>
    </article>
  `;
}

function bindTicketReplies(root) {
  $$("[data-ticket-reply]", root).forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api.post("/api/tickets/reply", {
          ticketId: form.dataset.ticketReply,
          message: form.message.value,
        });
        form.reset();
        await loadState();
        showView(state.data.user.role === "admin" ? "admin" : "tickets");
      } catch (error) {
        showToast(error.message);
      }
    });
  });
}

function renderAdmin() {
  const admin = state.data.admin;
  const stats = admin.fileStats || {};
  renderAdminKpis(admin);
  renderAdminTables(admin);
  renderAdminHomeForm(admin);
  renderAdminCreditPackages(admin);
  renderAdminManagement(admin);
  els.fileStats.innerHTML = `
    <article><span>Днес</span><strong>${stats.today || 0}</strong><small>Вчера: ${stats.yesterday || 0}</small></article>
    <article><span>Тази седмица</span><strong>${stats.thisWeek || 0}</strong><small>Миналата: ${stats.lastWeek || 0}</small></article>
    <article><span>Този месец</span><strong>${stats.thisMonth || 0}</strong><small>Предходен: ${stats.lastMonth || 0}</small></article>
  `;
  renderAdminOrders(admin.ecuOrders || []);
  renderAdminTickets(admin.tickets || []);
  renderAdminOptions(admin.tuningOptions || []);
}

function renderAdminHomeForm(admin) {
  if (!els.adminHomeForm) return;
  const home = admin.settings?.home || {};
  els.adminHomeForm.innerHTML = `
    <label>Малък надпис <input name="eyebrow" value="${escapeHtml(home.eyebrow || "")}" /></label>
    <label>Основно заглавие <input name="title" value="${escapeHtml(home.title || "")}" /></label>
    <label>Подзаглавие <textarea name="subtitle" rows="3">${escapeHtml(home.subtitle || "")}</textarea></label>
    <label>Бутон 1 <input name="primaryButton" value="${escapeHtml(home.primaryButton || "")}" /></label>
    <label>Бутон 2 <input name="secondaryButton" value="${escapeHtml(home.secondaryButton || "")}" /></label>
    <label>Бутон 3 <input name="thirdButton" value="${escapeHtml(home.thirdButton || "")}" /></label>
    <button class="btn primary" type="submit">Запази началната страница</button>
  `;
}

function renderAdminCreditPackages(admin) {
  if (!els.adminCreditPackages) return;
  els.adminCreditPackages.innerHTML = (admin.packages || []).map((pack) => `
    <form class="clean-item package-edit" data-package-form="${escapeHtml(pack.id)}">
      <strong>${escapeHtml(pack.name || "Пакет")}</strong>
      <div class="form-grid">
        <label>Име <input name="name" value="${escapeHtml(pack.name || "")}" /></label>
        <label>Кредити <input name="credits" type="number" min="1" value="${Number(pack.credits || 0)}" /></label>
        <label>Цена <input name="price" value="${escapeHtml(pack.price || "")}" /></label>
        <label>Бонус <input name="bonus" type="number" min="0" value="${Number(pack.bonus || 0)}" /></label>
        <label class="wide">Описание <input name="description" value="${escapeHtml(pack.description || "")}" /></label>
        <label class="inline-check"><input name="active" type="checkbox" ${pack.active !== false ? "checked" : ""} /> Активен</label>
      </div>
      <button class="btn small primary" type="submit">Запази пакет</button>
    </form>
  `).join("");
}

function renderAdminKpis(admin) {
  if (!els.adminKpis) return;
  const payments = admin.payments || [];
  const users = admin.users || [];
  const ecuOrders = admin.ecuOrders || [];
  const inquiries = admin.inquiries || [];
  const offers = admin.offers || [];
  const confirmedPayments = payments.filter((item) => ["Потвърдено", "confirmed", "paid"].includes(item.status));
  const pendingPayments = payments.filter((item) => String(item.status || "").toLowerCase().includes("очаква") || item.status === "pending");
  const revenue = confirmedPayments.reduce((sum, item) => sum + parseMoney(item.price || item.amount || 0), 0);
  const waitingEcu = ecuOrders.filter((item) => ["waiting_for_turn", "pending_info", "pending_read", "pending_confirmation", "pending_development"].includes(item.status)).length;
  const completed = ecuOrders.filter((item) => ["uploaded", "completed"].includes(item.status)).length;
  els.adminKpis.innerHTML = [
    ["Общи приходи", `${revenue} EUR`, "Потвърдени плащания"],
    ["Продажби кредити", confirmedPayments.length, "завършени пакети"],
    ["Активни потребители", users.length, "профили"],
    ["Чакащи плащания", pendingPayments.length, "за преглед"],
    ["Чакащи ECU", waitingEcu, "заявки"],
    ["Чакащи оферти", offers.filter((item) => item.status === "pending").length, "към клиенти"],
    ["Нови запитвания", inquiries.length, "боя / хидро"],
    ["Завършени", completed, "ECU поръчки"],
  ].map(([label, value, note]) => `<article><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`).join("");
}

function renderAdminTables(admin) {
  if (!els.adminDashboardTables) return;
  els.adminDashboardTables.innerHTML = `
    ${miniTable("Последни плащания", admin.payments || [], (item) => `${escapeHtml(item.id)} · ${escapeHtml(item.userEmail)} · ${escapeHtml(item.status)}`)}
    ${miniTable("Последни потребители", admin.users || [], (item) => `${escapeHtml(item.email)} · ${escapeHtml(item.role)} · ${formatDate(item.createdAt)}`)}
    ${miniTable("Последни ECU заявки", [...(admin.ecuOrders || [])].reverse(), (item) => `${escapeHtml(item.ref)} · ${escapeHtml(item.statusLabel || item.status)} · ${escapeHtml(item.userEmail)}`)}
    ${miniTable("Последни оферти", admin.offers || [], (item) => `${escapeHtml(item.id)} · ${escapeHtml(item.service)} · ${Number(item.credits || 0)} кр. · ${escapeHtml(item.status)}`)}
  `;
}

function miniTable(title, items, mapper) {
  const rows = items.slice(0, 5).map((item) => `<li>${mapper(item)}</li>`).join("");
  return `<article class="form-panel mini-table"><h3>${title}</h3><ul>${rows || "<li>Няма данни.</li>"}</ul></article>`;
}

function renderAdminManagement(admin) {
  renderAdminList(els.adminUsers, admin.users || [], (item) => `
    <strong>${escapeHtml(item.name || item.email)}</strong>
    <span>${escapeHtml(item.email)} · ${escapeHtml(item.role)} · ${Number(item.credits || 0)} кр.</span>
    <button class="btn small primary" data-admin-user="${escapeHtml(item.id)}" type="button">Отвори профил</button>
  `);
  renderAdminList(els.adminPayments, admin.payments || [], (item) => `
    <strong>${escapeHtml(item.id)} · ${escapeHtml(item.status)}</strong>
    <span>${escapeHtml(item.userEmail)} · ${escapeHtml(item.packageLabel || item.package || "")} · ${escapeHtml(item.method || "Revolut/Банка")}</span>
    <button class="btn small ghost" data-admin-detail="payments:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  renderAdminList(els.adminInquiries, [...(admin.inquiries || []), ...(admin.paintRequests || []), ...(admin.hydroRequests || [])], (item) => `
    <strong>${escapeHtml(item.service || "Запитване")} · ${escapeHtml(item.name || item.userEmail || "")}</strong>
    <span>${escapeHtml(item.part || item.detail || "")} · ${escapeHtml(item.status || "Очаква преглед")}</span>
    <button class="btn small ghost" data-admin-detail="inquiries:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  renderAdminList(els.adminOffers, admin.offers || [], (item) => `
    <strong>${escapeHtml(item.id)} · ${escapeHtml(item.status)}</strong>
    <span>${escapeHtml(item.userEmail || "")} · ${escapeHtml(item.service || "")} · ${Number(item.credits || 0)} кр.</span>
    <button class="btn small ghost" data-admin-detail="offers:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  renderAdminList(els.adminEcuProducts, admin.ecuProducts || [], (item) => `
    <strong>${escapeHtml(item.title)}</strong>
    <span>${escapeHtml(item.make)} ${escapeHtml(item.model)} · ${escapeHtml(item.service)} · ${Number(item.credits || 0)} кр.</span>
    <button class="btn small ghost" data-admin-detail="ecuProducts:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  renderAdminList(els.adminAppVersions, [...(admin.appProducts || []), ...(admin.appVersions || [])], (item) => `
    <strong>${escapeHtml(item.title || `Версия ${item.version}`)}</strong>
    <span>${escapeHtml(item.license || item.changelog || "")} · ${Number(item.credits || 0)} кр.</span>
    <button class="btn small ghost" data-admin-detail="appVersions:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  renderAdminList(els.adminGallery, admin.galleryItems || [], (item) => `
    <strong>${escapeHtml(item.title)}</strong>
    <span>${escapeHtml(item.category)} · ${escapeHtml(item.vehicle || "")} · ${item.published === false ? "скрито" : "публично"}</span>
    <button class="btn small ghost" data-admin-detail="galleryItems:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  renderAdminList(els.adminPromos, admin.promoCodes || [], (item) => `
    <strong>${escapeHtml(item.code)} · ${item.active ? "активен" : "неактивен"}</strong>
    <span>${Number(item.discountPercent || 0)}% · бонус ${Number(item.bonusCredits || 0)} · лимит ${Number(item.limit || 0)}</span>
    <button class="btn small ghost" data-admin-detail="promoCodes:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  if (els.adminSettings) {
    const settings = admin.settings || {};
    els.adminSettings.innerHTML = `
      <article class="clean-item"><strong>Плащане</strong><span>${escapeHtml(settings.payment?.recipient)} · ${escapeHtml(settings.payment?.iban)} · ${escapeHtml(settings.payment?.revolut)}</span><button class="btn small ghost" data-admin-detail="settings:payment" type="button">Отвори</button></article>
      <article class="clean-item"><strong>Контакти</strong><span>${escapeHtml(settings.contact?.phone)} · ${escapeHtml(settings.contact?.instagram)} · ${escapeHtml(settings.contact?.location)}</span><button class="btn small ghost" data-admin-detail="settings:contact" type="button">Отвори</button></article>
      <article class="clean-item"><strong>SEO</strong><span>${Object.keys(settings.seo || {}).length} страници с meta настройки</span><button class="btn small ghost" data-admin-detail="settings:seo" type="button">Отвори</button></article>
    `;
  }
  renderAdminList(els.adminLogs, admin.adminLogs || [], (item) => `
    <strong>${escapeHtml(item.action || item.id || "Log")}</strong>
    <span>${escapeHtml(item.by || "")} · ${formatDate(item.createdAt)}</span>
    ${item.details ? `<small>${escapeHtml(JSON.stringify(item.details).slice(0, 220))}</small>` : ""}
    <button class="btn small ghost" data-admin-detail="adminLogs:${escapeHtml(item.id)}" type="button">Отвори</button>
  `);
  bindAdminManagementEvents();
}

function renderAdminList(root, items, mapper) {
  if (!root) return;
  root.innerHTML = items.length ? items.slice(0, 8).map((item) => `<article class="clean-item">${mapper(item)}</article>`).join("") : `<p class="empty">Няма данни.</p>`;
}

function parseMoney(value) {
  const number = Number(String(value || "0").replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(number) ? number : 0;
}

function bindAdminManagementEvents() {
  $$("[data-admin-user]", els.adminUsers || document).forEach((button) => {
    button.addEventListener("click", () => openAdminUserModal(button.dataset.adminUser));
  });
  $$("[data-admin-detail]").forEach((button) => {
    button.addEventListener("click", () => openAdminGenericDetail(button.dataset.adminDetail));
  });
  $$("[data-package-form]", els.adminCreditPackages || document).forEach((form) => {
    form.addEventListener("submit", submitAdminPackageUpdate);
  });
}

function openAdminGenericDetail(encoded) {
  const [type, id] = String(encoded || "").split(":");
  const admin = state.data.admin || {};
  const collections = {
    payments: admin.payments || [],
    inquiries: [...(admin.inquiries || []), ...(admin.paintRequests || []), ...(admin.hydroRequests || [])],
    offers: admin.offers || [],
    ecuProducts: admin.ecuProducts || [],
    appVersions: [...(admin.appProducts || []), ...(admin.appVersions || [])],
    galleryItems: admin.galleryItems || [],
    promoCodes: admin.promoCodes || [],
    adminLogs: admin.adminLogs || [],
    notifications: admin.notifications || [],
  };
  let item = (collections[type] || []).find((entry) => String(entry.id) === String(id));
  if (type === "settings") item = id ? admin.settings?.[id] : admin.settings;
  if (!item) return showToast("Детайлът не е намерен.");
  if (type === "payments") return showAdminPaymentEditor(item);
  if (type === "inquiries") return showAdminInquiryEditor(item);
  if (type === "ecuProducts") return showAdminProductEditor("ecu", item);
  if (type === "appVersions") return showAdminProductEditor("app", item);
  showAdminGenericEditor(type, id, item);
}

function showAdminPaymentEditor(payment) {
  els.adminModalContent.innerHTML = `
    <div class="work-detail">
      <div class="detail-head"><div><strong>${escapeHtml(payment.id)}</strong><span>${escapeHtml(payment.userEmail || "")}</span></div><b>${escapeHtml(payment.status || "")}</b></div>
      <div class="mini-stats">
        <span>Пакет <b>${escapeHtml(payment.packageLabel || payment.package || "")}</b></span>
        <span>Кредити <b>${Number(payment.credits || 0)} + ${Number(payment.bonus || 0)} бонус</b></span>
        <span>Цена <b>${escapeHtml(payment.price || payment.amount || "")}</b></span>
        <span>Метод <b>${escapeHtml(payment.method || "Revolut/Банка")}</b></span>
      </div>
      ${payment.document?.path ? `<a class="btn ghost" href="${escapeHtml(payment.document.path)}" target="_blank">Отвори платежен документ</a>` : ""}
      <form class="card-actions" id="adminPaymentActionForm">
        <input name="paymentId" type="hidden" value="${escapeHtml(payment.id)}" />
        <button class="btn primary" name="action" value="confirm" type="submit">Потвърди трансфер</button>
        <button class="btn ghost" name="action" value="reject" type="submit">Откажи</button>
      </form>
    </div>
  `;
  els.adminModal.classList.remove("hidden");
  els.adminModal.setAttribute("aria-hidden", "false");
  $("#adminPaymentActionForm", els.adminModalContent)?.addEventListener("submit", submitAdminPaymentAction);
}

function showAdminInquiryEditor(inquiry) {
  els.adminModalContent.innerHTML = `
    <div class="work-detail">
      <div class="detail-head"><div><strong>${escapeHtml(inquiry.service || "Запитване")} · ${escapeHtml(inquiry.id)}</strong><span>${escapeHtml(inquiry.userEmail || inquiry.email || "")}</span></div><b>${escapeHtml(inquiry.status || "")}</b></div>
      <p>${escapeHtml(inquiry.description || "")}</p>
      <div class="mini-stats">
        <span>Име <b>${escapeHtml(inquiry.name || "")}</b></span>
        <span>Телефон <b>${escapeHtml(inquiry.phone || "")}</b></span>
        <span>Детайл <b>${escapeHtml(inquiry.part || inquiry.detail || "")}</b></span>
        <span>Оферта <b>${Number(inquiry.offerCredits || 0)} кр.</b></span>
      </div>
      <form id="adminInquiryReplyForm" class="compact-form">
        <input name="inquiryId" type="hidden" value="${escapeHtml(inquiry.id)}" />
        <label>Статус <select name="status"><option>В процес</option><option>Очаква потвърждение</option><option>Оферта изпратена</option><option>Завършено</option><option>Отказано</option></select></label>
        <label>Оферта в кредити <input name="offerCredits" type="number" min="0" value="${Number(inquiry.offerCredits || 0)}" /></label>
        <label class="wide">Отговор към клиента <textarea name="reply" rows="5">${escapeHtml(inquiry.adminReply || "")}</textarea></label>
        <button class="btn primary" type="submit">Изпрати/запази отговор</button>
      </form>
    </div>
  `;
  els.adminModal.classList.remove("hidden");
  els.adminModal.setAttribute("aria-hidden", "false");
  $("#adminInquiryReplyForm", els.adminModalContent)?.addEventListener("submit", submitAdminInquiryReply);
}

function showAdminProductEditor(type, item) {
  els.adminModalContent.innerHTML = `
    <div class="work-detail">
      <div class="detail-head"><div><strong>${escapeHtml(item.title || item.version || "Продукт")}</strong><span>${escapeHtml(type)}</span></div></div>
      <form id="adminProductForm" class="compact-form">
        <input name="type" type="hidden" value="${escapeHtml(type)}" />
        <input name="id" type="hidden" value="${escapeHtml(item.id)}" />
        <div class="form-grid">
          <label>Заглавие <input name="title" value="${escapeHtml(item.title || `Версия ${item.version || ""}`)}" /></label>
          <label>Цена кредити <input name="credits" type="number" min="0" value="${Number(item.credits || 0)}" /></label>
          <label>Статус <input name="status" value="${escapeHtml(item.status || (item.active === false ? "hidden" : "active"))}" /></label>
          ${type === "ecu" ? `
            <label>Марка <input name="make" value="${escapeHtml(item.make || "")}" /></label>
            <label>Модел <input name="model" value="${escapeHtml(item.model || "")}" /></label>
            <label>Двигател <input name="engine" value="${escapeHtml(item.engine || "")}" /></label>
            <label>Услуга <input name="service" value="${escapeHtml(item.service || "")}" /></label>
            <label>Срок <input name="eta" value="${escapeHtml(item.eta || "")}" /></label>
          ` : `<label>Лиценз <input name="license" value="${escapeHtml(item.license || "")}" /></label>`}
          <label class="wide">Описание <textarea name="description" rows="4">${escapeHtml(item.description || item.changelog || "")}</textarea></label>
        </div>
        <button class="btn primary" type="submit">Запази продукта</button>
      </form>
    </div>
  `;
  els.adminModal.classList.remove("hidden");
  els.adminModal.setAttribute("aria-hidden", "false");
  $("#adminProductForm", els.adminModalContent)?.addEventListener("submit", submitAdminProduct);
}

function showAdminGenericEditor(type, id, item) {
  const readOnly = ["adminLogs", "creditHistory"].includes(type);
  els.adminModalContent.innerHTML = `
    <div class="work-detail">
      <div class="detail-head">
        <div><strong>${escapeHtml(type)}</strong><span>${escapeHtml(id || "settings")}</span></div>
        ${readOnly ? "<b>Само преглед</b>" : "<b>Админ редакция</b>"}
      </div>
      <form id="adminGenericForm" class="compact-form">
        <input name="type" type="hidden" value="${escapeHtml(type)}" />
        <input name="id" type="hidden" value="${escapeHtml(id || "")}" />
        <label class="wide">Данни
          <textarea name="data" class="json-detail" ${readOnly ? "readonly" : ""}>${escapeHtml(JSON.stringify(item, null, 2))}</textarea>
        </label>
        ${readOnly ? "" : `<button class="btn primary" type="submit">Запази промените</button>`}
      </form>
    </div>
  `;
  els.adminModal.classList.remove("hidden");
  els.adminModal.setAttribute("aria-hidden", "false");
  $("#adminGenericForm", els.adminModalContent)?.addEventListener("submit", submitAdminGenericUpdate);
}

async function submitAdminGenericUpdate(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const data = JSON.parse(form.data.value);
    await api.post("/api/admin/generic-update", {
      type: form.type.value,
      id: form.id.value,
      data,
    });
    await loadState();
    showView("admin");
    showToast("Записът е обновен.");
    closeAdminModal();
  } catch (error) {
    showToast(error.message || "Невалиден JSON.");
  }
}

async function openAdminUserModal(userId) {
  try {
    const detail = await api.get(`/api/admin/users/detail?userId=${encodeURIComponent(userId)}`);
    state.activeAdminUserId = userId;
    state.activeAdminUserDetail = detail;
    els.adminModalContent.innerHTML = adminUserDetails(detail);
    els.adminModal.classList.remove("hidden");
    els.adminModal.setAttribute("aria-hidden", "false");
    bindAdminUserModalEvents();
  } catch (error) {
    showToast(error.message);
  }
}

function adminUserDetails(detail) {
  const user = detail.user || {};
  const roles = state.data.admin.roles || [];
  return `
    <div class="work-detail user-detail">
      <div class="detail-head">
        <div><strong>${escapeHtml(user.name || user.email)}</strong><span>${escapeHtml(user.email)}</span></div>
        <b>${escapeHtml(user.role)} · ${Number(user.credits || 0)} кр.</b>
      </div>
      <form class="form-panel compact-form" id="adminUserForm">
        <input name="userId" type="hidden" value="${escapeHtml(user.id)}" />
        <div class="form-grid">
          <label>Име <input name="name" value="${escapeHtml(user.name || "")}" /></label>
          <label>Телефон <input name="phone" value="${escapeHtml(user.phone || "")}" /></label>
          <label>Роля <select name="role">${roles.map((role) => `<option value="${escapeHtml(role.id)}" ${role.id === user.role ? "selected" : ""}>${escapeHtml(role.title || role.id)}</option>`).join("")}</select></label>
          <label>Баланс кредити <input name="credits" type="number" min="0" value="${Number(user.credits || 0)}" /></label>
          <label class="wide">Причина за промяна <input name="reason" placeholder="Задължително при промяна на баланс..." /></label>
        </div>
        <button class="btn primary" type="submit">Запази потребител</button>
      </form>
      <div class="admin-user-grid">
        ${historyPanel("ECU поръчки", "ecuOrders", detail.ecuOrders, (item) => `${escapeHtml(item.ref)} · ${escapeHtml(item.statusLabel || item.status)} · ${formatDate(item.createdAt)}`)}
        ${historyPanel("Тикети", "tickets", detail.tickets, (item) => `${escapeHtml(item.ref)} · ${escapeHtml(item.statusLabel || item.status)} · ${escapeHtml(item.subject || "")}`)}
        ${historyPanel("Кредити", "creditHistory", detail.creditHistory, (item) => `${Number(item.change || 0)} кр. · ${escapeHtml(item.reason || "")} · ${formatDate(item.createdAt)}`)}
        ${historyPanel("Плащания", "payments", detail.payments, (item) => `${escapeHtml(item.id)} · ${escapeHtml(item.status || "")} · ${escapeHtml(item.price || "")}`)}
        ${historyPanel("Запитвания", "inquiries", detail.inquiries, (item) => `${escapeHtml(item.id)} · ${escapeHtml(item.service || "")} · ${escapeHtml(item.status || "")}`)}
        ${historyPanel("Лог/известия", "notifications", detail.notifications, (item) => `${escapeHtml(item.subject || "")} · ${escapeHtml(item.status || "")} · ${formatDate(item.createdAt)}`)}
      </div>
    </div>
  `;
}

function historyPanel(title, type, items = [], mapper) {
  return `
    <article class="form-panel mini-table">
      <h3>${title}</h3>
      <ul>${items.length ? items.slice(0, 10).map((item) => `<li><button class="history-open" data-history-open="${escapeHtml(type)}:${escapeHtml(item.id || item.ref || "")}" type="button">${mapper(item)}</button></li>`).join("") : "<li>Няма данни.</li>"}</ul>
    </article>
  `;
}

function bindAdminUserModalEvents() {
  $("#adminUserForm", els.adminModalContent)?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api.post("/api/admin/users/update", Object.fromEntries(new FormData(form)));
      await loadState();
      showView("admin");
      await openAdminUserModal(form.userId.value);
      showToast("Потребителят е обновен.");
    } catch (error) {
      showToast(error.message);
    }
  });
  $$("[data-history-open]", els.adminModalContent).forEach((button) => {
    button.addEventListener("click", () => openAdminHistoryItem(button.dataset.historyOpen));
  });
}

function openAdminHistoryItem(encoded) {
  const [type, id] = String(encoded || "").split(":");
  const detailCollections = {
    ecuOrders: state.activeAdminUserDetail?.ecuOrders || [],
    tickets: state.activeAdminUserDetail?.tickets || [],
    creditHistory: state.activeAdminUserDetail?.creditHistory || [],
    payments: state.activeAdminUserDetail?.payments || [],
    inquiries: state.activeAdminUserDetail?.inquiries || [],
    notifications: state.activeAdminUserDetail?.notifications || [],
  };
  if (type === "ecuOrders") {
    const order = [...(state.data.admin.ecuOrders || []), ...detailCollections.ecuOrders].find((item) => item.id === id || item.ref === id);
    if (order) return openAdminOrderModal(order);
  }
  if (type === "tickets") {
    const ticket = [...(state.data.admin.tickets || []), ...detailCollections.tickets].find((item) => item.id === id || item.ref === id);
    if (ticket) return openAdminTicketModal(ticket);
  }
  const map = {
    creditHistory: [...(state.data.admin.transactions || []), ...detailCollections.creditHistory],
    payments: [...(state.data.admin.payments || []), ...detailCollections.payments],
    inquiries: [...(state.data.admin.inquiries || []), ...(state.data.admin.paintRequests || []), ...(state.data.admin.hydroRequests || []), ...detailCollections.inquiries],
    notifications: [...(state.data.admin.notifications || []), ...detailCollections.notifications],
  };
  const item = (map[type] || []).find((entry) => entry.id === id || entry.ref === id);
  if (!item) return showToast("Детайлът не е намерен.");
  showAdminGenericEditor(type, id, item);
}

function renderAdminOrders(orders) {
  const activeOrders = filteredAdminItems(orders, state.adminOrderSearch, ["uploaded", "uploaded_locked", "cancelled"], state.showOrderHistory);
  const selected = activeOrders.find((item) => item.id === state.activeOrderId) || activeOrders[0];
  state.activeOrderId = selected?.id || "";
  els.adminOrders.innerHTML = `
    <div class="work-toolbar">
      <input data-admin-order-search placeholder="Search file by ref..." value="${escapeHtml(state.adminOrderSearch)}" />
      <span class="count-pill">${activeOrders.length} files</span>
      <button class="btn small ghost" data-order-history type="button">${state.showOrderHistory ? "Активни" : "История"}</button>
    </div>
    ${activeOrders.length ? `
      <select class="work-select" data-admin-order-select>
        ${activeOrders.map((order) => `<option value="${order.id}" ${order.id === state.activeOrderId ? "selected" : ""}>${escapeHtml(order.ref)} · ${escapeHtml(order.statusLabel || order.status)} · ${escapeHtml(order.userEmail)}</option>`).join("")}
      </select>
      <button class="btn primary full-width" data-open-order-modal="${state.activeOrderId}" type="button">Отвори поръчка</button>
    ` : `<p class="empty">Няма активни ECU поръчки.</p>`}
  `;
  bindAdminOrderEvents();
}

function renderAdminTickets(tickets) {
  const activeTickets = filteredAdminItems(tickets, state.adminTicketSearch, ["closed"], state.showTicketHistory);
  const selected = activeTickets.find((item) => item.id === state.activeTicketId) || activeTickets[0];
  state.activeTicketId = selected?.id || "";
  els.adminTickets.innerHTML = `
    <div class="work-toolbar">
      <input data-admin-ticket-search placeholder="Search ticket by ref..." value="${escapeHtml(state.adminTicketSearch)}" />
      <span class="count-pill">${activeTickets.length} tickets</span>
      <button class="btn small ghost" data-ticket-history type="button">${state.showTicketHistory ? "Активни" : "История"}</button>
    </div>
    ${activeTickets.length ? `
      <select class="work-select" data-admin-ticket-select>
        ${activeTickets.map((ticket) => `<option value="${ticket.id}" ${ticket.id === state.activeTicketId ? "selected" : ""}>${escapeHtml(ticket.ref)} · ${escapeHtml(ticket.statusLabel || ticket.status)} · ${escapeHtml(ticket.subject)}</option>`).join("")}
      </select>
      <button class="btn primary full-width" data-open-ticket-modal="${state.activeTicketId}" type="button">Отвори тикет</button>
    ` : `<p class="empty">Няма активни тикети.</p>`}
  `;
  bindAdminTicketEvents();
}

function filteredAdminItems(items, search, hiddenStatuses, showHistory = false) {
  const query = String(search || "").trim().toLowerCase();
  return items
    .filter((item) => query
      ? `${item.ref || ""} ${item.orderRef || ""} ${item.userEmail || ""} ${item.subject || ""}`.toLowerCase().includes(query)
      : (showHistory || !hiddenStatuses.includes(item.status)))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

function adminOrderDetails(order) {
  if (!order) return "";
  const total = Number(order.creditsDue ?? order.creditsEstimated ?? order.credits ?? 0);
  return `
    <div class="work-detail">
      <div class="detail-head">
        <div><strong>${escapeHtml(order.ref)}</strong><span>${escapeHtml(order.userEmail)}</span></div>
        <b>${escapeHtml(order.statusLabel || order.status)}</b>
      </div>
      <p>${escapeHtml(order.car.make)} ${escapeHtml(order.car.model)} ${escapeHtml(order.car.year)} · ${escapeHtml(order.car.engine)} · ${escapeHtml(order.car.horsepower)} hp · ${escapeHtml(order.car.torque)} Nm</p>
      <p>${(order.options || []).map((item) => escapeHtml(item.title)).join(", ")}</p>
      <div class="file-links">
        ${fileLinks("ECU", order.files?.ecuFile, order.id, "ecuFile")}
        ${fileLinks("ECU2/ACM/DCU", order.files?.ecu2File, order.id, "ecu2File")}
        ${fileLinks("Support", order.files?.supportFiles, order.id, "supportFiles")}
      </div>
      <div class="status-grid">
        ${ecuStatuses.map(([value, label]) => `<button class="btn small ${order.status === value ? "primary" : "ghost"}" data-order-set-status="${value}" type="button">${label}</button>`).join("")}
      </div>
      <form class="upload-ready-form" data-upload-ready="${order.id}">
        <label>Total credits <input name="creditsDue" type="number" min="0" value="${total}" /></label>
        <label>Add options <select name="extraOptions" multiple>${(state.data.admin.tuningOptions || []).map((option) => `<option value="${option.id}">${escapeHtml(option.title)} · ${option.credits} кр.</option>`).join("")}</select></label>
        <label>Ready file <input name="readyFile" type="file" required /></label>
        <label class="wide">Admin notes <textarea name="adminNotes" rows="3">${escapeHtml(order.adminNotes || "")}</textarea></label>
        <button class="btn primary" type="submit">Send · ${total} credits</button>
      </form>
      <form class="admin-note-form" data-order-notes="${order.id}">
        <textarea name="notes" rows="3" placeholder="Internal notes, hidden from client...">${escapeHtml(order.adminNotes || "")}</textarea>
        <button class="btn small ghost" type="submit">Save notes</button>
      </form>
      ${order.readyFiles?.length ? `<a class="btn small ghost" href="/api/ecu-orders/download?id=${encodeURIComponent(order.id)}">Download uploaded ready file</a>` : ""}
    </div>
  `;
}

function adminTicketDetails(ticket) {
  if (!ticket) return "";
  const messages = (ticket.messages || []).map((msg) => `
    <div class="ticket-message ${msg.by === "admin" ? "admin-msg" : ""}">
      <strong>${msg.by === "admin" ? "Админ" : "Клиент"} · ${formatDate(msg.createdAt)}</strong>
      <p>${escapeHtml(msg.message)}</p>
    </div>
  `).join("");
  return `
    <div class="work-detail">
      <div class="detail-head">
        <div><strong>${escapeHtml(ticket.ref)}</strong><span>${escapeHtml(ticket.subject)} ${ticket.orderRef ? `· ${escapeHtml(ticket.orderRef)}` : ""}</span></div>
        <b>${escapeHtml(ticket.statusLabel || ticket.status)}</b>
      </div>
      <div class="status-grid">
        ${ticketStatuses.map(([value, label]) => `<button class="btn small ${ticket.status === value ? "primary" : "ghost"}" data-ticket-set-status="${value}" type="button">${label}</button>`).join("")}
      </div>
      ${messages}
      <form class="ticket-reply" data-ticket-reply="${ticket.id}">
        <input name="message" placeholder="Отговор..." required />
        <button class="btn small primary" type="submit">Изпрати</button>
      </form>
      <form class="admin-note-form" data-ticket-notes="${ticket.id}">
        <textarea name="notes" rows="3" placeholder="Internal notes, hidden from client...">${escapeHtml(ticket.adminNotes || "")}</textarea>
        <button class="btn small ghost" type="submit">Save notes</button>
      </form>
    </div>
  `;
}

function openAdminOrderModal(order) {
  if (!order) return;
  state.activeOrderId = order.id;
  els.adminModalContent.innerHTML = adminOrderDetails(order);
  els.adminModal.classList.remove("hidden");
  els.adminModal.setAttribute("aria-hidden", "false");
  bindAdminOrderModalEvents();
}

function openAdminTicketModal(ticket) {
  if (!ticket) return;
  state.activeTicketId = ticket.id;
  els.adminModalContent.innerHTML = adminTicketDetails(ticket);
  els.adminModal.classList.remove("hidden");
  els.adminModal.setAttribute("aria-hidden", "false");
  bindAdminTicketModalEvents();
}

function closeAdminModal() {
  els.adminModal.classList.add("hidden");
  els.adminModal.setAttribute("aria-hidden", "true");
  els.adminModalContent.innerHTML = "";
}

function fileLinks(label, files = [], orderId = "", group = "") {
  if (!files?.length) return `<span>${label}: none</span>`;
  return `<span>${label}: ${files.map((file, index) => {
    const href = orderId ? `/api/admin/ecu-orders/source-file?orderId=${encodeURIComponent(orderId)}&group=${encodeURIComponent(group)}&index=${index}` : file.path;
    return `<a href="${href}" target="_blank">${escapeHtml(file.originalName)}</a>`;
  }).join(", ")}</span>`;
}

function bindAdminOrderEvents() {
  const search = $("[data-admin-order-search]", els.adminOrders);
  search?.addEventListener("input", () => {
    state.adminOrderSearch = search.value;
    renderAdminOrders(state.data.admin.ecuOrders || []);
  });
  $("[data-admin-order-select]", els.adminOrders)?.addEventListener("change", (event) => {
    state.activeOrderId = event.currentTarget.value;
    renderAdminOrders(state.data.admin.ecuOrders || []);
    openAdminOrderModal((state.data.admin.ecuOrders || []).find((item) => item.id === state.activeOrderId));
  });
  $("[data-order-history]", els.adminOrders)?.addEventListener("click", () => {
    state.showOrderHistory = !state.showOrderHistory;
    renderAdminOrders(state.data.admin.ecuOrders || []);
  });
  $("[data-open-order-modal]", els.adminOrders)?.addEventListener("click", (event) => {
    openAdminOrderModal((state.data.admin.ecuOrders || []).find((item) => item.id === event.currentTarget.dataset.openOrderModal));
  });
}

function bindAdminOrderModalEvents() {
  $$("[data-order-set-status]", els.adminModalContent).forEach((button) => {
    button.addEventListener("click", async () => {
      const body = { orderId: state.activeOrderId, status: button.dataset.orderSetStatus };
      if (body.status === "cancelled") {
        const reason = prompt("Reason for cancel?");
        if (!reason) return;
        body.cancelReason = reason;
      }
      await api.post("/api/admin/ecu-orders/status", body);
      await loadState();
      showView("admin");
      openAdminOrderModal((state.data.admin.ecuOrders || []).find((item) => item.id === state.activeOrderId));
    });
  });
  $$("[data-upload-ready]", els.adminModalContent).forEach((form) => {
    const creditInput = form.creditsDue;
    const submit = $("button[type='submit']", form);
    creditInput.addEventListener("input", () => {
      submit.textContent = `Send · ${creditInput.value || 0} credits`;
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      formData.set("orderId", form.dataset.uploadReady);
      formData.set("extraOptions", [...form.extraOptions.selectedOptions].map((item) => item.value).join(","));
      await api.upload("/api/admin/ecu-orders/upload", formData);
      form.reset();
      await loadState();
      showView("admin");
      openAdminOrderModal((state.data.admin.ecuOrders || []).find((item) => item.id === state.activeOrderId));
    });
  });
  $$("[data-order-notes]", els.adminModalContent).forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      await api.post("/api/admin/ecu-orders/notes", { orderId: form.dataset.orderNotes, notes: form.notes.value });
      await loadState();
      showView("admin");
      openAdminOrderModal((state.data.admin.ecuOrders || []).find((item) => item.id === state.activeOrderId));
    });
  });
}

function bindAdminTicketEvents() {
  const search = $("[data-admin-ticket-search]", els.adminTickets);
  search?.addEventListener("input", () => {
    state.adminTicketSearch = search.value;
    renderAdminTickets(state.data.admin.tickets || []);
  });
  $("[data-admin-ticket-select]", els.adminTickets)?.addEventListener("change", (event) => {
    state.activeTicketId = event.currentTarget.value;
    renderAdminTickets(state.data.admin.tickets || []);
    openAdminTicketModal((state.data.admin.tickets || []).find((item) => item.id === state.activeTicketId));
  });
  $("[data-ticket-history]", els.adminTickets)?.addEventListener("click", () => {
    state.showTicketHistory = !state.showTicketHistory;
    renderAdminTickets(state.data.admin.tickets || []);
  });
  $("[data-open-ticket-modal]", els.adminTickets)?.addEventListener("click", (event) => {
    openAdminTicketModal((state.data.admin.tickets || []).find((item) => item.id === event.currentTarget.dataset.openTicketModal));
  });
}

function bindAdminTicketModalEvents() {
  $$("[data-ticket-set-status]", els.adminModalContent).forEach((button) => {
    button.addEventListener("click", async () => {
      await api.post("/api/admin/tickets/status", { ticketId: state.activeTicketId, status: button.dataset.ticketSetStatus });
      await loadState();
      showView("admin");
      openAdminTicketModal((state.data.admin.tickets || []).find((item) => item.id === state.activeTicketId));
    });
  });
  bindTicketReplies(els.adminModalContent);
  $$("[data-ticket-notes]", els.adminModalContent).forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      await api.post("/api/admin/tickets/notes", { ticketId: form.dataset.ticketNotes, notes: form.notes.value });
      await loadState();
      showView("admin");
      openAdminTicketModal((state.data.admin.tickets || []).find((item) => item.id === state.activeTicketId));
    });
  });
}

function renderAdminOptions(options) {
  els.adminOptions.innerHTML = options.map((option) => `
    <form class="option-price" data-option-form="${option.id}">
      <span>${escapeHtml(option.title)}</span>
      <input name="credits" type="number" min="0" value="${option.credits}" />
      <button class="btn small primary" type="submit">Запази</button>
    </form>
  `).join("");
  $$("[data-option-form]", els.adminOptions).forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      await api.post("/api/admin/tuning-options", { id: form.dataset.optionForm, credits: Number(form.credits.value) });
      await loadState();
      showView("admin");
    });
  });
}

function setWizardStep(step) {
  state.wizardStep = Math.max(0, Math.min(3, step));
  $$(".wizard-page").forEach((page, index) => page.classList.toggle("active", index === state.wizardStep));
  $$(".wizard-steps button").forEach((button, index) => button.classList.toggle("active", index === state.wizardStep));
  $("#prevStep").disabled = state.wizardStep === 0;
  $("#nextStep").style.display = state.wizardStep === 3 ? "none" : "inline-flex";
}

function bindEvents() {
  $$("[data-view-link]").forEach((button) => {
    button.addEventListener("click", () => {
      showView(button.dataset.viewLink);
      els.menuDropdown?.classList.add("hidden");
    });
  });
  $(".nav-toggle")?.addEventListener("click", (event) => {
    const nav = $(".main-nav");
    nav.classList.toggle("open");
    event.currentTarget.setAttribute("aria-expanded", nav.classList.contains("open"));
  });
  els.menuBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    els.menuDropdown?.classList.toggle("hidden");
  });
  els.userLabel?.addEventListener("click", () => {
    showView("profile");
    els.menuDropdown?.classList.add("hidden");
  });
  els.notificationBtn?.addEventListener("click", () => {
    const willOpen = els.notificationMenu.classList.contains("hidden");
    els.notificationMenu.classList.toggle("hidden");
    if (willOpen && (state.data.notifications || []).some((item) => !item.read)) {
      api.post("/api/notifications/read-all", {}).then(() => {
        state.data.notifications.forEach((item) => { item.read = true; });
        els.notificationCount.hidden = true;
        els.notificationCount.textContent = "0";
        $$(".notification-item.unread", els.notificationMenu).forEach((item) => item.classList.remove("unread"));
      }).catch(() => {});
    }
  });
  $$("[data-close-modal]").forEach((item) => {
    item.addEventListener("click", closeAdminModal);
  });
  $("#logoutBtn")?.addEventListener("click", async () => {
    await api.post("/api/logout", {});
    history.replaceState(null, "", location.pathname);
    location.reload();
  });
  $("#prevStep")?.addEventListener("click", () => setWizardStep(state.wizardStep - 1));
  $("#nextStep")?.addEventListener("click", () => setWizardStep(state.wizardStep + 1));
  $("#ecuOrderForm")?.addEventListener("submit", submitEcuOrder);
  els.vehicleSelect?.addEventListener("change", fillOrderVehicle);
  els.vehicleForm?.addEventListener("submit", submitVehicle);
  els.avatarForm?.addEventListener("submit", submitAvatar);
  els.adminHomeForm?.addEventListener("submit", submitAdminHome);
  els.adminNewsForm?.addEventListener("submit", submitAdminNews);
  els.forumTopicForm?.addEventListener("submit", submitForumTopic);
  $$("[data-forum-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.forumTab = button.dataset.forumTab;
      renderForum();
    });
  });
  els.ecuSearch?.addEventListener("input", renderEcuCatalog);
  els.ecuServiceFilter?.addEventListener("change", renderEcuCatalog);
  els.galleryFilter?.addEventListener("change", renderGallery);
  $("#paymentForm")?.addEventListener("submit", submitPayment);
  $("#newTicketForm")?.addEventListener("submit", submitTicket);
  $("#inquiryForm")?.addEventListener("submit", submitInquiry);
  els.hydroForm?.addEventListener("submit", submitInquiry);
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".notification-wrap")) els.notificationMenu?.classList.add("hidden");
    if (!event.target.closest(".menu-wrap")) els.menuDropdown?.classList.add("hidden");
  });
  bindPurchases();
}

function bindPurchases() {
  $$("[data-buy-product], .buy-btn[data-title]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await api.post("/api/purchase", { title: button.dataset.title, cost: Number(button.dataset.cost) });
        showToast("Покупката е успешна.");
        await loadState();
        showView("app");
      } catch (error) {
        showToast(error.message);
      }
    });
  });
}

function fillOrderVehicle() {
  const vehicle = (state.data.vehicles || []).find((item) => item.id === els.vehicleSelect.value);
  if (!vehicle) return;
  const form = $("#ecuOrderForm");
  ["make", "model", "year", "vin", "engine", "gearbox", "ecu"].forEach((field) => {
    if (form[field]) form[field].value = vehicle[field] || "";
  });
}

async function submitVehicle(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api.upload("/api/vehicles", new FormData(form));
    form.reset();
    await loadState();
    showView("profile");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitAvatar(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api.upload("/api/profile/avatar", new FormData(form));
    form.reset();
    await loadState();
    showView("profile");
    showToast("Профилната снимка е обновена.");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitAdminHome(event) {
  event.preventDefault();
  try {
    await api.post("/api/admin/home", Object.fromEntries(new FormData(event.currentTarget)));
    await loadState();
    showView("admin");
    showToast("Началната страница е обновена.");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitAdminPackageUpdate(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  data.id = form.dataset.packageForm;
  data.active = form.active.checked;
  try {
    await api.post("/api/admin/packages/update", data);
    await loadState();
    showView("admin");
    showToast("Пакетът е обновен.");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitAdminPaymentAction(event) {
  event.preventDefault();
  const submitter = event.submitter;
  const form = event.currentTarget;
  const path = submitter?.value === "reject" ? "/api/admin/payments/reject" : "/api/admin/payments/confirm";
  try {
    await api.post(path, { paymentId: form.paymentId.value });
    await loadState();
    showView("admin");
    closeAdminModal();
    showToast("Плащането е обработено.");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitAdminInquiryReply(event) {
  event.preventDefault();
  try {
    await api.post("/api/admin/inquiries/reply", Object.fromEntries(new FormData(event.currentTarget)));
    await loadState();
    showView("admin");
    closeAdminModal();
    showToast("Отговорът е записан.");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitAdminProduct(event) {
  event.preventDefault();
  try {
    await api.post("/api/admin/products/update", Object.fromEntries(new FormData(event.currentTarget)));
    await loadState();
    showView("admin");
    closeAdminModal();
    showToast("Продуктът е обновен.");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitAdminNews(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  data.set("pinned", form.pinned.checked ? "true" : "false");
  try {
    await api.upload("/api/admin/news", data);
    form.reset();
    await loadState();
    state.forumTab = "news";
    showView("forum");
    showToast("Публикацията е качена.");
  } catch (error) {
    showToast(error.message);
  }
}

function bindForumEvents() {
  $$("[data-news-react]", els.newsList || document).forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await api.post("/api/news/react", { postId: button.dataset.postId, reaction: button.dataset.newsReact });
        await loadState();
        showView("forum");
      } catch (error) {
        showToast(error.message);
      }
    });
  });
  $$("[data-news-comment]", els.newsList || document).forEach((form) => {
    form.addEventListener("submit", submitNewsComment);
  });
  $$("[data-forum-reply]", els.forumList || document).forEach((form) => {
    form.addEventListener("submit", submitForumReply);
  });
}

async function submitForumTopic(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api.upload("/api/forum/topics", new FormData(form));
    form.reset();
    await loadState();
    state.forumTab = "forum";
    showView("forum");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitForumReply(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api.post("/api/forum/reply", { topicId: form.dataset.forumReply, message: form.message.value });
    form.reset();
    await loadState();
    showView("forum");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitNewsComment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api.post("/api/news/comment", { postId: form.dataset.newsComment, message: form.message.value });
    form.reset();
    await loadState();
    showView("forum");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitEcuOrder(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const ids = selectedOptionIds();
  if (!ids.length) return showToast("Изберете поне една tuning опция.");
  const formData = new FormData(form);
  formData.set("options", ids.join(","));
  try {
    const result = await api.upload("/api/ecu-orders", formData);
    showToast(`Поръчка ${result.order.ref} е създадена.`);
    form.reset();
    setWizardStep(0);
    await loadState();
    showView("my-orders");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitPayment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!state.selectedPackageId) return showToast("Първо изберете пакет.");
  const formData = new FormData(form);
  formData.set("packageId", state.selectedPackageId);
  const file = form.querySelector("input[type='file']");
  if (file?.files?.[0]) formData.set("document", file.files[0]);
  try {
    const result = await api.upload("/api/payments", formData);
    showToast(`Плащането е записано: ${result.payment.id}`);
    form.reset();
    state.selectedPackageId = "";
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
}

async function submitTicket(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api.post("/api/tickets", Object.fromEntries(new FormData(form)));
    form.reset();
    await loadState();
    showView("tickets");
  } catch (error) {
    showToast(error.message);
  }
}

async function submitInquiry(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const files = form.querySelector("input[type='file']")?.files || [];
  formData.delete("photos");
  [...files].forEach((file) => formData.append("photos", file));
  try {
    await api.upload("/api/inquiries", formData);
    showToast("Запитването е изпратено.");
    form.reset();
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
}

bindAuthEvents();
bindEvents();
setWizardStep(0);
loadState();

window.addEventListener("hashchange", () => {
  const requested = location.hash.replace("#", "");
  if (requested) showView(requested, false);
});

