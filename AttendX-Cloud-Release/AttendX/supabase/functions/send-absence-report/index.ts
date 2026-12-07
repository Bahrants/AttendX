import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!,
      anon = Deno.env.get("SUPABASE_ANON_KEY")!,
      service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      resend = Deno.env.get("RESEND_API_KEY")!;
    const auth = req.headers.get("Authorization");
    if (!auth) throw new Error("Sign-in required");
    const caller = createClient(url, anon, {
      global: { headers: { Authorization: auth } },
    });
    const {
      data: { user },
      error: userErr,
    } = await caller.auth.getUser();
    if (userErr || !user) throw new Error("Invalid session");
    const admin = createClient(url, service);
    const { data: profile } = await admin
      .from("profiles")
      .select("school_id,role")
      .eq("id", user.id)
      .single();
    if (!profile || !["admin", "director"].includes(profile.role))
      throw new Error(
        "Only a school administrator or director can send this report",
      );
    const body = await req.json();
    const date = String(body.date || new Date().toISOString().slice(0, 10));
    const { data: day } = await admin
      .from("attendance_days")
      .select("closed")
      .eq("school_id", profile.school_id)
      .eq("attendance_date", date)
      .maybeSingle();
    if (!day?.closed)
      throw new Error(
        "Attendance must be closed before the report can be sent",
      );
    const [{ data: school }, { data: attendance }] = await Promise.all([
      admin
        .from("schools")
        .select("name,director_email")
        .eq("id", profile.school_id)
        .single(),
      admin
        .from("attendance")
        .select("student_id")
        .eq("school_id", profile.school_id)
        .eq("attendance_date", date),
    ]);
    if (!school?.director_email)
      throw new Error(
        "Set a director email address in the schools table first",
      );
    const { data: studentIds } = await admin
      .from("students")
      .select("id,student_code,full_name,grade,section")
      .eq("school_id", profile.school_id)
      .eq("active", true);
    const presentCodes = new Set(
      (attendance || []).map((a: any) => a.student_id),
    );
    const absent = (studentIds || []).filter(
      (s: any) => !presentCodes.has(s.id),
    );
    const lines =
      absent
        .map(
          (s: any) =>
            `${s.student_code} — ${s.full_name} — ${s.grade} ${s.section}`,
        )
        .join("\n") || "No absences recorded.";
    const html = `<h2>${school.name} — Attendance report</h2><p>Date: ${date}</p><p>Students not recorded present: <b>${absent.length}</b></p><pre style="font-family:Arial,sans-serif;white-space:pre-wrap">${lines.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</pre><p>Please follow your school's attendance verification procedure.</p>`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resend}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:
          Deno.env.get("ATTENDX_FROM_EMAIL") ||
          "AttendX <onboarding@resend.dev>",
        to: [school.director_email],
        subject: `${school.name} attendance report — ${date}`,
        html,
      }),
    });
    if (!response.ok)
      throw new Error(`Email provider error: ${await response.text()}`);
    return new Response(JSON.stringify({ sent: true, count: absent.length }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(
      JSON.stringify({ error: e.message || "Request failed" }),
      { status: 400, headers: { ...cors, "Content-Type": "application/json" } },
    );
  }
});
