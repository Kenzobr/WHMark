// =========================================================
// VERIFICAÇÃO DE LOGIN (index.html e login.html)
// Se já tem usuário salvo no localStorage, pula o login e vai
// direto para a home certa. Carregar no <head>, antes de tudo,
// para a tela de login nem aparecer.
// =========================================================

(function () {

    let USUARIO = null;

    try {

        USUARIO = JSON.parse(localStorage.getItem("usuario") || "null");

    } catch (ERRO) {

        USUARIO = null;

    }

    // replace: o botão "voltar" do celular não volta para o login
    if (USUARIO && USUARIO.id && USUARIO.tipo === "usuario") {

        window.location.replace("index_user.html");

        return;
    }

    if (USUARIO && USUARIO.id && USUARIO.tipo === "vendedor") {

        window.location.replace("index_vendedor.html");

        return;
    }

    // Sem login: a página inicial (index.html) manda para o login
    const PAGINA = window.location.pathname.split("/").pop() || "index.html";

    if (PAGINA === "index.html") {

        window.location.replace("login.html");

    }

})();
