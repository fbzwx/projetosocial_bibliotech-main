import { auth } from "./firebase.js";

import {
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

const errorText = document.getElementById("loginError");

// ── CONFIGURAÇÃO EXCLUSIVA DO ADMINISTRADOR ──
// Definimos o e-mail administrador em letras minúsculas e sem espaços
const EMAIL_ADMINISTRADOR = "bibliotecheeeppbl@gmail.com".toLowerCase().trim();

// Função que centraliza para onde o usuário deve ir após logar com sucesso
function gerenciarRedirecionamento(user) {
  if (!user || !user.email) {
    errorText.textContent = "Não foi possível obter os dados do seu perfil.";
    return;
  }

  // Captura o e-mail retornado pelo Google/GitHub e limpa também
  const emailLogado = user.email.toLowerCase().trim();

  if (emailLogado === EMAIL_ADMINISTRADOR) {
    // Se for o administrador cadastrado, vai para o painel ADM
    window.location.href = "../dashboard/dADM.html";
  } else {
    // Se for qualquer outro e-mail, vai para a página de pesquisa comum
    window.location.href = "../pesquisa/pesquisa.html";
  }
}

// LOGIN GOOGLE
window.googleLogin = async function () {
  const provider = new GoogleAuthProvider();
  try {
    // Guardamos o resultado do login na variável 'result'
    const result = await signInWithPopup(auth, provider);

    // Passamos o usuário logado para a função decidir para onde enviá-lo
    gerenciarRedirecionamento(result.user);
  } catch (error) {
    console.error(error);
    errorText.textContent = "Erro ao entrar com Google: " + error.message;
  }
};

// LOGIN GITHUB
window.githubLogin = async function () {
  const provider = new GithubAuthProvider();
  try {
    // Guardamos o resultado do login na variável 'result'
    const result = await signInWithPopup(auth, provider);

    // Passamos o usuário logado para a função decidir para onde enviá-lo
    gerenciarRedirecionamento(result.user);
  } catch (error) {
    console.error(error);
    errorText.textContent = "Erro ao entrar com GitHub: " + error.message;
  }
};
