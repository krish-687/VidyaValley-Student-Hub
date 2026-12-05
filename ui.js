/* ---------- Shared helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ic = n => `<svg class="i" viewBox="0 0 24 24"><use href="#i-${n}"/></svg>`;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

function toast(msg, isErr) {
  const t = document.createElement("div");
  t.className = "toast" + (isErr ? " err" : "");
  t.textContent = msg;
  $("toasts").appendChild(t);
  setTimeout(() => { t.style.transition = "opacity .3s"; t.style.opacity = 0; setTimeout(() => t.remove(), 300); }, 3200);
}

/* Modal open/close with animated exit */
function showModal(id) {
  const m = $(id);
  m.classList.remove("closing");
  m.style.display = "flex";
  document.body.classList.add("lock");
}
function hideModal(id) {
  const m = $(id);
  if (m.style.display !== "flex") return;
  m.classList.add("closing");
  setTimeout(() => {
    m.style.display = "none";
    m.classList.remove("closing");
    if (!document.querySelector('.modal[style*="flex"]')) document.body.classList.remove("lock");
  }, reduce ? 0 : 180);
}
document.querySelectorAll(".modal").forEach(m => m.addEventListener("mousedown", e => { if (e.target === m) hideModal(m.id); }));
document.addEventListener("keydown", e => {
  if (e.key === "Escape") document.querySelectorAll('.modal[style*="flex"]').forEach(m => hideModal(m.id));
});

/* Scroll reveal (Intersection Observer) */
const io = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    io.unobserve(el);
    el.classList.add("in");
    setTimeout(() => el.classList.remove("reveal", "in"), 900 + (parseInt(el.style.getPropertyValue("--i")) || 0) * 55);
  });
}, { threshold: .1, rootMargin: "0px 0px -6% 0px" }) : null;
function reveal(root) {
  (root || document).querySelectorAll(".reveal").forEach(el => io ? io.observe(el) : el.classList.add("in"));
}

/* Animated number counter */
function countTo(el, n) {
  const from = parseInt(el.textContent) || 0;
  if (reduce || from === n) { el.textContent = n; return; }
  const t0 = performance.now(), d = 900;
  (function f(t) {
    const p = Math.min((t - t0) / d, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (n - from) * e);
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}

/* Active section indicator */
if (io) {
  const links = [...document.querySelectorAll(".nav a")];
  const so = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(a => {
      const on = a.getAttribute("href") === "#" + e.target.id;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }), { rootMargin: "-40% 0px -55% 0px" });
  ["home", "students", "chat", "showcase", "gallery"].forEach(id => so.observe($(id)));
}

/* Page loader */
function hideLoader() {
  document.body.classList.add("ready");
  const l = $("loader");
  if (l && !l.classList.contains("off")) { l.classList.add("off"); setTimeout(() => l.remove(), 600); }
}
window.addEventListener("load", () => setTimeout(hideLoader, reduce ? 0 : 450));
setTimeout(hideLoader, 3500);

/* Loading skeletons */
["studentList", "projectsGrid", "galleryGrid"].forEach(id => $(id).innerHTML = '<div class="sk"></div>'.repeat(3));

/* ---------- Theme Preset Switcher with LocalStorage Memory ---------- */
function changeThemePreset(themeName) {
  if (themeName === "emerald") document.body.removeAttribute("data-theme");
  else document.body.setAttribute("data-theme", themeName);
  try { localStorage.setItem("selectedThemePreset", themeName); } catch (e) {}
}
window.addEventListener("DOMContentLoaded", () => {
  let saved = "emerald";
  try { saved = localStorage.getItem("selectedThemePreset") || "emerald"; } catch (e) {}
  $("themePresetSelector").value = saved;
  changeThemePreset(saved);
  $("themePresetSelector").addEventListener("change", e => changeThemePreset(e.target.value));
  try { $("chatSenderName").value = localStorage.getItem("vvChatName") || ""; } catch (e) {}
  reveal();
});

/* ---------- Student directory (UI side) ---------- */
let localStudentsList = [];
let firstRender = true;

function resetModalForm() {
  $("editDocId").value = "";
  $("name").value = "";
  $("studentClass").value = "";
  $("division").selectedIndex = 0;
  $("rollNo").value = "";
  $("batchNo").value = "";
}
function openAddModal() {
  resetModalForm();
  $("modalTitle").innerText = "Add Student Profile";
  showModal("studentModal");
}
function closeModal() { hideModal("studentModal"); }

window.openEditModal = function(id) {
  const student = localStudentsList.find(s => s.id === id);
  if (!student) return;
  $("editDocId").value = student.id;
  $("name").value = student.name || "";
  $("studentClass").value = student.studentClass || "";
  $("division").value = student.division || "";
  $("rollNo").value = student.rollNo || "";
  $("batchNo").value = student.batchNo || "";
  $("modalTitle").innerText = "Edit Student Profile";
  showModal("studentModal");
};

function printProfile(name, sClass, div, roll, batch) {
  $("cardName").innerText = String(name || "").toUpperCase();
  $("cardClassDiv").innerText = `${sClass} - ${div}`;
  $("cardRoll").innerText = roll;
  $("cardBatch").innerText = batch || "N/A";
  $("cardPhoto").src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`;
  showModal("idCardModal");
}
function closeIdCardModal() { hideModal("idCardModal"); }

const initials = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const grad = s => [...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;

function filterAndSortRecords() {
  const q = $("search").value.toLowerCase().trim();
  const cls = $("classFilter").value;
  const div = $("divFilter").value;
  const sort = $("sortControl").value;

  let out = [...localStudentsList];
  if (cls !== "all") out = out.filter(s => s.studentClass === cls);
  if (div !== "all") out = out.filter(s => s.division === div);
  if (q) out = out.filter(s => String(s.name || "").toLowerCase().includes(q));
  if (sort === "nameAsc") out.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  else if (sort === "rollAsc") out.sort((a, b) => parseInt(a.rollNo || 0) - parseInt(b.rollNo || 0));

  $("resultsCounter").innerText = `Showing ${out.length} matching student profile(s)`;
  const list = $("studentList");

  if (!out.length) {
    list.innerHTML = `<div class="empty wide">${localStudentsList.length ? "No students match these filters. Try a different name, class or division." : "No students yet. Select Add student to create the first profile."}</div>`;
    return;
  }

  const anim = firstRender;
  list.innerHTML = out.map((d, i) => {
    const batch = d.batchNo || "N/A";
    return `<article class="stu${anim ? " reveal" : ""}" style="--i:${Math.min(i, 8)}">
      <div class="st-top">
        <span class="av g${grad(d.name)}" aria-hidden="true">${esc(initials(d.name))}</span>
        <div><h3>${esc(d.name)}</h3><span class="pill">${esc(batch)}</span></div>
      </div>
      <dl class="meta">
        <div><dt>Class</dt><dd>${esc(d.studentClass)}</dd></div>
        <div><dt>Division</dt><dd>${esc(d.division)}</dd></div>
        <div><dt>Roll No</dt><dd>${esc(d.rollNo)}</dd></div>
      </dl>
      <div class="acts">
        <button class="btn ghost sm" data-act="edit" data-id="${esc(d.id)}">${ic("edit")}Edit</button>
        <button class="btn sm" data-act="id" data-id="${esc(d.id)}">${ic("id")}ID card</button>
      </div>
    </article>`;
  }).join("");

  if (anim) { firstRender = false; reveal(list); }
}

$("studentList").addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const id = b.dataset.id;
  if (b.dataset.act === "edit") openEditModal(id);
  else {
    const s = localStudentsList.find(x => x.id === id);
    if (s) printProfile(s.name, s.studentClass, s.division, s.rollNo, s.batchNo || "N/A");
  }
});
$("search").addEventListener("input", filterAndSortRecords);
["classFilter", "divFilter", "sortControl"].forEach(id => $(id).addEventListener("change", filterAndSortRecords));
