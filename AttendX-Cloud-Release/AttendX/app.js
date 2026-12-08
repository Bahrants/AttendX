







const $ = (s) => document.querySelector(s),
  schoolTZ = () => profile?.schools?.timezone || "Africa/Addis_Ababa",
  today = () =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: schoolTZ(),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  timeNow = () =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: schoolTZ(),
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  uid = () => crypto.randomUUID(),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  initials = (s) =>
    String(s || "U")
      .split(" ")
      .map((x) => x[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
const configured = () =>
  window.ATTENDX_CONFIG?.supabaseUrl?.startsWith("https://") &&
  !window.ATTENDX_CONFIG.supabaseUrl.includes("YOUR-PROJECT") &&
  window.ATTENDX_CONFIG.supabaseAnonKey &&
  !window.ATTENDX_CONFIG.supabaseAnonKey.includes("YOUR_");
let sb = null,
  passwordRecoveryMode = new URLSearchParams(location.search).get("recovery") === "1",
  user = null,
  profile = null,
  students = [],
  records = [],
  page = "dashboard",
  qrScanner = null,
  deviceId = "";
let DB = "attendx-local-v2";
function openDB() {
  return new Promise((resolve, reject) => {
    let r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      let d = r.result;
      d.createObjectStore("students", { keyPath: "code" });
      d.createObjectStore("records", { keyPath: "id" });
      d.createObjectStore("meta", { keyPath: "key" });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function store(name, items) {
  let d = await openDB(),
    t = d.transaction(name, "readwrite"),
    s = t.objectStore(name);
  s.clear();
  items.forEach((x) => s.put(x));
  return new Promise((res, rej) => {
    t.oncomplete = res;
    t.onerror = () => rej(t.error);
  });
}
async function readStore(name) {
  let d = await openDB();
  return new Promise((res, rej) => {
    let r = d.transaction(name).objectStore(name).getAll();
    r.onsuccess = () => res(r.result || []);
    r.onerror = () => rej(r.error);
  });
}
function toast(s) {
  let t = $("#toast");
  t.textContent = s;
  t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), 2600);
}
function modal(title, body, actions) {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = body;
  $("#modalFoot").innerHTML = actions || "";
  $("#modal").classList.remove("hidden");
  $("#modalClose").onclick = closeModal;
}
function closeModal() {
  $("#modal").classList.add("hidden");
}
function role() {
  return profile?.role || "guard";
}
function defaultPermissions(r = role()) {
  return r === "admin"
    ? {
        dashboard: true,
        students: true,
        scanner: true,
        records: true,
        reports: true,
      }
    : r === "director"
      ? {
          dashboard: true,
          students: true,
          scanner: false,
          records: true,
          reports: true,
        }
      : {
          dashboard: false,
          students: false,
          scanner: true,
          records: true,
          reports: false,
        };
}
function hasPermission(key) {
  if (role() === "admin") return true;
  let saved = profile?.permissions || {};
  return typeof saved[key] === "boolean"
    ? saved[key]
    : !!defaultPermissions()[key];
}
function canManage() {
  return role() === "admin";
}
function canReport() {
  return hasPermission("reports");
}
async function localLoad() {
  students = await readStore("students");
  records = await readStore("records");
}
async function localSave() {
  await store("students", students);
  await store("records", records);
}
function applyTheme(mode) {
  let safe = mode === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = safe;
  localStorage.setItem("attendx_theme", safe);
  let meta = document.querySelector("meta[name=theme-color]");
  if (meta) meta.content = safe === "dark" ? "#151b20" : "#f5f7f4";
}
function applyAccent(name) {
  let safe = ["emerald", "blue", "violet"].includes(name) ? name : "emerald";
  document.documentElement.dataset.accent = safe;
  localStorage.setItem("attendx_accent", safe);
}
function initAppearance() {
  applyTheme(localStorage.getItem("attendx_theme") || "light");
  applyAccent(localStorage.getItem("attendx_accent") || "emerald");
}
initAppearance();
function setNet() {
  let on = navigator.onLine;
  $("#netStatus").textContent = on ? "● Online" : "● Offline";
  $("#netStatus").style.color = on ? "var(--green)" : "var(--amber)";
}
async function startApp() {
  let sess = (await sb.auth.getSession()).data.session;
  user = sess?.user;
  if (!user) return;
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem("attendx_profile") || "null");
  } catch {}
  if (navigator.onLine) {
    let p = await sb
      .from("profiles")
      .select(
        "id,school_id,full_name,role,status,permissions,schools(name,timezone)",
      )
      .eq("id", user.id)
      .single();
    if (p.error) {
      $("#authMessage").textContent =
        p.error.code === "PGRST116"
          ? "Your account has no school profile yet. Finish first-time setup or ask your school administrator to create your account in Staff management."
          : "Could not load your school profile: " + p.error.message;
      await sb.auth.signOut();
      return;
    }
    profile = p.data;
    if (profile.status === "inactive") {
      await sb.auth.signOut();
      $("#authMessage").textContent =
        "Your AttendX account is inactive. Contact your school administrator.";
      return;
    }
    localStorage.setItem("attendx_profile", JSON.stringify(profile));
  } else {
    if (!cached || cached.id !== user.id) {
      $("#authMessage").textContent =
        "This device has no saved school profile for offline access. Connect to the internet and sign in once.";
      return;
    }
    profile = cached;
  }
  DB = "attendx-local-v2-" + profile.school_id;
  deviceId =
    localStorage.getItem("attendx_device_" + profile.school_id) || uid();
  localStorage.setItem("attendx_device_" + profile.school_id, deviceId);
  $("#loginView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  $("#schoolName").textContent = profile.schools?.name || "School workspace";
  $("#userName").textContent = profile.full_name;
  $("#userRole").textContent = role();
  $("#userInitial").textContent = initials(profile.full_name);
  buildNav();
  await localLoad();
  try {
    await pullCloud();
    await pushQueue();
    await pullCloud();
  } catch (e) {
    console.warn("Cloud sync deferred", e);
  }
  go(
    ["dashboard", "scanner", "students", "records", "reports", "settings"].find(
      hasPermission,
    ) || "settings",
  );
  setNet();
}
async function pullCloud() {
  if (!navigator.onLine || !profile) return;
  let [s, a, g] = await Promise.all([
    sb
      .from("students")
      .select("*")
      .eq("school_id", profile.school_id)
      .eq("active", true),
    sb
      .from("attendance")
      .select("*,students(student_code)")
      .eq("school_id", profile.school_id),
    canReport()
      ? sb
          .from("student_guardians")
          .select("student_id,guardian_name,guardian_phone")
          .eq("school_id", profile.school_id)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (s.error) throw s.error;
  if (a.error) throw a.error;
  if (g.error) throw g.error;
  let contacts = new Map((g.data || []).map((x) => [x.student_id, x]));
  students = s.data.map((x) => ({
    code: x.student_code,
    name: x.full_name,
    grade: x.grade,
    section: x.section,
    token: x.qr_token,
    guardian: contacts.get(x.id)?.guardian_name || "",
    phone: contacts.get(x.id)?.guardian_phone || "",
    cloudId: x.id,
  }));
  let pending = records.filter((x) => !x.synced);
  records = a.data
    .map((x) => ({
      id: x.id,
      studentCode: x.students?.student_code,
      date: x.attendance_date,
      time: x.check_in_time?.slice(0, 5) || "",
      status: x.status,
      method: x.method,
      device: x.device_id,
      synced: true,
    }))
    .filter((x) => x.studentCode);
  for (const q of pending)
    if (
      !records.some((x) => x.studentCode === q.studentCode && x.date === q.date)
    )
      records.push(q);
  await localSave();
  await sb
    .from("devices")
    .upsert({
      id: deviceId,
      school_id: profile.school_id,
      user_id: user.id,
      label: navigator.userAgent.slice(0, 80),
      last_seen_at: new Date().toISOString(),
      last_sync_at: new Date().toISOString(),
    });
}
async function pushQueue() {
  if (!navigator.onLine || !profile) return;
  let dirty = records.filter((x) => !x.synced);
  for (let r of dirty) {
    let st = students.find((x) => x.code === r.studentCode);
    if (!st) continue;
    let row = {
      id: r.id,
      school_id: profile.school_id,
      student_id: st.cloudId,
      attendance_date: r.date,
      check_in_time: r.time || new Date().toTimeString().slice(0, 8),
      status: r.status,
      method: r.method,
      device_id: deviceId,
      created_by: user.id,
    };
    let { error } = await sb.from("attendance").insert(row);
    if (error && error.code !== "23505") {
      console.error(error);
      continue;
    }
    r.synced = true;
  }
  await localSave();
  await sb
    .from("devices")
    .update({
      last_sync_at: new Date().toISOString(),
      last_seen_at: new Date().toISOString(),
    })
    .eq("id", deviceId);
  $("#syncBtn").textContent = "✓ Synced";
  setTimeout(() => ($("#syncBtn").textContent = "↻ Sync"), 1500);
}
async function syncAll() {
  if (!navigator.onLine) {
    toast("You are offline. Scans are safely queued on this device.");
    return;
  }
  try {
    await pushQueue();
    await pullCloud();
    render();
    toast("Sync complete");
  } catch (e) {
    toast("Sync failed: " + (e.message || "check connection"));
  }
}
function buildNav() {
  let allow = ["settings"];
  for (const key of ["dashboard", "students", "scanner", "records", "reports"])
    if (hasPermission(key)) allow.push(key);
  if (canManage()) allow.push("staff");
  $("#nav")
    .querySelectorAll("button")
    .forEach((b) => {
      b.classList.toggle("hidden", !allow.includes(b.dataset.page));
      b.onclick = () => go(b.dataset.page);
    });
}
function go(p) {
  if (p === "staff" && !canManage()) {
    toast("Only administrators can manage staff.");
    return;
  }
  if (
    ["dashboard", "students", "scanner", "records", "reports"].includes(p) &&
    !hasPermission(p)
  ) {
    toast("Your account does not have permission to open this page.");
    return;
  }
  if (qrScanner && p !== "scanner") {
    qrScanner.stop().catch(() => {});
    qrScanner = null;
  }
  page = p;
  $("#pageTitle").textContent =
    {
      dashboard: "Dashboard",
      students: "Students",
      scanner: "Scan attendance",
      records: "Attendance records",
      reports: "Absence reports",
      settings: "Settings",
      staff: "Staff management",
    }[p] || p;
  $("#crumb").textContent = "WORKSPACE / " + p.toUpperCase();
  $("#nav")
    .querySelectorAll("button")
    .forEach((b) => b.classList.toggle("active", b.dataset.page === p));
  closeMobileNav();
  render();
}
function head(title, sub, actions = "") {
  return `<div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div><div class="actions">${actions}</div></div>`;
}
function dayRecords() {
  return records.filter((r) => r.date === today());
}
function dashboard() {
  if (!hasPermission("dashboard"))
    return (
      head("Dashboard", "You do not have permission to view this page.") +
      '<div class="notice">Access denied.</div>'
    );
  let r = dayRecords(),
    present = r.filter((x) => x.status === "Present").length,
    late = r.filter((x) => x.status === "Late").length;
  return (
    head(
      "Good " +
        (new Date().getHours() < 12 ? "morning" : "afternoon") +
        ", " +
        esc(profile.full_name.split(" ")[0]),
      "Attendance overview for " + today(),
    ) +
    `<div class="stats"><div class="stat"><small>Registered students</small><strong>${students.length}</strong><em>Active students</em></div><div class="stat"><small>Present today</small><strong>${present}</strong><em>Recorded check-ins</em></div><div class="stat"><small>Late today</small><strong>${late}</strong><em>Late arrivals</em></div><div class="stat"><small>Not yet recorded</small><strong>${Math.max(0, students.length - present - late)}</strong><em>Provisional absence count</em></div></div><div class="notice">Absence counts are provisional until every attendance device has synced and the school has confirmed the day's register. Do not contact families based only on an unsynchronized device.</div><div class="grid2" style="margin-top:16px"><div class="panel"><h3>Quick actions</h3><div class="actions"><button class="btn primary" onclick="go('scanner')">Open scanner</button>${canManage() ? '<button class="btn outline" onclick="addStudent()">Add student</button>' : ""}<button class="btn outline" onclick="go('records')">View records</button></div></div><div class="panel"><h3>Device status</h3><p class="muted">This device: ${navigator.onLine ? "online" : "offline"}</p><p class="muted">Pending local scans: ${records.filter((x) => !x.synced).length}</p><button class="btn outline" onclick="syncAll()">Sync this device</button></div></div>`
  );
}
function studentsPage() {
  if (!hasPermission("students"))
    return (
      head("Students", "You do not have permission to view this page.") +
      '<div class="notice">Access denied.</div>'
    );
  return (
    head(
      "Students",
      "Student directory and QR identities.",
      canManage()
        ? '<button class="btn primary" onclick="addStudent()">＋ Add student</button>'
        : "",
    ) +
    `<div class="table-panel"><div class="table-head"><h3>${students.length} students</h3><input id="studentSearch" placeholder="Search name, ID or class"></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Grade</th><th>Section</th><th>QR</th></tr></thead><tbody id="studentRows">${studentRows(students)}</tbody></table></div></div>`
  );
}
function studentRows(list) {
  return (
    list
      .map(
        (s) =>
          `<tr><td><b>${esc(s.name)}</b><br><small>${esc(s.code)}</small></td><td>${esc(s.grade)}</td><td>${esc(s.section)}</td><td><button class="btn outline" onclick="showQR('${esc(s.code)}')">View QR</button></td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="4" class="empty">No students found.</td></tr>'
  );
}
function scannerPage() {
  if (!hasPermission("scanner"))
    return (
      head(
        "Scan attendance",
        "You do not have permission to use the scanner.",
      ) + '<div class="notice">Access denied.</div>'
    );
  return (
    head(
      "Scan attendance",
      "Scan a student QR code or enter their student ID manually.",
    ) +
    `<div class="scan-box"><div class="scanner"><div id="reader"></div><div id="scanHint" class="scanner-note">Camera scanning requires HTTPS or localhost and camera permission.</div></div><div class="panel"><h3>Gate check-in</h3><p class="muted">The scan is saved on this device immediately. It will sync when internet returns.</p><button class="btn primary wide" id="startScan">Start camera</button><button class="btn outline wide" style="margin-top:9px" onclick="manualCheckin()">Enter student ID</button><div id="scanFeedback" class="notice" style="margin-top:14px">Ready to scan.</div></div></div>`
  );
}
function recordsPage() {
  if (!hasPermission("records"))
    return (
      head(
        "Attendance records",
        "You do not have permission to view records.",
      ) + '<div class="notice">Access denied.</div>'
    );
  let list = [...records].sort((a, b) =>
    (b.date + b.time).localeCompare(a.date + a.time),
  );
  return (
    head(
      "Attendance records",
      "Check-in history stored on this device and synchronized from the school cloud.",
    ) +
    `<div class="table-panel"><div class="table-head"><h3>Recent attendance</h3><div class="toolbar"><input id="recordSearch" placeholder="Search student"><button class="btn outline" onclick="exportCSV()">Export CSV</button></div></div><div class="table-wrap"><table><thead><tr><th>Student ID</th><th>Name</th><th>Date</th><th>Time</th><th>Status</th><th>Sync</th></tr></thead><tbody id="recordRows">${recordRows(list)}</tbody></table></div></div>`
  );
}
function recordRows(list) {
  return (
    list
      .map((r) => {
        let s = students.find((x) => x.code === r.studentCode);
        return `<tr><td>${esc(r.studentCode)}</td><td>${esc(s?.name || "Unknown student")}</td><td>${esc(r.date)}</td><td>${esc(r.time)}</td><td><span class="status ${r.status.toLowerCase()}">${r.status}</span></td><td>${r.synced ? "Cloud" : "Pending"}</td></tr>`;
      })
      .join("") ||
    '<tr><td colspan="6" class="empty">No attendance records yet.</td></tr>'
  );
}
function reportsPage() {
  if (!hasPermission("reports"))
    return (
      head("Absence report", "You do not have permission to view reports.") +
      '<div class="notice">Access denied.</div>'
    );
  let r = dayRecords(),
    present = new Set(r.map((x) => x.studentCode)),
    absent = students.filter((s) => !present.has(s.code));
  return (
    head(
      "Absence report",
      "Provisional report for " + today(),
      '<button class="btn outline" onclick="exportCSV(true)">Export absence CSV</button>' +
        (canReport()
          ? '<button class="btn outline" onclick="closeDay()">Confirm & close day</button><button class="btn primary" onclick="sendAbsenceEmail()">Email director</button>'
          : ""),
    ) +
    `<div class="notice">This is not a finalized absence list. Confirm all gate devices have synchronized before using it to contact parents.</div><div id="deviceAudit" class="panel" style="margin-top:14px"><p class="muted">Loading registered device sync status…</p></div><div class="stats" style="margin-top:16px"><div class="stat"><small>Present</small><strong>${present.size}</strong></div><div class="stat"><small>Not recorded</small><strong>${absent.length}</strong></div><div class="stat"><small>Pending uploads</small><strong>${records.filter((x) => !x.synced).length}</strong></div><div class="stat"><small>School date</small><strong style="font-size:19px">${today()}</strong></div></div><div class="table-panel"><div class="table-head"><h3>Students not yet recorded present</h3></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Grade</th><th>Section</th><th>Guardian</th><th>Phone</th></tr></thead><tbody>${absent.map((s) => `<tr><td>${esc(s.name)}<br><small>${esc(s.code)}</small></td><td>${esc(s.grade)}</td><td>${esc(s.section)}</td><td>${esc(s.guardian || "—")}</td><td>${esc(s.phone || "—")}</td></tr>`).join("") || '<tr><td colspan="5" class="empty">All students have a check-in record.</td></tr>'}</tbody></table></div></div>`
  );
}
function staffPage() {
  if (!canManage())
    return (
      head("Staff management", "Only administrators can manage staff.") +
      '<div class="notice">Access denied.</div>'
    );
  return (
    head(
      "Staff management",
      "Manage staff accounts, access and page permissions.",
      '<button class="btn primary" onclick="addStaff()">＋ Add staff member</button>',
    ) +
    `<div class="notice" style="margin-bottom:14px">Deactivating an account blocks sign-in and database access when the change reaches Supabase. Existing attendance records are kept.</div><div class="table-panel"><div class="table-head"><h3>School staff</h3><span class="muted">Admin accounts are protected</span></div><div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Permissions</th><th>Actions</th></tr></thead><tbody id="staffRows"><tr><td colspan="6">Loading…</td></tr></tbody></table></div></div><p class="muted">Staff members can use Forgot password? on the sign-in screen to reset their password.</p>`
  );
}
async function loadStaff() {
  let box = $("#staffRows");
  if (!box || !canManage()) return;
  let { data, error } = await sb
    .from("profiles")
    .select("id,full_name,email,role,status,permissions,created_at")
    .eq("school_id", profile.school_id)
    .order("created_at");
  if (error) {
    box.innerHTML = `<tr><td colspan="6">${esc(error.message)}</td></tr>`;
    return;
  }
  box.innerHTML =
    (data || [])
      .map((x) => {
        let keys = ["dashboard", "students", "scanner", "records", "reports"],
          perm =
            x.role === "admin"
              ? "All access"
              : keys
                  .filter((k) =>
                    typeof x.permissions?.[k] === "boolean"
                      ? x.permissions[k]
                      : defaultPermissions(x.role)[k],
                  )
                  .map((k) => k[0].toUpperCase() + k.slice(1))
                  .join(", ") || "No page access";
        let status = x.status || "active";
        return `<tr><td><b>${esc(x.full_name)}</b></td><td>${esc(x.email || "Not recorded")}</td><td>${esc(x.role)}</td><td><span class="status ${status === "active" ? "present" : "absent"}">${status === "active" ? "Active" : "Inactive"}</span></td><td>${esc(perm)}</td><td><div class="actions"><button class="btn outline" onclick="editStaffPermissions('${x.id}')">Permissions</button>${x.role !== "admin" ? `<button class="btn ${status === "active" ? "outline" : "primary"}" onclick="toggleStaffStatus('${x.id}','${status}')">${status === "active" ? "Deactivate" : "Reactivate"}</button>` : ""}</div></td></tr>`;
      })
      .join("") || '<tr><td colspan="6">No staff found.</td></tr>';
}
async function editStaffPermissions(id) {
  if (!canManage()) return;
  let { data, error } = await sb
    .from("profiles")
    .select("id,full_name,role,permissions")
    .eq("id", id)
    .eq("school_id", profile.school_id)
    .single();
  if (error || !data) {
    toast(error?.message || "Staff member not found.");
    return;
  }
  if (data.role === "admin") {
    toast("Admin permissions cannot be edited here.");
    return;
  }
  let keys = [
      ["dashboard", "Dashboard"],
      ["students", "Students"],
      ["scanner", "Scan attendance"],
      ["records", "Attendance records"],
      ["reports", "Absence reports"],
    ],
    defaults = defaultPermissions(data.role),
    saved = data.permissions || {};
  modal(
    "Permissions · " + esc(data.full_name),
    `<p class="muted">Choose which sections this staff member can open. Admin-only actions such as managing staff and creating students remain restricted.</p><div class="permission-list">${keys.map(([k, label]) => `<label class="permission-item"><span>${label}</span><input type="checkbox" id="perm_${k}" ${(typeof saved[k] === "boolean" ? saved[k] : defaults[k]) ? "checked" : ""}></label>`).join("")}</div>`,
    `<button class="btn outline" onclick="closeModal()">Cancel</button><button class="btn primary" id="saveStaffPermissions">Save permissions</button>`,
  );
  $("#saveStaffPermissions").onclick = async () => {
    let permissions = Object.fromEntries(
      keys.map(([k]) => [k, $("#perm_" + k).checked]),
    );
    let { data: result, error: fnError } = await sb.functions.invoke(
      "manage-staff-user",
      { body: { action: "permissions", user_id: id, permissions } },
    );
    if (fnError || result?.error) {
      toast(result?.error || fnError.message);
      return;
    }
    closeModal();
    toast("Permissions updated.");
    loadStaff();
  };
}
async function toggleStaffStatus(id, current) {
  if (!canManage()) return;
  let deactivate = current === "active";
  let action = deactivate ? "deactivate" : "reactivate";
  if (
    !confirm(
      deactivate
        ? "Deactivate this staff account? They will lose access when the change reaches Supabase. Their attendance records will remain."
        : "Reactivate this staff account?",
    )
  )
    return;
  let { data, error } = await sb.functions.invoke("manage-staff-user", {
    body: { action, user_id: id },
  });
  if (error || data?.error) {
    toast(data?.error || error.message);
    return;
  }
  toast(
    deactivate ? "Staff account deactivated." : "Staff account reactivated.",
  );
  loadStaff();
}
function addStaff() {
  if (!canManage()) return;
  modal(
    "Add staff member",
    `<div class="field-row"><label>Full name<input id="staffName" autocomplete="name" required></label><label>School email<input id="staffEmail" type="email" autocomplete="email" required></label><label>Role<select id="staffRole"><option value="guard">Security guard</option><option value="director">Director</option></select></label><label>Temporary password (12+ characters)<input id="staffPassword" type="password" minlength="12" autocomplete="new-password" required></label></div><p class="muted">Use a temporary password and share it privately. The staff member should confirm their email and reset the password themselves.</p>`,
    `<button class="btn outline" onclick="closeModal()">Cancel</button><button class="btn primary" id="createStaffBtn">Create account</button>`,
  );
  $("#createStaffBtn").onclick = async () => {
    let full_name = $("#staffName").value.trim(),
      email = $("#staffEmail").value.trim(),
      role = $("#staffRole").value,
      password = $("#staffPassword").value;
    if (!full_name || !email || password.length < 12) {
      toast("Complete all fields; password must be at least 12 characters.");
      return;
    }
    let { data, error } = await sb.functions.invoke("create-staff-user", {
      body: { full_name, email, role, password },
    });
    if (error || data?.error) {
      toast(data?.error || error.message);
      return;
    }
    closeModal();
    toast("Staff account created.");
    loadStaff();
  };
}
function settingsPage() {
  let theme = localStorage.getItem("attendx_theme") || "light",
    accent = localStorage.getItem("attendx_accent") || "emerald";
  return (
    head("Settings", "Personalize how AttendX looks on this device.") +
    `<div class="panel appearance-panel"><div class="appearance-heading"><div><h3>Appearance</h3><p class="muted">Choose a look that feels right. Your choice is saved on this device.</p></div><span class="appearance-preview" aria-hidden="true">Aa</span></div><div class="setting-group"><b>Display mode</b><div class="choice-row"><button class="choice-btn ${theme === "light" ? "selected" : ""}" data-theme-choice="light"><span class="theme-swatch light-swatch"></span><span>Light</span>${theme === "light" ? '<span class="choice-check">✓</span>' : ""}</button><button class="choice-btn ${theme === "dark" ? "selected" : ""}" data-theme-choice="dark"><span class="theme-swatch dark-swatch"></span><span>Dark</span>${theme === "dark" ? '<span class="choice-check">✓</span>' : ""}</button></div></div><div class="setting-group"><b>Accent color</b><p class="muted">Used for buttons, active navigation and highlights.</p><div class="accent-row"><button class="accent-choice emerald ${accent === "emerald" ? "selected" : ""}" data-accent-choice="emerald" aria-label="Emerald accent" title="Emerald"></button><button class="accent-choice blue ${accent === "blue" ? "selected" : ""}" data-accent-choice="blue" aria-label="Blue accent" title="Blue"></button><button class="accent-choice violet ${accent === "violet" ? "selected" : ""}" data-accent-choice="violet" aria-label="Violet accent" title="Violet"></button></div><div class="accent-labels"><span>Emerald</span><span>Blue</span><span>Violet</span></div></div></div><div class="grid2 settings-info"><div class="panel"><h3>Signed-in account</h3><p>${esc(profile.full_name)}</p><p class="muted">${esc(user.email)}</p><p class="muted">Role: ${esc(role())}</p></div><div class="panel"><h3>This device</h3><p class="muted">Device ID</p><code>${deviceId}</code><p class="muted">Pending attendance uploads: ${records.filter((x) => !x.synced).length}</p><button class="btn outline" onclick="syncAll()">Sync now</button></div></div><div class="notice" style="margin-top:16px">School administrators manage users and roles in the Supabase dashboard. Do not share passwords. QR codes are identifiers, not proof of identity; guards must visually confirm the student.</div>`
  );
}
function render() {
  if (!profile) return;
  $("#page").innerHTML = {
    dashboard,
    students: studentsPage,
    scanner: scannerPage,
    records: recordsPage,
    reports: reportsPage,
    settings: settingsPage,
    staff: staffPage,
  }[page]();
  if (page === "settings") {
    document.querySelectorAll("[data-theme-choice]").forEach(
      (b) =>
        (b.onclick = () => {
          applyTheme(b.dataset.themeChoice);
          render();
        }),
    );
    document.querySelectorAll("[data-accent-choice]").forEach(
      (b) =>
        (b.onclick = () => {
          applyAccent(b.dataset.accentChoice);
          render();
        }),
    );
  }
  if (page === "students")
    $("#studentSearch").oninput = (e) =>
      ($("#studentRows").innerHTML = studentRows(
        students.filter((s) =>
          (s.name + s.code + s.grade + s.section)
            .toLowerCase()
            .includes(e.target.value.toLowerCase()),
        ),
      ));
  if (page === "records")
    $("#recordSearch").oninput = (e) =>
      ($("#recordRows").innerHTML = recordRows(
        records.filter((r) =>
          (
            r.studentCode +
            (students.find((s) => s.code === r.studentCode)?.name || "")
          )
            .toLowerCase()
            .includes(e.target.value.toLowerCase()),
        ),
      ));
  if (page === "reports") loadDeviceAudit();
  if (page === "staff") loadStaff();
  if (page === "scanner") $("#startScan").onclick = startScan;
}
async function loadDeviceAudit() {
  let box = $("#deviceAudit");
  if (!box || !navigator.onLine) {
    if (box)
      box.innerHTML =
        '<h3>Registered gate devices</h3><p class="muted">Connect to the internet to check cloud device sync timestamps.</p>';
    return;
  }
  let { data, error } = await sb
    .from("devices")
    .select("id,label,last_seen_at,last_sync_at")
    .eq("school_id", profile.school_id)
    .order("last_seen_at", { ascending: false });
  if (!box.isConnected) return;
  if (error) {
    box.innerHTML =
      '<h3>Registered gate devices</h3><p class="muted">Could not load device status.</p>';
    return;
  }
  box.innerHTML =
    '<h3>Registered devices</h3><p class="muted">A device counts as synced today only when its latest sync timestamp is today. Verify the expected guard devices with your school team.</p><div class="table-wrap"><table><thead><tr><th>Device</th><th>Last seen</th><th>Last sync</th><th>Status</th></tr></thead><tbody>' +
      (data || [])
        .map((d) => {
          let ok = d.last_sync_at && d.last_sync_at.slice(0, 10) === today();
          return `<tr><td>${esc(d.label || d.id.slice(0, 12))}</td><td>${esc(d.last_seen_at ? new Date(d.last_seen_at).toLocaleString() : "—")}</td><td>${esc(d.last_sync_at ? new Date(d.last_sync_at).toLocaleString() : "Never")}</td><td><span class="status ${ok ? "" : "absent"}">${ok ? "Synced today" : "Check device"}</span></td></tr>`;
        })
        .join("") ||
    '<tr><td colspan="4">No devices have synced yet.</td></tr>' +
      "</tbody></table></div>";
}
async function addStudent() {
  if (!canManage()) return;
  modal(
    "Add student",
    `<div class="field-row"><label>Student ID<input id="fCode" placeholder="STU-0001"></label><label>Full name<input id="fName"></label><label>Grade<input id="fGrade" placeholder="Grade 9"></label><label>Section<input id="fSection" placeholder="9A"></label><label>Guardian name<input id="fGuardian"></label><label>Guardian phone<input id="fPhone"></label></div>`,
    `<button class="btn outline" onclick="closeModal()">Cancel</button><button class="btn primary" id="saveStudent">Save student</button>`,
  );
  $("#saveStudent").onclick = async () => {
    let code = $("#fCode").value.trim().toUpperCase(),
      name = $("#fName").value.trim();
    if (
      !code ||
      !name ||
      !$("#fGrade").value.trim() ||
      !$("#fSection").value.trim()
    ) {
      toast("Complete student ID, name, grade and section");
      return;
    }
    if (students.some((s) => s.code === code)) {
      toast("Student ID already exists");
      return;
    }
    let s = {
      code,
      name,
      grade: $("#fGrade").value.trim(),
      section: $("#fSection").value.trim(),
      guardian: $("#fGuardian").value.trim(),
      phone: $("#fPhone").value.trim(),
      token: uid(),
      cloudId: null,
    };
    if (!navigator.onLine) {
      toast("Connect to the internet before adding a student.");
      return;
    }
    if (navigator.onLine) {
      let { data, error } = await sb
        .from("students")
        .insert({
          school_id: profile.school_id,
          student_code: code,
          full_name: name,
          grade: s.grade,
          section: s.section,
          qr_token: s.token,
          created_by: user.id,
        })
        .select()
        .single();
      if (error) {
        toast(error.message);
        return;
      }
      s.cloudId = data.id;
      if (s.guardian || s.phone) {
        let { error: contactError } = await sb
          .from("student_guardians")
          .insert({
            school_id: profile.school_id,
            student_id: data.id,
            guardian_name: s.guardian,
            guardian_phone: s.phone,
          });
        if (contactError) {
          toast(
            "Student saved, but guardian contact could not be saved: " +
              contactError.message,
          );
        }
      }
    }
    students.push(s);
    await localSave();
    closeModal();
    render();
  };
}
function showQR(code) {
  let s = students.find((x) => x.code === code);
  if (!s) return;
  modal(
    "Student QR card",
    `<div class="qr-card"><b>ATTENDX · ${esc(profile.schools?.name || "SCHOOL")}</b><div id="qrOutput"></div><strong>${esc(s.name)}</strong><small>${esc(s.code)} · ${esc(s.grade)} ${esc(s.section)}</small></div><p class="muted">Keep this QR code private. It contains a random student token.</p>`,
    `<button class="btn outline" onclick="closeModal()">Close</button><button class="btn primary" onclick="window.print()">Print</button>`,
  );
  new QRCode($("#qrOutput"), {
    text: JSON.stringify({
      app: "AttendX",
      school: profile.school_id,
      student: s.code,
      token: s.token,
    }),
    width: 170,
    height: 170,
  });
}
function manualCheckin() {
  modal(
    "Manual check-in",
    `<label>Student ID<input id="manualCode" placeholder="STU-0001"></label>`,
    `<button class="btn outline" onclick="closeModal()">Cancel</button><button class="btn primary" id="manualSave">Record</button>`,
  );
  $("#manualSave").onclick = () => {
    let code = $("#manualCode").value.trim().toUpperCase();
    closeModal();
    checkin(code, "Manual");
  };
}
async function checkin(code, method = "QR") {
  let s = students.find((x) => x.code === code);
  if (!s) {
    $("#scanFeedback").textContent = "Student not found. Check the ID.";
    return;
  }
  if (records.some((r) => r.studentCode === code && r.date === today())) {
    $("#scanFeedback").textContent = s.name + " already has a check-in today.";
    return;
  }
  let r = {
    id: uid(),
    studentCode: code,
    date: today(),
    time: timeNow(),
    status: "Present",
    method,
    device: deviceId,
    synced: false,
  };
  records.push(r);
  await localSave();
  $("#scanFeedback").textContent = "✓ " + s.name + " marked present";
  if (navigator.onLine) pushQueue().then(pullCloud).catch(console.error);
}
async function startScan() {
  if (!window.Html5Qrcode) {
    toast("Scanner library did not load. Use manual check-in.");
    return;
  }
  try {
    qrScanner = new Html5Qrcode("reader");
    await qrScanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      async (text) => {
        try {
          let obj = JSON.parse(text);
          if (obj.app === "AttendX" && obj.school === profile.school_id) {
            let s = students.find((x) => x.code === obj.student);
            if (s && s.token === obj.token) {
              await checkin(s.code, "QR");
            } else
              $("#scanFeedback").textContent = "QR token invalid or replaced.";
          } else
            $("#scanFeedback").textContent =
              "This QR code is not an AttendX code.";
        } catch {
          $("#scanFeedback").textContent = "Invalid QR code.";
        }
      },
    );
    $("#scanHint").textContent =
      "Camera active. Hold a student QR code inside the frame.";
  } catch (e) {
    toast("Camera unavailable. Allow camera access or use manual entry.");
  }
}
function exportCSV(absOnly = false) {
  let data = absOnly
    ? students
        .filter((s) => !dayRecords().some((r) => r.studentCode === s.code))
        .map((s) => [s.code, s.name, s.grade, s.section, s.guardian, s.phone])
    : records.map((r) => [
        r.studentCode,
        students.find((s) => s.code === r.studentCode)?.name || "",
        r.date,
        r.time,
        r.status,
        r.synced ? "Synced" : "Pending",
      ]);
  let rows = absOnly
    ? [["Student ID", "Name", "Grade", "Section", "Guardian", "Phone"], ...data]
    : [["Student ID", "Name", "Date", "Time", "Status", "Sync"], ...data];
  let csv = rows
      .map((a) =>
        a.map((x) => '"' + String(x ?? "").replace(/"/g, '""') + '"').join(","),
      )
      .join("\r\n"),
    a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv" }),
  );
  a.download =
    "attendx-" + (absOnly ? "absence" : "attendance") + "-" + today() + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
async function closeDay() {
  if (!canReport()) return;
  if (records.some((r) => !r.synced)) {
    toast("Sync this device before closing attendance.");
    return;
  }
  if (
    !confirm(
      "Confirm that all guard devices have synchronized and the register has been checked? This closes today’s attendance.",
    )
  )
    return;
  let { error } = await sb.rpc("close_attendance_day", { p_date: today() });
  if (error) {
    toast(error.message);
    return;
  }
  toast("Attendance day closed. You can now send the report.");
}
async function sendAbsenceEmail() {
  if (!canReport()) return;
  let { data: day, error } = await sb
    .from("attendance_days")
    .select("closed")
    .eq("school_id", profile.school_id)
    .eq("attendance_date", today())
    .maybeSingle();
  if (error || !day?.closed) {
    toast("Close the attendance day after checking every guard device first.");
    return;
  }
  let { error: fnError } = await sb.functions.invoke("send-absence-report", {
    body: { date: today() },
  });
  if (fnError) {
    toast("Email failed: " + fnError.message);
    return;
  }
  toast("Absence report emailed to the director.");
}
$("#resetPassword").onclick = async () => {
  const email = $("#email").value.trim();

  if (!configured()) {
    $("#authMessage").textContent = "Complete Supabase setup first.";
    return;
  }
  if (!email) {
    $("#authMessage").textContent = "Enter your account email first.";
    return;
  }

  try {
    if (!sb) {
      sb = supabase.createClient(
        window.ATTENDX_CONFIG.supabaseUrl,
        window.ATTENDX_CONFIG.supabaseAnonKey,
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        },
      );
    }

    const appUrl = (window.ATTENDX_CONFIG.appUrl || location.origin).replace(/\/+$/, "");
    const redirectUrl = `${appUrl}/?recovery=1`;
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });

    $("#authMessage").textContent = error
      ? error.message
      : "If the account exists, a password reset email has been sent.";
  } catch (error) {
    $("#authMessage").textContent = error.message || "Could not send the reset email.";
  }
};
$("#showSchoolSetup").onclick = () => {
  $("#schoolSetupForm").classList.remove("hidden");
  $("#loginForm").classList.add("hidden");
  $("#showSchoolSetup").classList.add("hidden");
  $("#setupMessage").textContent = "";
};
$("#cancelSchoolSetup").onclick = () => {
  $("#schoolSetupForm").classList.add("hidden");
  $("#loginForm").classList.remove("hidden");
  $("#showSchoolSetup").classList.remove("hidden");
};
$("#schoolSetupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  let message = $("#setupMessage");
  message.textContent = "Creating the school and administrator…";
  if (!configured()) {
    message.textContent = "Complete Supabase setup in config.js first.";
    return;
  }
  if (!sb) {
    sb = supabase.createClient(
      window.ATTENDX_CONFIG.supabaseUrl,
      window.ATTENDX_CONFIG.supabaseAnonKey,
    );
  }
  try {
    const { data, error } = await sb.functions.invoke("setup-school", {
      body: {
        setup_code: $("#setupCode").value,
        school_name: $("#setupSchoolName").value.trim(),
        director_email: $("#setupDirectorEmail").value.trim(),
        full_name: $("#setupAdminName").value.trim(),
        email: $("#setupAdminEmail").value.trim(),
        password: $("#setupAdminPassword").value,
      },
    });
    if (error) {
      let body = null;
      try {
        body = await error.context?.json();
      } catch {}
      message.textContent = body?.error || error.message;
      return;
    }
    if (data?.error) {
      message.textContent = data.error;
      return;
    }
    const { error: signInError } = await sb.auth.signInWithPassword({
      email: $("#setupAdminEmail").value.trim(),
      password: $("#setupAdminPassword").value,
    });
    if (signInError) {
      message.textContent =
        "School setup is complete. Sign in with your new administrator email and password.";
      return;
    }
    await startApp();
  } catch (error) {
    message.textContent = error.message || "Could not complete school setup.";
  }
});
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#authMessage").textContent = "";
  if (!configured()) {
    $("#authMessage").textContent =
      "Setup required: add your Supabase project URL and anon key to config.js first.";
    return;
  }
  sb = supabase.createClient(
    window.ATTENDX_CONFIG.supabaseUrl,
    window.ATTENDX_CONFIG.supabaseAnonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    },
  );
  let { error } = await sb.auth.signInWithPassword({
    email: $("#email").value.trim(),
    password: $("#password").value,
  });
  if (error) {
    $("#authMessage").textContent = error.message;
    return;
  }
  await startApp();
});
$("#logout").onclick = async () => {
  if (qrScanner) {
    try {
      await qrScanner.stop();
    } catch {}
    qrScanner = null;
  }
  await sb.auth.signOut();
  profile = null;
  user = null;
  $("#appView").classList.add("hidden");
  $("#loginView").classList.remove("hidden");
};
$("#syncBtn").onclick = syncAll;
function openMobileNav() {
  let sidebar = $("#sidebar");
  sidebar.classList.add("open");
  $("#navBackdrop").classList.add("visible");
  $("#mobileNav").setAttribute("aria-expanded", "true");
  $("#mobileNav").setAttribute("aria-label", "Close navigation");
  document.body.classList.add("nav-open");
}
function closeMobileNav() {
  let sidebar = $("#sidebar");
  if (!sidebar) return;
  sidebar.classList.remove("open");
  $("#navBackdrop").classList.remove("visible");
  $("#mobileNav").setAttribute("aria-expanded", "false");
  $("#mobileNav").setAttribute("aria-label", "Open navigation");
  document.body.classList.remove("nav-open");
}
$("#mobileNav").onclick = () =>
  $("#sidebar").classList.contains("open") ? closeMobileNav() : openMobileNav();
$("#navBackdrop").onclick = closeMobileNav;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMobileNav();
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 900) closeMobileNav();
});
window.addEventListener("online", () => {
  setNet();
  syncAll();
});
window.addEventListener("offline", setNet);
setNet();

function showPasswordRecovery() {
  passwordRecoveryMode = true;
  $("#loginView").classList.remove("hidden");
  $("#appView").classList.add("hidden");
  $("#loginForm").classList.add("hidden");
  $("#schoolSetupForm").classList.add("hidden");
  $("#recoveryForm").classList.remove("hidden");
  $("#showSchoolSetup").classList.add("hidden");
  $("#recoveryMessage").textContent = "Choose a new password for your account.";
}

if (configured()) {
  sb = supabase.createClient(
    window.ATTENDX_CONFIG.supabaseUrl,
    window.ATTENDX_CONFIG.supabaseAnonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    },
  );

  // Register this before checking the saved session so recovery links take priority.
  sb.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      showPasswordRecovery();
    }
  });

  if (passwordRecoveryMode) {
    showPasswordRecovery();
  }

  sb.auth.getSession().then(({ data, error }) => {
    if (error) {
      if (passwordRecoveryMode) {
        $("#recoveryMessage").textContent = "This reset link may have expired. Request a new password reset email.";
      } else {
        $("#authMessage").textContent = error.message;
      }
      return;
    }
    if (data.session && !passwordRecoveryMode) startApp();
    if (passwordRecoveryMode && !data.session) {
      $("#recoveryMessage").textContent = "Your reset link could not be verified. Request a new password reset email.";
    }
  });
} else {
  $("#authMessage").textContent =
    "First-time setup: follow SETUP.md in the project folder.";
}

$("#recoveryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const password = $("#newPassword").value;
  const confirmation = $("#confirmPassword").value;
  const message = $("#recoveryMessage");

  if (!sb) {
    message.textContent = "Supabase is not configured. Please contact your AttendX administrator.";
    return;
  }
  if (password.length < 12) {
    message.textContent = "Password must be at least 12 characters.";
    return;
  }
  if (password !== confirmation) {
    message.textContent = "Passwords do not match.";
    return;
  }

  message.textContent = "Updating password…";
  const { error } = await sb.auth.updateUser({ password });
  if (error) {
    message.textContent = error.message;
    return;
  }

  await sb.auth.signOut();
  passwordRecoveryMode = false;
  $("#recoveryForm").classList.add("hidden");
  $("#loginForm").classList.remove("hidden");
  $("#showSchoolSetup").classList.remove("hidden");
  $("#password").value = "";
  $("#newPassword").value = "";
  $("#confirmPassword").value = "";
  $("#recoveryMessage").textContent = "";
  $("#authMessage").textContent = "Password updated. Sign in with your new password.";

  // Remove recovery tokens and the recovery query from the address bar.
  history.replaceState({}, document.title, location.pathname);
});
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("./sw.js").catch(() => {}),
  );
}



  