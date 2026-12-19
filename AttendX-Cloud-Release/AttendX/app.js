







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
  // User-facing dates use the Ethiopian calendar. Database keys remain ISO Gregorian.
  ethiopianDate = (value, includeTime = false) => {
    if (!value) return "—";
    let date;
    if (value instanceof Date) date = value;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) date = new Date(String(value) + "T12:00:00Z");
    else date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Unknown";
    const options = {
      calendar: "ethiopic",
      timeZone: schoolTZ(),
      day: "numeric",
      month: "long",
      year: "numeric",
    };
    if (includeTime) {
      options.hour = "2-digit";
      options.minute = "2-digit";
      options.hourCycle = "h23";
    }
    const parts = new Intl.DateTimeFormat("en-ET-u-ca-ethiopic", options).formatToParts(date);
    const get = (type) => parts.find((part) => part.type === type)?.value || "";
    const dateText = `${get("month")} ${get("day")}, ${get("year")}`;
    return includeTime ? `${dateText} · ${get("hour")}:${get("minute")}` : dateText;
  },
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
  classGroups = [],
  page = "dashboard",
  qrScanner = null,
  deviceId = "";
let DB = "attendx-local-v2";

const ATTENDX_LANGUAGES = {
  am: {
    name: "አማርኛ", scanTitle: "የተማሪ መገኘት መመዝገቢያ",
    scanSubtitle: "የተማሪውን QR ኮድ ያስነብቡ ወይም መለያ ቁጥሩን ያስገቡ።",
    ready: "ለመቃኘት ዝግጁ ነው።", start: "ካሜራውን ክፈት",
    manual: "የተማሪ መለያ ቁጥር አስገባ", camera: "ካሜራው ተከፍቷል። QR ኮዱን በካሬው ውስጥ ያስቀምጡ።",
    success: "ተመዝግቧል", duplicate: "ዛሬ ቀድሞ ተመዝግቧል።",
    notFound: "ተማሪው አልተገኘም። መለያ ቁጥሩን ያረጋግጡ።",
    invalid: "የማይሰራ QR ኮድ ነው።", wrongQr: "ይህ AttendX QR ኮድ አይደለም።",
    pending: "ኢንተርኔት ሲመለስ ይህ መዝገብ ይላካል።",
    language: "ቋንቋ", accessibility: "ተደራሽነት", largeText: "ትልቅ ፊደል",
    contrast: "ከፍተኛ ንፅፅር", voice: "የድምፅ ማሳወቂያ", appearance: "መልክ",
    display: "የማያ ገጽ ቅጥ", light: "ብርሃን", dark: "ጨለማ",
    accent: "የቀለም ምርጫ", account: "የተጠቃሚ መለያ", device: "ይህ መሣሪያ",
    settings: "ቅንብሮች", scanner: "ቅኝት", sync: "አስምር", online: "በመስመር ላይ", offline: "ከመስመር ውጭ",
    studentId: "የተማሪ መለያ ቁጥር", record: "መዝግብ", cancel: "ሰርዝ",
    verifyTitle: "ተማሪውን ያረጋግጡ", verifyInstruction: "ከፊትዎ ያለውን ተማሪ ከዚህ ፎቶ ጋር ያነጻጽሩ።",
    verifyWarning: "ፎቶው ከፊትዎ ካለው ተማሪ ጋር ከተዛመደ ብቻ ያረጋግጡ።",
    confirmPresent: "ተገኝቷል ብለው ይመዝግቡ", notSame: "ተማሪው አይደለም", alreadyChecked: "ዛሬ ቀድሞ ተመዝግቧል",
    photoRequired: "የተማሪው ፎቶ የለም", photoMissingHelp: "መገኘት አልተመዘገበም። አስተዳዳሪው ፎቶውን እንዲጨምርና መሣሪያውን እንዲያመሳስል ይጠይቁ።", close: "ዝጋ"
  },
  om: {
    name: "Afaan Oromoo", scanTitle: "Galmee argama barattootaa",
    scanSubtitle: "Koodii QR barataa iskaneessi ykn lakkoofsa eenyummaa galchi.",
    ready: "Iskaneessuuf qophiidha.", start: "Kaameraa bani",
    manual: "Lakkoofsa barataa galchi", camera: "Kaameraan banameera. Koodii QR sanduuqa keessa qabi.",
    success: "Galmaa'e", duplicate: "Barataan kun har'a duraan galmaa'eera.",
    notFound: "Barataan hin argamne. Lakkoofsa isaa mirkaneessi.",
    invalid: "Koodiin QR sirrii miti.", wrongQr: "Kun koodii AttendX QR miti.",
    pending: "Yeroo interneetiin deebi'u galmeen ni ergame.",
    language: "Afaan", accessibility: "Salphina itti fayyadamaa", largeText: "Qubee guddaa",
    contrast: "Garaagarummaa halluu guddaa", voice: "Beeksisa sagalee", appearance: "Bifa",
    display: "Bifa agarsiisaa", light: "Ifa", dark: "Dukkana",
    accent: "Halluu filannoo", account: "Herrega seensaa", device: "Meeshaa kana",
    settings: "Qindaa'ina", scanner: "Iskaneessi", sync: "Wal-simsiisi", online: "Interneetii irratti", offline: "Interneetii hin qabu",
    studentId: "Lakkoofsa barataa", record: "Galmeessi", cancel: "Dhiisi",
    verifyTitle: "Barataa mirkaneessi", verifyInstruction: "Barataa si dura jiru suuraa kanaan wal bira qabi.",
    verifyWarning: "Yoo nama si dura jiru suuraa kanaan wal fakkaate qofa mirkaneessi.",
    confirmPresent: "Argame jedhii galmeessi", notSame: "Nama kana miti", alreadyChecked: "Barataan kun har'a duraan galmaa'eera",
    photoRequired: "Suuraan barataa hin jiru", photoMissingHelp: "Argamni HIN galmoofne. Bulchaan suuraa akka dabalu fi meeshaa akka wal-simsiisu gaafadhu.", close: "Cufi"
  },
  en: {
    name: "English", scanTitle: "Student attendance check-in",
    scanSubtitle: "Scan the student's QR code or enter their student ID.",
    ready: "Ready to scan.", start: "Start camera",
    manual: "Enter student ID", camera: "Camera is active. Hold the QR code inside the frame.",
    success: "Marked present", duplicate: "This student has already checked in today.",
    notFound: "Student not found. Check the ID.",
    invalid: "Invalid QR code.", wrongQr: "This is not an AttendX QR code.",
    pending: "This record will sync when internet returns.",
    language: "Language", accessibility: "Accessibility", largeText: "Large text",
    contrast: "High contrast", voice: "Spoken feedback", appearance: "Appearance",
    display: "Display mode", light: "Light", dark: "Dark",
    accent: "Accent color", account: "Signed-in account", device: "This device",
    settings: "Settings", scanner: "Scan attendance", sync: "Sync", online: "Online", offline: "Offline",
    studentId: "Student ID", record: "Record", cancel: "Cancel",
    verifyTitle: "Verify student", verifyInstruction: "Compare the student in front of you with this photo.",
    verifyWarning: "Confirm only if the person in front of you matches the photo.",
    confirmPresent: "Confirm present", notSame: "Not the same person", alreadyChecked: "Already checked in today",
    photoRequired: "Student photo required", photoMissingHelp: "Attendance was NOT recorded. Ask the administrator to add the photo and sync this device.", close: "Close"
  },
  ti: {
    name: "ትግርኛ", scanTitle: "መዝገብ ምምጻእ ተማሃሮ",
    scanSubtitle: "ናይ ተማሃራይ QR ኮድ ስካን ግበር ወይ መለለዪ ቁጽሪ ኣእቱ።",
    ready: "ንምስካን ድሉው እዩ።", start: "ካሜራ ክፈት",
    manual: "መለለዪ ቁጽሪ ተማሃራይ ኣእቱ", camera: "ካሜራ ክፉት እዩ። QR ኮድ ኣብ ማእከል ኣቐምጥ።",
    success: "ተመዝጊቡ", duplicate: "እዚ ተማሃራይ ሎሚ ተመዝጊቡ ኣሎ።",
    notFound: "ተማሃራይ ኣይተረኽበን። መለለዪ ቁጽሪ ኣረጋግጽ።",
    invalid: "ቅኑዕ QR ኮድ ኣይኮነን።", wrongQr: "እዚ AttendX QR ኮድ ኣይኮነን።",
    pending: "ኢንተርነት ምስ ተመልሰ እዚ መዝገብ ክሰደድ እዩ።",
    language: "ቋንቋ", accessibility: "ተበጻሕነት", largeText: "ዓቢ ጽሑፍ",
    contrast: "ልዑል ንጽጽር", voice: "ብድምጺ ምሕባር", appearance: "ትርኢት",
    display: "ኣገባብ ምርኣይ", light: "ብሩህ", dark: "ጸልማት",
    accent: "ሕብሪ", account: "ዝተኣተወ መለያ", device: "እዚ መሳርሒ",
    settings: "ቅንብራት", scanner: "ስካን", sync: "ኣመሳስል", online: "ኣብ መስመር", offline: "ካብ መስመር ወጻኢ",
    studentId: "መለለዪ ቁጽሪ ተማሃራይ", record: "መዝግብ", cancel: "ሰርዝ",
    verifyTitle: "ተማሃራይ ኣረጋግጽ", verifyInstruction: "ነቲ ኣብ ቅድሜኻ ዘሎ ተማሃራይ ምስዚ ስእሊ ኣነጻጽር።",
    verifyWarning: "እቲ ኣብ ቅድሜኻ ዘሎ ሰብ ምስዚ ስእሊ እንተተመሳሰለ ጥራይ ኣረጋግጽ።",
    confirmPresent: "ተረኺቡ ብምባል መዝግብ", notSame: "እቲ ሰብ ኣይኮነን", alreadyChecked: "እዚ ተማሃራይ ሎሚ ተመዝጊቡ ኣሎ",
    photoRequired: "ስእሊ ተማሃራይ የለን", photoMissingHelp: "ምምጻእ ኣይተመዝገበን። ኣስተዳዳሪ ስእሊ ክውስኽን እቲ መሳርሒ ከመሳስልን ሕተት።", close: "ዕጸው"
  }
};
function currentLanguage() {
  const value = localStorage.getItem("attendx_language") || "en";
  return ATTENDX_LANGUAGES[value] ? value : "en";
}
document.documentElement.lang = currentLanguage() === "am" ? "am" : currentLanguage() === "om" ? "om" : currentLanguage() === "ti" ? "ti" : "en";
function tr(key) {
  return ATTENDX_LANGUAGES[currentLanguage()][key] || ATTENDX_LANGUAGES.en[key] || key;
}
function saveLanguage(value) {
  if (!ATTENDX_LANGUAGES[value]) return;
  localStorage.setItem("attendx_language", value);
  document.documentElement.lang = value === "am" ? "am" : value === "om" ? "om" : value === "ti" ? "ti" : "en";
  buildNav();
  setNet();
  render();
}
function applyAccessibility() {
  const large = localStorage.getItem("attendx_large_text") === "1";
  const contrast = localStorage.getItem("attendx_high_contrast") === "1";
  document.documentElement.classList.toggle("attendx-large-text", large);
  document.documentElement.classList.toggle("attendx-high-contrast", contrast);
}
function speakGuard(key, studentName = "") {
  if (localStorage.getItem("attendx_voice") !== "1" || !("speechSynthesis" in window)) return;
  const lang = ({ am: "am-ET", om: "om-ET", en: "en-US", ti: "ti-ET" })[currentLanguage()];
  const messages = {
    success: { am: "ተመዝጊቧል", om: "Galmaa'eera", en: "Student marked present", ti: "ተመዝጊቡ" },
    duplicate: { am: "ዛሬ ቀድሞ ተመዝግቧል", om: "Har'a duraan galmaa'eera", en: "Already checked in today", ti: "ሎሚ ተመዝጊቡ ኣሎ" },
    notFound: { am: "ተማሪው አልተገኘም", om: "Barataan hin argamne", en: "Student not found", ti: "ተማሃራይ ኣይተረኽበን" }
  };
  const utterance = new SpeechSynthesisUtterance(messages[key]?.[currentLanguage()] || tr(key));
  utterance.lang = lang;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
applyAccessibility();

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
applyAccessibility();
function setNet() {
  let on = navigator.onLine;
  $("#netStatus").textContent = on ? "● " + tr("online") : "● " + tr("offline");
  $("#netStatus").style.color = on ? "var(--green)" : "var(--amber)";
  if (page === "dashboard") refreshSystemHealth();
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
async function refreshStudentPhotoUrls() {
  if (!sb || !navigator.onLine) return;
  await Promise.all(students.map(async (student) => {
    if (!student.photoPath) { student.photoUrl = ""; return; }
    try {
      const { data, error } = await sb.storage
        .from("student-photos")
        .createSignedUrl(student.photoPath, 60 * 60 * 24);
      student.photoUrl = error ? "" : (data?.signedUrl || "");
    } catch (error) {
      console.warn("Could not refresh student photo URL", student.code, error);
      student.photoUrl = "";
    }
  }));
}
function validateStudentPhoto(file) {
  if (!file) return "Choose a student photo.";
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return "Use a JPG, PNG or WebP photo.";
  if (file.size > 5 * 1024 * 1024) return "Photo must be 5 MB or smaller.";
  return "";
}
async function uploadStudentPhoto(file, code) {
  const problem = validateStudentPhoto(file);
  if (problem) throw new Error(problem);
  if (!navigator.onLine) throw new Error("Connect to the internet to upload student photos.");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${profile.school_id}/${code}/${uid()}.${ext}`;
  const { error } = await sb.storage.from("student-photos").upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data, error: signError } = await sb.storage.from("student-photos").createSignedUrl(path, 60 * 60 * 24);
  if (signError) {
    await sb.storage.from("student-photos").remove([path]);
    throw signError;
  }
  return { path, url: data.signedUrl };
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
  const cg = await sb.from("class_groups").select("id,grade,section").eq("school_id", profile.school_id);
  classGroups = cg.error ? [] : (cg.data || []);
  students = s.data.map((x) => ({
    code: x.student_code,
    name: x.full_name,
    grade: x.grade,
    section: x.section,
    token: x.qr_token,
    photoPath: x.photo_path || "",
    photoUrl: "",
    guardian: contacts.get(x.id)?.guardian_name || "",
    phone: contacts.get(x.id)?.guardian_phone || "",
    cloudId: x.id,
  }));
  await refreshStudentPhotoUrls();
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
  localStorage.setItem("attendx_last_sync_" + profile.school_id, new Date().toISOString());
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
    if (!error) {
      const { error: auditError } = await sb.from("attendance_events").insert({school_id:profile.school_id,student_id:st.cloudId,student_code:st.code,event_type:r.method === "Manual" ? "manual_checkin" : "scan_verified",details:{method:r.method,status:r.status},device_id:deviceId,created_by:user.id});
      if (auditError) console.warn("Attendance saved; activity audit unavailable", auditError.message);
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
  if (canReport()) allow.push("analytics","activity","classes","devices","early");
  for (const key of (role() === "guard" ? ["scanner"] : ["dashboard", "students", "scanner", "records", "reports"]))
    if (hasPermission(key)) allow.push(key);
  if (canManage()) allow.push("staff");
  $("#nav")
    .querySelectorAll("button")
    .forEach((b) => {
      b.classList.toggle("hidden", !allow.includes(b.dataset.page));
      const label = b.querySelector("span");
      if (label && b.dataset.page === "scanner") label.textContent = tr("scanner");
      if (label && b.dataset.page === "settings") label.textContent = tr("settings");
      b.onclick = () => go(b.dataset.page);
    });
}
function go(p) {
  if (p === "staff" && !canManage()) {
    toast("Only administrators can manage staff.");
    return;
  }
  if (["analytics","activity","classes","devices","early"].includes(p) && !canReport()) {
    toast("This page is available to administrators and directors.");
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
      scanner: tr("scanner"),
      records: "Attendance records",
      reports: "Absence reports",
      analytics: "Attendance analytics", activity: "Attendance activity log", classes: "Class management", devices: "Guard devices", early: "Early departures",
      settings: tr("settings"),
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
function formatLastSync() {
  const value = profile ? localStorage.getItem("attendx_last_sync_" + profile.school_id) : null;
  if (!value) return "Not synced on this device yet";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : ethiopianDate(date, true);
}
async function refreshSystemHealth() {
  const internet = $("#healthInternet"), cloud = $("#healthCloud"), pending = $("#healthPending"), last = $("#healthLastSync");
  if (!internet || !cloud || !pending || !last) return;
  const online = navigator.onLine;
  internet.textContent = online ? "Online" : "Offline";
  internet.className = "status " + (online ? "present" : "absent");
  pending.textContent = String(records.filter((x) => !x.synced).length);
  last.textContent = formatLastSync();
  if (!online || !sb || !profile) {
    cloud.textContent = online ? "Not checked" : "Unavailable offline";
    cloud.className = "status absent";
    return;
  }
  cloud.textContent = "Checking…";
  cloud.className = "status";
  try {
    const { error } = await sb.from("students").select("id", { count: "exact", head: true }).eq("school_id", profile.school_id);
    if (error) throw error;
    cloud.textContent = "Connected";
    cloud.className = "status present";
  } catch (error) {
    cloud.textContent = "Connection failed";
    cloud.className = "status absent";
    console.warn("AttendX health check failed:", error.message || error);
  }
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
      "Attendance overview · " + ethiopianDate(today()),
    ) +
    `<div class="stats"><div class="stat"><small>Registered students</small><strong>${students.length}</strong><em>Active students</em></div><div class="stat"><small>Present today</small><strong>${present}</strong><em>Recorded check-ins</em></div><div class="stat"><small>Late today</small><strong>${late}</strong><em>Late arrivals</em></div><div class="stat"><small>Not yet recorded</small><strong>${Math.max(0, students.length - present - late)}</strong><em>Provisional absence count</em></div></div><div class="notice">Absence counts are provisional until every attendance device has synced and the school has confirmed the day's register. Do not contact families based only on an unsynchronized device.</div><div class="grid2" style="margin-top:16px"><div class="panel"><h3>Quick actions</h3><div class="actions"><button class="btn primary" onclick="go('scanner')">Open scanner</button>${canManage() ? '<button class="btn outline" onclick="addStudent()">Add student</button>' : ""}<button class="btn outline" onclick="go('records')">View records</button>${canReport() ? '<button class="btn outline" onclick="go(&quot;analytics&quot;)">Analytics</button>' : ""}</div></div><div class="panel system-health-panel"><div class="table-head"><h3>System health</h3><button class="btn outline" type="button" onclick="refreshSystemHealth()">Check again</button></div><div class="health-list"><div><span>Internet</span><strong id="healthInternet" class="status ${navigator.onLine ? "present" : "absent"}">${navigator.onLine ? "Online" : "Offline"}</strong></div><div><span>Cloud connection</span><strong id="healthCloud" class="status">Checking…</strong></div><div><span>Pending uploads</span><strong id="healthPending">${records.filter((x) => !x.synced).length}</strong></div><div><span>Last successful sync</span><strong id="healthLastSync">${formatLastSync()}</strong></div></div><button class="btn primary" type="button" onclick="syncAll()">Sync now</button></div></div>`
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
    `<div class="table-panel"><div class="table-head"><h3>${students.length} students</h3><input id="studentSearch" placeholder="Search name, ID or class"></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Grade</th><th>Section</th><th>QR</th>${canManage() ? "<th>Actions</th>" : ""}</tr></thead><tbody id="studentRows">${studentRows(students)}</tbody></table></div></div>`
  );
}
function studentRows(list) {
  return (
    list
      .map(
        (s) =>
          `<tr><td><div class="student-list-identity">${s.photoUrl ? `<img class="student-list-photo" src="${esc(s.photoUrl)}" alt="Photo of ${esc(s.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'student-list-photo-fallback',textContent:'${esc(initials(s.name))}',ariaLabel:'No photo available'}))">` : `<span class="student-list-photo-fallback" aria-label="No photo available">${esc(initials(s.name))}</span>`}<div class="student-list-details"><button class="student-name-link" onclick="openStudentProfile('${esc(s.code)}')">${esc(s.name)}</button><small>${esc(s.code)}</small></div></div></td><td>${esc(s.grade)}</td><td>${esc(s.section)}</td><td><div class="actions"><button class="btn outline" onclick="showQR('${esc(s.code)}')">View QR</button>${canManage() ? `<button class="btn outline" onclick="updateStudentPhoto('${esc(s.code)}')">${s.photoPath ? "Update photo" : "Add photo"}</button>` : ""}</div></td>${canManage() ? `<td><button class="btn danger" onclick="removeStudent('${esc(s.code)}')">Remove</button></td>` : ""}</tr>`,
      )
      .join("") ||
    `<tr><td colspan="${canManage() ? 5 : 4}" class="empty">No students found.</td></tr>`
  );
}
async function removeStudent(code) {
  if (!canManage()) return;
  const student = students.find((x) => x.code === code);
  if (!student) return;
  const approved = confirm(`Remove ${student.name} (${student.code}) from this school? Their student profile and guardian link will be deleted. Existing attendance history may remain in reports. This cannot be undone.`);
  if (!approved) return;
  if (!navigator.onLine) {
    toast("Connect to the internet before removing a student.");
    return;
  }
  const { error } = await sb.from("students").delete()
    .eq("school_id", profile.school_id)
    .eq("student_code", code);
  if (error) {
    toast("Could not remove student: " + error.message);
    return;
  }
  if (student.photoPath) {
    const { error: photoError } = await sb.storage.from("student-photos").remove([student.photoPath]);
    if (photoError) console.warn("Student removed, but photo cleanup failed:", photoError.message);
  }
  students = students.filter((x) => x.code !== code);
  await localSave();
  toast("Student removed.");
  render();
}
function scannerPage() {
  if (!hasPermission("scanner"))
    return head(tr("scanner"), "You do not have permission to use the scanner.") + '<div class="notice">Access denied.</div>';
  const guard = role() === "guard";
  return (
    head(guard ? "AttendX · Guard Mode" : tr("scanner"), tr("scanSubtitle")) +
    `<div class="scan-box ${guard ? "guard-scan-box" : ""}"><div class="scanner"><div id="reader"></div><div id="scanHint" class="scanner-note">${tr("camera")}</div></div><div class="panel guard-control-panel"><h3>${tr("scanTitle")}</h3><p class="muted">${tr("pending")}</p><button class="btn primary wide guard-primary-btn" id="startScan">▣ ${tr("start")}</button><button class="btn outline wide guard-secondary-btn" style="margin-top:9px" onclick="manualCheckin()">⌨ ${tr("manual")}</button><div id="scanFeedback" class="notice guard-feedback" role="status" aria-live="polite" style="margin-top:14px">${tr("ready")}</div><p class="guard-sync-hint">${navigator.onLine ? tr("online") : tr("offline")} · ${records.filter((x) => !x.synced).length} pending</p></div></div>`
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
        return `<tr><td>${esc(r.studentCode)}</td><td>${esc(s?.name || "Unknown student")}</td><td>${esc(ethiopianDate(r.date))}</td><td>${esc(r.time)}</td><td><span class="status ${r.status.toLowerCase()}">${r.status}</span></td><td>${r.synced ? "Cloud" : "Pending"}</td></tr>`;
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
      "Provisional report for " + ethiopianDate(today()),
      '<button class="btn outline" onclick="exportCSV(true)">Export absence CSV</button><button class="btn outline" onclick="printSchoolReport()">Print / Save PDF</button>' +
        (canReport()
          ? '<button class="btn outline" onclick="closeDay()">Confirm & close day</button><button class="btn primary" onclick="sendAbsenceEmail()">Email director</button>'
          : ""),
    ) +
    `<div class="notice">This is not a finalized absence list. Confirm all gate devices have synchronized before using it to contact parents.</div><div id="deviceAudit" class="panel" style="margin-top:14px"><p class="muted">Loading registered device sync status…</p></div><div class="stats" style="margin-top:16px"><div class="stat"><small>Present</small><strong>${present.size}</strong></div><div class="stat"><small>Not recorded</small><strong>${absent.length}</strong></div><div class="stat"><small>Pending uploads</small><strong>${records.filter((x) => !x.synced).length}</strong></div><div class="stat"><small>School date</small><strong style="font-size:19px">${ethiopianDate(today())}</strong></div></div><div class="table-panel"><div class="table-head"><h3>Students not yet recorded present</h3></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Grade</th><th>Section</th><th>Guardian</th><th>Phone</th></tr></thead><tbody>${absent.map((s) => `<tr><td>${esc(s.name)}<br><small>${esc(s.code)}</small></td><td>${esc(s.grade)}</td><td>${esc(s.section)}</td><td>${esc(s.guardian || "—")}</td><td>${esc(s.phone || "—")}</td></tr>`).join("") || '<tr><td colspan="5" class="empty">All students have a check-in record.</td></tr>'}</tbody></table></div></div><div class="panel" style="margin-top:16px"><div class="table-head"><h3>Absence follow-up</h3><span class="muted">Track family contact and explanations</span></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Follow-up status</th><th>Notes</th><th>Action</th></tr></thead><tbody id="followupRows"><tr><td colspan="4">Loading follow-up records…</td></tr></tbody></table></div></div>`
  );
}
function analyticsPage() {
  if (!canReport()) return head("Analytics", "Access denied.");
  const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0,10);
  const recent = records.filter(r => r.date >= since);
  const present = recent.length;
  const late = recent.filter(r => r.status === "Late").length;
  const byClass = new Map();
  students.forEach(st => { const k = `${st.grade || "—"} · ${st.section || "—"}`; byClass.set(k, (byClass.get(k)||0) + 1); });
  const classRows = [...byClass.entries()].map(([k,total]) => {
    const codes = new Set(students.filter(st => `${st.grade || "—"} · ${st.section || "—"}`===k).map(st=>st.code));
    const attended = new Set(recent.filter(r=>codes.has(r.studentCode)).map(r=>r.studentCode)).size;
    const pct = total ? Math.round(attended/total*100) : 0;
    return `<div class="analytics-row"><div><b>${esc(k)}</b><small>${attended} students with at least one check-in · ${total} enrolled</small></div><div class="analytics-bar"><span style="width:${pct}%"></span></div><strong>${pct}%</strong></div>`;
  }).join("");
  const days = [...new Set(recent.map(r=>r.date))].sort().slice(-14);
  const daily = days.map(d=>{const n=new Set(recent.filter(r=>r.date===d).map(r=>r.studentCode)).size;return `<div class="daily-bar"><span style="height:${Math.max(4,Math.round(n/Math.max(1,students.length)*100))}%"></span><small>${esc(ethiopianDate(d).replace(/, \d+$/, ""))}</small><b>${n}</b></div>`}).join("");
  return head("Attendance analytics", `Last 30 days · ${ethiopianDate(since)} to ${ethiopianDate(today())}`, '<button class="btn outline" onclick="printSchoolReport()">Print / Save PDF</button>') +
    `<div class="stats"><div class="stat"><small>Check-in records</small><strong>${present}</strong><em>Last 30 days</em></div><div class="stat"><small>Late arrivals</small><strong>${late}</strong><em>Recorded as late</em></div><div class="stat"><small>Active students</small><strong>${students.length}</strong><em>Current directory</em></div><div class="stat"><small>Attendance days</small><strong>${days.length}</strong><em>Days with records</em></div></div><div class="grid2" style="margin-top:16px"><div class="panel"><h3>Daily check-ins</h3><div class="daily-chart">${daily || '<p class="muted">No attendance data in this period.</p>'}</div></div><div class="panel"><h3>Class attendance coverage</h3>${classRows || '<p class="muted">No classes available.</p>'}</div></div><div class="notice" style="margin-top:14px">These are check-in coverage statistics based on records currently synchronized to this device. They are not a final attendance percentage if guard devices still have offline records.</div>`;
}
function activityPage() {
  return head("Attendance activity log", "Review recorded verification and attendance actions.", '<button class="btn outline" onclick="loadActivityLog()">Refresh</button>') +
    `<div class="table-panel"><div class="table-head"><h3>Recent activity</h3><span class="muted">Newest first</span></div><div class="table-wrap"><table><thead><tr><th>Time</th><th>Student</th><th>Event</th><th>Staff / device</th><th>Details</th></tr></thead><tbody id="activityRows"><tr><td colspan="5">Loading activity…</td></tr></tbody></table></div></div>`;
}
function classesPage() {
  const groupMap = new Map();
  [...classGroups, ...students.map(s=>({grade:s.grade,section:s.section}))].forEach(g=>groupMap.set(`${g.grade}|||${g.section}`,{grade:g.grade,section:g.section}));
  const groups = [...groupMap.values()].sort((a,b)=>(a.grade+a.section).localeCompare(b.grade+b.section));
  return head("Class management", "Organize grades and sections and review their student counts.", canManage() ? '<button class="btn primary" onclick="addClassGroup()">＋ Add class / section</button>' : "") +
    `<div class="table-panel"><div class="table-head"><h3>${groups.length} classes</h3></div><div class="table-wrap"><table><thead><tr><th>Grade</th><th>Section</th><th>Students</th><th>Action</th></tr></thead><tbody>${groups.map(g=>{const n=students.filter(s=>s.grade===g.grade&&s.section===g.section).length;return `<tr><td>${esc(g.grade)}</td><td>${esc(g.section)}</td><td>${n}</td><td><button class="btn outline" onclick="filterStudentsByClass('${esc(g.grade)}','${esc(g.section)}')">View students</button></td></tr>`}).join("") || '<tr><td colspan="4">No classes yet.</td></tr>'}</tbody></table></div></div><div class="notice" style="margin-top:14px">Class groups are derived from the grade and section assigned to students. Adding a class makes it available as a school grouping; it does not automatically move students.</div>`;
}
function devicesPage() {
  return head("Guard device monitoring", "Check the latest synchronization status for registered gate devices.", '<button class="btn outline" onclick="loadDeviceMonitor()">Refresh</button>') +
    `<div class="panel"><p class="muted">A device may be offline even if its last sync was recent. Contact the guard to confirm any device that has not synchronized today.</p><div id="deviceMonitor">Loading devices…</div></div>`;
}
function earlyDeparturesPage() {
  return head("Early departures", "Record students leaving before the normal dismissal time.", '<button class="btn primary" onclick="addEarlyDeparture()">＋ Record departure</button>') +
    `<div class="table-panel"><div class="table-head"><h3>Today's early departures</h3></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Time</th><th>Reason</th><th>Collected by</th><th>Authorized by</th></tr></thead><tbody id="earlyRows"><tr><td colspan="5">Loading departures…</td></tr></tbody></table></div></div>`;
}
async function openStudentProfile(code) {
  const st=students.find(x=>x.code===code); if(!st)return;
  const history=records.filter(r=>r.studentCode===code).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const photo=st.photoUrl?`<img class="profile-photo" src="${esc(st.photoUrl)}" alt="Student photo">`:`<div class="profile-photo profile-photo-fallback">${esc(initials(st.name))}</div>`;
  modal("Student profile",`<div class="student-profile">${photo}<div><h2>${esc(st.name)}</h2><p>${esc(st.code)} · Grade ${esc(st.grade)} · Section ${esc(st.section)}</p><p><b>Guardian:</b> ${esc(st.guardian||"Not recorded")}</p><p><b>Phone:</b> ${esc(st.phone||"Not recorded")}</p><p><b>Attendance records:</b> ${history.length}</p><p><b>Present:</b> ${history.filter(x=>x.status==="Present").length} · <b>Late:</b> ${history.filter(x=>x.status==="Late").length}</p></div></div><h3>Recent attendance</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Time</th><th>Status</th><th>Sync</th></tr></thead><tbody>${history.slice(0,12).map(r=>`<tr><td>${esc(ethiopianDate(r.date))}</td><td>${esc(r.time)}</td><td>${esc(r.status)}</td><td>${r.synced?"Synced":"Pending"}</td></tr>`).join("")||'<tr><td colspan="4">No attendance history.</td></tr>'}</tbody></table></div>`, `<button class="btn primary" onclick="closeModal()">Close</button>`);
}
async function logAttendanceEvent(code,eventType,details={}) {
  if(!navigator.onLine||!sb||!profile)return;
  const st=students.find(x=>x.code===code);
  const {error}=await sb.from("attendance_events").insert({school_id:profile.school_id,student_id:st?.cloudId||null,student_code:code||null,event_type:eventType,details,device_id:deviceId,created_by:user.id});
  if(error) console.warn("Activity event not saved; run advanced-features migration",error.message);
}
async function loadActivityLog(){
  const box=$("#activityRows"); if(!box)return;
  const {data,error}=await sb.from("attendance_events").select("id,student_code,event_type,details,device_id,created_at,created_by").eq("school_id",profile.school_id).order("created_at",{ascending:false}).limit(150);
  if(error){box.innerHTML=`<tr><td colspan="5">${esc(error.message)}. Run the advanced-features migration.</td></tr>`;return;}
  box.innerHTML=(data||[]).map(e=>`<tr><td>${ethiopianDate(e.created_at, true)}</td><td>${esc(students.find(s=>s.code===e.student_code)?.name||e.student_code||"—")}</td><td>${esc(e.event_type.replaceAll("_"," "))}</td><td>${esc(e.device_id||"—")}</td><td>${esc(JSON.stringify(e.details||{}))}</td></tr>`).join("")||'<tr><td colspan="5">No activity has been recorded yet.</td></tr>';
}
async function loadFollowups(){
 const box=$("#followupRows");if(!box)return;
 const absent=students.filter(s=>!records.some(r=>r.studentCode===s.code&&r.date===today()));
 const {data,error}=await sb.from("absence_followups").select("student_id,status,notes").eq("school_id",profile.school_id).eq("attendance_date",today());
 if(error){box.innerHTML=`<tr><td colspan="4">${esc(error.message)}. Run the advanced-features migration.</td></tr>`;return;}
 const saved=new Map((data||[]).map(x=>[x.student_id,x]));
 box.innerHTML=absent.map(st=>{const f=saved.get(st.cloudId)||{};return `<tr><td><button class="student-name-link" onclick="openStudentProfile('${esc(st.code)}')">${esc(st.name)}</button><small>${esc(st.code)}</small></td><td><select id="fu-${esc(st.code)}"><option value="not_contacted" ${(!f.status||f.status==="not_contacted")?"selected":""}>Not contacted</option><option value="family_contacted" ${f.status==="family_contacted"?"selected":""}>Family contacted</option><option value="excused" ${f.status==="excused"?"selected":""}>Excused</option><option value="unresolved" ${f.status==="unresolved"?"selected":""}>Unresolved</option></select></td><td><input id="fn-${esc(st.code)}" value="${esc(f.notes||"")}" placeholder="Optional note"></td><td><button class="btn outline" onclick="saveAbsenceFollowup('${esc(st.code)}')">Save</button></td></tr>`}).join("")||'<tr><td colspan="4">No students currently unrecorded.</td></tr>';
}
async function saveAbsenceFollowup(code){
 const st=students.find(s=>s.code===code);if(!st?.cloudId)return;
 const row={school_id:profile.school_id,student_id:st.cloudId,attendance_date:today(),status:$("#fu-"+CSS.escape(code)).value,notes:$("#fn-"+CSS.escape(code)).value.trim(),updated_by:user.id,updated_at:new Date().toISOString()};
 const {error}=await sb.from("absence_followups").upsert(row,{onConflict:"student_id,attendance_date"});
 if(error){toast(error.message);return;} await logAttendanceEvent(code,"absence_followup",{status:row.status});toast("Absence follow-up saved.");
}
async function loadDeviceMonitor(){
 const box=$("#deviceMonitor");if(!box)return;
 const {data,error}=await sb.from("devices").select("id,label,last_seen_at,last_sync_at,user_id").eq("school_id",profile.school_id).order("last_seen_at",{ascending:false});
 if(error){box.textContent=error.message;return;}
 box.innerHTML=`<div class="table-wrap"><table><thead><tr><th>Device</th><th>Last seen</th><th>Last sync</th><th>Pending on this device</th><th>Status</th></tr></thead><tbody>${(data||[]).map(d=>{const sync=d.last_sync_at?new Date(d.last_sync_at):null;const recent=sync&&((Date.now()-sync.getTime())<24*3600000);return `<tr><td>${esc(d.label||d.id.slice(0,12))}</td><td>${d.last_seen_at?ethiopianDate(d.last_seen_at, true):"Never"}</td><td>${sync?ethiopianDate(sync, true):"Never"}</td><td>${d.id===deviceId?records.filter(r=>!r.synced).length:"Not reported"}</td><td><span class="status ${recent?"present":"absent"}">${recent?"Recently synced":"Needs checking"}</span></td></tr>`}).join("")||'<tr><td colspan="5">No guard devices registered.</td></tr>'}</tbody></table></div>`;
}
async function addClassGroup(){
 if(!canManage())return;
 modal("Add class / section",`<label>Grade<input id="classGrade" placeholder="Grade 9" required></label><label>Section<input id="classSection" placeholder="A" required></label>`,`<button class="btn outline" onclick="closeModal()">Cancel</button><button class="btn primary" id="saveClassGroup">Save class</button>`);
 $("#saveClassGroup").onclick=async()=>{const grade=$("#classGrade").value.trim(),section=$("#classSection").value.trim();if(!grade||!section)return toast("Enter both grade and section.");const {data,error}=await sb.from("class_groups").upsert({school_id:profile.school_id,grade,section},{onConflict:"school_id,grade,section"}).select("id,grade,section").single();if(error)return toast(error.message);classGroups.push(data);closeModal();render();toast("Class group saved.");};
}
function filterStudentsByClass(grade,section){go("students");setTimeout(()=>{const input=$("#studentSearch");if(input){input.value=grade+" "+section;input.dispatchEvent(new Event("input"));}},0);}
async function addEarlyDeparture(){
 if(!canReport())return;
 modal("Record early departure",`<label>Student<select id="earlyStudent">${students.map(s=>`<option value="${esc(s.code)}">${esc(s.name)} · ${esc(s.code)}</option>`).join("")}</select></label><label>Reason<input id="earlyReason" required placeholder="Appointment, illness…"></label><label>Collected by<input id="earlyCollector" required placeholder="Name of parent / authorized person"></label><label>Authorized by<input id="earlyAuthorizer" required placeholder="Staff member name"></label><label>Notes<textarea id="earlyNotes" rows="2"></textarea></label>`,`<button class="btn outline" onclick="closeModal()">Cancel</button><button class="btn primary" id="saveEarlyDeparture">Save departure</button>`);
 $("#saveEarlyDeparture").onclick=async()=>{const code=$("#earlyStudent").value,st=students.find(s=>s.code===code),reason=$("#earlyReason").value.trim(),collected=$("#earlyCollector").value.trim(),authorized=$("#earlyAuthorizer").value.trim();if(!st?.cloudId||!reason||!collected||!authorized)return toast("Complete all required fields.");const {error}=await sb.from("early_departures").insert({school_id:profile.school_id,student_id:st.cloudId,departure_date:today(),departure_time:timeNow(),reason,collected_by:collected,authorized_by:authorized,notes:$("#earlyNotes").value.trim(),created_by:user.id});if(error)return toast(error.message);await logAttendanceEvent(code,"early_departure",{reason,collected_by:collected,authorized_by:authorized});closeModal();loadEarlyDepartures();toast("Early departure recorded.");};
}
async function loadEarlyDepartures(){
 const box=$("#earlyRows");if(!box)return;const {data,error}=await sb.from("early_departures").select("id,student_id,departure_time,reason,collected_by,authorized_by,students(full_name,student_code)").eq("school_id",profile.school_id).eq("departure_date",today()).order("departure_time",{ascending:false});if(error){box.innerHTML=`<tr><td colspan="5">${esc(error.message)}. Run the advanced-features migration.</td></tr>`;return;}box.innerHTML=(data||[]).map(x=>`<tr><td>${esc(x.students?.full_name||"Student")}<small>${esc(x.students?.student_code||"")}</small></td><td>${esc(String(x.departure_time||"").slice(0,5))}</td><td>${esc(x.reason)}</td><td>${esc(x.collected_by)}</td><td>${esc(x.authorized_by)}</td></tr>`).join("")||'<tr><td colspan="5">No early departures recorded today.</td></tr>';
}
function printSchoolReport(){
 const rows=students.map(st=>{const rr=records.filter(r=>r.studentCode===st.code&&r.date>=new Date(Date.now()-29*86400000).toISOString().slice(0,10));return `<tr><td>${esc(st.code)}</td><td>${esc(st.name)}</td><td>${esc(st.grade)}</td><td>${esc(st.section)}</td><td>${rr.length}</td><td>${rr.filter(r=>r.status==="Late").length}</td></tr>`}).join("");
 const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print the report.");return;}w.document.write(`<!doctype html><html><head><title>AttendX attendance report</title><style>body{font:14px Arial;padding:28px;color:#18231f}h1{margin-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:20px}td,th{border:1px solid #bbb;padding:8px;text-align:left}small{color:#555}</style></head><body><h1>${esc(profile.schools?.name||"AttendX")}</h1><p>Attendance summary · Last 30 days · Generated ${ethiopianDate(new Date(), true)}</p><table><thead><tr><th>ID</th><th>Student</th><th>Grade</th><th>Section</th><th>Check-ins</th><th>Late</th></tr></thead><tbody>${rows}</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();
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
        return `<tr><td><b>${esc(x.full_name)}</b></td><td>${esc(x.email || "Not recorded")}</td><td>${esc(x.role)}</td><td><span class="status ${status === "active" ? "present" : "absent"}">${status === "active" ? "Active" : "Inactive"}</span></td><td>${esc(perm)}</td><td><div class="actions"><button class="btn outline" onclick="editStaffPermissions('${x.id}')">Permissions</button>${x.role !== "admin" ? `<button class="btn ${status === "active" ? "danger" : "primary"}" onclick="toggleStaffStatus('${x.id}','${status}')">${status === "active" ? "Remove access" : "Reactivate"}</button>` : ""}</div></td></tr>`;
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
        ? "Remove this staff member's access to AttendX? Their account will be deactivated and attendance records will remain. You can reactivate them later."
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
    deactivate ? "Staff access removed. The account is deactivated; records are preserved." : "Staff account reactivated.",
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
    accent = localStorage.getItem("attendx_accent") || "emerald",
    language = currentLanguage(),
    large = localStorage.getItem("attendx_large_text") === "1",
    contrast = localStorage.getItem("attendx_high_contrast") === "1",
    voice = localStorage.getItem("attendx_voice") === "1";
  return (
    head(tr("settings"), "Personalize AttendX for this device.") +
    `<div class="panel appearance-panel"><div class="appearance-heading"><div><h3>${tr("language")}</h3><p class="muted">Choose the language used by the guard scanner and its feedback.</p></div><span class="appearance-preview" aria-hidden="true">文</span></div><div class="setting-group"><label for="attendxLanguage">${tr("language")}</label><select id="attendxLanguage"><option value="am" ${language==="am"?"selected":""}>🇪🇹 አማርኛ — Amharic</option><option value="om" ${language==="om"?"selected":""}>🇪🇹 Afaan Oromoo — Oromo</option><option value="en" ${language==="en"?"selected":""}>🇬🇧 English</option><option value="ti" ${language==="ti"?"selected":""}>🇪🇹 ትግርኛ — Tigrinya</option></select></div></div>
    <div class="panel" style="margin-top:16px"><div class="appearance-heading"><div><h3>${tr("accessibility")}</h3><p class="muted">Make AttendX easier to use at the school gate.</p></div><span class="appearance-preview" aria-hidden="true">Aa</span></div>
    <div class="setting-group"><label class="access-setting"><span><b>${tr("largeText")}</b><small class="muted">Increase text and control size.</small></span><input type="checkbox" id="largeTextToggle" ${large?"checked":""}></label>
    <label class="access-setting"><span><b>${tr("contrast")}</b><small class="muted">Use stronger contrast for visibility.</small></span><input type="checkbox" id="contrastToggle" ${contrast?"checked":""}></label>
    <label class="access-setting"><span><b>${tr("voice")}</b><small class="muted">Speak scan results when supported by this device.</small></span><input type="checkbox" id="voiceToggle" ${voice?"checked":""}></label></div></div>
    <div class="panel appearance-panel" style="margin-top:16px"><div class="appearance-heading"><div><h3>${tr("appearance")}</h3><p class="muted">Choose a look that feels right. Your choice is saved on this device.</p></div><span class="appearance-preview" aria-hidden="true">Aa</span></div><div class="setting-group"><b>${tr("display")}</b><div class="choice-row"><button class="choice-btn ${theme === "light" ? "selected" : ""}" data-theme-choice="light"><span class="theme-swatch light-swatch"></span><span>${tr("light")}</span>${theme === "light" ? '<span class="choice-check">✓</span>' : ""}</button><button class="choice-btn ${theme === "dark" ? "selected" : ""}" data-theme-choice="dark"><span class="theme-swatch dark-swatch"></span><span>${tr("dark")}</span>${theme === "dark" ? '<span class="choice-check">✓</span>' : ""}</button></div></div><div class="setting-group"><b>${tr("accent")}</b><p class="muted">Used for buttons, active navigation and highlights.</p><div class="accent-row"><button class="accent-choice emerald ${accent === "emerald" ? "selected" : ""}" data-accent-choice="emerald" aria-label="Emerald accent" title="Emerald"></button><button class="accent-choice blue ${accent === "blue" ? "selected" : ""}" data-accent-choice="blue" aria-label="Blue accent" title="Blue"></button><button class="accent-choice violet ${accent === "violet" ? "selected" : ""}" data-accent-choice="violet" aria-label="Violet accent" title="Violet"></button></div><div class="accent-labels"><span>Emerald</span><span>Blue</span><span>Violet</span></div></div></div>
    <div class="grid2 settings-info"><div class="panel"><h3>${tr("account")}</h3><p>${esc(profile.full_name)}</p><p class="muted">${esc(user.email)}</p><p class="muted">Role: ${esc(role())}</p></div><div class="panel"><h3>${tr("device")}</h3><p class="muted">Device ID</p><code>${esc(deviceId)}</code><p class="muted">Pending attendance uploads: ${records.filter((x) => !x.synced).length}</p><button class="btn outline" onclick="syncAll()">${tr("sync")}</button></div></div><div class="notice" style="margin-top:16px">QR codes are identifiers, not proof of identity; guards must visually confirm the student.</div>`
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
    analytics: analyticsPage, activity: activityPage, classes: classesPage, devices: devicesPage, early: earlyDeparturesPage,
    settings: settingsPage,
    staff: staffPage,
  }[page]();
  if (page === "settings") {
    $("#attendxLanguage").onchange = (e) => saveLanguage(e.target.value);
    $("#largeTextToggle").onchange = (e) => { localStorage.setItem("attendx_large_text", e.target.checked ? "1" : "0"); applyAccessibility(); };
    $("#contrastToggle").onchange = (e) => { localStorage.setItem("attendx_high_contrast", e.target.checked ? "1" : "0"); applyAccessibility(); };
    $("#voiceToggle").onchange = (e) => localStorage.setItem("attendx_voice", e.target.checked ? "1" : "0");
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
  if (page === "dashboard") refreshSystemHealth();
  if (page === "reports") { loadDeviceAudit(); loadFollowups(); }
  if (page === "activity") loadActivityLog();
  if (page === "devices") loadDeviceMonitor();
  if (page === "early") loadEarlyDepartures();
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
          return `<tr><td>${esc(d.label || d.id.slice(0, 12))}</td><td>${esc(d.last_seen_at ? ethiopianDate(d.last_seen_at, true) : "—")}</td><td>${esc(d.last_sync_at ? ethiopianDate(d.last_sync_at, true) : "Never")}</td><td><span class="status ${ok ? "" : "absent"}">${ok ? "Synced today" : "Check device"}</span></td></tr>`;
        })
        .join("") ||
    '<tr><td colspan="4">No devices have synced yet.</td></tr>' +
      "</tbody></table></div>";
}
async function addStudent() {
  if (!canManage()) return;
  modal(
    "Add student",
    `<div class="field-row"><label>Student ID<input id="fCode" placeholder="STU-0001"></label><label>Full name<input id="fName"></label><label>Grade<input id="fGrade" list="attendxGrades" placeholder="Grade 9"><datalist id="attendxGrades">${[...new Set(classGroups.map(g=>g.grade))].map(g=>`<option value="${esc(g)}"></option>`).join("")}</datalist></label><label>Section<input id="fSection" list="attendxSections" placeholder="A"><datalist id="attendxSections">${[...new Set(classGroups.map(g=>g.section))].map(g=>`<option value="${esc(g)}"></option>`).join("")}</datalist></label><label>Guardian name<input id="fGuardian"></label><label>Guardian phone<input id="fPhone"></label><label>Student photo (JPG, PNG or WebP; max 5 MB)<input id="fPhoto" type="file" accept="image/jpeg,image/png,image/webp" required></label><small class="muted">Use a clear, recent school-approved photo. Only authorized school staff should access it.</small></div>`,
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
      let uploadedPhoto;
      try {
        uploadedPhoto = await uploadStudentPhoto($("#fPhoto").files[0], code);
      } catch (photoError) {
        toast(photoError.message || "Student photo upload failed.");
        return;
      }
      let { data, error } = await sb
        .from("students")
        .insert({
          school_id: profile.school_id,
          student_code: code,
          full_name: name,
          grade: s.grade,
          section: s.section,
          qr_token: s.token,
          photo_path: uploadedPhoto.path,
          created_by: user.id,
        })
        .select()
        .single();
      if (error) {
        await sb.storage.from("student-photos").remove([uploadedPhoto.path]);
        toast(error.message);
        return;
      }
      s.cloudId = data.id;
      const { data: classData, error: classError } = await sb.from("class_groups").upsert({school_id:profile.school_id,grade:s.grade,section:s.section},{onConflict:"school_id,grade,section"}).select("id,grade,section").maybeSingle();
      if (!classError && classData && !classGroups.some(g=>g.grade===classData.grade&&g.section===classData.section)) classGroups.push(classData);
      s.photoPath = uploadedPhoto.path;
      s.photoUrl = uploadedPhoto.url;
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
async function updateStudentPhoto(code) {
  if (!canManage()) return;
  const student = students.find((x) => x.code === code);
  if (!student) return;
  modal(
    "Student photo",
    `<p>Upload a clear, recent photo for <b>${esc(student.name)}</b> (${esc(student.code)}). Guards will see this photo after scanning the student's paper QR card.</p><label>Choose photo<input id="studentPhotoFile" type="file" accept="image/jpeg,image/png,image/webp"></label><small class="muted">JPG, PNG or WebP · maximum 5 MB</small>`,
    `<button class="btn outline" onclick="closeModal()">Cancel</button><button class="btn primary" id="saveStudentPhoto">Save photo</button>`,
  );
  $("#saveStudentPhoto").onclick = async () => {
    const file = $("#studentPhotoFile").files[0];
    try {
      const uploaded = await uploadStudentPhoto(file, code);
      const { error } = await sb.from("students").update({ photo_path: uploaded.path }).eq("id", student.cloudId).eq("school_id", profile.school_id);
      if (error) {
        await sb.storage.from("student-photos").remove([uploaded.path]);
        throw error;
      }
      if (student.photoPath) await sb.storage.from("student-photos").remove([student.photoPath]);
      student.photoPath = uploaded.path;
      student.photoUrl = uploaded.url;
      await localSave();
      closeModal();
      render();
      toast("Student photo updated.");
    } catch (error) {
      toast(error.message || "Could not update student photo.");
    }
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
    tr("manual"),
    `<label>${tr("studentId")}<input id="manualCode" placeholder="STU-0001"></label>`,
    `<button class="btn outline" onclick="closeModal()">${tr("cancel")}</button><button class="btn primary" id="manualSave">${tr("record")}</button>`,
  );
  $("#manualSave").onclick = () => {
    let code = $("#manualCode").value.trim().toUpperCase();
    closeModal();
    showStudentVerification(code, "Manual");
  };
}
let verificationOpen = false;
function resumeScanner() {
  if (qrScanner && typeof qrScanner.resume === "function") {
    try { qrScanner.resume(); } catch (_) {}
  }
}
function cancelStudentVerification() {
  verificationOpen = false;
  closeModal();
  resumeScanner();
}
function showStudentVerification(code, method = "QR") {
  if (verificationOpen) return;
  const student = students.find((x) => x.code === code);
  const feedback = $("#scanFeedback");
  if (!student) {
    if (feedback) feedback.textContent = tr("notFound");
    speakGuard("notFound");
    return;
  }
  if (records.some((r) => r.studentCode === code && r.date === today())) {
    logAttendanceEvent(code, "duplicate_scan", { method }).catch(console.warn);
    if (feedback) feedback.textContent = `${student.name} · ${tr("duplicate")}`;
    speakGuard("duplicate", student.name);
    modal(tr("alreadyChecked"), `<div class="student-verify"><p class="verify-warning">${tr("alreadyChecked")}.</p><div class="verify-identity"><img src="${esc(student.photoUrl || "")}" alt="Student photo" onerror="this.classList.add('photo-missing');this.removeAttribute('src')"><div><b>${esc(student.name)}</b><span>${esc(student.code)} · ${esc(student.grade)} ${esc(student.section)}</span></div></div></div>`, `<button class="btn primary" onclick="cancelStudentVerification()">${tr("close")}</button>`);
    verificationOpen = true;
    if (qrScanner && typeof qrScanner.pause === "function") { try { qrScanner.pause(true); } catch (_) {} }
    $("#modalClose").onclick = cancelStudentVerification;
    return;
  }
  if (!student.photoUrl) {
    if (feedback) feedback.textContent = tr("photoRequired");
    modal(tr("photoRequired"), `<div class="student-verify"><div class="verify-warning">${tr("photoMissingHelp")}</div><div class="verify-identity"><div class="verify-placeholder">?</div><div><b>${esc(student.name)}</b><span>${esc(student.code)} · ${esc(student.grade)} ${esc(student.section)}</span></div></div></div>`, `<button class="btn primary" onclick="cancelStudentVerification()">${tr("close")}</button>`);
    verificationOpen = true;
    if (qrScanner && typeof qrScanner.pause === "function") { try { qrScanner.pause(true); } catch (_) {} }
    $("#modalClose").onclick = cancelStudentVerification;
    return;
  }
  verificationOpen = true;
  if (qrScanner && typeof qrScanner.pause === "function") { try { qrScanner.pause(true); } catch (_) {} }
  modal(
    tr("verifyTitle"),
    `<div class="student-verify"><div class="verify-instruction">${tr("verifyInstruction")}</div><img class="verify-photo" src="${esc(student.photoUrl)}" alt="Photo of ${esc(student.name)}"><div class="verify-identity"><div><b>${esc(student.name)}</b><span>${esc(student.code)} · ${esc(student.grade)} ${esc(student.section)}</span></div></div><div class="verify-warning">${tr("verifyWarning")}</div></div>`,
    `<button class="btn outline" onclick="cancelStudentVerification()">${tr("notSame")}</button><button class="btn primary" id="confirmStudentPresent">${tr("confirmPresent")}</button>`,
  );
  const verificationImage = $(".verify-photo");
  verificationImage.onerror = () => {
    verificationImage.classList.add("photo-missing");
    $("#confirmStudentPresent").disabled = true;
    const warning = $(".verify-warning");
    if (warning) warning.textContent = tr("photoMissingHelp");
  };
  $("#modalClose").onclick = cancelStudentVerification;
  const rejectButton = $("#modalFoot").querySelector(".btn.outline");
  if (rejectButton) rejectButton.addEventListener("click", () => logAttendanceEvent(code, "scan_rejected", { method, reason: "Guard did not confirm identity" }).catch(console.warn));
  $("#confirmStudentPresent").onclick = async () => {
    verificationOpen = false;
    closeModal();
    resumeScanner();
    await checkin(student.code, method);
  };
}
async function checkin(code, method = "QR") {
  let s = students.find((x) => x.code === code);
  const feedback = $("#scanFeedback");
  if (!s) {
    if (feedback) feedback.textContent = tr("notFound");
    speakGuard("notFound");
    return;
  }
  if (records.some((r) => r.studentCode === code && r.date === today())) {
    logAttendanceEvent(code, "duplicate_scan", { method }).catch(console.warn);
    if (feedback) feedback.textContent = `${s.name} · ${tr("duplicate")}`;
    speakGuard("duplicate", s.name);
    return;
  }
  let r = {
    id: uid(), studentCode: code, date: today(), time: timeNow(),
    status: "Present", method, device: deviceId, synced: false,
  };
  records.push(r);
  await localSave();
  if (feedback) feedback.textContent = `✓ ${s.name} · ${tr("success")}`;
  speakGuard("success", s.name);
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
              showStudentVerification(s.code, "QR");
            } else
              $("#scanFeedback").textContent = tr("invalid");
          } else
            $("#scanFeedback").textContent = tr("wrongQr");
        } catch {
          $("#scanFeedback").textContent = tr("invalid");
        }
      },
    );
    $("#scanHint").textContent = tr("camera");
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
        ethiopianDate(r.date),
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
const loginLanguage = $("#loginLanguage");
if (loginLanguage) {
  loginLanguage.value = currentLanguage();
  loginLanguage.onchange = (e) => {
    localStorage.setItem("attendx_language", e.target.value);
    document.documentElement.lang = e.target.value === "am" ? "am" : e.target.value === "om" ? "om" : e.target.value === "ti" ? "ti" : "en";
  };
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



  