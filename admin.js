import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db, auth } from "./firebase-config.js";
import { initPlateMenu } from "./plate-menu.js";
import { compressImageFile } from "./image-utils.js";

const loginSection = document.getElementById("loginSection");
const adminPanel = document.getElementById("adminPanel");
const logoutBtn = document.getElementById("logoutBtn");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");

const recipeForm = document.getElementById("recipeForm");
const editRecipeId = document.getElementById("editRecipeId");
const formModeLabel = document.getElementById("formModeLabel");
const saveRecipeBtn = document.getElementById("saveRecipeBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const feedbackBanner = document.getElementById("feedbackBanner");
const adminRecipesList = document.getElementById("adminRecipesList");
const categorySuggestions = document.getElementById("categorySuggestions");

const billedeInput = document.getElementById("billede");
const imgPreviewBox = document.getElementById("imgPreviewBox");
const imgPreview = document.getElementById("imgPreview");

// Ekstra tid elementer
const extraTimeTypeSelect = document.getElementById("extraTimeTypeSelect");
const extraTimeAmountInput = document.getElementById("extraTimeAmountInput");
const extraTimeUnitSelect = document.getElementById("extraTimeUnitSelect");
const addExtraTimeBtn = document.getElementById("addExtraTimeBtn");
const addedExtraTimesList = document.getElementById("addedExtraTimesList");

// Ingrediens elementer
const ingAmountInput = document.getElementById("ingAmountInput");
const ingUnitSelect = document.getElementById("ingUnitSelect");
const ingNameInput = document.getElementById("ingNameInput");
const addIngBtn = document.getElementById("addIngBtn");
const addedIngredientsList = document.getElementById("addedIngredientsList");
const knownIngredientsList = document.getElementById("knownIngredientsList");

let allRecipes = [];
let currentExtraTimes = [];
let currentIngredients = [];
let knownIngredientNames = new Set(JSON.parse(localStorage.getItem("idag_known_ingredients") || "[]"));

function showFeedback(msg) {
  feedbackBanner.textContent = msg;
  feedbackBanner.style.display = "block";
  setTimeout(() => {
    feedbackBanner.style.display = "none";
  }, 3500);
}

// =========================================
// EKSTRA TIDER (HVILETID, HÆVETID, KØL M.M.)
// =========================================
function formatExtraTimeLine(item) {
  return `${item.type}: ${item.amount} ${item.unit}`.trim();
}

function renderAddedExtraTimes() {
  if (currentExtraTimes.length === 0) {
    addedExtraTimesList.innerHTML = `<li style="font-size: 1rem; color: var(--blue-mid);">Ingen ekstra tid tilføjet.</li>`;
    return;
  }

  addedExtraTimesList.innerHTML = currentExtraTimes.map((item, idx) => `
    <li class="added-ing-item">
      <span>${formatExtraTimeLine(item)}</span>
      <button type="button" class="mini-action-btn" data-remove-time="${idx}" aria-label="Fjern tid">×</button>
    </li>
  `).join("");

  addedExtraTimesList.querySelectorAll("[data-remove-time]").forEach(btn => {
    btn.addEventListener("click", () => {
      currentExtraTimes.splice(Number(btn.dataset.removeTime), 1);
      renderAddedExtraTimes();
    });
  });
}

addExtraTimeBtn.addEventListener("click", () => {
  const type = extraTimeTypeSelect.value;
  const amount = extraTimeAmountInput.value.trim();
  const unit = extraTimeUnitSelect.value;

  if (!amount) {
    extraTimeAmountInput.focus();
    return;
  }

  currentExtraTimes.push({ type, amount, unit });
  extraTimeAmountInput.value = "";
  renderAddedExtraTimes();
});

// =========================================
// INGREDIENSER + AUTO-HUKOMMELSE
// =========================================
function updateKnownIngredientsDatalist() {
  const sorted = Array.from(knownIngredientNames).sort((a, b) => a.localeCompare(b, "da"));
  knownIngredientsList.innerHTML = sorted.map(name => `<option value="${name}"></option>`).join("");
  localStorage.setItem("idag_known_ingredients", JSON.stringify(sorted));
}

function formatIngredientLine(item) {
  return [item.amount, item.unit, item.name].filter(Boolean).join(" ").trim();
}

function renderAddedIngredients() {
  if (currentIngredients.length === 0) {
    addedIngredientsList.innerHTML = `<li style="font-size: 1rem; color: var(--blue-mid);">Ingen ingredienser tilføjet endnu.</li>`;
    return;
  }

  addedIngredientsList.innerHTML = currentIngredients.map((item, idx) => `
    <li class="added-ing-item">
      <span>${formatIngredientLine(item)}</span>
      <button type="button" class="mini-action-btn" data-remove-ing="${idx}" aria-label="Fjern ingrediens">×</button>
    </li>
  `).join("");

  addedIngredientsList.querySelectorAll("[data-remove-ing]").forEach(btn => {
    btn.addEventListener("click", () => {
      currentIngredients.splice(Number(btn.dataset.removeIng), 1);
      renderAddedIngredients();
    });
  });
}

async function rememberIngredientName(name) {
  const clean = name.trim();
  if (!clean) return;
  const lower = clean.toLowerCase();
  if (!Array.from(knownIngredientNames).some(n => n.toLowerCase() === lower)) {
    knownIngredientNames.add(clean);
    updateKnownIngredientsDatalist();
    try {
      await setDoc(doc(db, "varer", lower.replace(/\//g, "-")), { navn: clean });
    } catch (e) {}
  }
}

function handleAddIngredient() {
  const amount = ingAmountInput.value.trim();
  const unit = ingUnitSelect.value.trim();
  const name = ingNameInput.value.trim();

  if (!name) {
    ingNameInput.focus();
    return;
  }

  currentIngredients.push({ amount, unit, name });
  rememberIngredientName(name);

  ingAmountInput.value = "";
  ingUnitSelect.value = "";
  ingNameInput.value = "";

  renderAddedIngredients();
  ingAmountInput.focus();
}

addIngBtn.addEventListener("click", handleAddIngredient);
ingNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleAddIngredient();
  }
});

function parseExistingIngredientLine(line) {
  const trimmed = line.trim();
  const match = trimmed.match(/^([\d.,¼½¾\/]+)\s*(g|kg|ml|dl|l|tsk|spsk|stk|fed|dåse|dåser|bundt|knivspids)?\s+(.+)$/i);
  if (match) {
    return {
      amount: match[1] || "",
      unit: match[2] || "",
      name: match[3] || trimmed
    };
  }
  return { amount: "", unit: "", name: trimmed };
}

billedeInput.addEventListener("input", () => {
  const url = billedeInput.value.trim();
  const billedeFileInput = document.getElementById("billedeFile");
let uploadedImageDataUrl = "";

billedeFileInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    showFeedback("Klargør billede...");
    uploadedImageDataUrl = await compressImageFile(file, 950, 0.78);
    imgPreview.src = uploadedImageDataUrl;
    imgPreviewBox.style.display = "block";
    billedeInput.value = "";
  } catch (err) {
    showFeedback(err.message || "Kunne ikke indlæse billedet.");
  }
});

  if (url) {
    imgPreview.src = url;
    imgPreviewBox.style.display = "block";
  } else {
    imgPreviewBox.style.display = "none";
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    loginSection.style.display = "none";
    adminPanel.style.display = "block";
    logoutBtn.style.display = "inline-flex";
    loadAdminData();
  } else {
    loginSection.style.display = "block";
    adminPanel.style.display = "none";
    logoutBtn.style.display = "none";
  }
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.style.display = "none";
  const email = document.getElementById("loginEmail").value.trim();
  const pass = document.getElementById("loginPassword").value;

  try {
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    loginError.textContent = "Forkert e-mail eller adgangskode.";
    loginError.style.display = "block";
  }
});

logoutBtn.addEventListener("click", () => signOut(auth));

function resetForm() {
  recipeForm.reset();
  editRecipeId.value = "";
  formModeLabel.textContent = "NY RET:";
  saveRecipeBtn.textContent = "Gem opskrift";
  cancelEditBtn.style.display = "none";
  imgPreviewBox.style.display = "none";
  currentExtraTimes = [];
  currentIngredients = [];
  renderAddedExtraTimes();
  renderAddedIngredients();
  uploadedImageDataUrl = "";
}

cancelEditBtn.addEventListener("click", resetForm);

function startEdit(recipe) {
  editRecipeId.value = recipe.id;
  formModeLabel.textContent = "RET OPSKRIFT:";
  saveRecipeBtn.textContent = "Opdater opskrift";
  cancelEditBtn.style.display = "inline-flex";
  uploadedImageDataUrl = imgUrl.startsWith("data:image") ? imgUrl : "";
  billedeInput.value = imgUrl.startsWith("data:image") ? "" : imgUrl;

  document.getElementById("titel").value = recipe.titel || recipe.title || "";
  document.getElementById("kategori").value = recipe.kategori || recipe.category || "";

  // Udtræk tallet hvis tiden er gemt som "20 min"
  const rawTime = (recipe.tid || recipe.time || "").toString().trim();
  document.getElementById("tid").value = rawTime.replace(/\s*min\.?$/i, "");

  document.getElementById("personer").value = recipe.personer || recipe.servings || "";
  document.getElementById("beskrivelse").value = recipe.beskrivelse || recipe.description || "";

  currentExtraTimes = Array.isArray(recipe.ekstraTider)
    ? recipe.ekstraTider.map(t => ({ ...t }))
    : [];
  renderAddedExtraTimes();

  const imgUrl = recipe.billede || recipe.image || recipe.billedeUrl || "";
  billedeInput.value = imgUrl;
  if (imgUrl) {
    imgPreview.src = imgUrl;
    imgPreviewBox.style.display = "block";
  } else {
    imgPreviewBox.style.display = "none";
  }

  if (Array.isArray(recipe.ingredienserStruktureret) && recipe.ingredienserStruktureret.length > 0) {
    currentIngredients = recipe.ingredienserStruktureret.map(item => ({ ...item }));
  } else {
    const rawLines = Array.isArray(recipe.ingredienser)
      ? recipe.ingredienser
      : typeof recipe.ingredienser === "string"
        ? recipe.ingredienser.split("\n").filter(Boolean)
        : [];
    currentIngredients = rawLines.map(parseExistingIngredientLine);
  }
  renderAddedIngredients();

  const steps = Array.isArray(recipe.fremgangsmaade)
    ? recipe.fremgangsmaade.join("\n")
    : (recipe.fremgangsmaade || recipe.trin || "");
  document.getElementById("fremgangsmaade").value = steps;

  window.scrollTo({ top: 0, behavior: "smooth" });
}

recipeForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (currentIngredients.length === 0) {
    showFeedback("Tilføj mindst én ingrediens under WHAT først.");
    ingNameInput.focus();
    return;
  }

  saveRecipeBtn.disabled = true;

  const rawMinutes = document.getElementById("tid").value.trim();
  const formattedTid = rawMinutes
    ? (/min/i.test(rawMinutes) ? rawMinutes : `${rawMinutes} min`)
    : "";

  const data = {
    titel: document.getElementById("titel").value.trim(),
    kategori: document.getElementById("kategori").value.trim(),
    tid: formattedTid,
    ekstraTider: currentExtraTimes,
    personer: document.getElementById("personer").value.trim(),
    billede: uploadedImageDataUrl || billedeInput.value.trim(),
    beskrivelse: document.getElementById("beskrivelse").value.trim(),
    ingredienser: currentIngredients.map(formatIngredientLine),
    ingredienserStruktureret: currentIngredients,
    fremgangsmaade: document.getElementById("fremgangsmaade").value
      .split("\n")
      .map(s => s.replace(/\s+$/, ""))
      .filter(s => s.trim().length > 0)
  };

  try {
    const id = editRecipeId.value;
    if (id) {
      await updateDoc(doc(db, "opskrifter", id), data);
      showFeedback("Opskriften er opdateret!");
    } else {
      data.oprettet = serverTimestamp();
      data.popularitet = 0;
      await addDoc(collection(db, "opskrifter"), data);
      showFeedback("Ny opskrift er tilføjet til køkkenet!");
    }
    resetForm();
    await loadAdminData();
  } catch (err) {
    console.error(err);
    showFeedback("Der opstod en fejl – tjek dine rettigheder i Firebase.");
  } finally {
    saveRecipeBtn.disabled = false;
  }
});

async function loadAdminData() {
  try {
    const snap = await getDocs(collection(db, "opskrifter"));
    allRecipes = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    allRecipes.forEach(r => {
      if (Array.isArray(r.ingredienserStruktureret)) {
        r.ingredienserStruktureret.forEach(item => {
          if (item.name) knownIngredientNames.add(item.name.trim());
        });
      } else if (Array.isArray(r.ingredienser)) {
        r.ingredienser.forEach(line => {
          const parsed = parseExistingIngredientLine(line);
          if (parsed.name) knownIngredientNames.add(parsed.name.trim());
        });
      }
    });

    try {
      const varerSnap = await getDocs(collection(db, "varer"));
      varerSnap.docs.forEach(d => {
        if (d.data().navn) knownIngredientNames.add(d.data().navn.trim());
      });
    } catch (e) {}

    updateKnownIngredientsDatalist();

    const defaults = ["Today's Order", "Today's Side", "Today's Sauce", "Today's Dessert"];
    const existingCats = allRecipes.map(r => (r.kategori || r.category || "").trim()).filter(Boolean);
    const allCats = [...new Set([...defaults, ...existingCats])];
    categorySuggestions.innerHTML = allCats.map(c => `<option value="${c}"></option>`).join("");

    initPlateMenu({ categories: ["Alle retter", ...existingCats] });

    if (allRecipes.length === 0) {
      adminRecipesList.innerHTML = `<p class="status-msg">Ingen opskrifter oprettet endnu.</p>`;
      return;
    }

    adminRecipesList.innerHTML = allRecipes.map(r => {
      const title = r.titel || r.title || "Uden titel";
      const cat = r.kategori || r.category || "Ingen kategori";
      const img = r.billede || r.image || r.billedeUrl || "logo.png";

      return `
        <div class="admin-recipe-row">
          <div class="admin-recipe-info">
            <img class="admin-recipe-thumb" src="${img}" alt="" />
            <div style="min-width: 0;">
              <div class="admin-recipe-title">${title}</div>
              <div class="admin-recipe-cat">${cat}</div>
            </div>
          </div>
          <div class="admin-row-actions">
            <button type="button" class="mini-action-btn" data-edit-id="${r.id}">Ret</button>
            <button type="button" class="mini-action-btn btn-danger" data-del-id="${r.id}">Slet</button>
          </div>
        </div>
      `;
    }).join("");

    adminRecipesList.querySelectorAll("[data-edit-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        const found = allRecipes.find(r => r.id === btn.dataset.editId);
        if (found) startEdit(found);
      });
    });

    adminRecipesList.querySelectorAll("[data-del-id]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const found = allRecipes.find(r => r.id === btn.dataset.delId);
        const name = found ? (found.titel || found.title || "denne opskrift") : "denne opskrift";
        if (!confirm(`Vil du slette "${name}" permanent?`)) return;

        try {
          await deleteDoc(doc(db, "opskrifter", btn.dataset.delId));
          showFeedback("Opskriften er slettet.");
          await loadAdminData();
        } catch (err) {
          console.error(err);
          showFeedback("Kunne ikke slette opskriften.");
        }
      });
    });
  } catch (err) {
    console.error(err);
    adminRecipesList.innerHTML = `<p class="status-msg">Kunne ikke hente opskrifter.</p>`;
  }
}

renderAddedExtraTimes();
renderAddedIngredients();