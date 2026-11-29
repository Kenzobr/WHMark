/* Número do 🛒 no footer da home (todas as lojas).
   O carrinho fica no banco; aqui usamos a contagem guardada
   (carrinho_contagem_<id_user>) e depois conferimos no backend. */
function ATUALIZAR_BADGE_GERAL() {

    const BADGE = document.querySelector("#footer .carrinho-badge-geral");

    if (!BADGE) {
        return;
    }

    let TOTAL = 0;

    try {

        const USUARIO = JSON.parse(localStorage.getItem("usuario") || "null");

        if (USUARIO && USUARIO.id) {

            const CONTAGEM = JSON.parse(
                localStorage.getItem("carrinho_contagem_" + USUARIO.id) || "null"
            );

            TOTAL = CONTAGEM ? Number(CONTAGEM.total) || 0 : 0;
        }

    } catch (ERRO) { }

    BADGE.textContent = TOTAL > 99 ? "99+" : TOTAL;
    BADGE.classList.toggle("visivel", TOTAL > 0);
}

/* Pergunta ao backend quantos itens tem no carrinho (sem jQuery) */
function BUSCAR_CONTAGEM_GERAL() {

    try {

        const USUARIO = JSON.parse(localStorage.getItem("usuario") || "null");

        if (!USUARIO || !USUARIO.id) {
            return;
        }

        // API() vem do requisicoes/api.js. Na index_user ele é carregado depois
        // do footer.js: se ainda não existe, tenta de novo quando a página terminar.
        if (typeof API !== "function") {

            if (document.readyState !== "complete") {
                window.addEventListener("load", BUSCAR_CONTAGEM_GERAL, { once: true });
            }

            return;
        }

        const FORM = new FormData();

        FORM.append("id_user", USUARIO.id);
        FORM.append("apenas_contagem", "1");

        fetch(API("api/cliente/carrinho/carrinho_listar.php"), { method: "POST", body: FORM })
            .then(RESPOSTA => RESPOSTA.json())
            .then(RESPOSTA => {

                if (RESPOSTA.status !== "sucesso" || !RESPOSTA.dados || !RESPOSTA.dados.contagem) {
                    return;
                }

                const C = RESPOSTA.dados.contagem;
                const LOJAS = {};

                (C.lojas || []).forEach(L => {
                    LOJAS[String(L.id_loja)] = Number(L.quantidade) || 0;
                });

                localStorage.setItem("carrinho_contagem_" + USUARIO.id, JSON.stringify({
                    total: Number(C.total) || 0,
                    lojas: LOJAS
                }));

                ATUALIZAR_BADGE_GERAL();
            })
            .catch(() => { });

    } catch (ERRO) { }
}

fetch("footer.html", { cache: "no-cache" })
    .then(response => {

        if (!response.ok) {
            throw new Error("Não foi possível carregar o footer.html");
        }

        return response.text();

    })
    .then(data => {

        document.getElementById("footer").innerHTML = data;

        // Marca o item da página atual (se a página estiver no footer)
        const PAGINA = window.location.pathname.split("/").pop();
        const ITENS = document.querySelectorAll("#footer .menu-item");
        const ATUAL = [...ITENS].find(item => item.getAttribute("href") === PAGINA);

        if (ATUAL) {
            ITENS.forEach(item => item.classList.toggle("active", item === ATUAL));
        }

        ATUALIZAR_BADGE_GERAL();
        BUSCAR_CONTAGEM_GERAL();

    })
    .catch(error => {

        console.error("Erro ao carregar o footer:", error);

    });

// Voltou para a página pelo botão "voltar" do navegador: atualiza o número
window.addEventListener("pageshow", ATUALIZAR_BADGE_GERAL);
