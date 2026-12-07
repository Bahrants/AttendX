import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const allowed = ["dashboard", "students", "scanner", "records", "reports"];
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  try {
    if (req.method !== "POST")
      return json({ error: "Method not allowed." }, 405);
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing sign-in token." }, 401);
    const url = Deno.env.get("SUPABASE_URL")!,
      anon = Deno.env.get("SUPABASE_ANON_KEY")!,
      service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const callerClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: authData, error: authError } =
      await callerClient.auth.getUser();
    if (authError || !authData.user)
      return json({ error: "Your session is invalid. Sign in again." }, 401);
    const adminClient = createClient(url, service);
    const { data: caller, error: callerError } = await adminClient
      .from("profiles")
      .select("school_id,role,status")
      .eq("id", authData.user.id)
      .single();
    if (
      callerError ||
      caller?.role !== "admin" ||
      caller?.status === "inactive"
    )
      return json(
        { error: "Only an active school administrator can manage staff." },
        403,
      );
    const body = await req.json(),
      targetId = String(body.user_id || ""),
      action = String(body.action || "");
    if (!targetId || targetId === authData.user.id)
      return json({ error: "Choose another staff account." }, 400);
    const { data: target, error: targetError } = await adminClient
      .from("profiles")
      .select("id,school_id,role,status")
      .eq("id", targetId)
      .eq("school_id", caller.school_id)
      .single();
    if (targetError || !target)
      return json({ error: "Staff account not found in your school." }, 404);
    if (target.role === "admin")
      return json(
        { error: "Admin accounts cannot be changed through staff management." },
        403,
      );
    if (!["director", "guard"].includes(target.role))
      return json(
        { error: "This account is not a manageable staff role." },
        400,
      );
    if (action === "permissions") {
      const incoming = body.permissions;
      if (!incoming || typeof incoming !== "object" || Array.isArray(incoming))
        return json({ error: "Invalid permissions." }, 400);
      const permissions: Record<string, boolean> = {};
      for (const key of allowed) {
        if (typeof incoming[key] !== "boolean")
          return json({ error: "Each permission must be true or false." }, 400);
        permissions[key] = incoming[key];
      }
      const { error } = await adminClient
        .from("profiles")
        .update({ permissions })
        .eq("id", targetId)
        .eq("school_id", caller.school_id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, message: "Permissions updated." });
    }
    if (action === "deactivate") {
      const { error: banError } = await adminClient.auth.admin.updateUserById(
        targetId,
        { ban_duration: "876000h" },
      );
      if (banError)
        return json(
          { error: "Could not block sign-in: " + banError.message },
          500,
        );
      const { error } = await adminClient
        .from("profiles")
        .update({ status: "inactive" })
        .eq("id", targetId)
        .eq("school_id", caller.school_id);
      if (error) {
        await adminClient.auth.admin.updateUserById(targetId, {
          ban_duration: "none",
        });
        return json(
          { error: "Could not update staff status: " + error.message },
          500,
        );
      }
      return json({ ok: true, message: "Staff account deactivated." });
    }
    if (action === "reactivate") {
      const { error } = await adminClient
        .from("profiles")
        .update({ status: "active" })
        .eq("id", targetId)
        .eq("school_id", caller.school_id);
      if (error) return json({ error: error.message }, 500);
      const { error: unbanError } = await adminClient.auth.admin.updateUserById(
        targetId,
        { ban_duration: "none" },
      );
      if (unbanError) {
        await adminClient
          .from("profiles")
          .update({ status: "inactive" })
          .eq("id", targetId)
          .eq("school_id", caller.school_id);
        return json(
          { error: "Could not restore sign-in: " + unbanError.message },
          500,
        );
      }
      return json({ ok: true, message: "Staff account reactivated." });
    }
    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Unexpected server error." },
      500,
    );
  }
});
