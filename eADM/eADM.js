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
    document.getElementById("nomeAdmin").textContent = user.displayName || "Administrador";
    if (user.photoURL) document.getElementById("fotoAdmin").src = user.photoURL;

    sincronizarEmprestimos();
  } else {
    window.location.href = "../index.html";
  }
});

// --- FUNÇÃO DE BUSCA E MAPEAMENTO DO BANCO ---
async function sincronizarEmprestimos() {
  try {
    const querySnapshot = await getDocs(collection(db, "emprestimos"));
    todosEmprestimos = [];

    querySnapshot.forEach((docSnap) => {
      const dados = docSnap.data();
      todosEmprestimos.push({
        id: docSnap.id,
        ...dados
      });
    });

    // Ordenar por data mais recente se houver o campo dataPedido
    todosEmprestimos.sort((a, b) => {
      const dataA = a.dataPedido?.seconds || 0;
      const dataB = b.dataPedido?.seconds || 0;
      return dataB - dataA;
    });

    atualizarMetricas();
    filtrarERenderizar();
  } catch (error) {
    console.error("Erro ao carregar empréstimos:", error);
    exibirToast("Erro ao carregar dados do banco.", true);
  }
}

// --- CONTROLE DE MÉTRICAS SUPERIORES ---
function atualizarMetricas() {
  const pendentes = todosEmprestimos.filter(e => e.status === "pendente").length;
  const ativos = todosEmprestimos.filter(e => e.status === "aprovado").length;

  document.getElementById("countPendentes").textContent = pendentes;
  document.getElementById("countAtivos").textContent = ativos;
}

// --- FILTRAGEM E RENDERIZAÇÃO DA TABELA ---
function filtrarERenderizar() {
  const tbody = document.getElementById("tbodyEmprestimos");
  const termo = document.getElementById("inputPesquisa").value.toLowerCase().trim();

  tbody.innerHTML = "";

  const filtrados = todosEmprestimos.filter((emp) => {
    const atendeStatus = filtroStatusAtual === "todos" || emp.status === filtroStatusAtual;

    const nomeAluno = (emp.alunoNome || "").toLowerCase();
    const emailUser = (emp.usuarioEmail || "").toLowerCase();
    const tituloLivro = (emp.livroTitulo || "").toLowerCase();
    const turmaSala = (emp.salaTurma || "").toLowerCase();

    const atendeBusca = !termo || 
      nomeAluno.includes(termo) || 
      emailUser.includes(termo) || 
      tituloLivro.includes(termo) ||
      turmaSala.includes(termo);

    return atendeStatus && atendeBusca;
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 32px; color: var(--text-muted);">
          Nenhum registro encontrado.
        </td>
      </tr>`;
    return;
  }

  filtrados.forEach((emp) => {
    let dataFormatada = "---";
    if (emp.dataPedido && emp.dataPedido.seconds) {
      const d = new Date(emp.dataPedido.seconds * 1000);
      dataFormatada = d.toLocaleDateString("pt-BR");
    }

    let acoesHtml = "";
    if (emp.status === "pendente") {
      // MODIFICAÇÃO: O botão "Aprovar" agora chama a função para abrir o modal de avaliação
      acoesHtml = `
        <button class="btn-action approve" onclick="abrirModalAprovação('${emp.id}', '${(emp.livroTitulo || 'Livro').replace(/'/g, "\\'")}', '${(emp.alunoNome || 'Leitor').replace(/'/g, "\\'")}')">
          <i class="fa-solid fa-gavel"></i> Avaliar
        </button>
        <button class="btn-action reject" onclick="alterarStatusEmprestimo('${emp.id}', 'recusado')">
          <i class="fa-solid fa-xmark"></i> Recusar
        </button>
      `;
    } else if (emp.status === "aprovado") {
      acoesHtml = `
        <button class="btn-action return" onclick="alterarStatusEmprestimo('${emp.id}', 'devolvido')">
          <i class="fa-solid fa-arrow-rotate-left"></i> Receber Devolução
        </button>
      `;
    } else {
      acoesHtml = `<span style="color: var(--text-muted); font-size:12px; padding-right:8px; text-transform: capitalize;">${emp.status}</span>`;
    }

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <div style="font-weight: 600; color: var(--text);">${emp.alunoNome || "Usuário sem nome"}</div>
        <div style="font-size: 12px; color: var(--text-muted);">${emp.salaTurma || "Série/Turma não informada"}</div>
      </td>
      <td>
        <div style="font-weight: 500;">${emp.livroTitulo || "Título Indisponível"}</div>
        <div style="font-size: 11px; color: var(--text-muted);">ID: ${emp.livroId || "---"}</div>
      </td>
      <td>${dataFormatada}</td>
      <td><span class="status-badge ${emp.status}">${emp.status}</span></td>
      <td><div class="actions-cell">${acoesHtml}</div></td>
    `;
    tbody.appendChild(tr);
  });
}

// --- CONTROLE GLOBAL DO MODAL DE AVALIAÇÃO ---
window.abrirModalAprovação = function(idPedido, livroTitulo, alunoNome) {
  document.getElementById("adminPedidoId").value = idPedido;
  document.getElementById("adminLivroNome").textContent = livroTitulo;
  document.getElementById("adminAlunoNome").textContent = alunoNome;
  
  // Sugere uma data padrão automaticamente calculando 14 dias para frente
  const dataFutura = new Date();
  dataFutura.setDate(dataFutura.getDate() + 14);
  document.getElementById("adminDataDevolucao").value = dataFutura.toISOString().split('T')[0];

  document.getElementById("modalAprovarEmprestimo").classList.add("open");
};

window.fecharModalAprovação = function() {
  document.getElementById("modalAprovarEmprestimo").classList.remove("open");
  document.getElementById("formProcessar").reset();
};

// --- PROCESSAR FORMULÁRIO DE DATA E DISPONIBILIDADE ---
document.getElementById("formProcessar")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const idPedido = document.getElementById("adminPedidoId").value;
  const disponivel = document.getElementById("adminDisponivel").value;
  const dataDevolucao = document.getElementById("adminDataDevolucao").value;

  try {
    const docRef = doc(db, "emprestimos", idPedido);
    
    if (disponivel === "sim") {
      // Se estiver disponível na estante física, salva a data limite de devolução escolhida
      await updateDoc(docRef, { 
        status: "aprovado",
        dataLimiteDevolucao: dataDevolucao 
      });
      exibirToast("Empréstimo aprovado e prazo definido!");
    } else {
      // Caso contrário, recusa o pedido por indisponibilidade material da obra
      await updateDoc(docRef, { status: "recusado" });
      exibirToast("Pedido rejeitado por falta de exemplares físicos.");
    }
    
    fecharModalAprovação();
    sincronizarEmprestimos(); // Recarrega a tabela imediatamente na tela
  } catch (error) {
    console.error("Erro ao processar empréstimo no modal:", error);
    exibirToast("Não foi possível processar a ação.", true);
  }
});

// --- ALTERAÇÃO DIRETA DE STATUS (RECUSADO / DEVOLVIDO) ---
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
  toast.style.background = erro ? "var(--red)" : "var(--green-dark)";
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}