import { doc, updateDoc, increment } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase-config.js";

export const DAYS = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"];

const STORAGE_KEYS = {
  likes: "idag_likes",
  plan: "idag_mealplan_days"
};

export function initMealPlan({ getRecipes, onDataChanged }) {
  let likedIds = JSON.parse(localStorage.getItem(STORAGE_KEYS.likes) || "[]");
  // Format: [{ id: "abc", day: "Mandag" }, ...]
  let planEntries = JSON.parse(localStorage.getItem(STORAGE_KEYS.plan) || "[]");

  function syncBadge() {
    const badge = document.getElementById("planCountBadge");
    if (badge) badge.textContent = planEntries.length;
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEYS.likes, JSON.stringify(likedIds));
    localStorage.setItem(STORAGE_KEYS.plan, JSON.stringify(planEntries));
    syncBadge();
  }

  async function bumpPopularity(recipeId, amount) {
    const recipe = getRecipes().find(r => r.id === recipeId);
    if (recipe) {
      recipe.popularitet = Math.max(0, (recipe.popularitet || recipe.likes || 0) + amount);
    }
    try {
      await updateDoc(doc(db, "opskrifter", recipeId), {
        popularitet: increment(amount)
      });
    } catch (e) {
      console.warn("Kunne ikke opdatere popularitet i Firestore:", e);
    }
  }

  async function toggleLike(recipeId) {
    if (likedIds.includes(recipeId)) {
      likedIds = likedIds.filter(id => id !== recipeId);
      await bumpPopularity(recipeId, -1);
    } else {
      likedIds.push(recipeId);
      await bumpPopularity(recipeId, 1);
    }
    saveState();
    onDataChanged?.();
  }

  async function addToPlan(recipeId, day = "Mandag") {
    planEntries.push({ id: recipeId, day });
    await bumpPopularity(recipeId, 1);
    saveState();
    onDataChanged?.();
  }

  function moveEntryToDay(index, newDay) {
    if (planEntries[index]) {
      planEntries[index].day = newDay;
      saveState();
      onDataChanged?.();
    }
  }

  function removeEntry(index) {
    planEntries.splice(index, 1);
    saveState();
    onDataChanged?.();
  }

  function clearPlan() {
    planEntries = [];
    saveState();
    onDataChanged?.();
  }

  syncBadge();

  return {
    days: DAYS,
    isLiked: (id) => likedIds.includes(id),
    getDaysForRecipe: (id) => planEntries.filter(e => e.id === id).map(e => e.day),
    getEntriesByDay: () => {
      const grouped = {};
      DAYS.forEach(d => { grouped[d] = []; });
      planEntries.forEach((entry, index) => {
        const dayKey = DAYS.includes(entry.day) ? entry.day : "Mandag";
        grouped[dayKey].push({ ...entry, index });
      });
      return grouped;
    },
    toggleLike,
    addToPlan,
    moveEntryToDay,
    removeEntry,
    clearPlan
  };
}