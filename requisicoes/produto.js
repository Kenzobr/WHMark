/* =========================================================
   DETALHE DO PRODUTO (CLIENTE) - produto.html?id_l=1&id_p=5
   Depende de: requisicoes/api.js, requisicoes/loja_cliente.js

   Usa o mesmo api/cliente/produtos/produtos_loja.php da listagem e pega o produto
   pelo id (assim o backend precisa de um endpoint só para leitura).
========================================================= */

let PRODUTO_ATUAL = null;

function INICIAR_PRODUTO() {

    const USUARIO = EXIGIR_LOGIN();

    if (!USUARIO) {
        return;
    }

    const ID_LOJA = GET_ID_LOJA();
    const ID_PRODUTO = GET_PARAM("id_p");

    if (!ID_LOJA) {

        window.location.href = "index_user.html";

        return;
    }

    RENDER_HEADER_LOJA(GET_TEMA_SALVO(ID_LOJA), null, true);
    RENDER_FOOTER_LOJA(ID_LOJA, "produtos");

    $("#voltar_produtos").attr("href", "produtos.html?id_l=" + encodeURIComponent(ID_LOJA));
    $("#ir_carrinho").attr("href", "carrinho.html?id_l=" + encodeURIComponent(ID_LOJA));

    LIGAR_QUANTIDADE();

    $("#btn_adicionar").on("click", function () {

        if (!PRODUTO_ATUAL) {
            return;
        }

        const QTD = LER_QTD();
        const BOTAO = $(this).prop("disabled", true).text("Adicionando...");

        CARRINHO_ADICIONAR(PRODUTO_ATUAL.id, QTD)
            .then(function (R) {

                MOSTRAR_AVISO(
                    R.mensagem === "Adicionado ao carrinho."
                        ? QTD + (QTD === 1 ? " item adicionado" : " itens adicionados") + " ao carrinho."
                        : R.mensagem
                );

                $("#qtd").val(1);
            })
            .catch(function (MENSAGEM) {
                MOSTRAR_AVISO(MENSAGEM, "erro");
            })
            .finally(function () {
                BOTAO.prop("disabled", false).text("Adicionar ao carrinho");
            });
    });

    CARREGAR_PRODUTOS_LOJA(

        ID_LOJA,

        function (DADOS) {

            RENDER_HEADER_LOJA(DADOS.loja, null, true);

            const PRODUTO = DADOS.produtos.find(function (P) {
                return String(P.id) === String(ID_PRODUTO);
            });

            if (!PRODUTO) {

                PRODUTO_NAO_ENCONTRADO(ID_LOJA);

                return;
            }

            PRODUTO_ATUAL = PRODUTO;

            RENDER_PRODUTO(PRODUTO);
            RENDER_RELACIONADOS(ID_LOJA, PRODUTO, DADOS.produtos);
        },

        function (MENSAGEM) {

            $("#produto_pagina").empty().append(
                HTML_VAZIO(MENSAGEM, "Voltar para o início", "index_user.html")
            );
        }
    );
}

function RENDER_PRODUTO(P) {

    document.title = P.nome + " · WHMARK";

    const GALERIA = $(".produto-galeria").empty();

    if (P.imagem) {

        GALERIA.append(
            $("<img>")
                .addClass("produto-foto")
                .attr({ src: URL_IMAGEM(P.imagem), alt: P.nome })
        );

    } else {

        GALERIA.append($("<div>").addClass("produto-foto sem-imagem").text("Sem imagem"));

    }

    $("#produto_categoria").text(P.categoria || "Sem categoria");
    $("#produto_nome").text(P.nome);
    $("#produto_preco").text(FORMATAR_PRECO(P.valor));

    $("#produto_descricao").text(P.descricao || "");
    $("#bloco_descricao").prop("hidden", !P.descricao);

    $("#produto_especificacao").text(P.especificacao || "");
    $("#bloco_especificacao").prop("hidden", !P.especificacao);

    $("#btn_adicionar").prop("disabled", false);
}

/* Até 4 produtos da mesma categoria; se faltar, completa com outros */
function RENDER_RELACIONADOS(ID_LOJA, ATUAL, TODOS) {

    const OUTROS = TODOS.filter(function (P) {
        return String(P.id) !== String(ATUAL.id);
    });

    const MESMA_CAT = OUTROS.filter(function (P) {
        return String(P.id_categoria) === String(ATUAL.id_categoria);
    });

    const RESTO = OUTROS.filter(function (P) {
        return String(P.id_categoria) !== String(ATUAL.id_categoria);
    });

    const LISTA = MESMA_CAT.concat(RESTO).slice(0, 4);

    if (!LISTA.length) {
        return;
    }

    const CONTAINER = $("#lista_relacionados").empty();

    LISTA.forEach(function (P) {
        CONTAINER.append(CRIAR_CARD_PRODUTO(ID_LOJA, P));
    });

    $("#secao_relacionados").prop("hidden", false);
}

function PRODUTO_NAO_ENCONTRADO(ID_LOJA) {

    $("#produto_pagina").empty().append(
        HTML_VAZIO(
            "Produto não encontrado. Ele pode ter sido removido pela loja.",
            "Ver produtos da loja",
            "produtos.html?id_l=" + encodeURIComponent(ID_LOJA)
        )
    );
}

/* ===================== QUANTIDADE ===================== */

function LER_QTD() {

    const VALOR = parseInt($("#qtd").val(), 10);

    if (!VALOR || VALOR < 1) {
        return 1;
    }

    return Math.min(QTD_MAXIMA, VALOR);
}

function LIGAR_QUANTIDADE() {

    $("#qtd_menos").on("click", function () {
        $("#qtd").val(Math.max(1, LER_QTD() - 1));
    });

    $("#qtd_mais").on("click", function () {
        $("#qtd").val(Math.min(QTD_MAXIMA, LER_QTD() + 1));
    });

    $("#qtd").on("change", function () {
        $(this).val(LER_QTD());
    });
}
