const gallery = document.querySelector("#gallery");
const count = document.querySelector("#media-count");
const fileInput = document.querySelector("#file-input");
const notice = document.querySelector("#notice");
const viewer = document.querySelector("#viewer");
const viewerStage = document.querySelector("#viewer-stage");
const toast = document.querySelector("#toast");
const dropOverlay = document.querySelector("#drop-overlay");
const galleryRoot = document.querySelector('meta[name="gallery-root"]').content;
const galleryUrl = (path) => `${galleryRoot}${path}`;
let memories = [];
let activeIndex = 0;
let newestFirst = true;
let toastTimer;
let dragDepth = 0;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3000);
}

async function loadMemories() {
  try {
    const response = await fetch(galleryUrl("/api/media"));
    if (!response.ok) throw new Error("Could not load the gallery.");
    memories = await response.json();
    if (!newestFirst) memories.reverse();
    renderGallery();
  } catch (error) {
    notice.textContent = error.message;
    notice.hidden = false;
  }
}

function renderGallery() {
  count.textContent = memories.length;
  gallery.replaceChildren();

  memories.forEach((item, index) => {
    const card = document.createElement("button");
    card.className = "memory-card";
    card.type = "button";
    card.setAttribute("aria-label", `Open ${item.type}: ${item.name}`);
    card.style.animationDelay = `${Math.min(index * 28, 240)}ms`;

    const media = document.createElement(
      item.type === "video" ? "video" : "img",
    );
    media.src = item.url;
    if (item.type === "video") {
      media.preload = "metadata";
      media.muted = true;
      media.playsInline = true;

      const badge = document.createElement("span");
      badge.className = "video-badge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = "▶";
      card.append(badge);
    } else {
      media.alt = item.name;
      media.loading = "lazy";
    }

    const shade = document.createElement("span");
    shade.className = "card-shade";
    const nameLabel = document.createElement("span");
    nameLabel.className = "card-name";
    nameLabel.textContent = item.name;

    card.append(media, shade, nameLabel);
    card.addEventListener("click", () => openViewer(index));
    gallery.append(card);
  });
}

function openViewer(index) {
  if (!memories.length) return;
  activeIndex = index;
  viewer.hidden = false;
  document.body.style.overflow = "hidden";
  renderViewer();
  document.querySelector("#viewer-close").focus();
}

function renderViewer() {
  const item = memories[activeIndex];
  if (!item) return closeViewer();
  const media = document.createElement(item.type === "video" ? "video" : "img");
  media.src = item.url;
  if (item.type === "video") {
    media.controls = true;
    media.autoplay = true;
    media.playsInline = true;
  } else {
    media.alt = item.name;
  }
  viewerStage.replaceChildren(media);
  document.querySelector("#viewer-name").textContent = item.name;
  document.querySelector("#viewer-position").textContent =
    `${activeIndex + 1} of ${memories.length}`;
  document.querySelector("#viewer-prev").disabled = memories.length < 2;
  document.querySelector("#viewer-next").disabled = memories.length < 2;
}

function closeViewer() {
  viewer.hidden = true;
  viewerStage.replaceChildren();
  document.body.style.overflow = "";
}

function stepViewer(direction) {
  if (!memories.length) return;
  activeIndex = (activeIndex + direction + memories.length) % memories.length;
  renderViewer();
}

async function uploadFiles(files) {
  const selected = [...files];
  if (!selected.length) return;
  notice.textContent = `Adding ${selected.length} ${selected.length === 1 ? "memory" : "memories"}…`;
  notice.hidden = false;
  const formData = new FormData();
  selected.forEach((file) => formData.append("files", file));
  try {
    const response = await fetch(galleryUrl("/api/upload"), {
      method: "POST",
      body: formData,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Upload failed.");
    await loadMemories();
    notice.hidden = true;
    const uploaded = result.uploaded.length;
    const rejected = result.rejected?.length || 0;
    const message = rejected
      ? `${uploaded} added · ${rejected} unsupported file(s) skipped`
      : `${uploaded} ${uploaded === 1 ? "memory" : "memories"} added`;
    showToast(message);
  } catch (error) {
    notice.textContent = error.message;
    notice.hidden = false;
  } finally {
    fileInput.value = "";
  }
}

async function deleteCurrentMemory() {
  const item = memories[activeIndex];
  if (
    !item ||
    !window.confirm(`Permanently delete “${item.name}” from the server?`)
  )
    return;
  try {
    const response = await fetch(
      galleryUrl(`/api/media/${encodeURIComponent(item.id)}`),
      { method: "DELETE" },
    );
    if (!response.ok) throw new Error("Could not delete this memory.");
    memories.splice(activeIndex, 1);
    if (!memories.length) closeViewer();
    else {
      activeIndex = Math.min(activeIndex, memories.length - 1);
      renderViewer();
    }
    renderGallery();
    showToast("Memory permanently deleted");
  } catch (error) {
    showToast(error.message);
  }
}

document
  .querySelector(".upload-trigger")
  .addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => uploadFiles(fileInput.files));
document.querySelector("#viewer-close").addEventListener("click", closeViewer);
document
  .querySelector("#viewer-prev")
  .addEventListener("click", () => stepViewer(-1));
document
  .querySelector("#viewer-next")
  .addEventListener("click", () => stepViewer(1));
document
  .querySelector("#viewer-delete")
  .addEventListener("click", deleteCurrentMemory);
document.querySelector("#sort-button").addEventListener("click", (event) => {
  newestFirst = !newestFirst;
  memories.reverse();
  event.currentTarget.innerHTML = `${newestFirst ? "Newest" : "Oldest"} first <span aria-hidden="true">⌄</span>`;
  renderGallery();
});
viewer.addEventListener("click", (event) => {
  if (event.target === viewer) closeViewer();
});
document.addEventListener("keydown", (event) => {
  if (viewer.hidden) return;
  if (event.key === "Escape") closeViewer();
  if (event.key === "ArrowLeft") stepViewer(-1);
  if (event.key === "ArrowRight") stepViewer(1);
});

window.addEventListener("dragenter", (event) => {
  event.preventDefault();
  dragDepth += 1;
  dropOverlay.classList.add("active");
});
window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("dragleave", (event) => {
  event.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) dropOverlay.classList.remove("active");
});
window.addEventListener("drop", (event) => {
  event.preventDefault();
  dragDepth = 0;
  dropOverlay.classList.remove("active");
  uploadFiles([...event.dataTransfer.files]);
});

loadMemories();
