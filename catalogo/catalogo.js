import { db, auth } from "../firebase/firebase.js";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// Lista que vai guardar TODOS os livros reunidos
let livros = [];

const livrosEstaticosBase = [
  {
    id: "relogio-de-ouro",
    titulo: "Relógio de Ouro",
    autor: "Machado de Assis",
    categoria: "conto",
    capa: "../capa_livros/relogio.jpg",
    pdf: "../livros/relogio-de-ouro-completo.pdf",
    descricao:
      "Relógio de Ouro, de Machado de Assis, narra a história de Luís Negreiros, um homem que recebe misteriosamente um relógio de ouro sem saber quem o enviou. Intrigado e desconfiado, ele começa a suspeitar que o presente possa ter alguma relação com sua esposa, Clarinha, o que gera tensão e dúvidas dentro do casamento.",
    emoji: "⌚",
  },
  {
    id: "senhora",
    titulo: "Senhora",
    autor: "José de Alencar",
    categoria: "romance",
    capa: "../capa_livros/senhora.jpg",
    pdf: "../livros/senhora.pdf",
    descricao:
      "Senhora, de José de Alencar, é um romance que conta a história de Aurélia Camargo, uma jovem pobre que se apaixona por Fernando Seixas, um homem ambicioso e interesseiro. Após ser rejeitada por Fernando, Aurélia herda uma grande fortuna e decide se vingar.",
    emoji: "👑",
  },
];

// Mapeamento de classes CSS para badges de categorias
const badgeClasses = {
  romance: "badge-romance",
  conto: "badge-conto",
  realismo: "badge-realismo",
  regionalismo: "badge-regionalismo",
  fantasia: "badge-fantasia",
  ficcao: "badge-ficcao",
  terror: "badge-terror",
  poesia: "badge-poesia",
  outros: "badge-outros",
};

async function inicializarCatalogo() {
  try {
    // 1. Começa trazendo os livros estáticos padrão
    livros = [...livrosEstaticosBase];

    // 2. Busca os livros novos cadastrados no Firestore
    const querySnapshot = await getDocs(collection(db, "livros"));

    querySnapshot.forEach((docSnap) => {
      const dados = docSnap.data();
      // Evita duplicar caso o ID já exista
      if (!livros.some((l) => l.id === docSnap.id)) {
        livros.push({
          id: docSnap.id,
          titulo: dados.titulo || "Sem título",
          autor: dados.autor || "Autor Desconhecido",
          categoria: dados.categoria || "Geral",
          capa: dados.capaUrl || dados.capa || "../capa_livros/placeholder.jpg",
          pdf: dados.pdfUrl || dados.pdf || "",
          descricao: dados.descricao || "Nenhuma sinopse disponível.",
          emoji: dados.categoria === "infantil" ? "🧸" : "📚",
        });
      }
    });

    // 3. Renderiza a lista completa no ID correto ("grid")
    renderizarCards(livros);
    configurarFiltros();
  } catch (error) {
    console.error("Erro ao carregar livros do Firebase no catálogo:", error);
    // Caso o Firebase falhe, renderiza os estáticos
    renderizarCards(livrosEstaticosBase);
  }
}

function renderizarCards(listaLivros) {
  const container = document.getElementById("grid"); // ID corrigido para bater com o HTML
  const vazio = document.getElementById("vazio");
  const contagem = document.getElementById("contagem");

  if (!container) return;
  container.innerHTML = "";

  if (contagem) {
    contagem.textContent = `${listaLivros.length} livro${listaLivros.length !== 1 ? "s" : ""}`;
  }

  if (listaLivros.length === 0) {
    if (vazio) vazio.style.display = "block";
    return;
  } else {
    if (vazio) vazio.style.display = "none";
  }

  listaLivros.forEach((livro) => {
    const card = document.createElement("div");
    card.className = "book-card";
    card.innerHTML = `
      <div class="book-cover-wrapper" onclick="abrirModal('${livro.id}')">
        <img src="${livro.capa}" alt="${livro.titulo}" class="book-cover" onerror="this.src='../capa_livros/placeholder.jpg'">
      </div>
      <div class="book-info">
        <span class="category-badge ${badgeClasses[livro.categoria] || "badge-default"}">${livro.categoria}</span>
        <h3 class="book-title" onclick="abrirModal('${livro.id}')">${livro.titulo}</h3>
        <p class="book-author">${livro.autor}</p>
        
        <div class="card-footer-actions" style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
           <button class="btn-favoritar" onclick="alternarFavorito('${livro.id}')" style="background:none; border:none; cursor:pointer; font-size:18px; color: var(--gold);">
              <i class="fa-regular fa-star" id="star-${livro.id}"></i>
           </button>
        </div>
      </div>
    `;
    container.appendChild(card);
  });

  verificarEstrelasFavoritas();
}

// ── FUNÇÃO DE FILTROS E PESQUISA (Para ativar a toolbar do seu HTML) ──
function configurarFiltros() {
  const buscaInput = document.getElementById("busca");
  const pills = document.querySelectorAll(".pill");
  let categoriaAtiva = "todos";

  const aplicarFiltros = () => {
    const termo = buscaInput ? buscaInput.value.toLowerCase() : "";

    const filtrados = livros.filter((livro) => {
      const matchesBusca =
        livro.titulo.toLowerCase().includes(termo) ||
        livro.autor.toLowerCase().includes(termo);
      const matchesCategoria =
        categoriaAtiva === "todos" ||
        livro.categoria.toLowerCase() === categoriaAtiva;
      return matchesBusca && matchesCategoria;
    });

    renderizarCards(filtrados);
  };

  buscaInput?.addEventListener("input", aplicarFiltros);

  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      pills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      categoriaAtiva = pill.getAttribute("data-cat").toLowerCase();
      aplicarFiltros();
    });
  });
}

// ── FUNÇÃO PARA FAVORITAR NO FIRESTORE ──
window.alternarFavorito = async function (livroId) {
  const user = auth.currentUser;
  if (!user) {
    alert("Você precisa estar logado para favoritar livros!");
    return;
  }

  const favRef = doc(db, "usuarios", user.uid, "favoritos", livroId);
  const favSnap = await getDoc(favRef);
  const iconeEstrela = document.getElementById(`star-${livroId}`);

  if (favSnap.exists()) {
    await deleteDoc(favRef);
    if (iconeEstrela) {
      iconeEstrela.className = "fa-regular fa-star";
    }
  } else {
    await setDoc(favRef, { favoritadoEm: new Date() });
    if (iconeEstrela) {
      iconeEstrela.className = "fa-solid fa-star";
    }
  }
};

// Atualiza o desenho das estrelas com base no banco
async function verificarEstrelasFavoritas() {
  auth.onAuthStateChanged(async (user) => {
    if (!user) return;
    for (const livro of livros) {
      const favRef = doc(db, "usuarios", user.uid, "favoritos", livro.id);
      const favSnap = await getDoc(favRef);
      const iconeEstrela = document.getElementById(`star-${livro.id}`);
      if (favSnap.exists() && iconeEstrela) {
        iconeEstrela.className = "fa-solid fa-star";
      }
    }
  });
}

// ── FUNÇÕES DO MODAL (DETALHES DO LIVRO) ──
window.abrirModal = function (id) {
  const livro = livros.find((l) => l.id === id);
  if (!livro) return;

  document.getElementById("mTitle").textContent = livro.titulo;
  document.getElementById("mTitleDetail").textContent = livro.titulo;
  document.getElementById("mAuthor").textContent = livro.autor;
  document.getElementById("mDesc").textContent = livro.descricao;

  const badge = document.getElementById("mBadge");
  if (badge) {
    badge.textContent = livro.categoria;
    badge.className =
      "category-badge " + (badgeClasses[livro.categoria] || "badge-default");
  }

  const cover = document.getElementById("mCover");
  const fallback = document.getElementById("mCoverFallback");

  if (livro.capa) {
    if (cover) {
      cover.src = livro.capa;
      cover.style.display = "block";
    }
    if (fallback) fallback.style.display = "none";
  } else {
    if (cover) cover.style.display = "none";
    if (fallback) {
      fallback.style.display = "flex";
      fallback.textContent = livro.emoji || "📚";
    }
  }

  const pdfLink = document.getElementById("mPdfLink");
  if (pdfLink) {
    if (livro.pdf && livro.pdf !== "#" && livro.pdf !== "") {
      pdfLink.href = livro.pdf;
      pdfLink.style.display = "inline-flex";
    } else {
      pdfLink.style.display = "none";
    }
  }

  document.getElementById("modalBackdrop").classList.add("open");
};

window.fecharModal = function () {
  document.getElementById("modalBackdrop").classList.remove("open");
};

// Sincroniza fechar o modal clicando fora
document.getElementById("modalBackdrop")?.addEventListener("click", (e) => {
  if (e.target === e.currentTarget) window.fecharModal();
});

// Carrega tudo ao iniciar a página
document.addEventListener("DOMContentLoaded", inicializarCatalogo);
