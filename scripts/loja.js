import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  collection,
  getDocs,
  getFirestore,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseCollections, firebaseConfig } from "./firebase-config.js";

const productsGrid = document.querySelector("[data-products-grid]");
const filtersContainer = document.querySelector("[data-store-filters]");
const storeModal = document.querySelector("[data-store-modal]");
const closeStoreModalButton = document.querySelector("[data-close-store-modal]");
const storeModalImage = document.querySelector("[data-store-modal-image]");
const storeModalThumbs = document.querySelector("[data-store-modal-thumbs]");
const storeModalCategory = document.querySelector("[data-store-modal-category]");
const storeModalTitle = document.querySelector("[data-store-modal-title]");
const storeModalDescription = document.querySelector("[data-store-modal-description]");
const storeModalPrice = document.querySelector("[data-store-modal-price]");
const storeModalStatus = document.querySelector("[data-store-modal-status]");
const storeModalOrder = document.querySelector("[data-store-modal-order]");
const openImageZoomButton = document.querySelector("[data-open-image-zoom]");
const imageZoomModal = document.querySelector("[data-image-zoom-modal]");
const imageZoom = document.querySelector("[data-image-zoom]");
const closeImageZoomButton = document.querySelector("[data-close-image-zoom]");

const defaultImage = "../Assets/Logos/Logo.svg";
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
let products = [];
let activeCategory = "Todos";

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function productImages(product) {
  if (Array.isArray(product.images) && product.images.length) {
    return product.images;
  }

  return [product.image || defaultImage];
}

function normalizeProduct(snapshot) {
  const data = snapshot.data();
  const images = Array.isArray(data.images) ? data.images.filter(Boolean) : [];

  return {
    id: snapshot.id,
    name: data.name || "",
    category: data.category || "Outros",
    price: data.price || "Sob consulta",
    status: data.status || "Disponivel",
    description: data.description || "",
    image: images[0] || data.image || defaultImage,
    images: images.length ? images : [data.image || defaultImage],
    featured: Boolean(data.featured),
    createdAt: data.createdAt?.toMillis?.() || 0,
  };
}

function compareProducts(first, second) {
  if (first.featured !== second.featured) {
    return first.featured ? -1 : 1;
  }

  if (first.createdAt !== second.createdAt) {
    return second.createdAt - first.createdAt;
  }

  return first.name.localeCompare(second.name, "pt-BR");
}

function categoriesFromProducts(items) {
  return ["Todos", ...new Set(items.map((product) => product.category).filter(Boolean))];
}

function renderFilters() {
  filtersContainer.innerHTML = categoriesFromProducts(products)
    .map(
      (category) => `
        <button class="store-filter ${category === activeCategory ? "is-active" : ""}" type="button" data-category="${escapeHtml(category)}">
          ${escapeHtml(category)}
        </button>
      `
    )
    .join("");

  filtersContainer.querySelectorAll("[data-category]").forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.category;
      renderStore();
    });
  });
}

function renderProduct(product) {
  const images = productImages(product);

  return `
    <article class="product-card ${product.featured ? "is-featured" : ""}">
      <button class="product-card-button" type="button" data-product-id="${escapeHtml(product.id)}">
        <div class="product-media">
          <img src="${escapeHtml(images[0])}" alt="" loading="lazy" />
          ${images.length > 1 ? `<span class="product-image-count">${images.length} imagens</span>` : ""}
        </div>
        <div class="product-info">
          <div>
            <span class="product-category">${escapeHtml(product.category)}</span>
            <h2>${escapeHtml(product.name)}</h2>
            <p>${escapeHtml(product.description || "Clique para ver detalhes, imagens e informacoes de pedido.")}</p>
          </div>
          <div class="product-footer">
            <strong>${escapeHtml(product.price || "Sob consulta")}</strong>
            <span>${escapeHtml(product.status || "Disponivel")}</span>
          </div>
        </div>
      </button>
    </article>
  `;
}

function renderStore() {
  const visibleProducts = activeCategory === "Todos"
    ? products
    : products.filter((product) => product.category === activeCategory);

  renderFilters();

  if (visibleProducts.length === 0) {
    productsGrid.innerHTML = '<p class="empty-state">Nenhum produto cadastrado nessa categoria.</p>';
    return;
  }

  productsGrid.innerHTML = visibleProducts.map(renderProduct).join("");
  productsGrid.querySelectorAll("[data-product-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const product = products.find((item) => item.id === button.dataset.productId);

      if (product) {
        openStoreModal(product);
      }
    });
  });
}

function setModalImage(image) {
  storeModalImage.src = image || defaultImage;
}

function openStoreModal(product) {
  const images = productImages(product);
  const subject = encodeURIComponent(`Pedido Loja CACS - ${product.name}`);

  setModalImage(images[0]);
  storeModalCategory.textContent = product.category || "Produto";
  storeModalTitle.textContent = product.name || "Produto";
  storeModalDescription.textContent = product.description || "Fale com o CA para confirmar disponibilidade, valores, tamanhos e retirada.";
  storeModalPrice.textContent = product.price || "Sob consulta";
  storeModalStatus.textContent = product.status || "Disponivel";
  storeModalOrder.href = `mailto:contato@cacs-pucpr.dev?subject=${subject}`;

  storeModalThumbs.innerHTML = images
    .map(
      (image, index) => `
        <button class="store-modal-thumb ${index === 0 ? "is-active" : ""}" type="button" data-modal-image="${escapeHtml(image)}">
          <img src="${escapeHtml(image)}" alt="" />
        </button>
      `
    )
    .join("");

  storeModalThumbs.querySelectorAll("[data-modal-image]").forEach((button) => {
    button.addEventListener("click", () => {
      setModalImage(button.dataset.modalImage);
      storeModalThumbs.querySelectorAll(".is-active").forEach((active) => active.classList.remove("is-active"));
      button.classList.add("is-active");
    });
  });

  storeModal.hidden = false;
  document.body.classList.add("has-modal");
  closeStoreModalButton.focus();
}

function closeStoreModal() {
  storeModal.hidden = true;
  closeImageZoom();
  document.body.classList.remove("has-modal");
}

function openImageZoom() {
  imageZoom.src = storeModalImage.src || defaultImage;
  imageZoomModal.hidden = false;
  document.body.classList.add("has-image-zoom");
  closeImageZoomButton.focus();
}

function closeImageZoom() {
  imageZoomModal.hidden = true;
  document.body.classList.remove("has-image-zoom");
}

async function loadProducts() {
  productsGrid.innerHTML = '<p class="empty-state">Carregando produtos...</p>';

  try {
    const snapshots = await getDocs(collection(db, firebaseCollections.products));
    products = snapshots.docs.map(normalizeProduct).sort(compareProducts);
  } catch (error) {
    productsGrid.innerHTML = '<p class="empty-state">Nao foi possivel carregar a loja agora.</p>';
    return;
  }

  renderStore();
}

closeStoreModalButton.addEventListener("click", closeStoreModal);
openImageZoomButton.addEventListener("click", openImageZoom);
closeImageZoomButton.addEventListener("click", closeImageZoom);

storeModal.addEventListener("click", (event) => {
  if (event.target === storeModal) {
    closeStoreModal();
  }
});

imageZoomModal.addEventListener("click", (event) => {
  if (event.target === imageZoomModal) {
    closeImageZoom();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }

  if (!imageZoomModal.hidden) {
    closeImageZoom();
    return;
  }

  if (!storeModal.hidden) {
    closeStoreModal();
  }
});

loadProducts();
