import { auth, db } from "../firebase/firebase.js"; // IMPORTAÇÃO LIMPA DO CONFIG ORIGINAL
import {
  collection,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-storage.js";
import {
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

// Inicialização do Firebase Storage para upload de mídia
const storage = getStorage();

// --- ESTADOS GLOBAIS ---
let todosLivros = [];
let todosEmprestimos = [];
let filtroStatusAtual = "todos";
let livroEmEdicaoId = null;

// --- ELEMENTOS DO DOM ---
const obterToast = () => document.getElementById("toast");

// --- INICIALIZAÇÃO E CONTROLE DE ACESSO ---
const EMAIL_ADMINISTRADOR = "bibliotecheeeppbl@gmail.com".toLowerCase().trim();

onAuthStateChanged(auth, (user) => {
  // VERIFICAÇÃO DE SEGURANÇA: Só entra se estiver logado E o e-mail for o do ADM
  if (user && user.email.toLowerCase().trim() === EMAIL_ADMINISTRADOR) {
    // Mapeia os elementos do perfil ajustados ao novo HTML
    const nomeAdmin = document.getElementById("nomeAdmin");
    const fotoAdmin = document.getElementById("fotoAdmin");
    const btnLogout = document.getElementById("logout");

    // Injeta os dados reais vindos da autenticação
    if (nomeAdmin) nomeAdmin.textContent = user.displayName || "Administrador";
    if (fotoAdmin && user.photoURL) fotoAdmin.src = user.photoURL;

    // Configura o clique do botão de logout interno do card de perfil
    if (btnLogout) {
      btnLogout.onclick = async () => {
        try {
          await signOut(auth);
          window.location.href = "../cadastro.html";
        } catch (error) {
          console.error("Erro ao sair:", error);
          alert("Erro ao tentar fazer logout.");
        }
      };
    }

    // Carrega os dados do painel normalmente
    escutarColecoes();
  } else {
    // Se não for o ADM, expulsa imediatamente para a tela de login/cadastro
    window.location.href = "../cadastro.html";
  }
});

// --- CONTROLE DE MENUS E SEÇÕES (ABAS) ---
function inicializarMenu() {
  const links = document.querySelectorAll(".nav-link");
  const secoes = document.querySelectorAll(".content-section");

  links.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const targetSection = link.getAttribute("data-target");

      links.forEach((l) => l.classList.remove("active"));
      secoes.forEach((s) => s.classList.remove("active"));

      link.classList.add("active");
      const secaoAlvo = document.getElementById(targetSection);
      if (secaoAlvo) secaoAlvo.classList.add("active");
    });
  });
}

// --- INTEGRAÇÃO EM TEMPO REAL / CARREGAMENTO DE DADOS ---
async function escutarColecoes() {
  try {
    // Busca assíncrona simples (pode ser trocada por onSnapshot posteriormente)
    const livrosSnap = await getDocs(collection(db, "livros"));
    todosLivros = [];
    livrosSnap.forEach((doc) => {
      todosLivros.push({ id: doc.id, ...doc.data() });
    });

    const emprestimosSnap = await getDocs(collection(db, "emprestimos"));
    todosEmprestimos = [];
    emprestimosSnap.forEach((doc) => {
      todosEmprestimos.push({ id: doc.id, ...doc.data() });
    });

    // Renderiza todos os componentes do Dashboard
    renderizarContadores();
    renderRecentesDashboard();
    renderizarListaLivros();
    renderizarListaEmprestimos();
    renderizarAnuncios();
    inicializarMenu();
  } catch (error) {
    console.error("Erro ao carregar banco de dados:", error);
    mostrarToast("Erro ao sincronizar dados com o Firebase.", "danger");
  }
}

function renderLivros(listaDeLivros) {
  // 1. Atualiza o contador com o total de livros filtrados ou gerais
  const contadorEl = document.getElementById("totalLivros") || document.getElementById("statTotalLivros");
  if (contadorEl) {
    contadorEl.textContent = listaDeLivros.length;
  }

  const container = document.getElementById("seuContainerDeLivros");
  if (!container) return;
  container.innerHTML = ""; 
  
  listaDeLivros.forEach(livro => {
     // ... renderização dos cards ou linhas da tabela
  });
}

// --- ANÚNCIOS / COMUNICADOS ---
async function renderizarAnuncios() {
  const container = document.getElementById("listaAnuncios");
  if (!container) return;

  try {
    const snap = await getDocs(collection(db, "anuncios"));
    container.innerHTML = "";

    if (snap.empty) {
      container.innerHTML =
        "<p class='empty-text'>Nenhum comunicado ativo na plataforma.</p>";
      return;
    }

    snap.forEach((docSnap) => {
      const anu = docSnap.data();
      const dataFormatada = anu.dataCriacao
        ? new Date(anu.dataCriacao).toLocaleDateString("pt-BR")
        : "—";

      container.innerHTML += `
        <div class="anuncio-card alert-${anu.tipo || "info"}">
          <div class="anuncio-header">
            <span class="badge-tipo">${(anu.tipo || "info").toUpperCase()}</span>
            <span class="anuncio-data">${dataFormatada}</span>
          </div>
          <p class="anuncio-body">${anu.mensagem}</p>
          <div class="anuncio-actions">
            <button class="btn-delete-anuncio" onclick="deletarAnuncio('${docSnap.id}')">
              <i class="fa-solid fa-trash"></i> Remover Comunicado
            </button>
          </div>
        </div>
      `;
    });
  } catch (err) {
    console.error(err);
  }
}

window.salvarAnuncio = async function () {
  const msg = document.getElementById("anuMensagem").value.trim();
  const tipo = document.getElementById("anuTipo").value;
  const expira = document.getElementById("anuExpira").value;

  if (!msg) {
    mostrarToast("A mensagem do comunicado não pode ficar vazia.", "danger");
    return;
  }

  try {
    await addDoc(collection(db, "anuncios"), {
      mensagem: msg,
      tipo: tipo,
      dataExpiracao: expira || null,
      dataCriacao: new Date().toISOString(),
    });

    mostrarToast("Comunicado enviado com sucesso para o Feed!");
    fecharModal("modalAnuncio");
    document.getElementById("anuMensagem").value = "";
    escutarColecoes();
  } catch (error) {
    mostrarToast("Falha ao salvar anúncio.", "danger");
  }
};

window.deletarAnuncio = async function (id) {
  if (!confirm("Tem certeza que deseja remover este comunicado do feed?"))
    return;
  try {
    await deleteDoc(doc(db, "anuncios", id));
    mostrarToast("Anúncio removido.");
    escutarColecoes();
  } catch (error) {
    mostrarToast("Erro ao deletar anúncio.", "danger");
  }
};

// --- CONTROLE DE LIVROS (ADICIONAR / EDITAR / DELETAR) ---
window.salvarLivro = async function () {
  const titulo = document.getElementById("livTitulo").value.trim();
  const autor = document.getElementById("livAutor").value.trim();
  const categoria = document.getElementById("livCategoria").value;
  const descricao = document.getElementById("livDescricao").value.trim();
  const capaFile = document.getElementById("livCapaFile").files[0];
  const pdfFile = document.getElementById("livPdfFile").files[0];

  if (!titulo || !autor) {
    mostrarToast("Título e Autor são obrigatórios.", "danger");
    return;
  }

  try {
    let capaUrl = "";
    let pdfUrl = "";

    if (capaFile) {
      const capaRef = ref(storage, `capas/${Date.now()}_${capaFile.name}`);
      const snap = await uploadBytes(capaRef, capaFile);
      capaUrl = await getDownloadURL(snap.ref);
    }

    if (pdfFile) {
      const pdfRef = ref(storage, `pdfs/${Date.now()}_${pdfFile.name}`);
      const snap = await uploadBytes(pdfRef, pdfFile);
      pdfUrl = await getDownloadURL(snap.ref);
    }

    const libroDados = {
      titulo,
      autor,
      categoria,
      descricao,
    };

    if (capaUrl) libroDados.capa = capaUrl;
    if (pdfUrl) libroDados.pdf = pdfUrl;

    if (livroEmEdicaoId) {
      await updateDoc(doc(db, "livros", livroEmEdicaoId), libroDados);
      mostrarToast("Livro updated com sucesso!");
    } else {
      if (!capaUrl) libroDados.capa = "";
      if (!pdfUrl) libroDados.pdf = "";
      await addDoc(collection(db, "livros"), libroDados);
      mostrarToast("Novo livro adicionado ao catálogo!");
    }

    fecharModal("modalLivro");
    limparFormularioLivro();
    escutarColecoes();
  } catch (error) {
    console.error(error);
    mostrarToast("Erro ao processar dados do livro.", "danger");
  }
};

window.abrirEditarLivro = function (id) {
  const libro = todosLivros.find((l) => l.id === id);
  if (!libro) return;

  livroEmEdicaoId = id;
  document.getElementById("modalLivroTitulo").textContent = "Editar Livro";
  document.getElementById("livTitulo").value = libro.titulo;
  document.getElementById("livAutor").value = libro.autor;
  document.getElementById("livCategoria").value = libro.categoria || "romance";
  document.getElementById("livrogDescricao").value = libro.descricao || "";

  abrirModal("modalLivro");
};

window.deletarLivro = async function (id) {
  if (!confirm("Tem certeza que deseja excluir permanentemente este livro?"))
    return;
  try {
    await deleteDoc(doc(db, "livros", id));
    mostrarToast("Livro excluído com sucesso.");
    escutarColecoes();
  } catch (error) {
    mostrarToast("Erro ao deletar livro.", "danger");
  }
};

function renderizarListaLivros() {
  const tbody = document.getElementById("tbodyLivros");
  
  // Atualiza o contador de texto "X livros" se ele existir na página
  const contagemLivros = document.getElementById("contagemLivros");
  if (contagemLivros) {
    contagemLivros.textContent = `${todosLivros.length} livros`;
  }

  if (!tbody) return;

  tbody.innerHTML = "";
  if (todosLivros.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="empty-row">Nenhum livro cadastrado.</td></tr>';
    return;
  }

  todosLivros.forEach((livro) => {
    tbody.innerHTML += `
      <tr>
        <td>
          <div class="table-book-info">
            <img src="${livro.capa || "../fotos/sem-capa.jpg"}" alt="Capa" class="table-cover-img" onerror="this.src='../fotos/sem-capa.jpg'">
            <div>
              <strong>${livro.titulo}</strong>
              <small style="display:block; color:var(--text-muted)">${livro.autor}</small>
            </div>
          </div>
        </td>
        <td><span class="category-badge">${livro.categoria || "Geral"}</span></td>
        <td>${livro.pdf ? '<span class="status-badge entregue"><i class="fa-solid fa-file-pdf"></i> Disponível</span>' : '<span class="status-badge pendente">Nenhum</span>'}</td>
        <td>
          <div class="actions-cell">
            <button class="action-btn edit" onclick="abrirEditarLivro('${livro.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
            <button class="action-btn delete" onclick="deletarLivro('${livro.id}')" title="Excluir"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `;
  });
}

function limparFormularioLivro() {
  livroEmEdicaoId = null;
  document.getElementById("modalLivroTitulo").textContent =
    "Adicionar Novo Livro";
  document.getElementById("livTitulo").value = "";
  document.getElementById("livAutor").value = "";
  document.getElementById("livCategoria").value = "romance";
  document.getElementById("livDescricao").value = "";
  document.getElementById("livCapaFile").value = "";
  document.getElementById("livPdfFile").value = "";
}

// --- GERENCIAMENTO DE EMPRÉSTIMOS ---
window.alterarStatusEmprestimo = async function (id, novoStatus) {
  try {
    const empRef = doc(db, "emprestimos", id);
    const atualizacoes = { status: novoStatus };

    if (novoStatus === "ativo") {
      atualizacoes.dataDevolucaoPrevista = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000,
      )
        .toISOString()
        .split("T")[0];
    }

    await updateDoc(empRef, atualizacoes);
    mostrarToast(`Pedido alterado para '${novoStatus}' com sucesso.`);
    escutarColecoes();
  } catch (error) {
    mostrarToast("Erro ao atualizar status do pedido.", "danger");
  }
};

function renderizarListaEmprestimos() {
  const tbody = document.getElementById("tbodyEmprestimos");
  if (!tbody) return;

  const listaFiltrada = todosEmprestimos.filter((emp) => {
    if (filtroStatusAtual === "todos") return true;
    return emp.status === filtroStatusAtual;
  });

  tbody.innerHTML = "";
  if (listaFiltrada.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-row">Nenhuma requisição com status '${filtroStatusAtual}'.</td></tr>`;
    return;
  }

  listaFiltrada.forEach((emp) => {
    const dataSol = emp.dataSolicitado
      ? emp.dataSolicitado.split("-").reverse().join("/")
      : "—";
    const dataDev = emp.dataDevolucaoPrevista
      ? emp.dataDevolucaoPrevista.split("-").reverse().join("/")
      : "—";

    let acoesHtml = "";
    if (emp.status === "pendente") {
      acoesHtml = `
        <button class="action-btn edit" onclick="alterarStatusEmprestimo('${emp.id}', 'ativo')" title="Aprovar Empréstimo"><i class="fa-solid fa-check"></i> Aprovar</button>
        <button class="action-btn delete" onclick="alterarStatusEmprestimo('${emp.id}', 'rejeitado')" title="Recusar"><i class="fa-solid fa-xmark"></i> Rejeitar</button>
      `;
    } else if (emp.status === "ativo" || emp.status === "atrasado") {
      acoesHtml = `
        <button class="action-btn edit" style="background-color: var(--blue); color:white;" onclick="alterarStatusEmprestimo('${emp.id}', 'entregue')" title="Confirmar Devolução"><i class="fa-solid fa-arrow-rotate-left"></i> Receber</button>
      `;
    } else {
      acoesHtml = `<span style="color:var(--text-muted); font-size:12px;">Concluído</span>`;
    }

    tbody.innerHTML += `
      <tr>
        <td><strong>${emp.leitorNome || "Usuário"}</strong><br><small>${emp.leitorEmail || ""}</small></td>
        <td>${emp.livroTitulo || "Livro Ocultado"}</td>
        <td>${dataSol}</td>
        <td>${dataDev}</td>
        <td><span class="status-badge ${emp.status || "pendente"}">${emp.status || "pendente"}</span></td>
        <td><div class="actions-cell" style="gap:6px;">${acoesHtml}</div></td>
      </tr>
    `;
  });
}

window.filtrarEmprestimos = function (status) {
  filtroStatusAtual = status;
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.remove("active");
    if (btn.getAttribute("onclick").includes(`'${status}'`)) {
      btn.classList.add("active");
    }
  });
  renderizarListaEmprestimos();
};

// --- CONTADORES DO DASHBOARD ---
function renderizarContadores() {
  // Procura por 'statTotalLivros' ou pelo ID alternativo 'totalLivros'
  const statLivros = document.getElementById("statTotalLivros") || document.getElementById("totalLivros");
  const statPendentes = document.getElementById("statPedidosPendentes");
  const statAtivos = document.getElementById("statAtivos"); // Corrigido para apontar para o ID do HTML ('statAtivos')
  const statAtraso = document.getElementById("statAtraso"); // Alinhado com o ID 'statAtraso' do HTML
  const statAnuncios = document.getElementById("statAnuncios"); // Alinhado com o ID 'statAnuncios' do HTML

  // 1. CONTA TODOS OS LIVROS DO FIREBASE (Código + Criados na hora)
  if (statLivros) statLivros.textContent = todosLivros.length;

  // Conta os pendentes separadamente caso precise em alguma aba interna
  if (statPendentes) {
    statPendentes.textContent = todosEmprestimos.filter(
      (e) => e.status === "pendente",
    ).length;
  }

  // 2. FILTRA E SOMA EM PRÉSTIMOS ATIVOS (Apenas os que forem 'pendente' OU 'ativo')
  if (statAtivos) {
    const contagemAtivosEPendentes = todosEmprestimos.filter(
      (e) => e.status === "ativo" || e.status === "pendente"
    ).length;
    statAtivos.textContent = contagemAtivosEPendentes;
  }

  // Opcionais/Ocultados temporariamente de acordo com as instruções da apresentação
  if (statAtraso) {
    statAtraso.textContent = todosEmprestimos.filter(
      (e) => e.status === "atrasado",
    ).length;
  }

  if (statAnuncios) {
    // Alimenta o indicador com o tamanho real dos cards renderizados ou dados guardados
    const totalAnuncios = document.querySelectorAll(
      "#listaAnuncios .anuncio-card",
    ).length;
    statAnuncios.textContent = totalAnuncios || 0;
  }
}

function renderRecentesDashboard() {
  const tbody = document.getElementById("tbodyRecentes");
  if (!tbody) return;

  const recentes = [...todosEmprestimos]
    .sort((a, b) => {
      const dataA = a.dataPedido?.seconds || 0;
      const dataB = b.dataPedido?.seconds || 0;
      return dataB - dataA;
    })
    .slice(0, 5);

  tbody.innerHTML = "";

  if (recentes.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="empty-row">
          Nenhuma atividade recente.
        </td>
      </tr>
    `;
    return;
  }

  recentes.forEach(emp => {

    let data = "—";

    if (emp.dataPedido?.toDate) {
      data = emp.dataPedido.toDate().toLocaleDateString("pt-BR");
    }

    tbody.innerHTML += `
      <tr>
        <td><strong>${emp.alunoNome || "Desconhecido"}</strong></td>
        <td>${emp.livroTitulo || "Livro não informado"}</td>
        <td>${data}</td>
        <td>
          <span class="status-badge ${emp.status}">
            ${emp.status}
          </span>
        </td>
      </tr>
    `;
  });
}

  tbody.innerHTML = "";
  recentes.forEach((emp) => {
    const dataSol = emp.dataSolicitado
      ? emp.dataSolicitado.split("-").reverse().join("/")
      : "—";

    tbody.innerHTML += `
      <tr>
        <td><strong>${emp.leitorNome || "Desconhecido"}</strong></td>
        <td>${emp.livroTitulo || "Título indisponível"}</td>
        <td>${dataSol}</td>
        <td><span class="status-badge ${emp.status}">${emp.status}</span></td>
      </tr>
    `;
  });


// --- FUNÇÕES UTILIÁRIAS DE MODAIS E COMPONENTES VISUAIS ---
window.abrirModal = function (id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add("open");
};

window.fecharModal = function (id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove("open");
    if (id === "modalLivro") limparFormularioLivro();
  }
};

function mostrarToast(mensagem, tipo = "success") {
  const toast = obterToast();
  if (!toast) return;

  toast.className = `toast ${tipo}`;
  toast.innerHTML = `<i class="fa-solid ${tipo === "success" ? "fa-circle-check" : "fa-circle-exclamation"}"></i> ${mensagem}`;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 4000);
}