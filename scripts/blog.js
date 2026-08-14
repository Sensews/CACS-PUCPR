import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  collection,
  getDocs,
  getFirestore,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseCollections, firebaseConfig } from "./firebase-config.js";
import { blogServiceEndpoint } from "./blog-service-config.js";

const postsGrid = document.querySelector("[data-blog-posts]");
const postModal = document.querySelector("[data-blog-modal]");
const closePostModalButton = document.querySelector("[data-close-blog-modal]");
const modalCover = document.querySelector("[data-blog-modal-cover]");
const modalCategory = document.querySelector("[data-blog-modal-category]");
const modalTitle = document.querySelector("[data-blog-modal-title]");
const modalDate = document.querySelector("[data-blog-modal-date]");
const modalBody = document.querySelector("[data-blog-modal-body]");
const subscribeForm = document.querySelector("[data-blog-subscribe-form]");
const subscribeMessage = document.querySelector("[data-blog-subscribe-message]");

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
let posts = [];
let lastPostTrigger = null;

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function timestampValue(value) {
  return value?.toMillis?.() || 0;
}

function normalizePost(snapshot) {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    title: data.title || "Sem título",
    category: data.category || "CACS",
    summary: data.summary || "",
    content: data.content || "",
    coverImage: data.coverImage || "",
    authorName: data.authorName || "CACS PUCPR",
    publishedAt: timestampValue(data.publishedAt) || timestampValue(data.createdAt),
  };
}

function formatDate(timestamp) {
  if (!timestamp) {
    return "Publicação recente";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(timestamp));
}

function renderPosts() {
  if (posts.length === 0) {
    postsGrid.innerHTML = '<p class="empty-state">Ainda não há postagens publicadas.</p>';
    return;
  }

  postsGrid.innerHTML = posts
    .slice(0, 6)
    .map(
      (post) => `
        <article class="blog-card">
          <button class="blog-card-button" type="button" data-open-post="${escapeHtml(post.id)}" aria-label="Ler ${escapeHtml(post.title)}">
            ${post.coverImage ? `<img src="${escapeHtml(post.coverImage)}" alt="" loading="lazy" />` : '<div class="blog-card-placeholder" aria-hidden="true">CACS</div>'}
            <div class="blog-card-content">
              <div class="blog-card-meta">
                <span>${escapeHtml(post.category)}</span>
                <time>${escapeHtml(formatDate(post.publishedAt))}</time>
              </div>
              <h3>${escapeHtml(post.title)}</h3>
              <p>${escapeHtml(post.summary || post.content.slice(0, 180))}</p>
              <span class="blog-card-action" aria-hidden="true">Ler artigo</span>
            </div>
          </button>
        </article>
      `
    )
    .join("");

  postsGrid.querySelectorAll("[data-open-post]").forEach((button) => {
    button.addEventListener("click", () => {
      const post = posts.find((item) => item.id === button.dataset.openPost);

      if (post) {
        lastPostTrigger = button;
        openPostModal(post);
      }
    });
  });
}

function openPostModal(post) {
  modalCategory.textContent = post.category;
  modalTitle.textContent = post.title;
  modalDate.textContent = `${formatDate(post.publishedAt)} · ${post.authorName}`;
  modalBody.textContent = post.content || post.summary;
  modalCover.hidden = !post.coverImage;
  modalCover.src = post.coverImage || "";
  postModal.hidden = false;
  document.body.classList.add("has-modal");
  closePostModalButton.focus();
}

function closePostModal() {
  postModal.hidden = true;
  document.body.classList.remove("has-modal");
  lastPostTrigger?.focus();
}

async function loadPosts() {
  try {
    const publishedPosts = query(
      collection(db, firebaseCollections.posts),
      where("published", "==", true)
    );
    const snapshots = await getDocs(publishedPosts);
    posts = snapshots.docs
      .map(normalizePost)
      .sort((first, second) => second.publishedAt - first.publishedAt);
    renderPosts();
  } catch (error) {
    console.error("Erro ao carregar blog:", error);
    postsGrid.innerHTML = '<p class="empty-state">Não foi possível carregar as postagens agora.</p>';
  }
}

closePostModalButton.addEventListener("click", closePostModal);
postModal.addEventListener("click", (event) => {
  if (event.target === postModal) {
    closePostModal();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !postModal.hidden) {
    closePostModal();
  }
});

subscribeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = subscribeForm.querySelector('button[type="submit"]');
  const formData = new FormData(subscribeForm);

  submitButton.disabled = true;
  subscribeMessage.textContent = "Enviando confirmação...";

  try {
    if (!blogServiceEndpoint.startsWith("https://script.google.com/macros/s/")) {
      throw new Error("A inscrição por e-mail ainda não foi configurada.");
    }

    await fetch(blogServiceEndpoint, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "subscribe",
        email: String(formData.get("email") || ""),
        website: String(formData.get("website") || ""),
      }),
    });

    subscribeForm.reset();
    subscribeMessage.textContent = "Confira sua caixa de entrada para confirmar a inscrição.";
  } catch (error) {
    subscribeMessage.textContent = error.message || "Não foi possível realizar a inscrição agora.";
  } finally {
    submitButton.disabled = false;
  }
});

loadPosts();
