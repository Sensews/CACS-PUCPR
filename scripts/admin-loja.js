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
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { firebaseCollections, firebaseConfig } from "./firebase-config.js";
import { blogServiceEndpoint } from "./blog-service-config.js";

const loginPanel = document.querySelector("[data-login-panel]");
const adminPanel = document.querySelector("[data-admin-panel]");
const loginForm = document.querySelector("[data-login-form]");
const loginButton = loginForm.querySelector('button[type="submit"]');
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
const adminTabs = document.querySelectorAll("[data-admin-tab]");
const adminSections = document.querySelectorAll("[data-admin-section]");
const adminPosts = document.querySelector("[data-admin-posts]");
const newPostButton = document.querySelector("[data-new-post]");
const postModal = document.querySelector("[data-post-modal]");
const postForm = document.querySelector("[data-post-form]");
const postMessage = document.querySelector("[data-post-message]");
const postModalTitle = document.querySelector("[data-post-modal-title]");
const closePostModalButton = document.querySelector("[data-close-post-modal]");
const cancelPostButton = document.querySelector("[data-cancel-post]");

const defaultImage = "../Assets/Logos/Logo.svg";
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
let products = [];
let posts = [];
let currentAdmin = null;

async function notifyBlogSubscribers(post) {
  if (!blogServiceEndpoint.startsWith("https://script.google.com/macros/s/")) {
    console.warn("Aviso por e-mail ignorado: configure scripts/blog-service-config.js.");
    return;
  }

  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error("Sessão administrativa inválida.");
  }

  await fetch(blogServiceEndpoint, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: "notify",
      idToken,
      post: {
        id: post.id,
        title: post.title,
        summary: post.summary,
      },
    }),
  });
}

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

function selectAdminSection(sectionName) {
  adminTabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.adminTab === sectionName);
  });
  adminSections.forEach((section) => {
    section.hidden = section.dataset.adminSection !== sectionName;
  });
}

function normalizePost(snapshot) {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    title: data.title || "",
    category: data.category || "CACS",
    summary: data.summary || "",
    content: data.content || "",
    coverImage: data.coverImage || "",
    authorName: data.authorName || "CACS PUCPR",
    published: Boolean(data.published),
    createdAt: data.createdAt?.toMillis?.() || 0,
    publishedAt: data.publishedAt?.toMillis?.() || 0,
  };
}

function comparePosts(first, second) {
  return (second.publishedAt || second.createdAt) - (first.publishedAt || first.createdAt)
    || first.title.localeCompare(second.title, "pt-BR");
}

function resetPostForm() {
  postForm.reset();
  postForm.elements.id.value = "";
  setMessage(postMessage, "");
}

function fillPostForm(post) {
  postForm.elements.id.value = post.id;
  postForm.elements.title.value = post.title;
  postForm.elements.category.value = post.category;
  postForm.elements.summary.value = post.summary;
  postForm.elements.content.value = post.content;
  postForm.elements.coverImage.value = post.coverImage;
  postForm.elements.authorName.value = post.authorName;
  postForm.elements.published.checked = post.published;
}

function openPostModal(post = null) {
  resetPostForm();

  if (post) {
    fillPostForm(post);
    postModalTitle.textContent = "Editar postagem";
  } else {
    postModalTitle.textContent = "Nova postagem";
  }

  postModal.hidden = false;
  document.body.classList.add("has-modal");
  postForm.elements.title.focus();
}

function closePostModal() {
  postModal.hidden = true;
  document.body.classList.remove("has-modal");
  resetPostForm();
}

function postFromForm() {
  const title = postForm.elements.title.value.trim();

  return {
    id: postForm.elements.id.value || slugify(title),
    title,
    category: postForm.elements.category.value.trim() || "CACS",
    summary: postForm.elements.summary.value.trim(),
    content: postForm.elements.content.value.trim(),
    coverImage: postForm.elements.coverImage.value.trim(),
    authorName: postForm.elements.authorName.value.trim() || "CACS PUCPR",
    published: postForm.elements.published.checked,
  };
}

function validatePost(post) {
  if (!post.id || !post.title) {
    return "Informe um título válido.";
  }

  if (!post.category || !post.summary || !post.content) {
    return "Preencha categoria, resumo e conteúdo.";
  }

  return "";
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

function renderAdminPosts() {
  if (posts.length === 0) {
    adminPosts.innerHTML = '<p class="empty-state">Nenhuma postagem cadastrada.</p>';
    return;
  }

  adminPosts.innerHTML = posts
    .map(
      (post) => `
        <article class="admin-product-card admin-post-card">
          <img src="${escapeHtml(post.coverImage || defaultImage)}" alt="" />
          <div>
            <span>${escapeHtml(post.category)} · ${post.published ? "Publicado" : "Rascunho"}</span>
            <h2>${escapeHtml(post.title)}</h2>
            <p>${escapeHtml(post.summary)}</p>
          </div>
          <div class="admin-product-actions">
            <button class="button button-secondary" type="button" data-edit-post="${escapeHtml(post.id)}" data-text="Editar">Editar</button>
            <button class="button button-secondary danger-button" type="button" data-delete-post="${escapeHtml(post.id)}" data-text="Remover">Remover</button>
          </div>
        </article>
      `
    )
    .join("");

  adminPosts.querySelectorAll("[data-edit-post]").forEach((button) => {
    button.addEventListener("click", () => {
      const post = posts.find((item) => item.id === button.dataset.editPost);

      if (post) {
        openPostModal(post);
      }
    });
  });

  adminPosts.querySelectorAll("[data-delete-post]").forEach((button) => {
    button.addEventListener("click", async () => {
      const post = posts.find((item) => item.id === button.dataset.deletePost);

      if (!post || !confirm(`Remover a postagem ${post.title}?`)) {
        return;
      }

      try {
        await deleteDoc(doc(db, firebaseCollections.posts, post.id));
        await loadAdminPosts();
      } catch (error) {
        console.error("Erro ao remover postagem:", error);
        alert("Não foi possível remover a postagem. Confira as regras do Firestore.");
      }
    });
  });
}

async function loadAdminPosts() {
  const snapshots = await getDocs(collection(db, firebaseCollections.posts));
  posts = snapshots.docs.map(normalizePost).sort(comparePosts);
  renderAdminPosts();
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
    posts = [];
    renderAdminProducts();
    renderAdminPosts();
    showAdmin(false);
    return;
  }

  const allowed = await isAdminUser(user);

  if (!allowed) {
    showAdmin(false);
    setMessage(
      loginMessage,
      `Login concluido com ${user.email || "a conta Google"}, mas essa conta ainda nao e admin. Crie no Firestore o documento admins/${user.uid} e tente novamente.`
    );
    return;
  }

  currentAdmin = user;
  showAdmin(true);
  await Promise.all([loadAdminProducts(), loadAdminPosts()]);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(loginMessage, "Abrindo login do Google...");
  loginButton.disabled = true;

  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error("Erro no login Google:", error);
    const messages = {
      "auth/popup-blocked": "O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente novamente.",
      "auth/popup-closed-by-user": "A janela do Google foi fechada antes de concluir o login.",
      "auth/unauthorized-domain": `O endereco ${window.location.hostname} nao esta autorizado no Firebase Authentication. Adicione-o em Authentication > Settings > Authorized domains.`,
    };
    setMessage(
      loginMessage,
      messages[error?.code] || `Nao foi possivel entrar com Google${error?.code ? ` (${error.code})` : ""}.`
    );
  } finally {
    loginButton.disabled = false;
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

postForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const post = postFromForm();
  const validation = validatePost(post);

  if (validation) {
    setMessage(postMessage, validation);
    return;
  }

  setMessage(postMessage, "Salvando...");

  try {
    const existingPost = posts.find((item) => item.id === post.id);
    const shouldNotify = post.published && (!existingPost || !existingPost.published);
    const payload = {
      ...post,
      updatedAt: serverTimestamp(),
      updatedBy: currentAdmin?.uid || "",
    };

    if (!existingPost) {
      payload.createdAt = serverTimestamp();
    }

    if (shouldNotify) {
      payload.publishedAt = serverTimestamp();
    }

    await setDoc(doc(db, firebaseCollections.posts, post.id), payload, { merge: true });
    if (shouldNotify) {
      try {
        await notifyBlogSubscribers(post);
      } catch (notificationError) {
        console.error("Post salvo, mas o aviso por e-mail falhou:", notificationError);
      }
    }
    closePostModal();
    await loadAdminPosts();
  } catch (error) {
    console.error("Erro ao salvar postagem:", error);
    setMessage(postMessage, "Não foi possível salvar. Confira as regras do Firestore.");
  }
});

newProductButton.addEventListener("click", () => openProductModal());
cancelEditButton.addEventListener("click", closeProductModal);
closeProductModalButton.addEventListener("click", closeProductModal);
newPostButton.addEventListener("click", () => openPostModal());
cancelPostButton.addEventListener("click", closePostModal);
closePostModalButton.addEventListener("click", closePostModal);

adminTabs.forEach((tab) => {
  tab.addEventListener("click", () => selectAdminSection(tab.dataset.adminTab));
});

productModal.addEventListener("click", (event) => {
  if (event.target === productModal) {
    closeProductModal();
  }
});

postModal.addEventListener("click", (event) => {
  if (event.target === postModal) {
    closePostModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }

  if (!postModal.hidden) {
    closePostModal();
  } else if (!productModal.hidden) {
    closeProductModal();
  }
});

logoutButton.addEventListener("click", async () => {
  await signOut(auth);
});

showAdmin(false);
selectAdminSection("products");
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
