// =============================================================================
// CỔNG KHÁCH HÀNG (bản chạy thử) — cùng quy tắc với web thật: lib/portal/rules.ts (QR),
// engine giá, import mẫu SKL116, giá bán theo khách (SQ), cột Excel khách được thấy.
// Ghép vào app.js khi build (node demo/build.cjs).
// =============================================================================
const seedAccounts = () => [
  { id: "acc-1", email: "thanh@skl116.vn", customer: "SKL116", pw: QR.DEFAULT_PASSWORD, active: true, mustChange: true, lastLogin: null },
  { id: "acc-2", email: "nhat@minhnhat.vn", customer: "SKL170", pw: "Minhnhat@2026", active: true, mustChange: false, lastLogin: null },
];
const accs = () => (S.accounts ||= seedAccounts());
const portalAcc = () => (typeof S.me === "string" && S.me.startsWith("acc:") ? accs().find((a) => `acc:${a.id}` === S.me) || null : null);
const isPortal = () => S.me === "portal-login" || !!portalAcc() || !!ui.viewAs;
/** Phiên cổng: tài khoản khách, hoặc nhân viên đang "Xem như khách" (chỉ xem) */
function pS() {
  const a = portalAcc();
  if (a) return { code: a.customer, name: cust(a.customer)?.name || a.customer, email: a.email, acc: a, viewAs: null };
  if (ui.viewAs) return { code: ui.viewAs, name: cust(ui.viewAs)?.name || ui.viewAs, email: me().name, acc: null, viewAs: me().name };
  return null;
}
const P_VIEWS = {
  kh: ["Tổng quan", () => vPHome()],
  "kh-dat-don": ["Đặt đơn", () => vPOrder()],
  "kh-nhap-excel": ["Nhập đơn bằng Excel", () => vPImport()],
  "kh-van-don": ["Vận đơn", () => vPOrders()],
  "kh-tra-gia": ["Tra cứu giá", () => vPQuote()],
  "kh-cong-no": ["Công nợ & bảng kê", () => vPDebt()],
};
const P_TONE = { "Chờ xác nhận": "warn", "Đã hủy / từ chối": "bad", "Phát sinh": "muted", "Đã nhận kho": "info", "Đã xuất hàng": "warn", "Đã giao hàng": "ok", Hoàn: "bad" };

/** Chọn vai trò / tài khoản ở ô "Đăng nhập thử" (nội bộ & cổng khách) */
function roleOptions() {
  const staff = S.users.map((x) => `<option value="${x.id}" ${x.id === S.me && !ui.viewAs ? "selected" : ""}>${esc(x.name)} — ${P.ROLE_LABEL[x.role]}</option>`).join("");
  const kh = accs().map((a) => `<option value="acc:${a.id}" ${S.me === `acc:${a.id}` ? "selected" : ""}>${esc(a.email)} (${a.customer})</option>`).join("");
  return `<optgroup label="Nhân viên SkyLane">${staff}</optgroup><optgroup label="Cổng khách hàng"><option value="portal-login" ${S.me === "portal-login" ? "selected" : ""}>Màn đăng nhập cổng khách</option>${kh}</optgroup>`;
}
function switchRole(v) {
  S.me = v; ui.viewAs = null; ui.orders.sel.clear(); ui.rc = null; ui.st = ui.stNew = ui.ver = null; save();
  if (isPortal()) {
    if (!location.hash.startsWith("#kh")) location.hash = "kh";
    render();
    const a = portalAcc();
    toast(a ? `Đang đăng nhập cổng khách bằng ${a.email} (${a.customer}).` : "Màn đăng nhập cổng khách hàng — thử thanh@skl116.vn / 123456.");
  } else {
    if (location.hash.slice(1) !== current()) location.hash = current();
    render();
    toast(`Đang dùng vai trò ${P.ROLE_LABEL[me().role]} — ${me().name}.`);
  }
}

// ---- Khung trang cổng khách ----
function renderPortal() {
  const h = location.hash.slice(1);
  if (S.me === "portal-login" && !ui.viewAs) return ($("#app").innerHTML = pLoginScreen());
  const s = pS();
  if (s.acc && (s.acc.mustChange || h === "kh-doi-mat-khau")) return ($("#app").innerHTML = pPasswordScreen(s));
  const v = P_VIEWS[h] ? h : "kh";
  $("#app").innerHTML = pShell(v, P_VIEWS[v][1]());
  if (ui.lastView !== v) { window.scrollTo(0, 0); ui.lastView = v; }
}
const demoBar = () => `<div class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs" style="background:var(--soft)"><span><b>Bản chạy thử</b> — cổng khách hàng (oms.skylane.vn) dùng chung dữ liệu với hệ thống nội bộ. Đổi tài khoản / vai trò:</span><span class="flex items-center gap-2"><select class="inp" style="width:auto" data-c="role" aria-label="Đăng nhập thử">${roleOptions()}</select><button class="btn o sm" data-a="reset">Đặt lại dữ liệu mẫu</button></span></div>`;
function pShell(view, content) {
  const s = pS();
  const nav = Object.entries(P_VIEWS).map(([k, [label]]) => `<a href="#${k}" class="${k === view ? "on" : ""}">${label}</a>`).join("");
  return `<div class="flex min-h-screen">
  <aside class="side sticky top-0 h-screen w-60 shrink-0 overflow-y-auto border-r line p-3" style="background:var(--card)">
    <a href="#kh" class="mb-2 flex items-center gap-2 px-1"><img src="${LOGO}" alt="SkyLane Logistics" width="38" height="36"><span class="leading-tight"><b class="block text-sm tracking-wide" style="color:var(--brand)">SKYLANE</b><span class="text-[11px] tracking-[.15em] muted">CỔNG KHÁCH HÀNG</span></span></a>
    <nav class="nav">${nav}</nav>
    <div class="mt-6 border-t line pt-3 text-sm"><b class="block truncate">${esc(s.code)} — ${esc(s.name)}</b><span class="block truncate text-xs muted">${esc(s.email)}</span>
      ${s.acc ? `<a href="#kh-doi-mat-khau" class="mt-2 block text-xs" style="color:var(--accent)">Đổi mật khẩu</a>` : ""}
      <button class="btn o sm mt-2 w-full" data-a="p-logout">${s.viewAs ? "Thoát chế độ xem" : "Đăng xuất"}</button></div>
  </aside>
  <main class="flex-1 p-4 md:p-6" style="max-width:1440px">${demoBar()}
    ${s.viewAs ? `<div class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm" style="background:#fef3c7;color:#78350f;border:1px solid #fcd34d"><span>👁 ${esc(s.viewAs)} đang xem cổng với tư cách khách <b>${esc(s.code)}</b> — chỉ xem, không đặt / sửa đơn được.</span><button class="btn o sm" data-a="p-logout">Thoát chế độ xem</button></div>` : ""}
    <div class="md:hidden mb-3"><select class="inp" data-pc="p-nav">${Object.entries(P_VIEWS).map(([k, [l]]) => `<option value="${k}" ${k === view ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="fade">${content}</div></main></div>`;
}
/** Ô mật khẩu có nút con mắt xem / ẩn (data-a="pw-eye") */
const pwInput = (attrs) => `<span class="relative block"><input class="inp" ${attrs} type="password" style="padding-right:36px"><button type="button" class="pw-eye" data-a="pw-eye" tabindex="-1" title="Hiện mật khẩu" aria-label="Hiện mật khẩu" aria-pressed="false" style="position:absolute;top:0;right:0;bottom:0;width:36px;display:flex;align-items:center;justify-content:center;color:var(--muted)">${EYE[0]}</button></span>`;
const EYE = [
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"/><path d="m2 2 20 20"/></svg>',
];
/** Tên tuyến khách thấy thay mã tuyến thật — logic thật lib/catalog/route-alias.ts */
const pRA = () => __M.routeAlias.buildRouteAliases(S.routes.map((r) => ({ routeCode: r.code, customerName: r.customerName || null })));
const rlab = (c) => (c ? pRA().label(c) : c), rres = (x) => pRA().resolve(x) ?? x;
const pCard = (inner) => `<div class="flex min-h-screen items-center justify-center p-4" style="background:var(--soft)"><div class="w-full max-w-sm"><div class="card p-8">${inner}</div><div class="mt-3">${demoBar()}</div></div></div>`;
function pLoginScreen() {
  return pCard(`<div class="mb-6 flex flex-col items-center gap-2 text-center"><img src="${LOGO}" alt="SkyLane Logistics" width="72" height="68"><h1 class="text-lg font-semibold">Cổng khách hàng SkyLane</h1><p class="text-sm muted">Đặt đơn, theo dõi vận đơn và công nợ</p></div>
    <form id="f-plogin" class="grid gap-3" onsubmit="return false"><div id="p-login-err"></div>
      <label class="f"><span>Email</span><input class="inp" name="email" type="email" autocomplete="username" value="thanh@skl116.vn"></label>
      <label class="f"><span>Mật khẩu</span>${pwInput('name="pw" autocomplete="current-password" placeholder="123456"')}</label>
      <button class="btn" data-a="p-login">Đăng nhập</button></form>
    <p class="mt-4 text-center text-xs muted">Chưa có tài khoản hoặc quên mật khẩu? Liên hệ nhân viên SkyLane phụ trách để được cấp lại.</p>
    <p class="mt-2 text-center text-xs muted">Thử: <b>thanh@skl116.vn</b> / <b>123456</b> (lần đầu — phải đổi mật khẩu) hoặc <b>nhat@minhnhat.vn</b> / <b>Minhnhat@2026</b>.</p>`);
}
function pPasswordScreen(s) {
  const first = s.acc.mustChange;
  return pCard(`<div class="mb-6 flex flex-col items-center gap-2 text-center"><img src="${LOGO}" alt="" width="56" height="53"><h1 class="text-lg font-semibold">${first ? "Đặt mật khẩu mới" : "Đổi mật khẩu"}</h1><p class="text-sm muted">${first ? "Đây là lần đăng nhập đầu tiên — vui lòng đổi mật khẩu mặc định để bảo vệ tài khoản." : `${esc(s.code)} · ${esc(s.email)}`}</p></div>
    <form id="f-ppw" class="grid gap-3" onsubmit="return false"><div id="p-pw-err"></div>
      <label class="f"><span>${first ? "Mật khẩu hiện tại (mặc định 123456)" : "Mật khẩu hiện tại"}</span>${pwInput('name="current" autocomplete="current-password"')}</label>
      <label class="f"><span>Mật khẩu mới</span>${pwInput('name="pw" autocomplete="new-password"')}<span class="text-xs muted">Tối thiểu 8 ký tự, không dùng 123456</span></label>
      <label class="f"><span>Nhập lại mật khẩu mới</span>${pwInput('name="confirm" autocomplete="new-password"')}</label>
      <button class="btn" data-a="p-pw">Lưu mật khẩu mới</button>${first ? "" : `<a href="#kh" class="text-center text-sm muted">← Quay lại</a>`}</form>`);
}

// ---- Dữ liệu theo khách ----
const pOrders = (code) => S.orders.filter((o) => o.customer === code);
const pDraftsOf = (code) => S.drafts.filter((d) => d.d.customerCode === code);
function pDebt(code) {
  const sts = S.statements.filter((s) => s.customer === code && s.status === "ACTIVE");
  const billed = sts.reduce((t, s) => t + Math.max(0, s.total - s.paid), 0);
  const un = pOrders(code).filter((o) => o.debt === "Chưa thanh toán");
  const unbilled = un.reduce((t, o) => t + Number(o.sell || 0), 0);
  return { billed, billedSts: sts.filter((s) => s.total - s.paid > 0).length, unbilled, unbilledN: un.length, total: billed + unbilled, sts, un };
}
/** Tuyến khách đặt được: có bảng giá bán hiệu lực hôm nay cho khách (riêng KH / nhóm / chung) */
const pRoutes = (code) => {
  const c = cust(code);
  return S.routes.filter((r) => r.active !== false && E.selectVersion(S.versions, { routeCode: r.code, kind: "SELL", date: today(), customerCode: code, priceGroupCode: c?.group }));
};

// ---- Tổng quan ----
function vPHome() {
  const s = pS(), os = pOrders(s.code), d = pDebt(s.code), m0 = `${today().slice(0, 7)}-01`;
  const month = os.filter((o) => pd(o) >= m0), pending = pDraftsOf(s.code).filter((x) => x.status === "CHO_XAC_NHAN").length;
  const stat = (label, value, sub, href) => `<a href="${href || "#kh"}" class="card block p-4"><p class="text-sm muted">${label}</p><p class="mt-1 text-2xl font-semibold">${value}</p><p class="mt-1 text-xs muted">${sub}</p></a>`;
  const recent = os.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 8);
  return head(`Xin chào, ${s.name}`, `Mã khách hàng ${s.code}`, `<a class="btn o" href="#kh-nhap-excel">Nhập Excel</a><a class="btn" href="#kh-dat-don">+ Đặt đơn</a>`) + `
  <div class="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    ${stat("Công nợ còn lại", `${money(d.total)} đ`, `Bảng kê còn nợ ${money(d.billed)} · chưa lên bảng kê ${money(d.unbilled)}`, "#kh-cong-no")}
    ${stat("Đơn chờ SkyLane xác nhận", pending, "Đơn bạn đã gửi, chưa được xác nhận", "#kh-van-don")}
    ${stat("Đơn tháng này", month.length, `${kg(month.reduce((t, o) => t + Number(o.billed), 0))} kg tính phí · ${money(month.reduce((t, o) => t + Number(o.sell), 0))} đ`)}
    ${stat("Tổng vận đơn", os.length, "Tất cả vận đơn đã xác nhận", "#kh-van-don")}</div>
  <div class="grid gap-4 lg:grid-cols-[260px_1fr]"><div class="card p-4"><p class="mb-2 font-medium">Vận đơn theo trạng thái</p>${STATUSES.map((st) => `<div class="flex items-center justify-between py-1">${badge(st, P_TONE[st])}<b>${os.filter((o) => o.status === st).length}</b></div>`).join("")}</div>
  <div><p class="mb-2 font-medium">Vận đơn gần đây</p><div class="card scroll"><table class="t"><thead><tr><th>Mã vận đơn</th><th>Tuyến</th><th>Điểm đến</th><th>Trạng thái</th><th>Ngày gửi</th><th class="num">Cân tính phí</th><th class="num">Thành tiền</th></tr></thead><tbody>
  ${recent.map((o) => `<tr><td><b>${esc(o.bill)}</b></td><td>${esc(rlab(o.route))}</td><td>${o.iso2}</td><td>${badge(o.status, P_TONE[o.status])}</td><td class="num">${V.viDate(pd(o))}</td><td class="num">${kg(o.billed)}</td><td class="num font-semibold">${money(o.sell)}</td></tr>`).join("") || `<tr><td colspan="7" class="py-6 text-center muted">Chưa có vận đơn — bấm “Đặt đơn”.</td></tr>`}
  </tbody></table></div></div></div>`;
}

// ---- Form đặt / sửa đơn (dùng chung trang Đặt đơn & cửa sổ sửa) ----
const PF = QR.PORTAL_FIELD_LABEL;
const preq = (f) => (QR.PORTAL_REQUIRED.includes(f) ? `${PF[f]} *` : PF[f]);
function pOrderFormHtml({ values = {}, packages = [], mode = "create", id = "", readOnly = false, routes }) {
  const dis = readOnly ? "disabled" : "";
  const inp = (f, extra = "") => `<label class="f"><span>${preq(f)}</span><input class="inp" name="${f}" value="${esc(values[f] || "")}" ${dis} ${extra}><span class="text-xs" style="color:#dc2626" data-err="${f}"></span></label>`;
  const opts = routes.map((r) => `<option value="${esc(rlab(r.code))}" ${rlab(r.code) === values.routeCode ? "selected" : ""}>${esc(rlab(r.code))} (${r.service})</option>`).join("");
  return `<form id="f-por" class="grid gap-4" data-mode="${mode}" data-id="${id}" onsubmit="return false"><div id="p-por-err"></div>
    ${readOnly ? `<div class="card p-3 text-sm" style="background:#fef3c7;color:#78350f">${typeof readOnly === "string" ? esc(readOnly) : "Đơn này không sửa được nữa (SkyLane đã nhận kho hoặc chốt giá). Liên hệ SkyLane nếu cần điều chỉnh."}</div>` : ""}
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">${inp("billCode", mode === "order" ? 'readonly style="background:var(--soft)"' : 'placeholder="Mã vận đơn của bạn"')}${inp("trackingNumber")}
      <label class="f"><span>${preq("routeCode")}</span><select class="inp" name="routeCode" ${dis}><option value="">— Chọn tuyến —</option>${values.routeCode && !routes.some((r) => rlab(r.code) === values.routeCode) ? `<option selected>${esc(values.routeCode)}</option>` : ""}${opts}</select><span class="text-xs" style="color:#dc2626" data-err="routeCode"></span></label>
      ${inp("destinationIso2", 'maxlength="2" placeholder="US" class="inp uppercase"')}</div>
    <fieldset class="card grid gap-2 p-3" ${dis}><legend class="px-1 text-sm font-medium">${PF.packages} *</legend>${pkHead}<div id="pks" class="grid gap-2">${(packages.length ? packages : [{}]).map(pkRow).join("")}</div>${readOnly ? "" : `<div><button type="button" class="btn o sm" data-a="pk-add">+ Thêm kiện</button></div>`}<span class="text-xs" style="color:#dc2626" data-err="packages"></span></fieldset>
    <fieldset class="grid gap-3 sm:grid-cols-3"><legend class="mb-1 text-sm font-semibold">Người nhận</legend>${inp("receiverName")}${inp("receiverPhone", 'inputmode="tel"')}${inp("receiverEmail", 'type="email"')}<div class="sm:col-span-3">${inp("receiverAddress")}</div>${inp("receiverCity")}${inp("receiverState")}${inp("receiverPostalCode")}</fieldset>
    <fieldset class="grid gap-3 sm:grid-cols-4"><legend class="mb-1 text-sm font-semibold">Hàng hóa & khai báo</legend>${inp("goodsDescription")}${inp("goodsNameEn")}${inp("hsCode")}${inp("declaredValueUsd", 'inputmode="decimal" placeholder="VD: 25"')}</fieldset>
    <label class="f"><span>${PF.note}</span><textarea class="inp" name="note" rows="2" ${dis}>${esc(values.note || "")}</textarea></label>
    <div class="flex flex-wrap items-center justify-between gap-2"><p class="text-xs muted">* bắt buộc. Thành tiền chính thức theo cân tại kho SkyLane sau khi xác nhận.</p>
    <span class="flex gap-2">${mode !== "create" ? `<button type="button" class="btn o" data-a="close">${readOnly ? "Đóng" : "Hủy"}</button>` : ""}${readOnly ? "" : `<button type="button" class="btn" data-a="p-save">${mode === "create" ? "Gửi đơn cho SkyLane" : "Lưu thay đổi"}</button>`}</span></div></form>`;
}
function vPOrder() {
  const s = pS(), routes = pRoutes(s.code);
  return head("Đặt đơn", "Đơn gửi đi ở trạng thái “Chờ xác nhận” cho tới khi SkyLane kiểm tra và xác nhận. Bạn sửa được đơn khi còn chờ xác nhận hoặc ở trạng thái Phát sinh.") +
    (ui.pDone ? `<div class="card mb-3 p-3 text-sm" style="background:#ecfdf5;color:#065f46">${esc(ui.pDone)}</div>` : "") +
    `<div class="card p-4 md:p-6">${pOrderFormHtml({ routes, readOnly: s.viewAs ? "Bạn đang xem cổng với tư cách khách hàng — không gửi đơn được." : false, values: { destinationIso2: "US" } })}</div>
    <p class="mt-3 text-sm muted">Nhiều đơn cùng lúc? <a href="#kh-nhap-excel" style="color:var(--accent)">Nhập bằng file Excel</a>.</p>`;
}
function pReadForm() {
  const f = $("#f-por"), form = Object.fromEntries([...new FormData(f).entries()]);
  let pk;
  try { pk = readPkgs(f); } catch (e) { return { error: e.message }; }
  form.packages = JSON.stringify(pk.map((p) => ({ lengthCm: p.l, widthCm: p.w, heightCm: p.h, actualWeight: p.kg })));
  return { form, mode: f.dataset.mode, id: Number(f.dataset.id) };
}
function pShowErrors(r) {
  $$("#f-por [data-err]").forEach((x) => (x.textContent = ""));
  $$("#f-por .inp").forEach((x) => (x.style.borderColor = ""));
  for (const [k, m] of Object.entries(r.fieldErrors || {})) {
    const e = $(`#f-por [data-err="${k}"]`); if (e) e.textContent = m;
    const i = $(`#f-por [name="${k}"]`); if (i) i.style.borderColor = "#dc2626";
  }
  $("#p-por-err").innerHTML = `<div class="card p-3 text-sm" style="color:#dc2626">${esc(r.error)}</div>`;
}
function pSave() {
  const s = pS();
  if (s.viewAs) return toast("Đang xem với tư cách khách — chỉ xem.", "warn");
  const read = pReadForm();
  if (read.error) return pShowErrors({ error: read.error, fieldErrors: { packages: read.error } });
  const r = QR.parsePortalOrder(read.form);
  if (!r.ok) return pShowErrors(r);
  const d = { ...r.data, routeCode: rres(r.data.routeCode) }; // tên khách thấy → mã tuyến thật
  if (!S.routes.some((x) => x.code === d.routeCode)) return pShowErrors({ error: "Tuyến không còn hoạt động.", fieldErrors: { routeCode: "Chọn tuyến khác" } });
  const key = `${s.code}|${d.billCode}`;
  if (read.mode === "create") {
    if (!stageDrafts([QR.toDraftData(s.code, d)], "PORTAL", `Cổng KH · ${s.email}`)) return pShowErrors({ error: `Mã vận đơn ${d.billCode} đã có trong hệ thống — vui lòng dùng mã khác.`, fieldErrors: { billCode: "Mã vận đơn đã tồn tại" } });
    ui.pDone = `Đã gửi đơn ${d.billCode} — SkyLane sẽ xác nhận và báo giá chính thức sau khi cân tại kho.`;
    save(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); toast(ui.pDone);
    return;
  }
  if (read.mode === "draft") {
    const dr = S.drafts.find((x) => x.id === read.id && x.d.customerCode === s.code);
    if (!dr || dr.status !== "CHO_XAC_NHAN") return pShowErrors({ error: "Đơn đã được SkyLane xử lý — không sửa được nữa." });
    if (key !== dr.d.orderKey && usedKeys().has(key)) return pShowErrors({ error: `Mã vận đơn ${d.billCode} đã có trong hệ thống.`, fieldErrors: { billCode: "Mã vận đơn đã tồn tại" } });
    dr.d = QR.toDraftData(s.code, d);
  } else {
    const o = S.orders.find((x) => x.id === read.id && x.customer === s.code);
    if (!o || !QR.canCustomerEditOrder({ status: o.status, priceLocked: !!o.locked })) return pShowErrors({ error: "Vận đơn đã được SkyLane nhận kho / chốt giá — liên hệ SkyLane nếu cần sửa." });
    Object.assign(o, {
      tracking: d.trackingNumber || "", route: d.routeCode, iso2: d.destinationIso2, receiver: d.receiverName || "", rPhone: d.receiverPhone || "", rEmail: d.receiverEmail || "", rAddress: d.receiverAddress || "",
      rCity: d.receiverCity || "", rState: d.receiverState || "", rPostal: d.receiverPostalCode || "", goodsVi: d.goodsDescription || "", goodsEn: d.goodsNameEn || "", hs: d.hsCode || "", declared: d.declaredValueUsd || "", note: d.note || "",
      packages: d.packages.map((p) => ({ l: p.lengthCm, w: p.widthCm, h: p.heightCm, kg: p.actualWeight })),
    });
    o.rowVersion = (o.rowVersion || 1) + 1;
    reprice(S, o);
  }
  save(); closeDialog(); render(); toast(read.mode === "order" ? `Đã lưu vận đơn ${d.billCode} và tính lại thành tiền.` : `Đã lưu đơn ${d.billCode}.`);
}

// ---- Nhập Excel ----
function vPImport() {
  const s = pS(), a = ui.pImpRes;
  return head("Nhập nhiều đơn bằng Excel", "Tải file mẫu, điền mỗi dòng 1 kiện (đơn nhiều kiện: lặp lại mã vận đơn), rồi tải lên để kiểm tra và gửi.") + `
  <div class="card mb-4 flex flex-wrap items-start justify-between gap-3 p-4 text-sm"><div class="muted" style="max-width:760px"><p class="mb-1 font-medium" style="color:var(--ink)">Cách dùng</p><ol class="list-decimal pl-5"><li>Tải file mẫu (ghi sẵn mã khách ${esc(s.code)} và danh sách tuyến bạn được báo giá).</li><li>Điền tab <b>DON</b>: Mã vận đơn, Tuyến, Điểm đến, Người nhận, SĐT, Địa chỉ, Thành phố, Mã bưu chính, Tên hàng, Giá trị khai báo, Số kiện, Trọng lượng, Dài, Rộng, Cao.</li><li>Bấm “Kiểm tra dữ liệu”, rồi “Gửi đơn cho SkyLane”. Đơn vào trạng thái Chờ xác nhận.</li></ol></div><button class="btn o" data-a="p-tpl">⬇ Tải file mẫu</button></div>
  <div class="card grid gap-3 p-4 md:p-6">
    <label class="f" style="max-width:420px"><span>File Excel (.xlsx) hoặc CSV</span><input type="file" class="inp" accept=".xlsx,.xls,.csv" data-pc="p-imp-file" style="padding-top:6px"></label>
    <div class="flex flex-wrap items-center gap-2 text-sm"><span class="muted">hoặc dán dữ liệu từ Excel vào ô dưới —</span><button class="btn o sm" data-a="p-imp-sample">Dán dữ liệu mẫu</button></div>
    <textarea class="inp" id="p-imp-text" rows="6" placeholder="Dán vùng dữ liệu tab DON (kèm dòng tiêu đề)…" style="font-family:ui-monospace,monospace;font-size:12px">${esc(ui.pImpText || "")}</textarea>
    <div class="flex gap-2"><button class="btn o" data-a="p-imp-check">Kiểm tra dữ liệu</button><button class="btn" data-a="p-imp-commit" ${a && a.valid.length && !s.viewAs ? "" : "disabled"}>${a ? `Gửi ${a.valid.length} đơn cho SkyLane` : "Gửi đơn cho SkyLane"}</button></div>
    ${s.viewAs ? `<p class="text-sm" style="color:#92400e">Đang xem với tư cách khách — chỉ kiểm tra được, không gửi đơn được.</p>` : ""}
    ${!a ? "" : `<div class="grid gap-2 text-sm"><p>${badge(`${a.valid.length} đơn hợp lệ · ${a.valid.reduce((t, d) => t + d.packages.length, 0)} kiện`, "ok")} ${a.dup.length ? badge(`${a.dup.length} mã đã có`, "warn") : ""} ${a.errors.length ? badge(`${a.errors.length} dòng lỗi`, "bad") : ""}</p>
      ${a.errors.length ? `<details open><summary class="cursor-pointer font-medium" style="color:#dc2626">Dòng lỗi (sẽ không được gửi — sửa file rồi kiểm tra lại)</summary><ul class="mt-1 list-disc pl-5 text-xs">${a.errors.map((e) => `<li>${e.row > 0 ? `Dòng ${e.row}` : ""}${e.billCode ? ` · ${esc(e.billCode)}` : ""}: ${esc(e.message)}</li>`).join("")}</ul></details>` : ""}
      ${a.dup.length ? `<p class="text-xs muted">Mã trùng (bỏ qua): ${a.dup.map((k) => esc(k.split("|")[1])).join(", ")}</p>` : ""}
      ${a.valid.length ? `<div class="card scroll"><table class="t"><thead><tr><th>Mã vận đơn</th><th>Tuyến</th><th>Điểm đến</th><th class="num">Số kiện</th><th class="num">Cân nặng (kg)</th></tr></thead><tbody>${a.valid.map((d) => `<tr><td><b>${esc(d.billCode)}</b></td><td>${esc(rlab(d.routeCode))}</td><td>${d.destinationIso2}</td><td class="num">${d.packages.length}</td><td class="num">${kg(d.packages.reduce((t, p) => t + Number(p.actualWeight), 0))}</td></tr>`).join("")}</tbody></table></div>` : ""}</div>`}
  </div>`;
}
function pAnalyze() {
  const s = pS(), rows = ui.pImpRows || parseTsv($("#p-imp-text").value);
  const res = IP.parseOrderSheet(rows, { defaultCustomerCode: s.code });
  const keys = usedKeys(), errors = [...res.errors], valid = [], dup = [];
  for (const d0 of res.drafts) {
    if (d0.customerCode !== s.code) { errors.push({ row: d0.rows[0], billCode: d0.billCode, message: `mã khách ${d0.customerCode} khác tài khoản đang đăng nhập (${s.code})` }); continue; }
    const d = { ...d0, routeCode: rres(d0.routeCode), assignedRouteCode: null }, bad = [];
    if (!S.routes.some((r) => r.code === d.routeCode)) bad.push(`tuyến ${d.routeCode} chưa có`);
    const miss = QR.portalMissingFields(d);
    if (miss.length) bad.push(`thiếu ${miss.join(", ")}`);
    if (bad.length) errors.push({ row: d.rows[0], billCode: d.billCode, message: bad.join("; ") });
    else if (keys.has(d.orderKey)) dup.push(d.orderKey);
    else valid.push(d);
  }
  return { valid, dup, errors };
}
function pReadImportFile(file) {
  if (!file) return;
  if (typeof XLSX === "undefined") return toast("Không tải được thư viện đọc Excel — hãy dán dữ liệu thay thế.", "bad");
  const r = new FileReader();
  r.onload = () => {
    try {
      const wb = XLSX.read(r.result, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames.find((n) => n.trim().toUpperCase() === "DON") || wb.SheetNames[0]];
      ui.pImpRows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
      ui.pImpText = ui.pImpRows.map((row) => row.map((v) => (v === null ? "" : String(v).replace(/\t|\n/g, " "))).join("\t")).join("\n");
      ui.pImpRowsText = ui.pImpText;
      ui.pImpRes = pAnalyze(); render();
    } catch { toast("Không đọc được file Excel.", "bad"); }
  };
  r.readAsArrayBuffer(file);
}
async function pTemplate() {
  if (!window.ExcelJS) return toast("Chưa tải được thư viện Excel — kiểm tra kết nối mạng rồi thử lại.", "bad");
  const s = pS(), wb = new ExcelJS.Workbook();
  OT.layoutOrderTemplate(wb, { customerCode: s.code, customerName: s.name, routes: pRoutes(s.code).map((r) => r.code) });
  const name = OT.orderTemplateFilename(s.code, s.name);
  if (await saveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name)) toast(`Đã tải ${name}.`);
}

// ---- Vận đơn ----
const P_TABS = [["", "Tất cả vận đơn"], ...QR.PORTAL_TABS.map((t) => [t, QR.PORTAL_TAB_LABEL[t]])];
function pRows() {
  const s = pS(), f = (ui.pq ||= { tab: "", q: "", from: "", to: "", page: 1 }), m = SL.searchMode(f.q);
  f.sel ||= new Set(); f.size ||= 100; f.route ??= ""; f.iso2 ??= ""; f.sort ??= ""; f.dir ??= "desc";
  const hit = (bill, tracking) => m.kind === "none" || (m.kind === "codes" ? m.codes.includes(bill) || m.codes.includes((tracking || "").toUpperCase()) : `${bill} ${tracking || ""}`.toLowerCase().includes(m.term.toLowerCase()));
  const inDate = (d) => (!f.from || d >= f.from) && (!f.to || d <= f.to);
  const quick = (route, iso2) => (!f.route || rlab(route) === f.route) && (!f.iso2 || iso2 === f.iso2);
  const allOrders = pOrders(s.code), allDrafts = pDraftsOf(s.code).filter((d) => d.status !== "DA_XAC_NHAN");
  const orders = allOrders.filter((o) => hit(o.bill, o.tracking) && inDate(pd(o)) && quick(o.route, o.iso2));
  const drafts = allDrafts.filter((d) => hit(d.d.billCode, d.d.trackingNumber) && inDate(dayVi(d.at)) && quick(d.d.routeCode, d.d.destinationIso2));
  const counts = { "": orders.length };
  for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
  for (const d of drafts) counts[d.status] = (counts[d.status] || 0) + 1;
  const isDraft = f.tab === "CHO_XAC_NHAN" || f.tab === "DA_LOAI";
  const SORT = isDraft
    ? { bill: (x) => x.d.billCode, tracking: (x) => x.d.trackingNumber || "", route: (x) => rlab(x.d.routeCode), iso2: (x) => x.d.destinationIso2, date: (x) => x.at, receiver: (x) => fold(x.d.receiverName), goods: (x) => fold(x.d.goodsDescription), pkgs: (x) => x.d.packages.length, actual: (x) => x.d.packages.reduce((t, p) => t + Number(p.actualWeight || 0), 0) }
    : { bill: (o) => o.bill, tracking: (o) => o.tracking || "", route: (o) => rlab(o.route), iso2: (o) => o.iso2, status: (o) => STATUSES.indexOf(o.status), date: (o) => pd(o), receiver: (o) => fold(o.receiver), goods: (o) => fold(o.goodsVi || o.goodsEn), pkgs: (o) => o.packages.length, actual: (o) => Number(o.actual), vol: (o) => Number(o.vol), billed: (o) => Number(o.billed), sell: (o) => Number(o.sell), debt: (o) => o.debt };
  const key = SORT[f.sort], dir = f.dir === "asc" ? 1 : -1;
  const base = isDraft ? drafts.filter((d) => d.status === f.tab) : orders.filter((o) => !f.tab || o.status === f.tab);
  const list = base.sort(key
    ? (a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * dir || b.id - a.id; }
    : isDraft ? (a, b) => (a.at < b.at ? 1 : -1) : (a, b) => (pd(a) < pd(b) ? 1 : pd(a) > pd(b) ? -1 : b.id - a.id));
  // Danh sách gợi ý cho ô lọc (lấy từ đơn của chính khách)
  const routeOpts = [...new Set([...allOrders.map((o) => o.route), ...allDrafts.map((d) => d.d.routeCode)].filter(Boolean))].map((r) => { const x = S.routes.find((y) => y.code === r); return [rlab(r), x ? `${rlab(r)} · ${x.service}` : rlab(r)]; }).sort((a, b) => a[0].localeCompare(b[0]));
  const isoOpts = [...new Set([...allOrders.map((o) => o.iso2), ...allDrafts.map((d) => d.d.destinationIso2)].filter(Boolean))].sort().map((c) => [c, ISO_NAME[c] ? `${c} — ${ISO_NAME[c]}` : c]);
  return { f, counts, isDraft, list, routeOpts, isoOpts, missing: m.kind === "codes" ? SL.missingCodes(m.codes, [...allOrders.flatMap((o) => [o.bill, o.tracking]), ...allDrafts.flatMap((d) => [d.d.billCode, d.d.trackingNumber])]) : [] };
}
/** Thanh phân trang (giống Vận đơn nội bộ): số dòng/trang + ô nhập số trang */
const pPager = (f, pages, total) => `<span class="flex flex-wrap items-center gap-2 text-sm muted">
  <label class="flex items-center gap-1">Hiển thị <select class="inp" data-pc="p-size" style="width:auto;height:30px;padding:0 6px">${PAGE_SIZES.map((n) => `<option value="${n}" ${f.size === n ? "selected" : ""}>${n}</option>`).join("")}</select> dòng/trang</label>
  <span class="flex items-center gap-1"><button class="btn o sm" data-a="p-page" data-v="1" ${f.page <= 1 ? "disabled" : ""} title="Trang đầu">«</button><button class="btn o sm" data-a="p-page" data-v="${f.page - 1}" ${f.page <= 1 ? "disabled" : ""} title="Trang trước">‹</button>
  Trang <input class="inp num" type="number" min="1" max="${pages}" value="${f.page}" data-pc="p-goto" aria-label="Số trang" style="width:64px;height:30px;padding:0 6px"> / ${pages}
  <button class="btn o sm" data-a="p-page" data-v="${f.page + 1}" ${f.page >= pages ? "disabled" : ""} title="Trang sau">›</button><button class="btn o sm" data-a="p-page" data-v="${pages}" ${f.page >= pages ? "disabled" : ""} title="Trang cuối">»</button></span>
  <span>${total ? `${((f.page - 1) * f.size + 1).toLocaleString("vi-VN")}–${Math.min(f.page * f.size, total).toLocaleString("vi-VN")} / ${total.toLocaleString("vi-VN")}` : ""}</span></span>`;
const pTop = () => { const t = $("#p-tbl"); if (t) t.scrollTop = 0; };
const P_TAB_TONE = { "": "all", "Chờ xác nhận": "warn", CHO_XAC_NHAN: "warn", DA_LOAI: "bad" };
function vPOrders() {
  const s = pS(), { f, counts, isDraft, list, routeOpts, isoOpts, missing } = pRows(), PAGE = f.size, pages = Math.max(1, Math.ceil(list.length / PAGE));
  f.page = Math.min(f.page, pages);
  const page = list.slice((f.page - 1) * PAGE, f.page * PAGE);
  const sumOf = (arr) => ({ n: arr.length, pcs: arr.reduce((t, o) => t + o.packages.length, 0), billed: arr.reduce((t, o) => t + Number(o.billed), 0), amt: arr.reduce((t, o) => t + Number(o.sell), 0) });
  const sumLine = (label, x, strong) => `<div class="flex flex-wrap gap-x-4 ${strong ? "font-medium" : ""}"><b>${label}:</b><span>Số đơn <b class="num" style="color:var(--ink)">${x.n.toLocaleString("vi-VN")}</b></span><span>Số kiện <b class="num" style="color:var(--ink)">${x.pcs.toLocaleString("vi-VN")}</b></span><span>Tính phí <b class="num" style="color:var(--ink)">${kg(x.billed)} kg</b></span><span>Thành tiền <b class="num" style="color:var(--brand)">${money(x.amt)} đ</b></span></div>`;
  const picked = isDraft ? [] : list.filter((o) => f.sel.has(`o:${o.id}`));
  const editable = (o) => !s.viewAs && QR.canCustomerEditOrder({ status: o.status, priceLocked: !!o.locked });
  const th = (label, k, num, cls = "") => `<th class="${num ? "num" : ""} ${cls}" data-col="${k}"><button class="inline-flex items-center gap-1" data-a="p-sort" data-k="${k}" title="Bấm để sắp xếp" style="${f.sort === k ? "color:var(--ink)" : ""}">${label}<span style="opacity:${f.sort === k ? 1 : 0.35}">${f.sort === k ? (f.dir === "asc" ? "↑" : "↓") : "↕"}</span></button></th>`;
  const tick = (k, label) => `<td class="fz fzc"><input type="checkbox" data-pc="p-sel" value="${k}" ${f.sel.has(k) ? "checked" : ""} aria-label="Chọn ${esc(label)}"></td>`;
  const trOpen = (k) => `<tr data-pk="${k}" class="${f.sel.has(k) ? "sel" : ""}" style="cursor:context-menu;${f.sel.has(k) ? "background:var(--soft)" : ""}">`;
  const rowsHtml = isDraft
    ? page.map((x) => { const d = x.d, k = `d:${x.id}`, w = d.packages.reduce((t, p) => t + Number(p.actualWeight || 0), 0), st = x.status === "CHO_XAC_NHAN" ? "Chờ xác nhận" : "Đã hủy / từ chối"; return `${trOpen(k)}${tick(k, d.billCode)}<td class="fz fz2 fzl whitespace-nowrap"><a href="#kh-van-don" data-a="p-open" data-k="draft" data-id="${x.id}" style="color:var(--accent);font-weight:600">${esc(d.billCode)}</a></td><td class="whitespace-nowrap" style="font-family:ui-monospace,monospace;font-size:12px">${esc(d.trackingNumber || "")}</td><td>${esc(rlab(d.routeCode))}</td><td>${d.destinationIso2}</td><td>${badge(st, P_TONE[st])}</td><td class="truncate" style="max-width:150px" title="${esc(d.receiverName)}">${esc(d.receiverName || "–")}</td><td class="truncate" style="max-width:150px" title="${esc(d.goodsDescription)}">${esc(d.goodsDescription || "–")}</td><td class="num">${dtVi(x.at)}</td><td class="num">${d.packages.length}</td><td class="num">${kg(w)}</td><td class="text-xs muted">${esc(x.reason || (x.status === "CHO_XAC_NHAN" && !s.viewAs ? "Sửa được" : ""))}</td></tr>`; }).join("")
    : page.map((o) => { const k = `o:${o.id}`; return `${trOpen(k)}${tick(k, o.bill)}<td class="fz fz2 fzl whitespace-nowrap"><a href="#kh-van-don" data-a="p-open" data-k="order" data-id="${o.id}" style="color:var(--accent);font-weight:600">${esc(o.bill)}</a></td><td class="whitespace-nowrap" style="font-family:ui-monospace,monospace;font-size:12px">${esc(o.tracking || "")}</td><td>${esc(rlab(o.route))}</td><td>${o.iso2}</td><td>${badge(o.status, P_TONE[o.status])}</td><td class="truncate" style="max-width:150px" title="${esc(o.receiver)}">${esc(o.receiver || "–")}</td><td class="truncate" style="max-width:150px" title="${esc([o.goodsVi, o.goodsEn].filter(Boolean).join(" / "))}">${esc(o.goodsVi || o.goodsEn || "–")}</td><td class="num">${V.viDate(pd(o))}</td><td class="num">${o.packages.length}</td><td class="num">${kg(o.actual)}</td><td class="num">${kg(o.vol)}</td><td class="num font-semibold">${kg(o.billed)}</td><td class="num font-semibold">${money(o.sell)}</td><td>${badge(o.debt === "xuất bảng kê" ? "Chưa thanh toán" : o.debt, DEBT_TONE[o.debt])}</td><td>${editable(o) ? `<button class="btn g sm" data-a="p-open" data-k="order" data-id="${o.id}" title="Sửa đơn">✎</button>` : ""}</td></tr>`; }).join("");
  const tabs = P_TABS.map(([t, l]) => `<button class="stab tn-${t === "" ? "all" : P_TAB_TONE[t] || STATUS_TONE[t] || "muted"} ${f.tab === t ? "on" : ""}" data-a="p-tab" data-v="${t}" aria-pressed="${f.tab === t}">${l} <span class="n">(${(counts[t] || 0).toLocaleString("vi-VN")})</span></button>`).join("");
  const qset = (k) => (v) => { ui.pq[k] = v; ui.pq.page = 1; render(); };
  const filtered = !!(f.q || f.from || f.to || f.route || f.iso2);
  return `<h1 class="sr-only">Vận đơn</h1><div class="mb-2 flex flex-wrap items-end justify-between gap-x-2 border-b line"><div class="flex flex-wrap">${tabs}</div>
  <div class="mb-1 ml-auto flex flex-wrap items-center gap-1.5">${f.sel.size ? `<span class="text-sm muted">Đã chọn <b style="color:var(--ink)">${f.sel.size}</b></span><button class="btn g sm" data-a="pc-clear">Bỏ chọn</button>` : ""}<button class="btn o sm" data-a="p-copy-menu" title="Hoặc nhấp chuột phải vào một ô">Sao chép ▾</button>${isDraft ? "" : `<button class="btn o sm" data-a="p-export">⬇ Tải Excel</button>`}</div></div>
  <div class="mb-2 flex flex-wrap items-start gap-2">
    <textarea class="inp" id="p-q" rows="${Math.min(6, Math.max(1, f.q.split("\n").length))}" title="Mã vận đơn / tracking — dán nhiều mã, mỗi dòng 1 mã (Ctrl+Enter để tìm)" style="width:220px;height:auto;min-height:32px;padding:6px 8px;font-family:ui-monospace,monospace;font-size:12px;resize:vertical;line-height:1.35" placeholder="Mã vận đơn / tracking">${esc(f.q)}</textarea>
    <input class="inp osel" type="date" id="p-from" value="${f.from}" style="width:130px" title="${isDraft ? "Gửi đơn từ ngày" : "Ngày gửi hàng từ"}" aria-label="Từ ngày"><input class="inp osel" type="date" id="p-to" value="${f.to}" style="width:130px" title="Đến ngày" aria-label="Đến ngày">
    <button class="btn o sm" style="height:32px" data-a="p-filter">🔍 Tìm</button>
    ${combo("p-route", "Tuyến", routeOpts, f.route, 180, qset("route"))}${combo("p-iso2", "Điểm đến", isoOpts, f.iso2, 140, qset("iso2"))}
    ${filtered ? `<button class="btn g sm" style="height:32px" data-a="p-unfilter">✕ Xóa lọc</button>` : ""}
  </div>
  ${missing.length ? `<div class="card mb-2 px-3 py-2 text-sm" style="border-color:#d97706;color:#b45309">Không tìm thấy ${missing.length} mã: <span style="font-family:ui-monospace,monospace">${esc(missing.join(", "))}</span></div>` : ""}
  <div class="card scroll otbl" id="p-tbl"><table class="t dense"><thead><tr><th class="fz fzc" data-col="bill"><input type="checkbox" data-pc="p-sel-page" ${page.length && page.every((r) => f.sel.has(`${isDraft ? "d" : "o"}:${r.id}`)) ? "checked" : ""} aria-label="Chọn cả trang"></th>
    ${th("Mã vận đơn", "bill", 0, "fz fz2 fzl")}${th("Tracking", "tracking")}${th("Tuyến", "route")}${th("Điểm đến", "iso2")}${isDraft ? '<th data-col="status">Trạng thái</th>' : th("Trạng thái", "status")}${th("Người nhận", "receiver")}${th("Tên hàng", "goods")}${th(isDraft ? "Ngày gửi đơn" : "Ngày gửi hàng", "date", 1)}${th("Số kiện", "pkgs", 1)}${th("Cân thực", "actual", 1)}
    ${isDraft ? `<th data-col="reason">${f.tab === "DA_LOAI" ? "Lý do" : ""}</th>` : `${th("Quy đổi", "vol", 1)}${th("Tính phí", "billed", 1)}${th("Thành tiền", "sell", 1)}${th("Công nợ", "debt")}<th></th>`}</tr></thead>
  <tbody>${rowsHtml || `<tr><td colspan="16" class="py-8 text-center muted">${isDraft ? "Không có đơn." : "Chưa có vận đơn phù hợp."}</td></tr>`}</tbody></table></div>
  <div class="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg px-3 py-1.5 text-xs muted" style="background:var(--soft)"><div class="grid gap-0.5">${isDraft ? `<div><b>Tổng:</b> ${list.length.toLocaleString("vi-VN")} đơn</div>` : `${picked.length ? sumLine("Đã chọn", sumOf(picked)) : ""}${sumLine(filtered || f.tab ? "Tổng theo bộ lọc" : "Tổng tất cả", sumOf(list), true)}`}</div>${pPager(f, pages, list.length)}</div>
  <p class="mt-1 text-[11px] muted">Nhấp chuột phải vào một ô để sao chép giá trị cột đó (dòng này / các dòng đã chọn / mã đơn & tracking) · tích ô đầu dòng để chọn nhiều đơn · bấm tiêu đề cột để sắp xếp · sửa được đơn khi còn Chờ xác nhận hoặc Phát sinh.</p>`;
}
// ---- Hộp công cụ sao chép: dùng chung openRowMenu / cpmRun của bản nội bộ (CPM["kh-van-don"])
// Dòng chuẩn hóa (vận đơn & đơn chờ xác nhận) — chỉ trường khách được thấy
const pNorm = (key) => {
  const [k, id] = String(key).split(":"), s = pS();
  if (k === "d") { const x = S.drafts.find((d) => d.id === Number(id) && d.d.customerCode === s.code); if (!x) return null; const d = x.d;
    return { key, bill: d.billCode, tracking: d.trackingNumber, route: rlab(d.routeCode), iso2: d.destinationIso2, status: x.status === "CHO_XAC_NHAN" ? "Chờ xác nhận" : "Đã hủy / từ chối", receiver: d.receiverName, goods: d.goodsDescription, date: dtVi(x.at), pkgs: d.packages.length, actual: kg(d.packages.reduce((t, p) => t + Number(p.actualWeight || 0), 0)), vol: "", billed: "", sell: "", debt: "", reason: x.reason || "" }; }
  const o = pOrders(s.code).find((z) => z.id === Number(id)); if (!o) return null;
  return { key, bill: o.bill, tracking: o.tracking, route: rlab(o.route), iso2: o.iso2, status: o.status, receiver: o.receiver, goods: o.goodsVi || o.goodsEn, date: V.viDate(pd(o)), pkgs: o.packages.length, actual: kg(o.actual), vol: kg(o.vol), billed: kg(o.billed), sell: money(o.sell), debt: o.debt === "xuất bảng kê" ? "Chưa thanh toán" : o.debt, reason: "" };
};
const P_COLS = Object.fromEntries([["bill", "Mã vận đơn"], ["tracking", "Tracking"], ["route", "Tuyến"], ["iso2", "Điểm đến"], ["status", "Trạng thái"], ["receiver", "Người nhận"], ["goods", "Tên hàng"], ["date", "Ngày gửi"], ["pkgs", "Số kiện"], ["actual", "Cân thực"], ["vol", "Cân quy đổi"], ["billed", "Cân tính phí"], ["sell", "Thành tiền"], ["debt", "Công nợ"], ["reason", "Lý do"]].map(([k, l]) => [k, [l, (r) => r[k]]]));
CPM["kh-van-don"] = {
  cols: P_COLS, find: (key) => pNorm(key), bill: (r) => r.bill, trk: (r) => r.tracking,
  // Dòng đã chọn: theo thứ tự đang hiển thị, rồi các dòng đã chọn ngoài bộ lọc
  sel: () => { const { isDraft, list } = pRows(), sel = ui.pq.sel, vis = list.map((r) => pKey(isDraft, r)).filter((k) => sel.has(k)); return [...vis, ...[...sel].filter((k) => !vis.includes(k))].map(pNorm).filter(Boolean); },
};
const pKey = (isDraft, r) => `${isDraft ? "d" : "o"}:${r.id}`;
function pOpen(kind, id) {
  const s = pS(), routes = pRoutes(s.code);
  if (kind === "draft") {
    const x = S.drafts.find((d) => d.id === id && d.d.customerCode === s.code); if (!x) return;
    const ok = x.status === "CHO_XAC_NHAN" && !s.viewAs, d = x.d;
    const values = QR.portalFormValues({ ...d, routeCode: rlab(d.routeCode), packages: [] }).values;
    openDialog(`${ok ? "Sửa" : "Chi tiết"} đơn ${d.billCode} — ${x.status === "CHO_XAC_NHAN" ? "Chờ xác nhận" : "Đã hủy / từ chối"}`,
      pOrderFormHtml({ values, packages: d.packages.map((p) => ({ l: p.lengthCm, w: p.widthCm, h: p.heightCm, kg: p.actualWeight })), mode: "draft", id, readOnly: ok ? false : s.viewAs ? "Bạn đang xem cổng với tư cách khách hàng — chỉ xem." : "Đơn đã được SkyLane xử lý — không sửa được nữa.", routes }) +
      (ok ? `<div class="mt-3 border-t line pt-3"><button class="btn sm" style="background:#dc2626" data-a="p-cancel" data-id="${id}">Hủy đơn này</button></div>` : ""), true);
  } else {
    const o = S.orders.find((x) => x.id === id && x.customer === s.code); if (!o) return;
    const ok = !s.viewAs && QR.canCustomerEditOrder({ status: o.status, priceLocked: !!o.locked });
    const values = QR.portalFormValues({ billCode: o.bill, trackingNumber: o.tracking, routeCode: rlab(o.route), destinationIso2: o.iso2, receiverName: o.receiver, receiverPhone: o.rPhone, receiverEmail: o.rEmail, receiverAddress: o.rAddress, receiverCity: o.rCity, receiverState: o.rState, receiverPostalCode: o.rPostal, goodsDescription: o.goodsVi, goodsNameEn: o.goodsEn, hsCode: o.hs, declaredValueUsd: o.declared, note: o.note, packages: [] }).values;
    openDialog(`${ok ? "Sửa" : "Chi tiết"} vận đơn ${o.bill} — ${o.status}`, `<p class="mb-3 text-sm muted">Cân tính phí <b style="color:var(--ink)">${kg(o.billed)} kg</b> · Thành tiền <b style="color:var(--ink)">${money(o.sell)} đ</b>${ok ? " · lưu sẽ tính lại thành tiền theo kích thước / tuyến mới" : ""}</p>` +
      pOrderFormHtml({ values, packages: o.packages, mode: "order", id, readOnly: ok ? false : s.viewAs ? "Bạn đang xem cổng với tư cách khách hàng — chỉ xem." : true, routes }), true);
  }
}
async function pExport() {
  if (!window.ExcelJS) return toast("Chưa tải được thư viện Excel — kiểm tra kết nối mạng rồi thử lại.", "bad");
  const s = pS(), { list } = pRows(), wb = new ExcelJS.Workbook();
  OX.fillOrdersSheet(wb, list.map(toExportOrder), OX.resolveColumns(QR.PORTAL_EXPORT_COLUMNS, true));
  const name = OX.exportFileName().replace("Van-don-SkyLane", `Van-don-${s.code}`);
  if (await saveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name)) toast(`Đã tải ${name} — ${list.length} đơn.`);
}

// ---- Tra cứu giá (giá bán của chính khách, chỉ cân tính phí & thành tiền) ----
function vPQuote() {
  const s = pS(), q = ui.quote, c = cust(s.code);
  let res = null;
  if (q.ran) {
    const { input, error } = QI.parseQuoteInput({ to: q.to, kg: q.kg, cbm: q.cbm, dv: q.dv, p: q.rows.filter(qpFilled).map(QI.encodePackageRow) }, today());
    if (error || !input) res = { error: error || "Nhập điểm đến và trọng lượng." };
    else {
      const g = S.groups.find((x) => x.code === c?.group);
      const routes = S.routes.filter((r) => isOn(r) && (!input.serviceType || r.service === input.serviceType)).map((r) => ({ routeCode: r.code, supplierCode: null }));
      res = { input, ...SQ.quoteSellRoutes(catalogOf(S), { customerCode: s.code, priceGroupCode: c?.group || null, groupAdjustPct: g?.adjust ?? null, priceAdjustPct: c?.adjust || "0" }, routes, input) };
    }
  }
  const i = res && !res.error ? res.input : null;
  return head("Tra cứu giá", "Giá áp dụng cho tài khoản của bạn hôm nay, theo điểm đến, cân nặng và kích thước. Thành tiền chính thức theo cân tại kho SkyLane.") + quoteFormHtml(false, true) +
    (!res ? "" : res.error ? `<div class="card p-3" style="color:#dc2626">${esc(res.error)}</div>` : `<p class="mb-2 text-sm"><b>${res.rows.length} tuyến</b> <span class="muted">→ ${i.iso2} · ${i.pieces} kiện · ${kg(i.totalActual)} kg${i.totalCbm ? ` · ${Number(i.totalCbm).toLocaleString("vi-VN", { maximumFractionDigits: 4 })} m³` : ""} · giá ngày ${V.viDate(i.date)}</span></p>
    <div class="card scroll"><table class="t"><thead><tr><th>#</th><th>Tuyến</th><th>Dịch vụ</th><th class="num">Cân tính phí</th><th class="num" style="background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--brand)">Thành tiền</th></tr></thead><tbody>
    ${res.rows.map((x, k) => `<tr ${k === 0 ? 'style="background:color-mix(in srgb,#10b981 10%,transparent)"' : ""}><td class="muted">${k + 1}</td><td><b>${esc(rlab(x.routeCode))}</b></td><td>${badge(x.serviceType, "info")}</td><td class="num"><b>${kg(x.chargeableWeight)} kg</b>${Number(x.totalVolumetric) ? `<div class="text-xs muted">quy đổi ${kg(x.totalVolumetric)}</div>` : ""}</td><td class="num text-base font-semibold" style="color:var(--brand)">${money(x.sellAmount)} đ ${k === 0 ? badge("Rẻ nhất", "ok") : ""}</td></tr>`).join("") || `<tr><td colspan="5" class="py-6 text-center muted">Chưa có tuyến nào được báo giá tới ${i.iso2} cho mức cân này — vui lòng liên hệ SkyLane.</td></tr>`}
    </tbody></table></div>`);
}

// ---- Công nợ & bảng kê ----
function vPDebt() {
  const s = pS(), d = pDebt(s.code);
  const card = (l, v, sub, strong) => `<div class="card p-4"><p class="text-sm muted">${l}</p><p class="mt-1 text-2xl font-semibold" style="${strong ? "color:var(--brand)" : ""}">${money(v)} đ</p><p class="mt-1 text-xs muted">${sub}</p></div>`;
  const sts = d.sts.slice().sort((a, b) => (a.issuedAt < b.issuedAt ? 1 : -1));
  return head("Công nợ & bảng kê", "Bảng kê SkyLane đã chốt và các vận đơn chưa lên bảng kê. Chuyển khoản theo QR trên file bảng kê.") + `
  <div class="mb-6 grid gap-3 sm:grid-cols-3">${card("Tổng công nợ còn lại", d.total, "Bảng kê còn nợ + đơn chưa lên bảng kê", true)}${card("Bảng kê còn nợ", d.billed, `${d.billedSts} bảng kê chưa thanh toán đủ`)}${card("Chưa lên bảng kê", d.unbilled, `${d.unbilledN} vận đơn — sẽ được tổng hợp vào bảng kê kỳ tới`)}</div>
  <h2 class="mb-2 font-semibold">Bảng kê đã chốt</h2><div class="card scroll mb-6"><table class="t"><thead><tr><th>Mã bảng kê</th><th>Tên</th><th>Ngày lập</th><th class="num">Số đơn</th><th class="num">Tổng tiền</th><th class="num">Đã thanh toán</th><th class="num">Còn nợ</th><th>Trạng thái</th><th></th></tr></thead><tbody>
  ${sts.map((x) => `<tr><td><b>${esc(x.no)}</b></td><td class="truncate" style="max-width:240px">${esc(x.name)}</td><td class="num">${V.viDate(x.issuedAt.slice(0, 10))}</td><td class="num">${x.items.length}</td><td class="num">${money(x.total)}</td><td class="num">${money(x.paid)}</td><td class="num font-semibold" style="color:${x.total - x.paid > 0 ? "#dc2626" : "inherit"}">${money(x.total - x.paid)}</td><td>${badge(x.debt === "xuất bảng kê" ? "Chưa thanh toán" : x.debt, x.debt === "Đã thanh toán" ? "ok" : x.debt === "Thanh toán 1 phần" ? "warn" : "info")}</td><td><button class="btn g sm" data-a="p-st-dl" data-id="${x.id}">⬇ .xlsx</button></td></tr>`).join("") || `<tr><td colspan="9" class="py-6 text-center muted">Chưa có bảng kê.</td></tr>`}
  </tbody></table></div>
  <h2 class="mb-2 font-semibold">Vận đơn chưa lên bảng kê <span class="text-sm font-normal muted">(${d.un.length})</span></h2><div class="card scroll"><table class="t"><thead><tr><th>Mã vận đơn</th><th>Ngày gửi</th><th>Tuyến</th><th>Điểm đến</th><th>Trạng thái</th><th class="num">Số kiện</th><th class="num">Cân tính phí</th><th class="num">Thành tiền</th></tr></thead><tbody>
  ${d.un.map((o) => `<tr><td><b>${esc(o.bill)}</b></td><td class="num">${V.viDate(pd(o))}</td><td>${esc(rlab(o.route))}</td><td>${o.iso2}</td><td>${badge(o.status, P_TONE[o.status])}</td><td class="num">${o.packages.length}</td><td class="num">${kg(o.billed)}</td><td class="num font-semibold">${money(o.sell)}</td></tr>`).join("") || `<tr><td colspan="8" class="py-6 text-center muted">Không có đơn chưa lên bảng kê.</td></tr>`}
  ${d.un.length ? `<tr style="background:var(--soft)"><td colspan="7"><b>Tổng</b></td><td class="num"><b>${money(d.unbilled)}</b></td></tr>` : ""}</tbody></table></div>`;
}

// ---- Nội bộ: trang Cổng khách hàng (tài khoản + Xem như khách) ----
// ---- Tài khoản cổng khách (gộp vào mục Khách hàng): mỗi khách tối đa 1 tài khoản = 1 email ----
const accOf = (code) => accs().find((a) => a.customer === code) || null;
const accBadge = (a) => (!a ? "" : !a.active ? badge("Đã khóa") : a.mustChange ? badge("Chờ đổi MK", "warn") : badge("Hoạt động", "ok"));
/** Ô "Tài khoản cổng" trong bảng Khách hàng */
const accCell = (code) => { const a = accOf(code); return a ? `<span class="flex items-center gap-1.5 whitespace-nowrap"><span class="truncate" style="max-width:190px" title="${esc(a.email)}">${esc(a.email)}</span>${accBadge(a)}</span>` : '<span class="muted">Chưa có</span>'; };
function paDialog(code, msg, editEmail) {
  const c = cust(code), a = accOf(code), note = msg ? `<div class="card p-3 text-sm" style="${msg[0] === "ok" ? "background:#ecfdf5;color:#065f46" : "color:#dc2626"}">${esc(msg[1])}</div>` : "";
  const login = `<span class="muted">Link đăng nhập: <b style="color:var(--ink)">https://oms.skylane.vn/portal/dang-nhap</b></span>`;
  openDialog(`Tài khoản cổng khách — ${code} · ${c.name}`, `<div class="grid gap-4" id="f-pa" data-code="${code}">${note}
    ${!a ? `<div class="flex flex-wrap items-end gap-2"><label class="f flex-1" style="min-width:260px"><span>Email khách cung cấp (= tên đăng nhập)</span><input class="inp" id="pa-email" type="email" placeholder="khachhang@congty.com" value="${esc(c.email || "")}"></label><button class="btn" data-a="pa-create">+ Tạo tài khoản</button></div>
      <p class="-mt-2 text-xs muted">Mỗi khách 1 tài khoản. Mật khẩu mặc định <b>123456</b> — gửi cho khách link đăng nhập, email và mật khẩu mặc định; khách phải đổi mật khẩu ngay lần đầu.</p>`
    : `<div class="card grid gap-1 p-3 text-sm"><div class="flex flex-wrap items-center gap-2"><b>${esc(a.email)}</b>${accBadge(a)}</div><span class="muted">Đăng nhập gần nhất: ${a.lastLogin ? dtVi(a.lastLogin) : "Chưa đăng nhập"}</span>${login}</div>
      ${editEmail ? `<div class="flex flex-wrap items-end gap-2"><label class="f flex-1" style="min-width:260px"><span>Email đăng nhập mới</span><input class="inp" id="pa-new-email" type="email" value="${esc(a.email)}"></label><button class="btn" data-a="pa-email-save" data-id="${a.id}">Lưu email</button></div>` : ""}
      <div class="flex flex-wrap justify-end gap-2">${editEmail ? "" : `<button class="btn o" data-a="pa-email" data-id="${a.id}">✉ Đổi email</button>`}<button class="btn o" data-a="pa-reset" data-id="${a.id}" title="Đặt lại mật khẩu về 123456 (khách phải đổi lại)">Đặt lại mật khẩu</button><button class="btn o" data-a="pa-lock" data-id="${a.id}">${a.active ? "Khóa" : "Mở khóa"}</button></div>`}
    <div class="flex justify-end"><button class="btn g" data-a="close">Đóng</button></div></div>`);
}
/** Dữ liệu cũ có thể có nhiều tài khoản / khách → giữ tài khoản tạo đầu tiên */
(() => { const seen = new Set(); if (S.accounts) S.accounts = S.accounts.filter((a) => !seen.has(a.customer) && seen.add(a.customer)); })();

// ---- Thao tác ----
Object.assign(A, {
  "p-login": () => {
    const fd = new FormData($("#f-plogin")), email = QR.normEmail(String(fd.get("email") || "")), pw = String(fd.get("pw") || "");
    const a = accs().find((x) => x.email === email);
    const err = (m) => ($("#p-login-err").innerHTML = `<div class="card p-3 text-sm" style="color:#dc2626">${esc(m)}</div>`);
    if (!email || !pw) return err("Nhập email và mật khẩu.");
    if (!a || a.pw !== pw) return err("Email hoặc mật khẩu không đúng.");
    if (!a.active) return err("Tài khoản đã bị khóa — vui lòng liên hệ SkyLane.");
    a.lastLogin = new Date().toISOString(); S.me = `acc:${a.id}`; save();
    location.hash = a.mustChange ? "kh-doi-mat-khau" : "kh"; render();
  },
  "pw-eye": (el) => {
    const inp = el.previousElementSibling, show = inp.type === "password";
    inp.type = show ? "text" : "password";
    el.innerHTML = EYE[show ? 1 : 0];
    el.title = el.ariaLabel = show ? "Ẩn mật khẩu" : "Hiện mật khẩu";
    el.setAttribute("aria-pressed", String(show));
  },
  "p-pw": () => {
    const s = pS(), fd = new FormData($("#f-ppw")), first = s.acc.mustChange;
    const err = (m) => ($("#p-pw-err").innerHTML = `<div class="card p-3 text-sm" style="color:#dc2626">${esc(m)}</div>`);
    if (String(fd.get("current")) !== s.acc.pw) return err("Mật khẩu hiện tại không đúng.");
    const bad = QR.validateNewPassword(String(fd.get("pw") || ""), String(fd.get("confirm") || ""));
    if (bad) return err(bad);
    Object.assign(s.acc, { pw: String(fd.get("pw")), mustChange: false }); save();
    location.hash = "kh"; render(); toast(first ? "Đã đặt mật khẩu mới — chào mừng bạn đến cổng khách hàng SkyLane." : "Đã đổi mật khẩu.");
  },
  "p-logout": () => {
    if (ui.viewAs) { ui.viewAs = null; location.hash = "khach-hang"; render(); return; }
    S.me = "portal-login"; save(); location.hash = "kh"; render();
  },
  "p-save": () => pSave(),
  "p-open": (el, e) => { e?.preventDefault(); pOpen(el.dataset.k, Number(el.dataset.id)); },
  "p-cancel": (el) => {
    const s = pS(), x = S.drafts.find((d) => d.id === Number(el.dataset.id) && d.d.customerCode === s.code);
    if (!x || x.status !== "CHO_XAC_NHAN") return toast("Đơn đã được SkyLane xử lý — không hủy được.", "bad");
    Object.assign(x, { status: "DA_LOAI", decidedAt: new Date().toISOString(), reason: `Khách hủy trên cổng (${s.email})` });
    save(); closeDialog(); render(); toast(`Đã hủy đơn ${x.d.billCode}.`);
  },
  "p-tab": (el) => { ui.pq.tab = el.dataset.v; ui.pq.page = 1; ui.pq.sel = new Set(); render(); pTop(); },
  "p-sort": (el) => { const f = ui.pq, k = el.dataset.k; if (f.sort === k) f.dir = f.dir === "asc" ? "desc" : "asc"; else { f.sort = k; f.dir = "asc"; } render(); },
  "p-copy-menu": (el, e) => { e.stopPropagation(); const r = el.getBoundingClientRect(); openRowMenu(r.left, r.bottom + 4, null, "bill", "kh-van-don"); },
  "pc-clear": () => { closeCopyMenu(); ui.pq.sel = new Set(); render(); },
  "p-filter": () => { Object.assign(ui.pq, { q: $("#p-q").value, from: $("#p-from").value, to: $("#p-to").value, page: 1 }); render(); },
  "p-unfilter": () => { Object.assign(ui.pq, { q: "", from: "", to: "", route: "", iso2: "", page: 1 }); render(); },
  "p-page": (el) => { ui.pq.page = Math.max(1, Number(el.dataset.v)); render(); pTop(); },
  "p-export": () => pExport(),
  "p-tpl": () => pTemplate(),
  "p-imp-sample": () => { const s = pS(); ui.pImpRows = null; ui.pImpText = [SHEET_HEAD, ...sheetRowsFor(s.code).map((r) => { const x = r.slice(); x[2] = `${s.code}-X${String(r[1]).padStart(2, "0")}`; return x; })].map((r) => r.join("\t")).join("\n"); ui.pImpRes = null; render(); },
  "p-imp-check": () => { ui.pImpText = $("#p-imp-text").value; if (ui.pImpRowsText !== ui.pImpText) ui.pImpRows = null; ui.pImpRes = pAnalyze(); ui.pImpRowsText = ui.pImpText; render(); },
  "p-imp-commit": () => {
    const s = pS(), a = ui.pImpRes;
    if (s.viewAs || !a?.valid.length) return;
    const n = stageDrafts(a.valid, "PORTAL", `Cổng KH · ${s.email} · Excel`);
    ui.pImpRes = null; ui.pImpText = ""; ui.pImpRows = null; save(); ui.pq = { tab: "CHO_XAC_NHAN", q: "", from: "", to: "", page: 1 }; location.hash = "kh-van-don"; render();
    toast(`Đã gửi ${n} đơn — chờ SkyLane xác nhận.`);
  },
  "p-st-dl": (el) => { const st = S.statements.find((x) => x.id === Number(el.dataset.id) && x.customer === pS().code); if (st) downloadStatementXlsx(st); },
  "pa-acc": (el) => paDialog(el.dataset.id),
  "pa-view": (el) => { ui.viewAs = el.dataset.id; ui.pq = null; location.hash = "kh"; render(); toast(`Đang xem cổng với tư cách khách ${el.dataset.id} — chỉ xem.`); },
  "pa-create": () => {
    const code = $("#f-pa").dataset.code, email = QR.normEmail($("#pa-email").value);
    if (accOf(code)) return paDialog(code, ["bad", "Khách này đã có tài khoản — mỗi khách chỉ 1 tài khoản."]);
    if (!QR.isEmail(email)) return paDialog(code, ["bad", "Email không hợp lệ."]);
    const dup = accs().find((a) => a.email === email);
    if (dup) return paDialog(code, ["bad", `Email này đã là tài khoản của khách ${dup.customer}.`]);
    accs().push({ id: `acc-${S.seq++}`, email, customer: code, pw: QR.DEFAULT_PASSWORD, active: true, mustChange: true, lastLogin: null });
    save(); render(); paDialog(code, ["ok", `Đã tạo tài khoản ${email} — mật khẩu mặc định ${QR.DEFAULT_PASSWORD}, khách sẽ phải đổi ở lần đăng nhập đầu.`]);
  },
  "pa-email": (el) => { const a = accs().find((x) => x.id === el.dataset.id); paDialog(a.customer, null, true); },
  "pa-email-save": (el) => {
    const a = accs().find((x) => x.id === el.dataset.id), email = QR.normEmail($("#pa-new-email").value);
    if (!QR.isEmail(email)) return paDialog(a.customer, ["bad", "Email không hợp lệ."], true);
    if (email === a.email) return paDialog(a.customer, ["bad", "Email mới trùng email hiện tại."], true);
    const dup = accs().find((x) => x.email === email && x.id !== a.id);
    if (dup) return paDialog(a.customer, ["bad", `Email này đã là tài khoản của khách ${dup.customer}.`], true);
    const old = a.email; a.email = email; save(); render(); paDialog(a.customer, ["ok", `Đã đổi email đăng nhập ${old} → ${email}.`]);
  },
  "pa-reset": (el) => { const a = accs().find((x) => x.id === el.dataset.id); Object.assign(a, { pw: QR.DEFAULT_PASSWORD, mustChange: true }); save(); paDialog(a.customer, ["ok", `Đã đặt lại mật khẩu ${a.email} về ${QR.DEFAULT_PASSWORD}.`]); },
  "pa-lock": (el) => { const a = accs().find((x) => x.id === el.dataset.id); a.active = !a.active; if (!a.active && S.me === `acc:${a.id}`) S.me = "portal-login"; save(); render(); paDialog(a.customer, ["ok", `Đã ${a.active ? "mở khóa" : "khóa"} tài khoản ${a.email}.`]); },
});
document.addEventListener("change", (e) => {
  const c = e.target.dataset?.pc;
  if (c === "p-imp-file") { pReadImportFile(e.target.files[0]); e.target.value = ""; }
  else if (c === "p-nav") location.hash = e.target.value;
  else if (c === "p-size") { const f = ui.pq, first = (f.page - 1) * f.size; f.size = Number(e.target.value); f.page = Math.floor(first / f.size) + 1; render(); }
  else if (c === "p-goto") { const n = Math.round(Number(e.target.value)), max = Number(e.target.max) || 1, pg = Math.min(max, Math.max(1, n || 1)); if (pg !== ui.pq.page) setTimeout(() => { ui.pq.page = pg; render(); pTop(); }, 0); else e.target.value = pg; }
  else if (c === "p-sel") { const k = e.target.value; e.target.checked ? ui.pq.sel.add(k) : ui.pq.sel.delete(k); render(); }
  else if (c === "p-sel-page") { $$('[data-pc="p-sel"]').forEach((x) => (e.target.checked ? ui.pq.sel.add(x.value) : ui.pq.sel.delete(x.value))); render(); }
});
// Chuột phải vào 1 ô vận đơn của cổng khách → hộp sao chép giống hệt bản nội bộ (theo cột đang trỏ)
const pRowMenu = (e) => {
  const tr = e.target.closest?.("tr[data-pk]");
  if (!tr || !isPortal() || location.hash.slice(1) !== "kh-van-don") return;
  e.preventDefault();
  openRowMenu(e.clientX, e.clientY, tr.dataset.pk, colAt(e.target), "kh-van-don");
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset?.pc === "p-goto") { e.preventDefault(); e.target.blur(); }
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.target.id === "p-q") A["p-filter"]();
});
document.addEventListener("contextmenu", pRowMenu);
