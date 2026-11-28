/* =========================================================
   LISTAGEM DE PRODUTOS DA LOJA (CLIENTE) - produtos.html
   Depende de: requisicoes/api.js, requisicoes/loja_cliente.js
========================================================= */

let PRODUTOS_LOJA = [];

function INICIAR_PRODUTOS() {

    const USUARIO = EXIGIR_LOGIN();

    if (!USUARIO) {
        return;
    }

    const ID_LOJA = GET_ID_LOJA();

    if (!ID_LOJA) {

        window.location.href = "index_user.html";

        return;
    }

    // Enquanto carrega, usa o nome guardado da última visita
    RENDER_HEADER_LOJA(GET_TEMA_SALVO(ID_LOJA), "Produtos e serviços", true);
    RENDER_FOOTER_LOJA(ID_LOJA, "produtos");

    $("#categoria").on("change", FILTRAR_PRODUTOS);
    $("#busca").on("input", FILTRAR_PRODUTOS);

    CARREGAR_PRODUTOS_LOJA(

        ID_LOJA,

        function (DADOS) {

            RENDER_HEADER_LOJA(DADOS.loja, "Produtos e serviços", true);

            PRODUTOS_LOJA = DADOS.produtos;

            PREENCHER_CATEGORIAS(PRODUTOS_LOJA);

            // produtos.html?id_l=1&cat=3 já abre filtrado (card de categoria da home)
            const CAT = GET_PARAM("cat");

            if (CAT && $("#categoria option[value='" + CSS.escape(CAT) + "']").length) {
                $("#categoria").val(CAT);
            }

            FILTRAR_PRODUTOS();
        },

        function (MENSAGEM) {

            $("#contador_produtos").text("");

            $("#lista_produtos").empty().append(
                HTML_VAZIO(MENSAGEM, "Voltar para o início", "index_user.html")
            );
        }
    );
}

/* Monta o select só com as categorias que têm produto */
function PREENCHER_CATEGORIAS(LISTA) {

    const SELECT = $("#categoria");
    const VISTAS = {};

    SELECT.find("option:not([value='todos'])").remove();

    LISTA.forEach(function (P) {

        const ID = String(P.id_categoria || "");

        if (ID && !VISTAS[ID]) {
            VISTAS[ID] = P.categoria || "Sem nome";
        }

    });

    Object.keys(VISTAS)
        .sort(function (A, B) {
            return VISTAS[A].localeCompare(VISTAS[B], "pt-BR");
        })
        .forEach(function (ID) {
            SELECT.append($("<option>").val(ID).text(VISTAS[ID]));
        });
}

function NORMALIZAR(TEXTO) {

    return String(TEXTO || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "");
}

function FILTRAR_PRODUTOS() {

    const ID_LOJA = GET_ID_LOJA();
    const CATEGORIA = $("#categoria").val();
    const BUSCA = NORMALIZAR($("#busca").val()).trim();

    const FILTRADOS = PRODUTOS_LOJA.filter(function (P) {

        const BATE_CATEGORIA =
            CATEGORIA === "todos" ||
            String(P.id_categoria) === String(CATEGORIA);

        const BATE_BUSCA =
            BUSCA === "" ||
            NORMALIZAR(P.nome).includes(BUSCA) ||
            NORMALIZAR(P.descricao).includes(BUSCA);

        return BATE_CATEGORIA && BATE_BUSCA;
    });

    RENDER_LISTA_PRODUTOS(ID_LOJA, FILTRADOS);
}

function RENDER_LISTA_PRODUTOS(ID_LOJA, LISTA) {

    const CONTAINER = $("#lista_produtos").empty();

    if (!PRODUTOS_LOJA.length) {

        $("#contador_produtos").text("");

        CONTAINER.append(
            HTML_VAZIO("Esta loja ainda não cadastrou produtos ou serviços.")
        );

        return;
    }

    if (!LISTA.length) {

        $("#contador_produtos").text("Nenhum produto encontrado.");

        CONTAINER.append(
            HTML_VAZIO("Nenhum produto encontrado com esse filtro.")
        );

        return;
    }

    $("#contador_produtos").text(
        LISTA.length === 1
            ? "1 produto encontrado."
            : LISTA.length + " produtos encontrados."
    );

    LISTA.forEach(function (P) {
        CONTAINER.append(CRIAR_CARD_PRODUTO(ID_LOJA, P));
    });
}
