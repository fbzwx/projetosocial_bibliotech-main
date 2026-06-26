import { auth } from "./firebase.js";
import {
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

const erroMsg = document.getElementById("erroMsg");

// ── CONFIGURAÇÃO EXCLUSIVA DO ADMINISTRADOR ──
// Forçamos o e-mail padrão a ficar totalmente em letras minúsculas
const EMAIL_ADMINISTRADOR = "bibliotecheeeppbl@gmail.com".toLowerCase().trim();

// Função responsável pelo redirecionamento com base no e-mail logado
function redirecionarUsuario(user) {
  if (!user || !user.email) {
    erroMsg.textContent = "Não foi possível obter os dados do usuário.";
    return;
  }

  // Pegamos o e-mail que veio do Google/GitHub e limpamos ele também
  const emailLogado = user.email.toLowerCase().trim();

  console.log("Tentando login com o e-mail:", emailLogado);
  console.log("E-mail do Administrador esperado:", EMAIL_ADMINISTRADOR);

  if (emailLogado === EMAIL_ADMINISTRADOR) {
    console.log("Acesso Admin confirmado! Redirecionando...");
    window.location.href = "../dashboard/dADM.html";
  } else {
    console.log("Usuário comum detectado. Redirecionando para pesquisa...");
    window.location.href = "../pesquisa/pesquisa.html";
  }
}

// LOGIN GOOGLE
document.getElementById("googleBtn").addEventListener("click", async () => {
  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    redirecionarUsuario(result.user);
  } catch (error) {
    console.error(error);
    erroMsg.textContent = "Erro ao entrar com Google: " + error.message;
  }
});

// LOGIN GITHUB
document.getElementById("githubBtn").addEventListener("click", async () => {
  const provider = new GithubAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    redirecionarUsuario(result.user);
  } catch (error) {
    console.error(error);
    erroMsg.textContent = "Erro ao entrar com GitHub: " + error.message;
  }
});
