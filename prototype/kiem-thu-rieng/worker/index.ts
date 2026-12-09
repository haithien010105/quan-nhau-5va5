import handler from "vinext/server/fetch-handler";
import menuApi from "../lib/menu-api.mjs";
import ordersApi from "../lib/orders-api.mjs";
import { seedInitialMenu } from "../lib/seed-menu.mjs";
import seedSource from "../public/assets/menu.js?raw";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

// Only for the isolated owner-private test Site. Remove/disable bootstrap before wider access.
async function withStaff(env: Cloudflare.Env) {
  try {
    const row = await env.DB.prepare("SELECT user_id FROM staging_staff_access WHERE slot=1").first<{user_id: string}>();
    return { DB: env.DB, ADMIN_USER_IDS: row?.user_id || "" };
  } catch { return { DB: env.DB, ADMIN_USER_IDS: "" }; }
}
async function setupStaging(request: Request, env: Cloudflare.Env) {
  const response = (value: object, status = 200) => Response.json(value, {status, headers:{"cache-control":"no-store"}});
  if ((env as unknown as {STAGING_BOOTSTRAP_ENABLED?:string}).STAGING_BOOTSTRAP_ENABLED !== "true") return response({error:"Không tìm thấy."},404);
  if (request.method !== "POST") return response({error:"Phương thức không hợp lệ."},405);
  if (request.headers.get("origin") !== new URL(request.url).origin || (request.headers.get("content-type") || "").split(";")[0] !== "application/json") return response({error:"Yêu cầu không hợp lệ."},403);
  const identity = request.headers.get("oai-authenticated-user-id");
  if (!identity) return response({error:"Cần đăng nhập."},401);
  try {
    const existing = await env.DB.prepare("SELECT user_id FROM staging_staff_access WHERE slot=1").first<{user_id:string}>();
    if (existing && existing.user_id !== identity) return response({error:"Bản thử đã có người quản lý."},403);
    if (existing) {
      const marker = await env.DB.prepare("SELECT seed_key FROM menu_seed_markers WHERE seed_key=?").bind("quan-nhau-5va5-original-menu-2026-12-v1").first();
      if (!marker) return response({error:"Dữ liệu khởi tạo không đầy đủ; cần kiểm tra."},409);
      return response({message:"Bản thử đã được thiết lập.",status:"already_initialized"});
    }
    const seed = await seedInitialMenu(env.DB, seedSource);
    if (seed.status === "not_empty") return response({error:"Dữ liệu đã tồn tại, cần kiểm tra trước khi khởi tạo."},409);
    await env.DB.prepare("INSERT INTO staging_staff_access(slot,user_id,created_at) VALUES(1,?,?) ON CONFLICT(slot) DO NOTHING").bind(identity,new Date().toISOString()).run();
    const result = await env.DB.prepare("SELECT user_id FROM staging_staff_access WHERE slot=1").first<{user_id:string}>();
    if (result?.user_id !== identity) return response({error:"Không thể thiết lập quyền."},403);
    return response({message:"Đã thiết lập dữ liệu và quyền cho bản thử.",status:seed.status});
  } catch { return response({error:"Chưa thể thiết lập bản thử."},500); }
}

const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/setup-staging") {
      return setupStaging(request, env);
    }
    if (pathname === "/api/orders" || pathname.startsWith("/api/staff/")) {
      if (pathname.startsWith("/api/staff/")) return withStaff(env).then(authEnv => ordersApi.fetch(request, authEnv));
      return ordersApi.fetch(request, env);
    }
    if (pathname === "/api/menu" || pathname.startsWith("/api/admin/")) {
      if (pathname.startsWith("/api/admin/")) return withStaff(env).then(authEnv => menuApi.fetch(request, authEnv));
      return menuApi.fetch(request, env);
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
