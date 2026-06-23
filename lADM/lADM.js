// ⚠️ Ajuste o caminho abaixo conforme a estrutura real do seu projeto
import { auth } from "../firebase/firebase.js";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
import {
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

const db = getFirestore();

// ══════════════════════════════════════════
//  CLOUDINARY CONFIG
// ══════════════════════════════════════════
const CLOUDINARY_CLOUD_NAME = "dlz0kj14v";
const CLOUDINARY_UPLOAD_PRESET = "bibliotech_present";


async function uploadCloudinary(file, pasta = "misc") {
  // Define o tipo de recurso: se for imagem, usa 'image', se for PDF ou outro, usa 'raw'
  const resourceType = file.type.startsWith("image/") ? "image" : "raw";
  
  // Monta a URL dinamicamente com o resourceType correto
  const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", `bibliotech/${pasta}`);

  const res = await fetch(url, { method: "POST", body: formData });
  if (!res.ok) throw new Error("Falha no upload para o Cloudinary");
  const data = await res.json();
  
  return data.secure_url;
}

// ══════════════════════════════════════════
//  LIVROS ESTÁTICOS
// ══════════════════════════════════════════
const livrosEstaticosBase = [
  { id: "relogio-de-ouro", titulo: "Relógio de Ouro", autor: "Machado de Assis", categoria: "conto", capaUrl: "../capa_livros/relogio.jpg", pdfUrl: "../livros/relogio-de-ouro-completo.pdf", descricao: "Relógio de Ouro, de Machado de Assis, narra a história de Luís Negreiros...", emoji: "⌚", isEstatico: true },
  { id: "senhora", titulo: "Senhora", autor: "José de Alencar", categoria: "romance", capaUrl: "../capa_livros/senhora.jpg", pdfUrl: "../livros/senhora.pdf", descricao: "Senhora é um romance de José de Alencar publicado em 1875...", emoji: "👑", isEstatico: true },
  { id: "dom-casmurro", titulo: "Dom Casmurro", autor: "Machado de Assis", categoria: "romance", capaUrl: "../capa_livros/domcasmurro.jpg", pdfUrl: "../livros/domcasmurro.pdf", descricao: "Dom Casmurro conta a história de Bento Santiago, o Bentinho...", emoji: "👁️", isEstatico: true },
  { id: "o-alienista", titulo: "O Alienista", autor: "Machado de Assis", categoria: "outros", capaUrl: "../capa_livros/alienista.jpg", pdfUrl: "../livros/o-alienista.pdf", descricao: "O Alienista é uma célebre obra de Machado de Assis...", emoji: "🧠", isEstatico: true },
  { id: "noite-na-taverna", titulo: "Noite na Taverna", autor: "Álvares de Azevedo", categoria: "terror", capaUrl: "../capa_livros/noite_taverna.jpg", pdfUrl: "../livros/noitena-taverna.pdf", descricao: "Noite na Taverna é um livro de contos do escritor ultraromântico...", emoji: "🍷", isEstatico: true },
  { id: "marilia-de-dirceu", titulo: "Marília de Dirceu", autor: "Tomás Antônio Gonzaga", categoria: "poesia", capaUrl: "../capa_livros/marilia.jpg", pdfUrl: "../livros/mariliadedirceu.pdf", descricao: "Marília de Dirceu é uma obra poética do arcadismo brasileiro...", emoji: "📜", isEstatico: true },
  { id: "iracema", titulo: "Iracema", autor: "José de Alencar", categoria: "romance", capaUrl: "../capa_livros/iracema.jpg", pdfUrl: "../livros/iracema.pdf", descricao: "Iracema é um dos principais romances do romantismo brasileiro...", emoji: "🏹", isEstatico: true },
  { id: "esau-e-jacob", titulo: "Esaú e Jacó", autor: "Machado de Assis", categoria: "romance", capaUrl: "../capa_livros/esau_jaco.jpg", pdfUrl: "../livros/esau-e-jaco.pdf", descricao: "Esaú e Jacó narra a história da rivalidade entre os irmãos gêmeos...", emoji: "👥", isEstatico: true },
  { id: "memorias-de-um-sargento", titulo: "Memórias de um Sargento de Milícias", autor: "Manuel Antônio de Almeida", categoria: "outros", capaUrl: "../capa_livros/sargento.jpg", pdfUrl: "../livros/memorias-de-um-sargento-de-milicias.pdf", descricao: "Memórias de um Sargento de Milícias retrata as classes baixas cariocas...", emoji: "🎖️", isEstatico: true },
  { id: "quincas-borba", titulo: "Quincas Borba", autor: "Machado de Assis", categoria: "romance", capaUrl: "../capa_livros/quincasborba.jpg", pdfUrl: "../livros/quincasborba.pdf", descricao: "Quincas Borba dá continuidade ao realismo machadiano...", emoji: "🐕", isEstatico: true },
  { id: "triste-fim-de-policarpo", titulo: "Triste Fim de Policarpo Quaresma", autor: "Lima Barreto", categoria: "historia", capaUrl: "../capa_livros/policarpo.jpg", pdfUrl: "../livros/triste-fim-de-policarpo-quaresma.pdf", descricao: "Triste Fim de Policarpo Quaresma é a obra-prima de Lima Barreto...", emoji: "🇧🇷", isEstatico: true },
];

// ══════════════════════════════════════════
//  ESTADOS GLOBAIS
// ══════════════════════════════════════════
let todosLivros = [];
let livroEmEdicaoId = null;
let capaUrlAtual = "";
let pdfUrlAtual = "";
let capaFileTemp = null;
let pdfFileTemp = null;

// ══════════════════════════════════════════
//  AUTH
// ══════════════════════════════════════════
onAuthStateChanged(auth, (user) => {
  if (user) {
    const nomeAdmin = document.getElementById("nomeAdmin");
    const fotoAdmin = document.getElementById("fotoAdmin");
    if (nomeAdmin) nomeAdmin.textContent = user.displayName || "Administrador";
    if (fotoAdmin && user.photoURL) fotoAdmin.src = user.photoURL;
    carregarAcervo();
  } else {
    window.location.href = "../index.html";
  }
});

async function carregarAcervo() {
  exibirToast("Sincronizando acervo...", false);
  try {
    const queryLivros = await getDocs(collection(db, "livros"));
    const livrosFirebase = [];
    queryLivros.forEach((docSnap) => {
      livrosFirebase.push({ id: docSnap.id, ...docSnap.data(), isEstatico: false });
    });
    todosLivros = [...livrosEstaticosBase, ...livrosFirebase];
    renderLivros(todosLivros);
  } catch (error) {
    console.error("Erro ao buscar acervo:", error);
    exibirToast("Erro ao carregar os livros.", true);
  }
}

function renderLivros(lista) {
  const grid = document.getElementById("gridLivros");
  const contagemText = document.getElementById("contagemLivros");
  if (!grid) return;
  if (contagemText) contagemText.textContent = `${lista.length} livros salvos`;

  if (lista.length === 0) {
    grid.innerHTML = `<p class="empty-row" style="grid-column:1/-1">Nenhum livro encontrado.</p>`;
    return;
  }

  grid.innerHTML = "";
  lista.forEach((livro) => {
    const temCapa = livro.capaUrl && livro.capaUrl.length > 5;
    const divCapa = temCapa
      ? `<img class="book-admin-cover" src="${livro.capaUrl}" alt="Capa"
           onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
         <div class="book-admin-placeholder" style="display:none">${livro.emoji || "📚"}</div>`
      : `<div class="book-admin-placeholder">${livro.emoji || "📚"}</div>`;

    const card = document.createElement("div");
    card.className = "book-admin-card";
    card.innerHTML = `
      ${divCapa}
      <div class="book-admin-info">
        <span class="category-badge badge-${livro.categoria || "default"}">${livro.categoria || "Geral"}</span>
        <h4 class="card-title">${livro.titulo}</h4>
        <p class="card-author">${livro.autor}</p>
      </div>
      <div class="book-admin-actions">
        <button class="edit-btn"><i class="fa-solid fa-pen"></i> Editar</button>
        <button class="del-btn" ${livro.isEstatico ? 'style="opacity:.4;cursor:not-allowed" title="Protegido"' : ""}>
          <i class="fa-solid fa-trash"></i> Excluir
        </button>
      </div>`;

    card.querySelector(".edit-btn").addEventListener("click", () => abrirModalLivro(livro.id));
    card.querySelector(".del-btn").addEventListener("click", () => excluirLivro(livro.id));

    grid.appendChild(card);
  });
}

// ══════════════════════════════════════════
//  MODAL — ABRIR / FECHAR
// ══════════════════════════════════════════
window.abrirModalLivro = function (id = null) {
  const modal = document.getElementById("modalLivro");
  if (!modal) return;

  capaFileTemp = null;
  pdfFileTemp = null;
  resetarZonaUpload("zonaCapaPreview", "livCapaFile", "capa");
  resetarZonaUpload("zonaPdfPreview", "livPdfFile", "pdf");

  if (id) {
    livroEmEdicaoId = id;
    const livro = todosLivros.find((l) => l.id === id);
    if (!livro) return;

    document.getElementById("modalLivroTitulo").innerHTML = `<i class="fa-solid fa-pen"></i> Editar Livro`;
    document.getElementById("livTitulo").value = livro.titulo || "";
    document.getElementById("livAutor").value = livro.autor || "";
    document.getElementById("livCategoria").value = livro.categoria || "";
    document.getElementById("livDescricao").value = livro.descricao || "";
    document.getElementById("livEmoji").value = livro.emoji || "📚";

    capaUrlAtual = livro.capaUrl || "";
    pdfUrlAtual = livro.pdfUrl || "";

    if (capaUrlAtual) mostrarPreviaUrl("zonaCapaPreview", capaUrlAtual, "imagem");
    if (pdfUrlAtual) mostrarPreviaUrl("zonaPdfPreview", pdfUrlAtual, "pdf");
  } else {
    livroEmEdicaoId = null;
    capaUrlAtual = "";
    pdfUrlAtual = "";
    document.getElementById("modalLivroTitulo").innerHTML = `<i class="fa-solid fa-plus"></i> Adicionar Livro`;
    ["livTitulo", "livAutor", "livDescricao", "livEmoji"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    document.getElementById("livCategoria").value = "";
  }

  modal.classList.add("open");
};

window.fecharModal = function (modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove("open");
  livroEmEdicaoId = null;
};

// ══════════════════════════════════════════
//  ZONAS DE UPLOAD
// ══════════════════════════════════════════
function resetarZonaUpload(zonaId, inputId, tipo) {
  const zona = document.getElementById(zonaId);
  const input = document.getElementById(inputId);
  if (!zona || !input) return;
  input.value = "";
  zona.innerHTML = placeholderHTML(tipo);
}

function placeholderHTML(tipo) {
  if (tipo === "capa") {
    return `<i class="fa-solid fa-image upload-icon"></i>
            <p class="upload-label">Arraste a capa ou <span class="upload-link">clique para selecionar</span></p>
            <p class="upload-hint">PNG, JPG · máx. 5 MB</p>`;
  }
  return `<i class="fa-solid fa-file-pdf upload-icon"></i>
          <p class="upload-label">Arraste o PDF ou <span class="upload-link">clique para selecionar</span></p>
          <p class="upload-hint">PDF · máx. 30 MB</p>`;
}

function mostrarPreviaUrl(zonaId, url, tipo) {
  const zona = document.getElementById(zonaId);
  if (!zona) return;
  
  if (tipo === "imagem") {
    zona.innerHTML = `
      <img src="${url}" class="upload-preview-img" alt="Prévia da capa" />
      <button type="button" class="upload-remove">
        <i class="fa-solid fa-xmark"></i> Remover
      </button>`;
  } else {
    const nome = url.startsWith("blob:") ? (pdfFileTemp ? pdfFileTemp.name : "Arquivo Selecionado.pdf") : url.split("/").pop().split("?")[0];
    zona.innerHTML = `
      <i class="fa-solid fa-file-pdf" style="font-size:28px;color:var(--red)"></i>
      <p class="upload-label" style="margin-top:6px">${decodeURIComponent(nome)}</p>
      <a href="${url}" target="_blank" class="upload-link" style="font-size:12px">Visualizar PDF</a>
      <button type="button" class="upload-remove" style="margin-top:6px">
        <i class="fa-solid fa-xmark"></i> Remover
      </button>`;
  }

  zona.querySelector(".upload-remove").addEventListener("click", (e) => {
    e.stopPropagation(); 
    if (zonaId === "zonaCapaPreview") {
      capaFileTemp = null;
      capaUrlAtual = "";
      resetarZonaUpload("zonaCapaPreview", "livCapaFile", "capa");
    } else {
      pdfFileTemp = null;
      pdfUrlAtual = "";
      resetarZonaUpload("zonaPdfPreview", "livPdfFile", "pdf");
    }
  });
}

function configurarZona(zonaId, inputId, tipo) {
  const zona = document.getElementById(zonaId);
  const input = document.getElementById(inputId);
  if (!zona || !input) return;

  const novaZona = zona.cloneNode(true);
  zona.parentNode.replaceChild(novaZona, zona);

  const novoInput = input.cloneNode(true);
  input.parentNode.replaceChild(novoInput, input);

  if(!novaZona.innerHTML.trim()){
    novaZona.innerHTML = placeholderHTML(tipo);
  }

  novaZona.addEventListener("click", () => novoInput.click());
  novaZona.addEventListener("dragover", (e) => { e.preventDefault(); novaZona.classList.add("dragover"); });
  novaZona.addEventListener("dragleave", () => novaZona.classList.remove("dragover"));
  novaZona.addEventListener("drop", (e) => {
    e.preventDefault();
    novaZona.classList.remove("dragover");
    const file = e.dataTransfer.files[0];
    if (file) processarArquivo(file, zonaId, tipo);
  });

  novoInput.addEventListener("change", () => {
    const file = novoInput.files[0];
    if (file) processarArquivo(file, zonaId, tipo);
  });
}

function processarArquivo(file, zonaId, tipo) {
  if (tipo === "capa") {
    if (!file.type.startsWith("image/")) { exibirToast("Selecione uma imagem válida.", true); return; }
    if (file.size > 5 * 1024 * 1024) { exibirToast("A imagem deve ter no máximo 5 MB.", true); return; }
    capaFileTemp = file;
    const reader = new FileReader();
    reader.onload = (e) => mostrarPreviaUrl(zonaId, e.target.result, "imagem");
    reader.readAsDataURL(file);
  } else {
    if (file.type !== "application/pdf") { exibirToast("Selecione um arquivo PDF válido.", true); return; }
    if (file.size > 30 * 1024 * 1024) { exibirToast("O PDF deve ter no máximo 30 MB.", true); return; }
    pdfFileTemp = file;
    mostrarPreviaUrl(zonaId, URL.createObjectURL(file), "pdf");
  }
}

// ══════════════════════════════════════════
//  SALVAR LIVRO
// ══════════════════════════════════════════
window.salvarLivro = async function () {
  const titulo = document.getElementById("livTitulo").value.trim();
  const autor = document.getElementById("livAutor").value.trim();
  const categoria = document.getElementById("livCategoria").value;
  const descricao = document.getElementById("livDescricao").value.trim();
  const emoji = document.getElementById("livEmoji").value.trim() || "📚";

  if (!titulo || !autor || !categoria || !descricao) {
    exibirToast("Preencha todos os campos obrigatórios (*).", true);
    return;
  }

  const btnSalvar = document.querySelector(".modal-footer .btn-primary");
  if (btnSalvar) { btnSalvar.disabled = true; btnSalvar.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Enviando...`; }

  try {
    let finalCapaUrl = capaUrlAtual;
    let finalPdfUrl = pdfUrlAtual;

    if (capaFileTemp) {
      exibirToast("Enviando capa para o Cloudinary...", false);
      finalCapaUrl = await uploadCloudinary(capaFileTemp, "capas");
    }

    if (pdfFileTemp) {
      exibirToast("Enviando PDF técnico...", false);
      finalPdfUrl = await uploadCloudinary(pdfFileTemp, "livros");
    }

    const payload = { titulo, autor, categoria, capaUrl: finalCapaUrl, pdfUrl: finalPdfUrl, descricao, emoji };

    if (livroEmEdicaoId) {
      await updateDoc(doc(db, "livros", livroEmEdicaoId), payload);
      exibirToast("Livro atualizado com sucesso!", false);
    } else {
      await addDoc(collection(db, "livros"), payload);
      exibirToast("Livro cadastrado com sucesso!", false);
    }

    fecharModal("modalLivro");
    carregarAcervo();
  } catch (error) {
    console.error(error);
    exibirToast("Erro ao processar o upload.", true);
  } finally {
    if (btnSalvar) { btnSalvar.disabled = false; btnSalvar.innerHTML = `<i class="fa-solid fa-check"></i> Salvar Livro`; }
  }
};

async function excluirLivro(id) {
  const livro = todosLivros.find((l) => l.id === id);
  if (!livro) return;
  if (livro.isEstatico) { exibirToast("Esse livro base está protegido.", true); return; }

  if (confirm(`Remover permanentemente "${livro.titulo}"?`)) {
    try {
      await deleteDoc(doc(db, "livros", id));
      exibirToast("Livro removido do acervo.", false);
      carregarAcervo();
    } catch {
      exibirToast("Erro ao deletar documento.", true);
    }
  }
}

document.getElementById("buscaLivro")?.addEventListener("input", (e) => {
  const termo = e.target.value.toLowerCase();
  renderLivros(todosLivros.filter(
    (l) => l.titulo.toLowerCase().includes(termo) || l.autor.toLowerCase().includes(termo)
  ));
});

document.getElementById("logout")?.addEventListener("click", () => {
  signOut(auth).then(() => { window.location.href = "../index.html"; });
});

function exibirToast(msg, erro = false) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.className = `toast show ${erro ? "error" : "success"}`;
  setTimeout(() => toast.classList.remove("show"), 3500);
}

document.addEventListener("DOMContentLoaded", () => {
  // Botões que antes usavam onclick inline
  document.getElementById("btnAdicionarLivro")?.addEventListener("click", () => abrirModalLivro());
  document.getElementById("btnFecharModal")?.addEventListener("click", () => fecharModal("modalLivro"));
  document.getElementById("btnCancelarModal")?.addEventListener("click", () => fecharModal("modalLivro"));
  document.getElementById("btnSalvarLivro")?.addEventListener("click", () => salvarLivro());

  // Configurar zonas de upload ao abrir o modal
  document.getElementById("modalLivro")?.addEventListener("transitionend", (e) => {
    if (e.target.id === "modalLivro" && document.getElementById("modalLivro").classList.contains("open")) {
      configurarZona("zonaCapaPreview", "livCapaFile", "capa");
      configurarZona("zonaPdfPreview", "livPdfFile", "pdf");
    }
  });
});