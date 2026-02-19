import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ================= CONFIG ================= */

// !!! PASIKEISK API KEY !!!
const OPENROUTER_API_KEY = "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";
const OPENROUTER_MODEL = "mistralai/mistral-7b-instruct";

/* ================= ELEMENTS ================= */

const pageLogin = document.getElementById("pageLogin");
const pageDashboard = document.getElementById("pageDashboard");
const pageProgress = document.getElementById("pageProgress");

const navDashboard = document.getElementById("navDashboard");
const navProgress = document.getElementById("navProgress");
const logoutBtn = document.getElementById("logoutBtn");

const emailEl = document.getElementById("email");
const passEl = document.getElementById("password");
const loginBtn = document.getElementById("loginBtn");
const registerBtn = document.getElementById("registerBtn");
const authMsg = document.getElementById("authMsg");

const situationEl = document.getElementById("situation");
const categoryEl = document.getElementById("category");
const generateBtn = document.getElementById("generateBtn");
const genMsg = document.getElementById("genMsg");

const responsesGrid = document.getElementById("responsesGrid");

const boundaryScoreEl = document.getElementById("boundaryScore");
const streakEl = document.getElementById("streak");
const totalSituationsEl = document.getElementById("totalSituations");

const pBoundaryScoreEl = document.getElementById("p_boundaryScore");
const pStreakEl = document.getElementById("p_streak");
const pTotalEl = document.getElementById("p_total");
const recentListEl = document.getElementById("recentList");

/* ================= ROUTING ================= */

function showPage(name) {
  pageLogin.style.display = name === "login" ? "block" : "none";
  pageDashboard.style.display = name === "dashboard" ? "block" : "none";
  pageProgress.style.display = name === "progress" ? "block" : "none";
}

function getRoute() {
  return (location.hash || "#/login").replace("#/", "");
}

window.addEventListener("hashchange", renderRoute);

async function renderRoute() {
  const route = getRoute();
  const user = auth.currentUser;

  if (logoutBtn) logoutBtn.style.display = user ? "inline-flex" : "none";

  if (!user && route !== "login") {
    location.hash = "#/login";
    return;
  }

  if (user && route === "login") {
    location.hash = "#/dashboard";
    return;
  }

  if (route === "login") showPage("login");
  if (route === "dashboard") {
    showPage("dashboard");
    await loadUserStats();
  }
  if (route === "progress") {
    showPage("progress");
    await loadProgressPage();
  }
}

/* ================= AUTH ================= */

loginBtn?.addEventListener("click", async () => {
  try {
    authMsg.textContent = "";
    await signInWithEmailAndPassword(auth, emailEl.value.trim(), passEl.value.trim());
    location.hash = "#/dashboard";
  } catch (e) {
    authMsg.textContent = e.message;
  }
});

registerBtn?.addEventListener("click", async () => {
  try {
    authMsg.textContent = "";
    const cred = await createUserWithEmailAndPassword(auth, emailEl.value.trim(), passEl.value.trim());

    await setDoc(doc(db, "users", cred.user.uid), {
      boundaryScore: 0,
      totalSituations: 0,
      streak: 0,
      lastUsedAt: null
    });

    location.hash = "#/dashboard";
  } catch (e) {
    authMsg.textContent = e.message;
  }
});

logoutBtn?.addEventListener("click", async () => {
  await signOut(auth);
  location.hash = "#/login";
});

onAuthStateChanged(auth, renderRoute);

/* ================= GENERATE ================= */

generateBtn?.addEventListener("click", generate);

async function generate() {
  if (!auth.currentUser) return;

  const situation = situationEl.value.trim();
  if (!situation) return;

  generateBtn.disabled = true;
  genMsg.textContent = "Generuojama...";

  try {
    const aiText = await callAI(situation);
    renderAI(aiText);
    await saveProgress(situation);
    await loadUserStats();
    genMsg.textContent = "Paruošta ✅";
  } catch (e) {
    genMsg.textContent = "Klaida: " + e.message;
  }

  generateBtn.disabled = false;
}

/* ================= AI ================= */
async function callAI(situation) {

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [
        {
          role: "system",
          content: `
Atsakyk lietuviškai.

Pirmoje dalyje pateik 3 būdus pasakyti NE (1., 2., 3.)

Tada sukurk trumpą testą JSON formatu:

{
  "question": "...",
  "options": [
    {"id":"A","text":"..."},
    {"id":"B","text":"..."},
    {"id":"C","text":"..."}
  ],
  "correct":"B"
}

Neminėk jokio trenerio.
Neminėk, kad testą kuri json formatu.
`
        },
        { role: "user", content: situation }
      ],
      temperature: 0.7
    })
  });

  const data = await response.json();
  return data.choices[0].message.content;
}


function renderAI(text) {

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  let testData = null;

  if (jsonMatch) {
    try {
      testData = JSON.parse(jsonMatch[0]);
    } catch (e) {
      console.log("JSON parse klaida");
    }
  }

  const answersPart = text.split("{")[0];

  responsesGrid.innerHTML = `
    <div class="ai-layout">

      <div class="ai-card">
        ${answersPart.replace(/\n/g,"<br>")}
      </div>

      <div class="ai-test-card" id="dynamicTest"></div>

    </div>
  `;

  if (testData) renderTest(testData);
}


function setupTestLogic() {

  const options = document.querySelectorAll(".test-option");
  const feedback = document.getElementById("testFeedback");

  options.forEach(opt => {
    opt.addEventListener("click", () => {

      options.forEach(o => {
        o.classList.remove("correct","wrong");
      });

      if (opt.dataset.value === "b") {
        opt.classList.add("correct");
        feedback.innerHTML = "✔ Puikus pasirinkimas. Tai sveikas ribų nustatymas.";
      } else {
        opt.classList.add("wrong");
        feedback.innerHTML = "✖ Šis pasirinkimas nepadeda saugoti tavo ribų.";
      }

    });
  });
}
function renderTest(data) {

  const testContainer = document.getElementById("dynamicTest");

  testContainer.innerHTML = `
    <div class="test-question">${data.question}</div>
    ${data.options.map(o => `
      <div class="test-option" data-id="${o.id}">
        ${o.text}
      </div>
    `).join("")}
    <div class="test-feedback" id="testFeedback"></div>
  `;

  const options = document.querySelectorAll(".test-option");
  const feedback = document.getElementById("testFeedback");

  options.forEach(opt => {
    opt.addEventListener("click", async () => {

      options.forEach(o => o.classList.remove("correct","wrong"));

      const selected = opt.dataset.id;

      if (selected === data.correct) {
        opt.classList.add("correct");
        feedback.innerHTML = "✔ Puikus pasirinkimas. Tai sveikas ribų nustatymas.";
        await rewardUser();
      } else {
        opt.classList.add("wrong");
        feedback.innerHTML = "✖ Pagalvok dar kartą. Kuris atsakymas saugo tavo ribas?";
      }

    });
  });
}
async function rewardUser() {
  const uid = auth.currentUser.uid;
  const ref = doc(db,"users",uid);
  const snap = await getDoc(ref);
  const d = snap.data();

  await updateDoc(ref,{
    boundaryScore: (d.boundaryScore || 0) + 5
  });

  await loadUserStats();
}

/* ================= FIRESTORE ================= */

async function saveProgress(situation) {
  const uid = auth.currentUser.uid;

  await addDoc(collection(db, "situations"), {
    uid,
    situation,
    createdAt: new Date()
  });

  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  const d = snap.data();

  await updateDoc(ref, {
    boundaryScore: (d.boundaryScore || 0) + 10,
    totalSituations: (d.totalSituations || 0) + 1
  });
}

async function loadUserStats() {
  const uid = auth.currentUser.uid;
  const snap = await getDoc(doc(db, "users", uid));
  const d = snap.data() || {};

  boundaryScoreEl.textContent = d.boundaryScore || 0;
  totalSituationsEl.textContent = d.totalSituations || 0;
  streakEl.textContent = d.streak || 0;
}

/* ================= PROGRESS PAGE ================= */

async function loadProgressPage() {
  const uid = auth.currentUser.uid;

  const userSnap = await getDoc(doc(db, "users", uid));
  const u = userSnap.data() || {};

  pBoundaryScoreEl.textContent = u.boundaryScore || 0;
  pStreakEl.textContent = u.streak || 0;
  pTotalEl.textContent = u.totalSituations || 0;

  const q = query(
    collection(db, "situations"),
    where("uid", "==", uid),
    limit(50)
  );

  const snaps = await getDocs(q);
  const items = snaps.docs.map(d => d.data());

  items.sort((a,b)=>{
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  recentListEl.innerHTML = "";

  if (items.length === 0) {
    recentListEl.innerHTML = "<div class='muted small'>Dar nėra įrašų.</div>";
    return;
  }

  items.slice(0,5).forEach(it=>{
    const div = document.createElement("div");
    div.className="item";
    div.innerHTML = `<div>${it.situation}</div>`;
    recentListEl.appendChild(div);
  });
}
