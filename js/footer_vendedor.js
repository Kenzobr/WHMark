/* Número de pedidos novos no ícone "Vendas" */
function ATUALIZAR_BADGE_VENDAS(TOTAL) {

    const BADGE = document.querySelector("#footer .vendas-badge");

    if (!BADGE) {
        return;
    }

    TOTAL = Number(TOTAL) || 0;

    BADGE.textContent = TOTAL > 99 ? "99+" : TOTAL;
    BADGE.classList.toggle("visivel", TOTAL > 0);
}

/* Pergunta ao backend quantos pedidos novos (status 1, aguardando) a loja tem */
function BUSCAR_PEDIDOS_NOVOS() {

    try {

        const USUARIO = JSON.parse(localStorage.getItem("usuario") || "null");

        if (!USUARIO || USUARIO.tipo !== "vendedor" || typeof API !== "function") {
            return;
        }

        const FORM = new FormData();

        FORM.append("id_vendedor", USUARIO.id);
        FORM.append("apenas_contagem", "1");

        fetch(API("api/vendedor/pedidos/listar_pedidos.php"), { method: "POST", body: FORM })
            .then(RESPOSTA => RESPOSTA.json())
            .then(RESPOSTA => {

                if (RESPOSTA.status === "sucesso" && RESPOSTA.dados && RESPOSTA.dados.resumo) {
                    ATUALIZAR_BADGE_VENDAS(RESPOSTA.dados.resumo.aguardando);
                }

            })
            .catch(() => { });

    } catch (ERRO) { }
}

fetch("footer_vendedor.html")
    .then(response => {
        if (!response.ok) {
            throw new Error("Erro ao carregar o footer");
        }

        return response.text();
    })
    .then(data => {
        document.getElementById("footer").innerHTML = data;

        console.log(
            "Total de itens:",
            document.querySelectorAll("#footer .menu-item").length
        );

        console.log(
            "Links:",
            [...document.querySelectorAll("#footer .menu-item")]
                .map(item => item.innerText)
        );

        console.log(
            "Itens carregados:",
            document.querySelectorAll("#footer .menu-item").length
        );

        const PAGINA =
            window.location.pathname.split("/").pop()
            || "index_vendedor.html";

        document.querySelectorAll("#footer .menu-item").forEach(item => {
            item.classList.toggle(
                "active",
                item.getAttribute("href") === PAGINA
            );
        });

        BUSCAR_PEDIDOS_NOVOS();
    })
    .catch(error => {
        console.error("Erro ao carregar o footer:", error);
    });