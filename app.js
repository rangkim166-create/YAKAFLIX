const $ = (id) => document.getElementById(id);
const cards = [...document.querySelectorAll(".movie-card")];
const modal = $("detailModal");
let activeFilter = "All";
$("year").textContent = new Date().getFullYear();

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function filterCards() {
  const query = $("searchInput").value.trim().toLowerCase();
  let visible = 0;
  cards.forEach(card => {
    const title = card.dataset.title.toLowerCase();
    const tags = card.dataset.tags.toLowerCase();
    const type = card.dataset.type.toLowerCase();
    const matchesQuery = !query || title.includes(query) || tags.includes(query) || type.includes(query);
    const matchesFilter = activeFilter === "All" ||
      (activeFilter === "Ugandan" ? tags.includes("ugandan") : type === activeFilter.toLowerCase() || tags.includes(activeFilter.toLowerCase()));
    card.hidden = !(matchesQuery && matchesFilter);
    if (!card.hidden) visible++;
  });
  $("resultCount").textContent = String(visible).padStart(2, "0") + " TITLES";
  $("emptyState").hidden = visible !== 0;
}
function openDetails(card) {
  $("modalImage").src = card.dataset.image;
  $("modalImage").alt = card.dataset.title;
  $("modalTitle").textContent = card.dataset.title;
  $("modalType").textContent = card.dataset.type.toUpperCase();
  $("modalDescription").textContent = card.dataset.description;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}
function closeDetails() {
  modal.hidden = true;
  document.body.style.overflow = "";
}
cards.forEach(card => card.querySelector(".poster").addEventListener("click", () => openDetails(card)));
document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", closeDetails));
modal.addEventListener("click", event => { if (event.target === modal) closeDetails(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closeDetails(); });
$("searchToggle").addEventListener("click", () => {
  $("searchPanel").hidden = !$("searchPanel").hidden;
  if (!$("searchPanel").hidden) $("searchInput").focus();
});
$("searchInput").addEventListener("input", filterCards);
$("clearSearch").addEventListener("click", () => { $("searchInput").value = ""; filterCards(); });
document.querySelectorAll(".chip").forEach(chip => chip.addEventListener("click", () => {
  document.querySelectorAll(".chip").forEach(item => item.classList.remove("selected"));
  chip.classList.add("selected");
  activeFilter = chip.dataset.filter;
  filterCards();
}));
$("exploreBtn").addEventListener("click", () => $("movies").scrollIntoView({ behavior: "smooth" }));
$("loginBtn").addEventListener("click", () => showToast("Login will be connected when your Supabase project is ready."));
$("watchlistBtn").addEventListener("click", () => showToast("Your watchlist will be available after account login is connected."));
$("menuToggle").addEventListener("click", () => document.querySelector(".desktop-nav").classList.toggle("open"));
$("modalPlay").addEventListener("click", () => showToast("Playback is waiting for an authorized video source."));
