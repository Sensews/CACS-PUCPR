import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  signInWithRedirect,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { firebaseCollections, firebaseConfig } from "./firebase-config.js";

const loginPanel = document.querySelector("[data-login-panel]");
const adminPanel = document.querySelector("[data-admin-panel]");
const loginForm = document.querySelector("[data-login-form]");
const loginMessage = document.querySelector("[data-login-message]");
const productForm = document.querySelector("[data-product-form]");
const productMessage = document.querySelector("[data-product-message]");
const adminProducts = document.querySelector("[data-admin-products]");
const newProductButton = document.querySelector("[data-new-product]");
const cancelEditButton = document.querySelector("[data-cancel-edit]");
const logoutButton = document.querySelector("[data-admin-logout]");
const productModal = document.querySelector("[data-product-modal]");
const closeProductModalButton = document.querySelector("[data-close-product-modal]");
const productModalTitle = document.querySelector("[data-product-modal-title]");

const defaultImage = "../Assets/Logos/Logo.svg";
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
let products = [];
let currentAdmin = null;

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function setMessage(element, message) {
  element.textContent = message || "";
}

function imagesFromText(value) {
  return String(value || "")
    .split(/\r?\n/)
    .map((image) => image.trim())
    .filter(Boolean);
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

function showAdmin(isAuthenticated) {
  loginPanel.hidden = isAuthenticated;
  adminPanel.hidden = !isAuthenticated;
  logoutButton.hidden = !isAuthenticated;
}

function openProductModal(product = null) {
  resetForm();

  if (product) {
    fillForm(product);
    productModalTitle.textContent = "Editar item";
  } else {
    productModalTitle.textContent = "Novo item";
  }

  productModal.hidden = false;
  document.body.classList.add("has-modal");
  productForm.elements.name.focus();
}

function closeProductModal() {
  productModal.hidden = true;
  document.body.classList.remove("has-modal");
  resetForm();
}

function resetForm() {
  productForm.reset();
  productForm.elements.id.value = "";
  setMessage(productMessage, "");
}

function fillForm(product) {
  productForm.elements.id.value = product.id;
  productForm.elements.name.value = product.name || "";
  productForm.elements.category.value = product.category || "";
  productForm.elements.price.value = product.price || "";
  productForm.elements.status.value = product.status || "";
  productForm.elements.description.value = product.description || "";
  productForm.elements.images.value = productImages(product).join("\n");
  productForm.elements.featured.checked = Boolean(product.featured);
}

function productFromForm() {
  const images = imagesFromText(productForm.elements.images.value);
  const name = productForm.elements.name.value.trim();
  const id = productForm.elements.id.value || slugify(name);

  return {
    id,
    name,
    category: productForm.elements.category.value.trim() || "Outros",
    price: productForm.elements.price.value.trim() || "Sob consulta",
    status: productForm.elements.status.value.trim() || "Disponivel",
    description: productForm.elements.description.value.trim(),
    image: images[0] || defaultImage,
    images,
    featured: productForm.elements.featured.checked,
  };
}

function validateProduct(product) {
  if (!product.id) {
    return "Informe um nome valido para gerar o ID.";
  }

  if (!product.name) {
    return "Informe o nome do produto.";
  }

  if (!product.category) {
    return "Informe a categoria.";
  }

  return "";
}

function renderAdminProducts() {
  if (products.length === 0) {
    adminProducts.innerHTML = '<p class="empty-state">Nenhum produto cadastrado.</p>';
    return;
  }

  adminProducts.innerHTML = products
    .map((product) => {
      const images = productImages(product);

      return `
        <article class="admin-product-card">
          <img src="${escapeHtml(images[0])}" alt="" />
          <div>
            <span>${escapeHtml(product.category)}</span>
            <h2>${escapeHtml(product.name)}</h2>
            <p>${escapeHtml(product.price || "Sob consulta")} - ${escapeHtml(product.status || "Disponivel")} - ${images.length} imagem${images.length === 1 ? "" : "s"}</p>
          </div>
          <div class="admin-product-actions">
            <button class="button button-secondary" type="button" data-edit-product="${escapeHtml(product.id)}" data-text="Editar">Editar</button>
            <button class="button button-secondary danger-button" type="button" data-delete-product="${escapeHtml(product.id)}" data-text="Remover">Remover</button>
          </div>
        </article>
      `;
    })
    .join("");

  adminProducts.querySelectorAll("[data-edit-product]").forEach((button) => {
    button.addEventListener("click", () => {
      const product = products.find((item) => item.id === button.dataset.editProduct);

      if (product) {
        openProductModal(product);
      }
    });
  });

  adminProducts.querySelectorAll("[data-delete-product]").forEach((button) => {
    button.addEventListener("click", async () => {
      const product = products.find((item) => item.id === button.dataset.deleteProduct);

      if (!product || !confirm(`Remover ${product.name}?`)) {
        return;
      }

      await deleteDoc(doc(db, firebaseCollections.products, product.id));
      await loadAdminProducts();
    });
  });
}

async function loadAdminProducts() {
  const snapshots = await getDocs(collection(db, firebaseCollections.products));
  products = snapshots.docs.map(normalizeProduct).sort(compareProducts);
  renderAdminProducts();
}

async function isAdminUser(user) {
  if (!user) {
    return false;
  }

  const adminSnapshot = await getDoc(doc(db, firebaseCollections.admins, user.uid));
  return adminSnapshot.exists();
}

async function handleAuthState(user) {
  setMessage(loginMessage, "");
  currentAdmin = null;

  if (!user) {
    products = [];
    renderAdminProducts();
    showAdmin(false);
    return;
  }

  const allowed = await isAdminUser(user);

  if (!allowed) {
    showAdmin(false);
    setMessage(
      loginMessage,
      `Conta Google sem permissao de admin. UID para liberar no Firebase: ${user.uid}`
    );
    return;
  }

  currentAdmin = user;
  showAdmin(true);
  await loadAdminProducts();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(loginMessage, "Abrindo login do Google...");

  try {
    await signInWithRedirect(auth, provider);
  } catch (error) {
    setMessage(loginMessage, "Nao foi possivel entrar com Google.");
  }
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const product = productFromForm();
  const validation = validateProduct(product);

  if (validation) {
    setMessage(productMessage, validation);
    return;
  }

  setMessage(productMessage, "Salvando...");

  try {
    const productExists = products.some((item) => item.id === product.id);
    const payload = {
      ...product,
      updatedAt: serverTimestamp(),
      updatedBy: currentAdmin?.uid || "",
    };

    if (!productExists) {
      payload.createdAt = serverTimestamp();
    }

    await setDoc(
      doc(db, firebaseCollections.products, product.id),
      payload,
      { merge: true }
    );
    closeProductModal();
    await loadAdminProducts();
  } catch (error) {
    setMessage(productMessage, "Nao foi possivel salvar o produto.");
  }
});

newProductButton.addEventListener("click", () => openProductModal());
cancelEditButton.addEventListener("click", closeProductModal);
closeProductModalButton.addEventListener("click", closeProductModal);

productModal.addEventListener("click", (event) => {
  if (event.target === productModal) {
    closeProductModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !productModal.hidden) {
    closeProductModal();
  }
});

logoutButton.addEventListener("click", async () => {
  await signOut(auth);
});

showAdmin(false);
getRedirectResult(auth).catch(() => {
  setMessage(loginMessage, "Nao foi possivel concluir o login com Google.");
});

onAuthStateChanged(auth, (user) => {
  handleAuthState(user).catch((error) => {
    console.error("Erro ao validar admin no Firebase:", error);
    showAdmin(false);
    const uid = user?.uid ? ` UID atual: ${user.uid}.` : "";
    const code = error?.code ? ` Codigo: ${error.code}.` : "";
    const details = error?.message ? ` Detalhe: ${error.message}` : "";
    setMessage(
      loginMessage,
      `Nao foi possivel validar o acesso admin.${uid}${code}${details} Confira se o Firestore esta ativo, se as regras foram publicadas e se existe um documento em admins com esse UID.`
    );
  });
});
