/* =========================================================
   CARRINHO DA LOJA (CLIENTE) - carrinho.html?id_l=1
   Depende de: requisicoes/api.js, requisicoes/loja_cliente.js

   - Mostra o carrinho salvo no localStorage na hora.
   - Depois consulta api/produtos_loja.php para atualizar nome/preço
     e tirar itens que a loja removeu.
   - Finaliza com POST em api/criar_pedido.php.
========================================================= */

function INICIAR_CARRINHO() {

    const USUARIO = EXIGIR_LOGIN();

    if (!USUARIO) {
        return;
    }

    const ID_LOJA = GET_ID_LOJA();

    if (!ID_LOJA) {

        window.location.href = "index_user.html";

        return;
    }

    const LINK_PRODUTOS = "produtos.html?id_l=" + encodeURIComponent(ID_LOJA);

    RENDER_HEADER_LOJA(GET_TEMA_SALVO(ID_LOJA), "Carrinho", true);
    RENDER_FOOTER_LOJA(ID_LOJA, "carrinho");

    $("#continuar_comprando").attr("href", LINK_PRODUTOS);
    $("#sucesso_voltar").attr("href", "loja_dados.html?id_l=" + encodeURIComponent(ID_LOJA));

    RENDER_CARRINHO(ID_LOJA);

    $("#btn_limpar").on("click", function () {

        if (!GET_CARRINHO(ID_LOJA).length) {
            return;
        }

        if (confirm("Remover todos os itens do carrinho?")) {

            LIMPAR_CARRINHO(ID_LOJA);
            RENDER_CARRINHO(ID_LOJA);

        }
    });

    $("#form_pedido").on("submit", function (EVENTO) {

        EVENTO.preventDefault();

        FINALIZAR_PEDIDO(ID_LOJA);
    });

    CARREGAR_FORMAS_PAGAMENTO($("#forma_pagamento"));

    SINCRONIZAR_CARRINHO(ID_LOJA);
}

/* ===================== SINCRONIZAR COM A LOJA ===================== */

function SINCRONIZAR_CARRINHO(ID_LOJA) {

    CARREGAR_PRODUTOS_LOJA(

        ID_LOJA,

        function (DADOS) {

            RENDER_HEADER_LOJA(DADOS.loja, "Carrinho", true);

            const POR_ID = {};

            DADOS.produtos.forEach(function (P) {
                POR_ID[String(P.id)] = P;
            });

            const ITENS = GET_CARRINHO(ID_LOJA);
            const REMOVIDOS = [];
            let MUDOU_PRECO = false;

            const ATUALIZADOS = ITENS.filter(function (I) {

                const P = POR_ID[String(I.id)];

                if (!P) {

                    REMOVIDOS.push(I.nome);

                    return false;
                }

                if (Number(P.valor) !== Number(I.valor)) {
                    MUDOU_PRECO = true;
                }

                I.nome = P.nome;
                I.valor = Number(P.valor);
                I.imagem = P.imagem || "";
                I.categoria = P.categoria || "";

                return true;
            });

            SALVAR_CARRINHO(ID_LOJA, ATUALIZADOS);
            RENDER_CARRINHO(ID_LOJA);

            if (REMOVIDOS.length) {

                MOSTRAR_AVISO(
                    "Removido do carrinho (indisponível): " + REMOVIDOS.join(", "),
                    "erro"
                );

            } else if (MUDOU_PRECO) {

                MOSTRAR_AVISO("Alguns preços foram atualizados pela loja.");

            }
        },

        function (MENSAGEM) {

            // Continua mostrando o que tem salvo; só avisa
            MOSTRAR_AVISO(MENSAGEM, "erro");
        }
    );
}

/* ===================== RENDER ===================== */

function RENDER_CARRINHO(ID_LOJA) {

    const ITENS = GET_CARRINHO(ID_LOJA);
    const LISTA = $("#carrinho_itens").empty();

    if (!ITENS.length) {

        $("#carrinho_layout").addClass("vazio");
        $("#carrinho_subtitulo").text("Seu carrinho está vazio.");

        LISTA.append(
            HTML_VAZIO(
                "Você ainda não adicionou nenhum produto.",
                "Ver produtos",
                "produtos.html?id_l=" + encodeURIComponent(ID_LOJA)
            )
        );

        ATUALIZAR_RESUMO(ITENS);

        return;
    }

    $("#carrinho_layout").removeClass("vazio");
    $("#carrinho_subtitulo").text("Revise os itens antes de finalizar.");

    ITENS.forEach(function (I) {
        LISTA.append(CRIAR_ITEM_CARRINHO(ID_LOJA, I));
    });

    ATUALIZAR_RESUMO(ITENS);
}

function CRIAR_ITEM_CARRINHO(ID_LOJA, I) {

    const LINK = LINK_PRODUTO(ID_LOJA, I.id);

    const IMAGEM = I.imagem
        ? $("<img>").addClass("item-img").attr({ src: URL_IMAGEM(I.imagem), alt: I.nome })
        : $("<div>").addClass("item-img sem-imagem").text("—");

    const INPUT = $("<input>")
        .attr({ type: "number", min: 1, max: QTD_MAXIMA, inputmode: "numeric", "aria-label": "Quantidade" })
        .val(I.qtd)
        .on("change", function () {
            MUDAR_QTD(ID_LOJA, I.id, parseInt($(this).val(), 10) || 1);
        });

    const CONTROLE = $("<div>").addClass("qtd-controle pequeno").append(
        $("<button>").attr({ type: "button", "aria-label": "Diminuir" }).text("−")
            .on("click", function () { MUDAR_QTD(ID_LOJA, I.id, I.qtd - 1); }),
        INPUT,
        $("<button>").attr({ type: "button", "aria-label": "Aumentar" }).text("+")
            .on("click", function () { MUDAR_QTD(ID_LOJA, I.id, I.qtd + 1); })
    );

    return $("<article>").addClass("carrinho-item").append(

        $("<a>").attr("href", LINK).append(IMAGEM),

        $("<div>").addClass("item-info").append(
            $("<small>").text(I.categoria || ""),
            $("<a>").attr("href", LINK).addClass("item-nome").text(I.nome),
            $("<span>").addClass("item-unitario").text(FORMATAR_PRECO(I.valor) + " cada")
        ),

        $("<div>").addClass("item-acoes").append(
            CONTROLE,
            $("<strong>").addClass("item-subtotal").text(FORMATAR_PRECO(I.valor * I.qtd))
        ),

        $("<button>")
            .attr({ type: "button", title: "Remover", "aria-label": "Remover " + I.nome })
            .addClass("item-remover")
            .text("×")
            .on("click", function () {

                REMOVER_DO_CARRINHO(ID_LOJA, I.id);
                RENDER_CARRINHO(ID_LOJA);

            })
    );
}

/* Quantidade 0 (botão −) remove o item */
function MUDAR_QTD(ID_LOJA, ID_PRODUTO, QTD) {

    ALTERAR_QTD_CARRINHO(ID_LOJA, ID_PRODUTO, QTD);
    RENDER_CARRINHO(ID_LOJA);
}

function ATUALIZAR_RESUMO(ITENS) {

    const QTD = TOTAL_ITENS(ITENS);
    const TOTAL = TOTAL_CARRINHO(ITENS);

    $("#resumo_qtd").text(QTD === 1 ? "1 item" : QTD + " itens");
    $("#resumo_subtotal").text(FORMATAR_PRECO(TOTAL));
    $("#resumo_total").text(FORMATAR_PRECO(TOTAL));

    $("#btn_finalizar").prop("disabled", QTD === 0);
}

/* ===================== FINALIZAR ===================== */

function FINALIZAR_PEDIDO(ID_LOJA) {

    const USUARIO = GET_USUARIO();
    const ITENS = GET_CARRINHO(ID_LOJA);
    const BOTAO = $("#btn_finalizar");
    const CARREGAR = $("#carregar_pedido");

    if (!ITENS.length) {
        return;
    }

    if (!$("#forma_pagamento").val()) {

        CARREGAR.addClass("erro").text("Escolha a forma de pagamento.");

        return;
    }

    // Só ids e quantidades: o preço é calculado no backend
    const ITENS_ENVIO = ITENS.map(function (I) {
        return { id_produto: Number(I.id), quantidade: Number(I.qtd) };
    });

    ENVIAR_PEDIDO(

        {
            id_user: USUARIO.id,
            id_loja: ID_LOJA,
            itens: JSON.stringify(ITENS_ENVIO),
            id_forma_de_pagamento: $("#forma_pagamento").val(),
            observacao: $("#observacao").val().trim()
        },

        function () {

            CARREGAR.removeClass("erro").text("Enviando seu pedido...");
            BOTAO.prop("disabled", true);
        },

        function (DADOS, MENSAGEM) {

            LIMPAR_CARRINHO(ID_LOJA);

            const PARTES = [];

            if (DADOS.id_pedido) {
                PARTES.push("Pedido nº " + DADOS.id_pedido + ".");
            }

            if (DADOS.total !== undefined && DADOS.total !== null) {
                PARTES.push("Total: " + FORMATAR_PRECO(DADOS.total) + ".");
            }

            $("#sucesso_texto").text(
                (MENSAGEM || "A loja recebeu o seu pedido.") +
                (PARTES.length ? " " + PARTES.join(" ") : "")
            );

            $("#carrinho_layout").prop("hidden", true);
            $(".store-container > .section-title").prop("hidden", true);
            $("#pedido_sucesso").prop("hidden", false);

            window.scrollTo(0, 0);
        },

        function (MENSAGEM) {

            CARREGAR.addClass("erro").text(MENSAGEM);
            BOTAO.prop("disabled", false);
        }
    );
}
