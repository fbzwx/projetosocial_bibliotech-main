import { db, auth } from "../firebase/firebase.js";
import {
  collection,
  getDocs,
  doc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
import {
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

// --- ESTADOS GLOBAIS ---
let todosEmprestimos = [];
let filtroStatusAtual = "todos";

// --- INICIALIZAÇÃO E CONTROLE DE ACESSO ADM ---
const EMAIL_ADMINISTRADOR = "bibliotecheeeppbl@gmail.com".toLowerCase().trim();

onAuthStateChanged(auth, (user) => {
  if (user && user.email.toLowerCase().trim() === EMAIL_ADMINISTRADOR) {
    // Carrega dados visuais do Perfil
    document.getElementById("nomeAdmin").textContent = user.displayName || "Administrador";
    if (user.photoURL) document.getElementById("fotoAdmin").src = user.photoURL;

    // Sincroniza empréstimos da coleção global do Firestore
    sincronizarEmprestimos();
  } else {
    // Bloqueia e joga para fora caso não seja o e-mail master admin
    window.location.href = "../index.html";
  }
});

// --- FUNÇÃO DE BUSCA E MAPEAMENTO DO BANCO ---
async function sincronizarEmprestimos() {
  try {
    const querySnapshot = await getDocs(collection(db, "emprestimos"));
    todosEmprestimos = [];
    
    querySnapshot.forEach((docSnap) => {
      todosEmprestimos.push({
        id: docSnap.id,
        ...docSnap.data()
      });
    });

    atualizarEstatisticas();
    filtrarERenderizar();
  } catch (error) {
    console.error("Erro ao sincronizar empréstimos:", error);
    exibirToast("Erro ao carregar dados do banco.", true);
  }
}

// --- ATUALIZAÇÃO DOS METRIC CARDS ---
function atualizarEstatisticas() {
  const pendentes = todosEmprestimos.filter(e => e.status === "pendente").length;
  const ativos = todosEmprestimos.filter(e => e.status === "aprovado").length;

  document.getElementById("countPendentes").textContent = pendentes;
  document.getElementById("countAtivos").textContent = ativos;
}

// --- FILTRAGEM E RENDERIZAÇÃO NA TABELA ---
function filtrarERenderizar() {
  const termoPesquisa = document.getElementById("inputPesquisa").value.toLowerCase();
  const tbody = document.getElementById("tbodyEmprestimos");

  // Filtra por Categoria de Botão + Caixa de Texto
  const filtrados = todosEmprestimos.filter((emp) => {
    const matchesStatus = filtroStatusAtual === "todos" || emp.status === filtroStatusAtual;
    const matchesTexto = 
      (emp.leitorNome?.toLowerCase().includes(termoPesquisa)) ||
      (emp.livroTitulo?.toLowerCase().includes(termoPesquisa));
    return matchesStatus && matchesTexto;
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:24px;">Nenhum empréstimo encontrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map((emp) => {
    const dataFormatada = emp.dataSolicitado 
      ? emp.dataSolicitado.split("-").reverse().join("/") 
      : "—";

    return `
      <tr>
        <td><strong>${emp.leitorNome || "Desconhecido"}</strong></td>
        <td>${emp.livroTitulo || "Título Indisponível"}</td>
        <td>${dataFormatada}</td>
        <td><span class="status-badge ${emp.status}">${emp.status}</span></td>
        <td style="text-align: right;">
          <div class="actions-cell">
            ${renderizarBotoesAcao(emp)}
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

// --- CONTROLE DE FLUXO DE BOTÕES DE AÇÃO ---
function renderizarBotoesAcao(emp) {
  if (emp.status === "pendente") {
    return `
      <button class="btn-action approve" onclick="alterarStatusEmprestimo('${emp.id}', 'aprovado')">
        <i class="fa-solid fa-check"></i> Aprovar
      </button>
      <button class="btn-action reject" onclick="alterarStatusEmprestimo('${emp.id}', 'recusado')">
        <i class="fa-solid fa-xmark"></i> Recusar
      </button>
    `;
  }
  if (emp.status === "aprovado") {
    return `
      <button class="btn-action return" onclick="alterarStatusEmprestimo('${emp.id}', 'devolvido')">
        <i class="fa-solid fa-arrow-rotate-left"></i> Receber Devolução
      </button>
    `;
  }
  return `<span style="color:var(--text-muted); font-size:12px; padding-right:8px;">Finalizado</span>`;
}

// --- ALTERAÇÃO DE STATUS COM EXPORTAÇÃO GLOBAL ---
window.alterarStatusEmprestimo = async function(id, novoStatus) {
  try {
    const docRef = doc(db, "emprestimos", id);
    await updateDoc(docRef, { status: novoStatus });
    
    exibirToast(`Status alterado para ${novoStatus} com sucesso!`);
    sincronizarEmprestimos();
  } catch (error) {
    console.error("Erro ao atualizar status:", error);
    exibirToast("Não foi possível atualizar o status.", true);
  }
};

// --- CONFIGURAÇÃO DOS EVENT LISTENERS DA TOOLBAR ---
document.getElementById("inputPesquisa").addEventListener("input", filtrarERenderizar);

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    e.target.classList.add("active");
    filtroStatusAtual = e.target.getAttribute("data-filter");
    filtrarERenderizar();
  });
});

// --- LÓGICA DO LOGOUT ---
document.getElementById("logout")?.addEventListener("click", () => {
  signOut(auth).then(() => {
    window.location.href = "../index.html";
  });
});

// --- SISTEMA DE TOAST ---
function exibirToast(msg, erro = false) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.className = `toast show ${erro ? "error" : "success"}`;
  setTimeout(() => toast.classList.remove("show"), 3500);
}