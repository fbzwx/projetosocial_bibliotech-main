import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.x.x/firebase-auth.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.x.x/firebase-firestore.js";

// Inicializações do Firebase (certifique-se de que o seu app do Firebase já foi inicializado acima ou antes deste script)
const db = getFirestore();
const auth = getAuth();

// Começa com os livros estáticos (certifique-se de que 'livrosData' existe ou remova caso use 100% Firebase)
let livrosCompleto = typeof livrosData !== 'undefined' ? [...livrosData] : []; 

// 1. MONITOR DE AUTENTICAÇÃO DO USUÁRIO
onAuthStateChanged(auth, (user) => {
  if (user) {
    // Atualiza a foto e o nome do usuário na sidebar (HTML fornecido)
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
    // Busca os livros dinâmicos gerados no painel ADM para complementar a lista
    const querySnapshot = await getDocs(collection(db, "livros"));
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      // Evita duplicados adicionando à lista de verificação
      if (!livrosCompleto.some((l) => l.id === docSnap.id)) {
        livrosCompleto.push({
          id: docSnap.id,
          titulo: data.titulo,
          autor: data.autor,
          categoria: data.categoria,
          capa: data.capaUrl || "../capa_livros/placeholder.jpg",
          pdf: data.pdfUrl || "",
          descricao: data.descricao || "",
        });
      }
    });

    // Busca a lista de IDs favoritados do usuário autenticado
    const favSnapshot = await getDocs(collection(db, "usuarios", user.uid, "favoritos"));
    const idsFavoritos = [];
    favSnapshot.forEach((d) => idsFavoritos.push(d.id));

    // Filtra a lista mestre contendo tanto os fixos quanto os novos criados no ADM
    const livrosFavoritadosParaExibir = livrosCompleto.filter((livro) =>
      idsFavoritos.includes(livro.id)
    );

    // Envia essa lista filtrada para renderizar na tela
    renderFavoritos(livrosFavoritadosParaExibir);
  } catch (error) {
    console.error("Erro ao sincronizar favoritos dinâmicos:", error);
    // Em caso de erro, remove o loading para não travar a tela infinitamente
    document.getElementById("loading").style.display = "none";
  }
}

// 3. FUNÇÃO QUE DESENHA OS LIVROS NO HTML (O que estava faltando)
function renderFavoritos(livros) {
  const grid = document.getElementById("grid");
  const loading = document.getElementById("loading");
  const vazio = document.getElementById("vazio");
  const contagem = document.getElementById("contagem");

  // O SEGREDO: Esconde o estado de carregamento assim que os dados chegam
  if (loading) loading.style.display = "none";

  // Atualiza o contador de livros da toolbar
  if (contagem) contagem.innerText = `${livros.length} ${livros.length === 1 ? 'livro' : 'livros'}`;

  // Se a lista de favoritos estiver vazia
  if (livros.length === 0) {
    if (vazio) vazio.style.display = "block"; // Exibe o Empty State do seu HTML
    if (grid) grid.innerHTML = "";
    return;
  }

  // Se houver favoritos, esconde o vazio e renderiza os cards
  if (vazio) vazio.style.display = "none";

  if (grid) {
    grid.innerHTML = livros.map((livro) => {
      // Define a badge de categoria baseado no seu CSS
      const classeBadge = `badge-${livro.categoria ? livro.categoria.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : 'realismo'}`;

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

// 4. LÓGICA DO MODAL (Para funcionar ao clicar no card)
window.abrirModal = function(livro) {
  const backdrop = document.getElementById("modalBackdrop");
  document.getElementById("mTitle").innerText = livro.titulo;
  document.getElementById("mTitleDetail").innerText = livro.titulo;
  document.getElementById("mAuthor").innerText = livro.autor;
  document.getElementById("mDesc").innerText = livro.descricao || "Nenhuma descrição disponível.";
  
  const badge = document.getElementById("mBadge");
  badge.innerText = livro.categoria || "Geral";
  badge.className = `category-badge badge-${livro.categoria ? livro.categoria.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : 'realismo'}`;

  const imgCover = document.getElementById("mCover");
  const fallbackCover = document.getElementById("mCoverFallback");
  imgCover.src = livro.capa;
  imgCover.style.display = 'block';
  fallbackCover.style.display = 'none';

  const pdfLink = document.getElementById("mPdfLink");
  if (livro.pdf) {
    pdfLink.href = livro.pdf;
    pdfLink.style.display = "inline-flex";
  } else {
    pdfLink.style.display = "none";
  }

  backdrop.classList.add("open");
}

window.fecharModal = function() {
  document.getElementById("modalBackdrop").classList.remove("open");
}

// 5. LÓGICA DO LOGOUT
document.getElementById("logout")?.addEventListener("click", () => {
  auth.signOut().then(() => {
    window.location.href = "../login.html";
  });
});