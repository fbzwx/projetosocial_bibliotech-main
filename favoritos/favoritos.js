import { db, auth } from "../firebase/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// Lista que vai guardar os livros reunidos (conforme seu padrão do catálogo)
let livrosCompleto = [];

// 1. MONITOR DE AUTENTICAÇÃO DO USUÁRIO
onAuthStateChanged(auth, (user) => {
  if (user) {
    // Atualiza os dados do usuário na barra lateral
    const fotoUsuario = document.getElementById("fotoUsuario");
    const nomeUsuario = document.getElementById("nomeUsuario");
    
    if (nomeUsuario) nomeUsuario.innerText = user.displayName || user.email;
    if (fotoUsuario && user.photoURL) fotoUsuario.src = user.photoURL;
    
    // Inicia a sincronização e carregamento dos favoritos
    carregarTodosOsLivrosEFiltrarFavoritos(user);
  } else {
    // Caso não esteja logado, redireciona para a tela de login
    window.location.href = "../login.html";
  }
});

// 2. FUNÇÃO PRINCIPAL DE CARREGAMENTO E FILTRO
async function carregarTodosOsLivrosEFiltrarFavoritos(user) {
  try {
    // Limpa a lista para evitar duplicados caso a função rode mais de uma vez
    livrosCompleto = [];

    // Busca os livros dinâmicos gerados no painel ADM
    const querySnapshot = await getDocs(collection(db, "livros"));
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      livrosCompleto.push({
        id: docSnap.id,
        titulo: data.titulo,
        autor: data.autor,
        categoria: data.categoria,
        capa: data.capaUrl || "../capa_livros/placeholder.jpg",
        pdf: data.pdfUrl || "",
        descricao: data.descricao || "",
      });
    });

    // Busca a lista de IDs favoritados do usuário autenticado
    const favSnapshot = await getDocs(collection(db, "usuarios", user.uid, "favoritos"));
    const idsFavoritos = [];
    favSnapshot.forEach((d) => idsFavoritos.push(d.id));

    // Filtra a lista mestre contendo apenas os que o usuário favoritou
    const livrosFavoritadosParaExibir = livrosCompleto.filter((livro) =>
      idsFavoritos.includes(livro.id)
    );

    // Envia essa lista filtrada para renderizar na tela
    renderFavoritos(livrosFavoritadosParaExibir);
  } catch (error) {
    console.error("Erro ao sincronizar favoritos:", error);
    // Em caso de erro, remove o loading para não travar a tela infinitamente
    const loading = document.getElementById("loading");
    if (loading) loading.style.display = "none";
  }
}

// 3. FUNÇÃO QUE DESENHA OS LIVROS NO HTML
function renderFavoritos(livros) {
  const grid = document.getElementById("grid");
  const loading = document.getElementById("loading");
  const vazio = document.getElementById("vazio");
  const contagem = document.getElementById("contagem");

  // Esconde o estado de carregamento assim que os dados chegam
  if (loading) loading.style.display = "none";

  // Atualiza o contador de livros da toolbar
  if (contagem) contagem.innerText = `${livros.length} ${livros.length === 1 ? 'livro' : 'livros'}`;

  // Se a lista de favoritos estiver vazia
  if (livros.length === 0) {
    if (vazio) vazio.style.display = "block"; // Exibe o seu container de Nenhum Favorito
    if (grid) grid.innerHTML = "";
    return;
  }

  // Se houver favoritos, esconde a mensagem de vazio e renderiza os cards
  if (vazio) vazio.style.display = "none";

  if (grid) {
    // Classes de mapeamento de badges de acordo com o seu CSS corporativo
    const badgeClasses = {
      conto: "badge-conto",
      romance: "badge-romance",
      realismo: "badge-realismo"
    };

    grid.innerHTML = livros.map((livro) => {
      const classeBadge = badgeClasses[livro.categoria?.toLowerCase()] || "badge-realismo";

      return `
        <div class="book-card" onclick="abrirModal(${JSON.stringify(livro).replace(/"/g, '&quot;')})">
          <button class="fav-remove-btn" title="Remover dos favoritos">
            <i class="fa-solid fa-star"></i>
          </button>
          
          <img class="book-cover" src="${livro.capa}" alt="Capa do livro ${livro.titulo}" 
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
          <div class="book-cover-placeholder" style="display:none">📚</div>

          <div class="card-overlay">
            <button class="overlay-btn primary"><i class="fa-solid fa-book-open"></i> Ler</button>
            <button class="overlay-btn secondary"><i class="fa-solid fa-info"></i> Info</button>
          </div>

          <div class="card-info">
            <span class="category-badge ${classeBadge}">${livro.categoria || 'Geral'}</span>
            <h3 class="card-title">${livro.titulo}</h3>
            <p class="card-author">${livro.autor}</p>
          </div>
        </div>
      `;
    }).join("");
  }
}

// 4. LÓGICA DO MODAL (Igual ao que você usa nas outras telas para manter o comportamento)
window.abrirModal = function(livro) {
  const backdrop = document.getElementById("modalBackdrop");
  document.getElementById("mTitle").innerText = livro.titulo;
  document.getElementById("mTitleDetail").innerText = livro.titulo;
  document.getElementById("mAuthor").innerText = livro.autor;
  document.getElementById("mDesc").innerText = livro.descricao || "Nenhuma descrição disponível.";
  
  const badge = document.getElementById("mBadge");
  if (badge) {
    const badgeClasses = {
      conto: "badge-conto",
      romance: "badge-romance",
      realismo: "badge-realismo"
    };
    badge.innerText = livro.categoria || "Geral";
    badge.className = `category-badge ${badgeClasses[livro.categoria?.toLowerCase()] || 'badge-realismo'}`;
  }

  const imgCover = document.getElementById("mCover");
  const fallbackCover = document.getElementById("mCoverFallback");
  if (imgCover && fallbackCover) {
    imgCover.src = livro.capa;
    imgCover.style.display = 'block';
    fallbackCover.style.display = 'none';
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

  backdrop.classList.add("open");
  document.body.style.overflow = "hidden";
}

window.fecharModal = function() {
  document.getElementById("modalBackdrop").classList.remove("open");
  document.body.style.overflow = "";
}

// 5. LÓGICA DO LOGOUT
document.getElementById("logout")?.addEventListener("click", () => {
  auth.signOut().then(() => {
    window.location.href = "../login.html";
  });
});