/* Soma os itens de todos os carrinhos do usuário (todas as lojas)
   e mostra no ícone 🛒 do footer. Não depende de jQuery. */
function ATUALIZAR_BADGE_GERAL() {

    const BADGE = document.querySelector("#footer .carrinho-badge-geral");

    if (!BADGE) {
        return;
    }

    let TOTAL = 0;

    try {

        const USUARIO = JSON.parse(localStorage.getItem("usuario") || "null");

        if (USUARIO && USUARIO.id) {

            const PREFIXO = "carrinho_" + USUARIO.id + "_";

            for (let I = 0; I < localStorage.length; I++) {

                const CHAVE = localStorage.key(I);

                if (!CHAVE || CHAVE.indexOf(PREFIXO) !== 0) {
                    continue;
                }

                const ITENS = JSON.parse(localStorage.getItem(CHAVE) || "[]");

                if (Array.isArray(ITENS)) {
                    ITENS.forEach(function (ITEM) {
                        TOTAL += Number(ITEM.qtd) || 0;
                    });
                }
            }
        }

    } catch (ERRO) { }

    BADGE.textContent = TOTAL > 99 ? "99+" : TOTAL;
    BADGE.classList.toggle("visivel", TOTAL > 0);
}

fetch("footer.html")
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

    })
    .catch(error => {

        console.error("Erro ao carregar o footer:", error);

    });

// Voltou para a página pelo botão "voltar" do navegador: atualiza o número
window.addEventListener("pageshow", ATUALIZAR_BADGE_GERAL);
