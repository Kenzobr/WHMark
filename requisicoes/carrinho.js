/* =========================================================
   CARRINHO DA LOJA (CLIENTE) - carrinho.html?id_l=1
   Depende de: requisicoes/api.js, requisicoes/loja_cliente.js

   O carrinho fica no BANCO (tabela carrinho):
   - api/cliente/carrinho/carrinho_listar.php   (com id_loja: só os itens desta loja)
   - api/cliente/carrinho/carrinho_alterar.php  (− / + / digitar / ×)
   - api/cliente/carrinho/carrinho_limpar.php   ("Esvaziar carrinho")
   - api/cliente/pedidos/criar_pedido.php      (vira pedido e sai do carrinho)
========================================================= */

let ITENS_CARRINHO = [];
let OCUPADO = false;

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

    RENDER_HEADER_LOJA(GET_TEMA_SALVO(ID_LOJA), "Carrinho", true);
    RENDER_FOOTER_LOJA(ID_LOJA, "carrinho");

    $("#continuar_comprando").attr("href", "produtos.html?id_l=" + encodeURIComponent(ID_LOJA));
    $("#sucesso_voltar").attr("href", "loja_dados.html?id_l=" + encodeURIComponent(ID_LOJA));

    $("#carrinho_itens").empty().append(
        $("<div>").addClass("estado-vazio").append($("<p>").text("Carregando carrinho..."))
    );

    $("#btn_limpar").on("click", function () {

        if (!ITENS_CARRINHO.length || OCUPADO) {
            return;
        }

        if (!confirm("Remover todos os itens do carrinho desta loja?")) {
            return;
        }

        EXECUTAR(CARRINHO_LIMPAR(ID_LOJA), ID_LOJA);
    });

    $("#form_pedido").on("submit", function (EVENTO) {

        EVENTO.preventDefault();

        FINALIZAR_PEDIDO(ID_LOJA);
    });

    CARREGAR_FORMAS_PAGAMENTO($("#forma_pagamento"));

    RECARREGAR(ID_LOJA);
}

/* ===================== CARREGAR DO BANCO ===================== */

function RECARREGAR(ID_LOJA) {

    return CARRINHO_LISTAR(ID_LOJA)
        .then(function (DADOS) {

            const LOJA = DADOS.lojas.find(function (L) {
                return String(L.id) === String(ID_LOJA);
            });

            if (LOJA) {

                APLICAR_TEMA_LOJA(LOJA);
                SALVAR_TEMA_LOJA(LOJA);
                RENDER_HEADER_LOJA(LOJA, "Carrinho", true);

            }

            ITENS_CARRINHO = DADOS.itens;

            RENDER_CARRINHO(ID_LOJA);
        })
        .catch(function (MENSAGEM) {

            $("#carrinho_itens").empty().append(
                HTML_VAZIO(MENSAGEM, "Voltar para o início", "index_user.html")
            );

            $("#carrinho_layout").addClass("vazio");
        });
}

/* Roda uma alteração (alterar / remover / limpar) e recarrega a lista */
function EXECUTAR(PROMESSA, ID_LOJA) {

    OCUPADO = true;

    $("#carrinho_itens").addClass("ocupado");

    return PROMESSA
        .catch(function (MENSAGEM) {
            MOSTRAR_AVISO(MENSAGEM, "erro");
        })
        .then(function () {
            return RECARREGAR(ID_LOJA);
        })
        .finally(function () {

            OCUPADO = false;

            $("#carrinho_itens").removeClass("ocupado");
        });
}

/* ===================== RENDER ===================== */

function RENDER_CARRINHO(ID_LOJA) {

    const LISTA = $("#carrinho_itens").empty();

    if (!ITENS_CARRINHO.length) {

        $("#carrinho_layout").addClass("vazio");
        $("#carrinho_subtitulo").text("Seu carrinho está vazio.");

        LISTA.append(
            HTML_VAZIO(
                "Você ainda não adicionou nenhum produto desta loja.",
                "Ver produtos",
                "produtos.html?id_l=" + encodeURIComponent(ID_LOJA)
            )
        );

        ATUALIZAR_RESUMO();

        return;
    }

    $("#carrinho_layout").removeClass("vazio");
    $("#carrinho_subtitulo").text("Revise os itens antes de finalizar.");

    ITENS_CARRINHO.forEach(function (I) {
        LISTA.append(CRIAR_ITEM_CARRINHO(ID_LOJA, I));
    });

    ATUALIZAR_RESUMO();
}

function CRIAR_ITEM_CARRINHO(ID_LOJA, I) {

    const LINK = LINK_PRODUTO(ID_LOJA, I.id_produto);
    const QTD = Number(I.quantidade);

    const IMAGEM = I.imagem
        ? $("<img>").addClass("item-img").attr({ src: URL_IMAGEM(I.imagem), alt: I.nome })
        : $("<div>").addClass("item-img sem-imagem").text("—");

    const INPUT = $("<input>")
        .attr({ type: "number", min: 1, max: QTD_MAXIMA, inputmode: "numeric", "aria-label": "Quantidade" })
        .val(QTD)
        .on("change", function () {
            MUDAR_QTD(ID_LOJA, I.id_produto, Math.max(1, parseInt($(this).val(), 10) || 1));
        });

    const CONTROLE = $("<div>").addClass("qtd-controle pequeno").append(
        $("<button>").attr({ type: "button", "aria-label": "Diminuir" }).text("−")
            .on("click", function () { MUDAR_QTD(ID_LOJA, I.id_produto, QTD - 1); }),
        INPUT,
        $("<button>").attr({ type: "button", "aria-label": "Aumentar" }).text("+")
            .on("click", function () { MUDAR_QTD(ID_LOJA, I.id_produto, QTD + 1); })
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
            $("<strong>").addClass("item-subtotal").text(FORMATAR_PRECO(I.valor * QTD))
        ),

        $("<button>")
            .attr({ type: "button", title: "Remover", "aria-label": "Remover " + I.nome })
            .addClass("item-remover")
            .text("×")
            .on("click", function () {
                MUDAR_QTD(ID_LOJA, I.id_produto, 0);
            })
    );
}

/* Quantidade 0 (botão − no 1 ou ×) remove o item */
function MUDAR_QTD(ID_LOJA, ID_PRODUTO, QTD) {

    if (OCUPADO) {
        return;
    }

    EXECUTAR(CARRINHO_ALTERAR(ID_PRODUTO, QTD), ID_LOJA);
}

function ATUALIZAR_RESUMO() {

    const QTD = TOTAL_ITENS(ITENS_CARRINHO);
    const TOTAL = TOTAL_CARRINHO(ITENS_CARRINHO);

    $("#resumo_qtd").text(QTD === 1 ? "1 item" : QTD + " itens");
    $("#resumo_subtotal").text(FORMATAR_PRECO(TOTAL));
    $("#resumo_total").text(FORMATAR_PRECO(TOTAL));

    $("#btn_finalizar").prop("disabled", QTD === 0);
}

/* ===================== FINALIZAR ===================== */

function FINALIZAR_PEDIDO(ID_LOJA) {

    const USUARIO = GET_USUARIO();
    const BOTAO = $("#btn_finalizar");
    const CARREGAR = $("#carregar_pedido");

    if (!ITENS_CARRINHO.length || OCUPADO) {
        return;
    }

    if (!$("#forma_pagamento").val()) {

        CARREGAR.addClass("erro").text("Escolha a forma de pagamento.");

        return;
    }

    // Os itens o backend pega da tabela carrinho
    ENVIAR_PEDIDO(

        {
            id_user: USUARIO.id,
            id_loja: ID_LOJA,
            id_forma_de_pagamento: $("#forma_pagamento").val(),
            observacao: $("#observacao").val().trim()
        },

        function () {

            OCUPADO = true;

            CARREGAR.removeClass("erro").text("Enviando seu pedido...");
            BOTAO.prop("disabled", true);
        },

        function (DADOS, MENSAGEM) {

            OCUPADO = false;
            ITENS_CARRINHO = [];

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

            OCUPADO = false;

            CARREGAR.addClass("erro").text(MENSAGEM);
            BOTAO.prop("disabled", false);

            // Pode ter mudado algo (produto removido etc.): mostra o que está no banco
            RECARREGAR(ID_LOJA);
        }
    );
}
