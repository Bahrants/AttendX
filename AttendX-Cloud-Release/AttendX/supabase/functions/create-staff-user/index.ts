import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing sign-in token." }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const callerClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: authData, error: authError } =
      await callerClient.auth.getUser();
    if (authError || !authData.user)
      return json({ error: "Your session is invalid. Sign in again." }, 401);
    const adminClient = createClient(url, service);
    const { data: caller, error: profileError } = await adminClient
      .from("profiles")
      .select("school_id,role")
      .eq("id", authData.user.id)
      .single();
    if (profileError || caller?.role !== "admin")
      return json(
        { error: "Only a school administrator can create staff accounts." },
        403,
      );
    const body = await req.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const fullName = String(body.full_name || "").trim();
    const password = String(body.password || "");
    const role = String(body.role || "");
    if (
      !email ||
      !fullName ||
      password.length < 12 ||
      !["director", "guard"].includes(role)
    )
      return json(
        {
          error:
            "Enter a valid email, full name, director/guard role, and a temporary password of at least 12 characters.",
        },
        400,
      );
    const { data: created, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
        user_metadata: { full_name: fullName },
      });
    if (createError || !created.user)
      return json(
        { error: createError?.message || "Could not create the account." },
        400,
      );
    const { error: insertError } = await adminClient
      .from("profiles")
      .insert({
        id: created.user.id,
        school_id: caller.school_id,
        full_name: fullName,
        email,
        role,
      });
    if (insertError) {
      await adminClient.auth.admin.deleteUser(created.user.id);
      return json(
        {
          error:
            "Profile creation failed; the temporary Auth user was rolled back. " +
            insertError.message,
        },
        500,
      );
    }
    return json({
      ok: true,
      message:
        "Staff account created. The staff member must confirm their email and use password reset to set their own password.",
      user_id: created.user.id,
    });
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Unexpected server error." },
      500,
    );
  }
});
