import { error, fail, redirect } from "@sveltejs/kit";
import {
  API_SCOPES,
  createApiKey,
  isApiScope,
  listApiKeys,
  revokeApiKey,
} from "../../../lib/server/api-keys";
import type { Actions, PageServerLoad } from "./$types";

const EXPIRY_DAYS = new Set([0, 30, 90, 365]);

export const load: PageServerLoad = async ({ locals }) => {
  const user = locals.user as { role?: string } | undefined;
  if (!user) redirect(303, "/login?returnTo=%2Fadmin%2Fapi");
  if (user.role !== "admin") error(403, "관리자 권한이 필요합니다.");
  return { keys: await listApiKeys(), scopes: [...API_SCOPES] };
};

export const actions: Actions = {
  create: async ({ request, locals }) => {
    const user = locals.user as { id: string; role?: string } | undefined;
    if (user?.role !== "admin") error(403);
    const form = await request.formData();
    const name = String(form.get("name") || "").trim();
    if (!name || name.length > 60)
      return fail(400, { message: "키 이름은 1~60자로 입력하세요." });
    const scopes = [...new Set(form.getAll("scope").map(String))].filter(
      isApiScope,
    );
    if (!scopes.length)
      return fail(400, { message: "권한을 하나 이상 선택하세요." });
    const days = Number(form.get("expiresInDays") || 0);
    if (!EXPIRY_DAYS.has(days))
      return fail(400, { message: "만료 기간이 올바르지 않습니다." });
    const created = await createApiKey({
      name,
      scopes,
      createdBy: user.id,
      expiresAt: days
        ? new Date(Date.now() + days * 86400000).toISOString()
        : null,
    });
    return {
      success: true,
      message: "API 키를 발급했습니다. 지금 한 번만 표시됩니다.",
      newKey: { name, value: created.key },
    };
  },
  revoke: async ({ request, locals }) => {
    const user = locals.user as { role?: string } | undefined;
    if (user?.role !== "admin") error(403);
    const id = String((await request.formData()).get("id") || "");
    if (!/^[a-f0-9]{16}$/.test(id))
      return fail(400, { message: "키 ID가 올바르지 않습니다." });
    const revoked = await revokeApiKey(id);
    return revoked
      ? { success: true, message: "API 키를 폐기했습니다." }
      : fail(404, { message: "폐기할 수 있는 키를 찾지 못했습니다." });
  },
};
