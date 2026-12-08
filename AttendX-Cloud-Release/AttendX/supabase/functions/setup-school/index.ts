import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  if (req.method !== "POST") return json({ error: "POST required." }, 405);

  try {
    const expectedCode = Deno.env.get("ATTENDX_SETUP_CODE") || "";
    const body = await req.json();
    const setupCode = String(body.setup_code || "");
    if (expectedCode.length < 24 || setupCode !== expectedCode)
      return json({ error: "Invalid setup code." }, 403);

    const schoolName = String(body.school_name || "").trim();
    const directorEmail = String(body.director_email || "").trim().toLowerCase();
    const fullName = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!schoolName || schoolName.length > 120 || !fullName || fullName.length > 120 ||
        !/^\S+@\S+\.\S+$/.test(email) || !/^\S+@\S+\.\S+$/.test(directorEmail) || password.length < 12)
      return json({ error: "Enter a school name, valid director and administrator emails, administrator name, and password of at least 12 characters." }, 400);

    const url = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, service, { auth: { persistSession: false } });

    // This release provisions one school per Supabase project. The setup code
    // is needed for this first trusted account; after setup, admin staff tools
    // create all additional accounts within that school.
    const [{ count: profilesCount, error: profilesError }, { data: schools, error: schoolsError }] =
      await Promise.all([
        admin.from("profiles").select("id", { count: "exact", head: true }),
        admin.from("schools").select("id").limit(2),
      ]);
    if (profilesError || schoolsError)
      return json({ error: "Could not check school setup state. Confirm the AttendX schema is installed." }, 500);
    if ((profilesCount || 0) > 0 || (schools?.length || 0) > 1)
      return json({ error: "School setup is already complete. Sign in or ask your administrator to create your account." }, 409);

    let schoolId = schools?.[0]?.id as string | undefined;
    let createdSchool = false;
    if (!schoolId) {
      const { data: school, error } = await admin.from("schools").insert({ name: schoolName, director_email: directorEmail }).select("id").single();
      if (error || !school) return json({ error: "Could not create the school workspace: " + (error?.message || "unknown error") }, 500);
      schoolId = school.id;
      createdSchool = true;
    } else {
      const { error } = await admin.from("schools").update({
        name: schoolName,
        director_email: directorEmail,
      }).eq("id", schoolId);
      if (error) return json({ error: "Could not finish the school details: " + error.message }, 500);
    }

    let userId: string | undefined;
    let createdUser = false;
    const { data: existing } = await admin.auth.admin.getUserByEmail(email);
    if (existing.user) {
      userId = existing.user.id;
      const { error } = await admin.auth.admin.updateUserById(userId, {
        password,
        email_confirm: true,
        user_metadata: { ...existing.user.user_metadata, full_name: fullName },
      });
      if (error) {
        if (createdSchool) await admin.from("schools").delete().eq("id", schoolId);
        return json({ error: "Could not prepare the administrator account: " + error.message }, 400);
      }
    } else {
      const { data: created, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error || !created.user) {
        if (createdSchool) await admin.from("schools").delete().eq("id", schoolId);
        return json({ error: "Could not create the administrator account: " + (error?.message || "unknown error") }, 400);
      }
      userId = created.user.id;
      createdUser = true;
    }

    const { error: profileError } = await admin.from("profiles").insert({
      id: userId,
      school_id: schoolId,
      full_name: fullName,
      role: "admin",
    });
    if (profileError) {
      if (createdUser && userId) await admin.auth.admin.deleteUser(userId);
      if (createdSchool) await admin.from("schools").delete().eq("id", schoolId);
      return json({ error: "Could not finish the administrator profile: " + profileError.message }, 500);
    }

    return json({ ok: true, message: "School and first administrator are ready." });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected setup error." }, 500);
  }
});
