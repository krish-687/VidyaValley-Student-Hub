import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, doc, deleteDoc, updateDoc, onSnapshot, query, orderBy, increment } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB-qeWrDn8gqCyAMe8Z-Z3DHxXKagOHEA0",
  authDomain: "vidyavalley-student-hub.firebaseapp.com",
  projectId: "vidyavalley-student-hub",
  storageBucket: "vidyavalley-student-hub.firebasestorage.app",
  messagingSenderId: "551586633384",
  appId: "1:551586633384:web:43790075f78b0ba32d549d"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const IMGBB_API_KEY = "8659ec697ff7979c94f892236a4729ad";

let rawChatDocs = [];
let chatLoaded = false;
const seenChat = new Set();
const purging = new Set();

/* --- Chat System --- */
function initChatSystem() {
  const chatQuery = query(collection(db, "chats"), orderBy("createdAtMs", "asc"));

  onSnapshot(chatQuery, (snapshot) => {
    rawChatDocs = [];
    snapshot.forEach((docSnap) => {
      rawChatDocs.push({ id: docSnap.id, ...docSnap.data() });
    });
    renderChats();
    chatLoaded = true;
  }, (err) => console.error("Chat listener error:", err));

  setInterval(() => { if (chatLoaded) renderChats(); }, 5000);
}

function renderChats() {
  const chatBox = $("chatMessagesContainer");
  const now = Date.now();
  const SEVEN_MINUTES_MS = 7 * 60 * 1000;
  const first = !chatLoaded;
  const nearBottom = first || chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 90;
  let me = "";
  try { me = (localStorage.getItem("vvChatName") || "").toLowerCase(); } catch (e) {}

  let html = "";
  let activeMsgCount = 0;

  rawChatDocs.forEach((chat) => {
    const createdAt = chat.createdAtMs || (chat.timestamp ? chat.timestamp.seconds * 1000 : now);

    if (now - createdAt >= SEVEN_MINUTES_MS) {
      if (!purging.has(chat.id)) {
        purging.add(chat.id);
        deleteDoc(doc(db, "chats", chat.id)).catch((err) => {
          purging.delete(chat.id);
          console.error("Error purging old chat:", err);
        });
      }
      return;
    }

    activeMsgCount++;
    const isNew = !first && !seenChat.has(chat.id);
    seenChat.add(chat.id);
    const mine = me && String(chat.senderName || "").toLowerCase() === me;
    const timeStr = new Date(createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    html += `<div class="msg${mine ? " me" : ""}${isNew ? " new" : ""}">
      <div class="mh"><span class="ma">${esc(chat.senderName)}</span><span class="mt">${timeStr}</span></div>
      <div class="mx">${esc(chat.message)}</div>
    </div>`;
  });

  chatBox.innerHTML = activeMsgCount ? html : `<div class="empty">No active messages. Messages disappear after 7 minutes!</div>`;
  if (nearBottom) chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: first || reduce ? "auto" : "smooth" });
}

$("sendChatBtn").addEventListener("click", async () => {
  const senderName = $("chatSenderName").value.trim();
  const message = $("chatMessageInput").value.trim();

  if (!senderName || !message) {
    toast("Please enter both your name and a message!", true);
    return;
  }

  try { localStorage.setItem("vvChatName", senderName); } catch (e) {}

  try {
    await addDoc(collection(db, "chats"), {
      senderName: senderName,
      message: message,
      createdAtMs: Date.now(),
      timestamp: new Date()
    });
    $("chatMessageInput").value = "";
  } catch (err) {
    console.error("Error sending chat:", err);
    toast("Message could not be sent. Try again.", true);
  }
});
$("chatMessageInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); $("sendChatBtn").click(); }
});

/* --- Project Showcase System --- */
window.openAddProjectModal = function() {
  $("projAuthor").value = "";
  $("projTitle").value = "";
  $("projDesc").value = "";
  $("projVideoUrl").value = "";
  $("projBannerFile").value = "";
  showModal("projectModal");
};

window.closeProjectModal = function() { hideModal("projectModal"); };

function getVideoEmbedUrl(url) {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? `https://www.youtube.com/embed/${match[2]}` : null;
}

const safeUrl = (u) => { u = String(u || "").trim(); return u ? (/^https?:\/\//i.test(u) ? u : "https://" + u) : ""; };
const catClass = { "Videos": " c1", "Science / Art": " c2" };

async function loadProjects() {
  const grid = $("projectsGrid");
  try {
    const querySnapshot = await getDocs(collection(db, "projects"));

    if (querySnapshot.empty) {
      grid.innerHTML = `<div class="empty wide">No projects showcased yet. Be the first to share your work!</div>`;
      return;
    }

    let html = "";
    let i = 0;
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const pId = docSnap.id;
      const vidEmbed = getVideoEmbedUrl(data.url);
      const link = safeUrl(data.url);

      let media;
      if (vidEmbed) {
        media = `<iframe src="${esc(vidEmbed)}" title="${esc(data.title)} video" loading="lazy" allowfullscreen></iframe>`;
      } else if (data.bannerUrl) {
        media = `<img src="${esc(data.bannerUrl)}" alt="${esc(data.title)}" loading="lazy" decoding="async">`;
      } else {
        media = `<div class="noimg">${ic("rocket")}</div>`;
      }

      const cat = data.category || "Videos";
      html += `<article class="prj reveal" style="--i:${Math.min(i++, 8)}">
        <div class="media">${media}</div>
        <div class="pb">
          <span class="cat${catClass[cat] || ""}">${esc(cat)}</span>
          <div class="pt">${esc(data.title)}</div>
          <div class="pby">By <strong>${esc(data.author)}</strong></div>
          <div class="pd">${esc(data.desc)}</div>
          <div class="pf">
            <button class="like" data-like="${esc(pId)}" aria-label="Like this project">${ic("heart")}<span>${data.likes || 0}</span></button>
            ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" class="ext">Open link ${ic("ext")}</a>` : ""}
          </div>
        </div>
      </article>`;
    });
    grid.innerHTML = html;
    reveal(grid);
  } catch (err) {
    console.error("Error loading projects:", err);
    grid.innerHTML = `<div class="empty wide">Could not load projects. Check your connection and refresh the page.</div>`;
  }
}

window.likeProject = async function(pId) {
  const b = [...document.querySelectorAll("[data-like]")].find(x => x.dataset.like === pId);
  const s = b && b.querySelector("span");
  if (b) {
    b.classList.remove("pop");
    void b.offsetWidth;
    b.classList.add("pop");
    s.textContent = (parseInt(s.textContent) || 0) + 1;
  }
  try {
    await updateDoc(doc(db, "projects", pId), { likes: increment(1) });
  } catch (err) {
    console.error("Error liking project:", err);
    if (s) s.textContent = Math.max(0, (parseInt(s.textContent) || 1) - 1);
    toast("Could not save your like. Try again.", true);
  }
};
$("projectsGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-like]");
  if (b) likeProject(b.dataset.like);
});

$("saveProjectBtn").addEventListener("click", async () => {
  const author = $("projAuthor").value.trim();
  const title = $("projTitle").value.trim();
  const category = $("projCategory").value;
  const desc = $("projDesc").value.trim();
  const url = $("projVideoUrl").value.trim();
  const file = $("projBannerFile").files[0];

  if (!author || !title || !desc) {
    toast("Please enter Creator Name, Title, and Description!", true);
    return;
  }

  const btn = $("saveProjectBtn");
  btn.innerText = "Publishing...";
  btn.disabled = true;

  try {
    let bannerUrl = "";
    if (file) {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, { method: "POST", body: formData });
      const result = await res.json();
      if (result.success) bannerUrl = result.data.url;
    }

    await addDoc(collection(db, "projects"), {
      author, title, category, desc, url, bannerUrl, likes: 0, createdAt: new Date()
    });

    closeProjectModal();
    toast("Project published!");
    btn.innerText = "Publish Showcase";
    btn.disabled = false;
    loadProjects();
  } catch (err) {
    console.error("Project upload error:", err);
    toast("Failed to publish project.", true);
    btn.innerText = "Publish Showcase";
    btn.disabled = false;
  }
});

/* --- Photo Gallery --- */
window.openGalleryModal = function() {
  $("uploaderName").value = "";
  $("photoCaption").value = "";
  $("photoFile").value = "";
  showModal("galleryModal");
};

window.closeGalleryModal = function() { hideModal("galleryModal"); };

async function loadGallery() {
  const galleryGrid = $("galleryGrid");

  try {
    const querySnapshot = await getDocs(collection(db, "gallery"));

    if (querySnapshot.empty) {
      galleryGrid.innerHTML = `<div class="empty wide" style="grid-column:1/-1">No photos posted yet. Be the first to upload!</div>`;
      return;
    }

    let html = "";
    let i = 0;
    querySnapshot.forEach((d) => {
      const data = d.data();
      const cap = data.caption || "Untitled Photo";
      html += `<figure class="gc reveal" style="--i:${Math.min(i++, 8)}" tabindex="0">
        <img src="${esc(data.imageUrl)}" alt="${esc(data.caption || "Uploaded photo")}" loading="lazy" decoding="async" onload="this.classList.add('ld')" onerror="this.classList.add('ld')">
        <figcaption class="gcap"><h4>${esc(cap)}</h4><span>Uploaded by ${esc(data.uploaderName)}</span></figcaption>
      </figure>`;
    });
    galleryGrid.innerHTML = html;
    reveal(galleryGrid);
  } catch (error) {
    console.error("Error loading gallery:", error);
    galleryGrid.innerHTML = `<div class="empty wide" style="grid-column:1/-1">Could not load photos. Check your connection and refresh the page.</div>`;
  }
}

$("uploadPhotoBtn").addEventListener("click", async () => {
  const uploaderName = $("uploaderName").value.trim();
  const caption = $("photoCaption").value.trim();
  const file = $("photoFile").files[0];

  if (!uploaderName || !file) {
    toast("Please enter your name and select an image file!", true);
    return;
  }

  const uploadBtn = $("uploadPhotoBtn");
  uploadBtn.innerText = "Uploading...";
  uploadBtn.disabled = true;

  try {
    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
      method: "POST",
      body: formData
    });

    const result = await response.json();

    if (result.success) {
      const imageUrl = result.data.url;

      await addDoc(collection(db, "gallery"), {
        uploaderName: uploaderName,
        caption: caption,
        imageUrl: imageUrl,
        timestamp: new Date()
      });

      closeGalleryModal();
      toast("Photo posted!");
      uploadBtn.innerText = "Post Image";
      uploadBtn.disabled = false;
      loadGallery();
    } else {
      toast("Image upload failed.", true);
      uploadBtn.innerText = "Post Image";
      uploadBtn.disabled = false;
    }
  } catch (error) {
    console.error("Upload error:", error);
    toast("Failed to upload image. Please try again.", true);
    uploadBtn.innerText = "Post Image";
    uploadBtn.disabled = false;
  }
});

/* --- Directory Data --- */
async function loadStudents() {
  try {
    const querySnapshot = await getDocs(collection(db, "students"));
    localStudentsList = [];

    const counts = { "6": 0, "7": 0, "8": 0, "9": 0, "10": 0 };

    querySnapshot.forEach((document) => {
      const data = document.data();
      localStudentsList.push({ id: document.id, ...data });
      if (Object.prototype.hasOwnProperty.call(counts, data.studentClass)) counts[data.studentClass]++;
    });

    countTo($("totalCounter"), localStudentsList.length);
    const max = Math.max(1, ...Object.values(counts));
    for (const c in counts) {
      countTo($("c" + c + "Count"), counts[c]);
      $("b" + c).style.setProperty("--w", counts[c] / max);
    }

    filterAndSortRecords();
  } catch (error) {
    console.error("Error loading list: ", error);
    if (!localStudentsList.length) {
      $("studentList").innerHTML = `<div class="empty wide">Could not load students. Check your connection and refresh the page.</div>`;
    }
  }
}

$("saveStudentBtn").addEventListener("click", async () => {
  const docId = $("editDocId").value;
  const name = $("name").value.trim();
  const studentClass = $("studentClass").value.trim();
  const division = $("division").value;
  const rollNo = $("rollNo").value.trim();
  const batchNo = $("batchNo").value.trim();

  if (!name || !studentClass || !rollNo || !division) {
    toast("Please fill all required boxes!", true);
    return;
  }

  const btn = $("saveStudentBtn");
  btn.disabled = true;

  try {
    if (docId) {
      const studentRef = doc(db, "students", docId);
      await updateDoc(studentRef, { name, studentClass, division, rollNo, batchNo });
    } else {
      const querySnapshot = await getDocs(collection(db, "students"));
      let exists = false;

      querySnapshot.forEach((document) => {
        const data = document.data();
        if (
          data.studentClass === studentClass &&
          data.division === division &&
          data.rollNo === rollNo
        ) {
          exists = true;
        }
      });

      if (exists) {
        toast("This student profile already exists!", true);
        btn.disabled = false;
        return;
      }

      await addDoc(collection(db, "students"), { name, studentClass, division, rollNo, batchNo });
    }

    closeModal();
    toast("Profile saved!");
    loadStudents();
  } catch (error) {
    toast("Database sync issue. Try again.", true);
    console.error("Error saving document: ", error);
  }
  btn.disabled = false;
});

loadStudents();
loadProjects();
loadGallery();
initChatSystem();
