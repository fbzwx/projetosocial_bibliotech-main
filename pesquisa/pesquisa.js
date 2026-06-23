import { auth, db } from "../firebase/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import {
  doc, setDoc, deleteDoc, getDoc, collection, getDocs, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// ── DATA ──
let livros = [
  { id: "relogio-de-ouro", titulo: "Relógio de Ouro", autor: "Machado de Assis", categoria: "conto", capa: "../capa_livros/relogio.jpg", pdf: "../livros/relogio-de-ouro-completo.pdf", descricao: "Relógio de Ouro, de Machado de Assis, narra a história de Luís Negreiros, um homem que recebe misteriosamente um relógio de ouro sem saber quem o enviou. Intrigado e desconfiado, ele começa a suspeitar que o presente possa ter alguma relação com sua esposa, Clarinha, o que gera tensão e dúvidas dentro do casamento.", emoji: "⌚" },
  { id: "senhora", titulo: "Senhora", autor: "José de Alencar", categoria: "romance", capa: "../capa_livros/senhora.jpg", pdf: "../livros/senhora.pdf", descricao: "Senhora, de José de Alencar, é um romance que conta a história de Aurélia Camargo, uma jovem pobre que se apaixona por Fernando Seixas, um homem ambicioso e interesseiro. Após ser rejeitada por Fernando, Aurélia herda uma grande fortuna e decide se vingar.", emoji: "👑" },
  { id: "lagrima-de-mulher", titulo: "Uma Lágrima de Mulher", autor: "Aluísio Azevedo", categoria: "romance", capa: "../capa_livros/lagrima.jpg", pdf: "../livros/lagrima.pdf", descricao: "Uma Lágrima de Mulher, de Aluísio Azevedo, é uma obra que explora as emoções femininas e os dramas sociais do século XIX.", emoji: "💧" },
  { id: "o-garatuja", titulo: "O Garatuja", autor: "José de Alencar", categoria: "romance", capa: "../capa_livros/91rLDohQN7L._UF1000,1000_QL80_.jpg", pdf: "../livros/o_garatuja.pdf", descricao: "O Garatuja, de José de Alencar, é um romance histórico ambientado no Rio de Janeiro colonial. A narrative acompanha as aventuras de um personagem boêmio e irreverente.", emoji: "🖋️" },
  { id: "o-quinze", titulo: "O Quinze", autor: "Rachel de Queiroz", categoria: "regionalismo", capa: "../capa_livros/81altRKu2VL._AC_UF1000,1000_QL80_.jpg", pdf: "../livros/O-Quinze-Rachel-de-Queiroz.pdf", descricao: "O Quinze, de Rachel de Queiroz, retrata a vida de uma família nordestina durante a grande seca de 1915.", emoji: "☀️" },
  { id: "diva", titulo: "Diva", autor: "José de Alencar", categoria: "romance", capa: "../capa_livros/71m+rJT1e1L.jpg", pdf: "../livros/diva.pdf", descricao: "Diva, de José de Alencar, é um romance que narra a história de uma jovem conhecida por sua beleza e charme singular.", emoji: "🌹" },
  { id: "memorias-postumas", titulo: "Memórias Póstumas de Brás Cubas", autor: "Machado de Assis", categoria: "realismo", capa: "../capa_livros/51ceUACdbnL._SY445_SX342_ML2_.jpg", pdf: "../livros/memorias.pdf", descricao: "Memórias Póstumas de Brás Cubas, de Machado de Assis, é um romance que narra a história de Brás Cubas, um homem que, após sua morte, decide contar sua vida e suas memórias.", emoji: "💀" },
  { id: "dom-casmurro", titulo: "Dom Casmurro", autor: "Machado de Assis", categoria: "realismo", capa: "../capa_livros/dom-casmurro.jpg", pdf: "../livros/dom-casmurro.pdf", descricao: "Dom Casmurro, de Machado de Assis, narra a história de Bentinho e seu grande amor por Capitu. O romance é famoso pela questão nunca completamente resolvida: Capitu traiu ou não traiu?", emoji: "🎭" },
];

const badgeClasses = { romance: "badge-romance", conto: "badge-conto", realismo: "badge-realismo", regionalismo: "badge-regionalismo" };

async function carregarLivrosDoBanco() {
  try {
    const querySnapshot = await getDocs(collection(db, "livros"));
    querySnapshot.forEach((docSnap) => {
      const dados = docSnap.data();
      if (!livros.some(l => l.id === docSnap.id)) {
        livros.push({
          id: docSnap.id,
          titulo: dados.titulo || "Sem título",
          autor: dados.autor || "Autor Desconhecido",
          categoria: dados.categoria || "Geral",
          capa: dados.capaUrl || dados.capa || "", 
          pdf: dados.pdfUrl || dados.pdf || "",   
          descricao: dados.descricao || "Nenhuma sinopse disponível.",
          emoji: dados.categoria === "infantil" ? "🧸" : "📚"
        });
      }
    });
  } catch (error) {
    console.error("Erro ao carregar livros do Firestore para a pesquisa:", error);
  }
}

// ── AUTH ──
onAuthStateChanged(auth, async (user) => {
  if (user) {
    document.getElementById("nomeUsuario").innerText = user.displayName || "Leitor(a)";
    const foto = document.getElementById("fotoUsuario");
    if (user.photoURL) foto.src = user.photoURL;
    
    await carregarLivrosDoBanco();
    await carregarFavoritos();
  } else {
    window.location.href = "../login/login.html";
  }
});

// ── RENDER CARD ──
function criarCard(livro, favoritosSet) {
  const isFav = favoritosSet.has(livro.id);
  const div = document.createElement("div");
  div.className = "book-card";
  div.dataset.titulo = livro.titulo.toLowerCase();
  div.dataset.autor = livro.autor.toLowerCase();
  div.dataset.cat = livro.categoria;

  const temPdf = livro.pdf && livro.pdf !== "#" && livro.pdf !== "";
  const desabilitarEstilo = temPdf ? "" : 'style="opacity: 0.5; cursor: not-allowed;"';
  
  const acaoClickPdf = temPdf 
    ? `window.open('${livro.pdf}', '_blank'); event.stopPropagation();` 
    : `event.stopPropagation();`;

  div.innerHTML = `
    <div style="position:relative">
      <img class="book-cover" src="${livro.capa}" alt="${livro.titulo}"
        onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
      <div class="book-cover-placeholder" style="display:none">${livro.emoji}</div>
      <div class="card-overlay">
        <button class="overlay-btn primary" onclick="abrirModal('${livro.id}'); event.stopPropagation()">Saiba mais</button>
        <button class="overlay-btn secondary" onclick="${acaoClickPdf}" ${desabilitarEstilo}>Ler PDF</button>
      </div>
      <button class="fav-btn ${isFav ? "ativo" : ""}" id="fav-${livro.id}"
        onclick="toggleFavorito(this, '${livro.id}', '${livro.titulo.replace(/'/g,"\\'")}', '${livro.autor}', '${livro.capa}'); event.stopPropagation()">
        <i class="fa-${isFav ? "solid" : "regular"} fa-star"></i>
      </button>
    </div>
    <div class="card-info">
      <span class="category-badge ${badgeClasses[livro.categoria] || "badge-default"}">${livro.categoria}</span>
      <p class="card-title">${livro.titulo}</p>
      <p class="card-author">${livro.autor}</p>
    </div>`;

  div.addEventListener("click", () => abrirModal(livro.id));
  return div;
}

let favoritosSet = new Set();
let catAtiva = "todos";
let termoBusca = "";

function filtrar() {
  const normalizar = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const termo = normalizar(termoBusca);
  const resultado = livros.filter((l) => {
    const catOk = catAtiva === "todos" || l.categoria === catAtiva;
    const buscaOk = !termo || normalizar(l.titulo).includes(termo) || normalizar(l.autor).includes(termo);
    return catOk && buscaOk;
  });

  const grid = document.getElementById("grid");
  const vazio = document.getElementById("vazio");
  const contagem = document.getElementById("contagem");
  if (!grid) return;
  grid.innerHTML = "";

  if (resultado.length === 0) {
    if (vazio) vazio.style.display = "block";
    if (contagem) contagem.textContent = "0 livros";
  } else {
    if (vazio) vazio.style.display = "none";
    if (contagem) contagem.textContent = resultado.length + " livro" + (resultado.length !== 1 ? "s" : "");
    resultado.forEach((l) => grid.appendChild(criarCard(l, favoritosSet)));
  }
}

document.querySelectorAll(".pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    catAtiva = pill.dataset.cat;
    filtrar();
  });
});

document.getElementById("pesquisa")?.addEventListener("input", (e) => {
  termoBusca = e.target.value;
  filtrar();
});

// ── TOGGLE FAVORITOS ──
async function toggleFavorito(botao, id, titulo, autor, capa) {
  const user = auth.currentUser;
  if (!user) { alert("Faça login para favoritar livros."); return; }
  const ref = doc(db, "usuarios", user.uid, "favoritos", id);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await deleteDoc(ref);
    favoritosSet.delete(id);
    botao.classList.remove("ativo");
    botao.innerHTML = '<i class="fa-regular fa-star"></i>';
  } else {
    await setDoc(ref, { id, titulo, autor, capa });
    favoritosSet.add(id);
    botao.classList.add("ativo");
    botao.innerHTML = '<i class="fa-solid fa-star"></i>';
  }
}
window.toggleFavorito = toggleFavorito;

async function carregarFavoritos() {
  const user = auth.currentUser;
  if (!user) return;
  for (const libro of livros) {
    const ref = doc(db, "usuarios", user.uid, "favoritos", libro.id);
    const snap = await getDoc(ref);
    if (snap.exists()) favoritosSet.add(libro.id);
  }
  filtrar();
}

// ── CONTROLE DOS MODAIS MODIFICADO ──

function abrirModal(id) {
  const livro = livros.find((l) => l.id === id);
  if (!livro) return;
  
  document.getElementById("mTitle").textContent = livro.titulo;
  document.getElementById("mTitleDetail").textContent = livro.titulo;
  document.getElementById("mAuthor").textContent = livro.autor;
  document.getElementById("mDesc").textContent = livro.descricao;
  
  const badge = document.getElementById("mBadge");
  badge.textContent = livro.categoria;
  badge.className = "category-badge " + (badgeClasses[livro.categoria] || "badge-default");
  
  const cover = document.getElementById("mCover");
  const fallback = document.getElementById("mCoverFallback");
  
  if (livro.capa) {
    cover.src = livro.capa;
    cover.style.display = "block";
    fallback.style.display = "none";
  } else {
    cover.style.display = "none";
    fallback.style.display = "flex";
    fallback.textContent = livro.emoji || "📚";
  }
  
  const pdfLink = document.getElementById("mPdfLink");
  if (livro.pdf && livro.pdf !== "#" && livro.pdf !== "") {
    pdfLink.href = livro.pdf;
    pdfLink.setAttribute("target", "_blank");
    pdfLink.style.display = "inline-flex";
  } else {
    pdfLink.href = "javascript:void(0);";
    pdfLink.removeAttribute("target");
    pdfLink.style.display = "none"; 
  }

  // MODIFICAÇÃO AQUI: Atribui a função do clique dinamicamente ao botão de empréstimo
  const btnEmp = document.getElementById("mBtnEmprestimo");
  btnEmp.onclick = () => {
    fecharModal(); // Fecha o de detalhes primeiro
    abrirModalEmprestimo(livro.id, livro.titulo, livro.autor, livro.emoji);
  };
  
  document.getElementById("modalBackdrop").classList.add("open");
  document.body.style.overflow = "hidden";
}
window.abrirModal = abrirModal;

function fecharModal() {
  document.getElementById("modalBackdrop").classList.remove("open");
  document.body.style.overflow = "";
}
window.fecharModal = fecharModal;

// ── FUNÇÕES NOVAS PARA O MODAL DE EMPRÉSTIMO ──

function abrirModalEmprestimo(idLivro, tituloLivro, autorLivro, emojiLivro) {
  document.getElementById("modalLivroId").value = idLivro;
  document.getElementById("modalLivroTitulo").textContent = tituloLivro;
  document.getElementById("modalLivroAutor").textContent = autorLivro;
  document.getElementById("modalLivroEmoji").textContent = emojiLivro || "📚";

  // Preenche opcionalmente o nome do usuário se ele estiver logado
  if (auth.currentUser && auth.currentUser.displayName) {
    document.getElementById("modalNomeCompleto").value = auth.currentUser.displayName;
  }
  
  document.getElementById("modalEmprestimo").classList.add("open");
  document.body.style.overflow = "hidden";
}
window.abrirModalEmprestimo = abrirModalEmprestimo;

function fecharModalEmprestimo() {
  document.getElementById("modalEmprestimo").classList.remove("open");
  document.body.style.overflow = "";
  document.getElementById("formConfirmarEmprestimo").reset();
}
window.fecharModalEmprestimo = fecharModalEmprestimo;

// Envio do formulário salvando na coleção "emprestimos" do Firestore
document.getElementById("formConfirmarEmprestimo")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const user = auth.currentUser;
  if (!user) { alert("Faça login para realizar um empréstimo."); return; }

  const nome = document.getElementById("modalNomeCompleto").value;
  const serie = document.getElementById("modalSerie").value;
  const curso = document.getElementById("modalCurso").value;
  const livroId = document.getElementById("modalLivroId").value;
  const livroTitulo = document.getElementById("modalLivroTitulo").textContent;

  try {
    // Adiciona o pedido na coleção global de empréstimos
    await addDoc(collection(db, "emprestimos"), {
      userId: user.uid,
      usuarioEmail: user.email,
      alunoNome: nome,
      salaTurma: `${serie} - ${curso}`,
      livroId: livroId,
      livroTitulo: livroTitulo,
      status: "pendente",
      dataPedido: serverTimestamp()
    });

    alert(`Sucesso! O livro "${livroTitulo}" foi solicitado com sucesso.`);
    fecharModalEmprestimo();
  } catch (error) {
    console.error("Erro ao salvar empréstimo:", error);
    alert("Houve um erro ao processar sua solicitação. Tente novamente.");
  }
});

// Fechar modais ao clicar no fundo
document.getElementById("modalBackdrop")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) fecharModal(); });
document.getElementById("modalEmprestimo")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) fecharModalEmprestimo(); });
document.addEventListener("keydown", (e) => { 
  if (e.key === "Escape") { fecharModal(); fecharModalEmprestimo(); } 
});