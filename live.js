// Связь с общей базой. Ключ публичный: права проверяет сама база по личному токену или входу администратора.
const API = "https://tkylgkhwnwwuwwnfupea.supabase.co", PUBLIC_KEY = "sb_publishable_C2n-4DilkyyNnLAAw0dTHw_7f2zxk7D";
const TOKEN_KEY = "zepter-net-token", ADMIN_KEY = "zepter-net-admin";
const live = { on: false, admin: false, me: null, version: 0, next: "" };
const ERRORS = {
  no_access: "Нет доступа", bad_phone: "Проверьте номер телефона", bad_email: "Проверьте почту", no_invite: "Приглашение уже использовано или отозвано",
  bad_inviter: "Этого пригласившего выбрать нельзя", number_taken: "Этот номер уже занят", too_many: "Слишком много приглашений ждут анкеты", bad_code: "Код не подошёл или устарел",
  invalid_credentials: "Почта или пароль не подошли", offline: "Нет связи с базой. Проверьте интернет"
};
const fail = code => Object.assign(new Error(tr(ERRORS[code] ?? "Не получилось. Попробуйте ещё раз")), { code });
const adminSession = () => { try { return JSON.parse(localStorage.getItem(ADMIN_KEY)); } catch { return null; } };
const hasSession = () => Boolean(adminSession() || localStorage.getItem(TOKEN_KEY));

async function post(path, body, bearer) {
  let r;
  try { r = await fetch(API + path, { method: "POST", headers: { apikey: PUBLIC_KEY, "Content-Type": "application/json", ...(bearer && { Authorization: "Bearer " + bearer }) }, body: JSON.stringify(body) }); }
  catch { throw fail("offline"); }
  const text = await r.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) throw fail(r.status >= 500 ? "offline" : data?.error_code ?? data?.message);
  return data;
}
function keepAdmin(d) { localStorage.setItem(ADMIN_KEY, JSON.stringify({ access: d.access_token, refresh: d.refresh_token, until: Date.now() + d.expires_in * 1000 })); }
let renewing = null;
async function bearer() {
  const s = adminSession(); if (!s) return "";
  if (s.until - Date.now() > 60000) return s.access;
  renewing ??= post("/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh }).then(keepAdmin)
    .catch(e => { if (e.code !== "offline") { localStorage.removeItem(ADMIN_KEY); throw fail("no_access"); } throw e; }).finally(() => renewing = null);
  await renewing; return adminSession().access;
}
const rpc = async (fn, args) => post("/rest/v1/rpc/" + fn, args, await bearer());
const mine = (fn, args) => rpc(fn, { p_token: localStorage.getItem(TOKEN_KEY) ?? "", ...args });
async function adminLogin(email, password) {
  const d = await post("/auth/v1/token?grant_type=password", { email, password }); keepAdmin(d);
  try { const s = await mine("app_state", {}); if (!s.admin) throw fail("no_access"); } catch (e) { localStorage.removeItem(ADMIN_KEY); throw e; }
}
async function adminLogout() { const s = adminSession(); localStorage.removeItem(ADMIN_KEY); if (s) await post("/auth/v1/logout?scope=local", {}, s.access).catch(() => {}); }
