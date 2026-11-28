/* =========================================================
   CARRINHO GERAL (TODAS AS LOJAS) - carrinho_geral.html
   Depende de: requisicoes/api.js, requisicoes/loja_cliente.js

   - Lê os mesmos carrinhos das lojas (carrinho_<id_user>_<id_loja>),
     então o que é adicionado dentro da loja aparece aqui e vice-versa.
   - Cada loja vira um pedido separado no api/criar_pedido.php
     (o banco continua igual: 1 pedido = 1 loja).
========================================================= */

let FINALIZANDO = false;

function INICIAR_CARRINHO_GERAL() {

    const USUARIO = EXIGIR_LOGIN();

    if (!USUARIO) {
        return;
    }

    RENDER_CARRINHO_GERAL();

    $("#cg_form").on("submit", function (EVENTO) {

        EVENTO.preventDefault();

        FINALIZAR_LOJAS(LISTAR_CARRINHOS().map(function (C) { return C.id_loja; }));
    });

    CARREGAR_FORMAS_PAGAMENTO($("#cg_pagamento"));

    SINCRONIZAR_TODAS();
}

/* ===================== DADOS DA LOJA ===================== */

function INFO_LOJA(ID_LOJA) {

    return GET_TEMA_SALVO(ID_LOJA) || { id: ID_LOJA, nome: "Loja #" + ID_LOJA };
}

function COR_OU(VALOR, PADRAO) {

    return COR_HEX.test(VALOR || "") ? VALOR : PADRAO;
}

/* ===================== SINCRONIZAR PREÇOS ===================== */

/* Uma consulta por loja: atualiza nome/preço/foto e tira o que sumiu */
function SINCRONIZAR_TODAS() {

    LISTAR_CARRINHOS().forEach(function (CARRINHO) {

        const ID_LOJA = CARRINHO.id_loja;

        CARREGAR_PRODUTOS_LOJA(

            ID_LOJA,

            function (DADOS) {

                const POR_ID = {};

                DADOS.produtos.forEach(function (P) {
                    POR_ID[String(P.id)] = P;
                });

                const REMOVIDOS = [];

                const ATUALIZADOS = GET_CARRINHO(ID_LOJA).filter(function (I) {

                    const P = POR_ID[String(I.id)];

                    if (!P) {

                        REMOVIDOS.push(I.nome);

                        return false;
                    }

                    I.nome = P.nome;
                    I.valor = Number(P.valor);
                    I.imagem = P.imagem || "";
                    I.categoria = P.categoria || "";

                    return true;
                });

                SALVAR_CARRINHO(ID_LOJA, ATUALIZADOS);

                if (!FINALIZANDO) {
                    RENDER_CARRINHO_GERAL();
                }

                if (REMOVIDOS.length) {

                    MOSTRAR_AVISO(
                        "Removido (indisponível): " + REMOVIDOS.join(", "),
                        "erro"
                    );

                }
            },

            function () {
                // Sem conexão com essa loja: mantém o que está salvo
            },

            true // não pinta a página com as cores da loja
        );
    });
}

/* ===================== RENDER ===================== */

function RENDER_CARRINHO_GERAL() {

    const CARRINHOS = LISTAR_CARRINHOS();
    const LISTA = $("#cg_lojas").empty();
    const RESUMO = $("#cg_resumo_lojas").empty();

    if (!CARRINHOS.length) {

        $("#cg_layout").addClass("vazio");
        $("#cg_subtitulo").text("Seu carrinho está vazio.");

        LISTA.append(
            HTML_VAZIO(
                "Você ainda não adicionou produtos de nenhuma loja.",
                "Explorar lojas",
                "index_user.html"
            )
        );

        $("#cg_total").text(FORMATAR_PRECO(0));

        return;
    }

    $("#cg_layout").removeClass("vazio");

    let TOTAL_GERAL = 0;
    let ITENS_GERAL = 0;

    CARRINHOS.forEach(function (C) {

        const LOJA = INFO_LOJA(C.id_loja);
        const SUBTOTAL = TOTAL_CARRINHO(C.itens);

        TOTAL_GERAL += SUBTOTAL;
        ITENS_GERAL += TOTAL_ITENS(C.itens);

        LISTA.append(CRIAR_BLOCO_LOJA(C.id_loja, LOJA, C.itens));

        RESUMO.append(
            $("<div>").addClass("cg-resumo-linha").append(
                $("<span>").text(LOJA.nome || ("Loja #" + C.id_loja)),
                $("<span>").text(FORMATAR_PRECO(SUBTOTAL))
            )
        );
    });

    const QTD_LOJAS = CARRINHOS.length;

    $("#cg_subtitulo").text(
        (ITENS_GERAL === 1 ? "1 item" : ITENS_GERAL + " itens") +
        " de " +
        (QTD_LOJAS === 1 ? "1 loja" : QTD_LOJAS + " lojas") + "."
    );

    $("#cg_total").text(FORMATAR_PRECO(TOTAL_GERAL));

    $("#cg_finalizar_tudo")
        .text(QTD_LOJAS === 1 ? "Finalizar pedido" : "Finalizar tudo (" + QTD_LOJAS + " lojas)")
        .prop("disabled", FINALIZANDO);
}

function CRIAR_BLOCO_LOJA(ID_LOJA, LOJA, ITENS) {

    const ID = encodeURIComponent(ID_LOJA);

    const BLOCO = $("<section>").addClass("cg-loja").attr("data-loja", ID_LOJA);

    // Cores da loja só dentro do bloco dela
    const CORES = {
        "--g-header": COR_OU(LOJA.cor_header, "#111111"),
        "--g-texto-header": COR_OU(LOJA.cor_texto_header, "#ffffff"),
        "--g-destaque": COR_OU(LOJA.cor_destaque, "#111111")
    };

    CORES["--g-texto-destaque"] = COR_CONTRASTE(CORES["--g-destaque"]);

    for (const VARIAVEL in CORES) {
        BLOCO[0].style.setProperty(VARIAVEL, CORES[VARIAVEL]);
    }

    const TOPO = $("<header>").addClass("cg-loja-topo");

    if (LOJA.logo) {

        TOPO.append(
            $("<img>")
                .addClass("cg-loja-logo")
                .attr({ src: URL_IMAGEM(LOJA.logo), alt: "" })
                .on("error", function () { $(this).remove(); })
        );

    }

    const QTD = TOTAL_ITENS(ITENS);

    TOPO.append(
        $("<div>").addClass("cg-loja-nome").append(
            $("<strong>").text(LOJA.nome || ("Loja #" + ID_LOJA)),
            $("<small>").text(QTD === 1 ? "1 item" : QTD + " itens")
        ),
        $("<a>").addClass("cg-loja-link").attr("href", "loja_dados.html?id_l=" + ID).text("Ver loja →")
    );

    const LISTA_ITENS = $("<div>").addClass("cg-itens");

    ITENS.forEach(function (I) {
        LISTA_ITENS.append(CRIAR_ITEM_GERAL(ID_LOJA, I));
    });

    const RODAPE = $("<footer>").addClass("cg-loja-rodape").append(
        $("<div>").append(
            $("<small>").text("Subtotal"),
            $("<strong>").text(FORMATAR_PRECO(TOTAL_CARRINHO(ITENS)))
        ),
        $("<button>")
            .attr("type", "button")
            .addClass("cg-btn-loja")
            .text("Finalizar só esta loja")
            .prop("disabled", FINALIZANDO)
            .on("click", function () {
                FINALIZAR_LOJAS([ID_LOJA]);
            })
    );

    return BLOCO.append(TOPO, LISTA_ITENS, RODAPE);
}

function CRIAR_ITEM_GERAL(ID_LOJA, I) {

    const LINK = LINK_PRODUTO(ID_LOJA, I.id);

    const IMAGEM = I.imagem
        ? $("<img>").addClass("cg-item-img").attr({ src: URL_IMAGEM(I.imagem), alt: I.nome })
        : $("<div>").addClass("cg-item-img sem-imagem").text("—");

    const INPUT = $("<input>")
        .attr({ type: "number", min: 1, max: QTD_MAXIMA, inputmode: "numeric", "aria-label": "Quantidade" })
        .val(I.qtd)
        .on("change", function () {
            MUDAR_QTD_GERAL(ID_LOJA, I.id, parseInt($(this).val(), 10) || 1);
        });

    return $("<article>").addClass("cg-item").append(

        $("<a>").attr("href", LINK).append(IMAGEM),

        $("<div>").addClass("cg-item-info").append(
            $("<a>").attr("href", LINK).addClass("cg-item-nome").text(I.nome),
            $("<span>").text(FORMATAR_PRECO(I.valor) + " cada")
        ),

        $("<div>").addClass("cg-item-acoes").append(
            $("<div>").addClass("cg-qtd").append(
                $("<button>").attr({ type: "button", "aria-label": "Diminuir" }).text("−")
                    .on("click", function () { MUDAR_QTD_GERAL(ID_LOJA, I.id, I.qtd - 1); }),
                INPUT,
                $("<button>").attr({ type: "button", "aria-label": "Aumentar" }).text("+")
                    .on("click", function () { MUDAR_QTD_GERAL(ID_LOJA, I.id, I.qtd + 1); })
            ),
            $("<strong>").text(FORMATAR_PRECO(I.valor * I.qtd))
        ),

        $("<button>")
            .attr({ type: "button", title: "Remover", "aria-label": "Remover " + I.nome })
            .addClass("cg-remover")
            .text("×")
            .on("click", function () {
                REMOVER_DO_CARRINHO(ID_LOJA, I.id);
                RENDER_CARRINHO_GERAL();
            })
    );
}

function MUDAR_QTD_GERAL(ID_LOJA, ID_PRODUTO, QTD) {

    ALTERAR_QTD_CARRINHO(ID_LOJA, ID_PRODUTO, QTD);
    RENDER_CARRINHO_GERAL();
}

/* ===================== FINALIZAR ===================== */

/* Envia um pedido por loja, uma de cada vez.
   As que deram certo saem do carrinho; as que falharam continuam. */
async function FINALIZAR_LOJAS(IDS_LOJAS) {

    if (FINALIZANDO || !IDS_LOJAS.length) {
        return;
    }

    if (!$("#cg_pagamento").val()) {

        $("#cg_mensagem").addClass("erro").text("Escolha a forma de pagamento.");

        return;
    }

    const USUARIO = GET_USUARIO();
    const PAGAMENTO = $("#cg_pagamento").val();
    const OBSERVACAO = $("#cg_observacao").val().trim();
    const MENSAGEM = $("#cg_mensagem");

    FINALIZANDO = true;

    $("#cg_finalizar_tudo, .cg-btn-loja").prop("disabled", true);
    MENSAGEM.removeClass("erro");

    const RESULTADOS = [];

    for (let N = 0; N < IDS_LOJAS.length; N++) {

        const ID_LOJA = IDS_LOJAS[N];
        const ITENS = GET_CARRINHO(ID_LOJA);
        const LOJA = INFO_LOJA(ID_LOJA);

        if (!ITENS.length) {
            continue;
        }

        MENSAGEM.text(
            "Enviando pedido " + (N + 1) + " de " + IDS_LOJAS.length +
            " (" + (LOJA.nome || "loja") + ")..."
        );

        const RESPOSTA = await ENVIAR_PEDIDO_PROMISE({
            id_user: USUARIO.id,
            id_loja: ID_LOJA,
            itens: JSON.stringify(ITENS.map(function (I) {
                return { id_produto: Number(I.id), quantidade: Number(I.qtd) };
            })),
            id_forma_de_pagamento: PAGAMENTO,
            observacao: OBSERVACAO
        });

        if (RESPOSTA.ok) {
            LIMPAR_CARRINHO(ID_LOJA);
        }

        RESULTADOS.push({ id_loja: ID_LOJA, loja: LOJA, resposta: RESPOSTA });
    }

    FINALIZANDO = false;
    MENSAGEM.text("");

    RENDER_RESULTADO(RESULTADOS);
    RENDER_CARRINHO_GERAL();

    window.scrollTo(0, 0);
}

function RENDER_RESULTADO(RESULTADOS) {

    const CAIXA = $("#cg_resultado").empty();

    if (!RESULTADOS.length) {

        CAIXA.prop("hidden", true);

        return;
    }

    const OK = RESULTADOS.filter(function (R) { return R.resposta.ok; }).length;
    const FALHOU = RESULTADOS.length - OK;

    CAIXA.append(
        $("<h3>").text(
            FALHOU === 0
                ? (OK === 1 ? "Pedido enviado!" : "Pedidos enviados!")
                : (OK === 0 ? "Não foi possível enviar." : "Alguns pedidos não foram enviados.")
        )
    );

    const LISTA = $("<ul>");

    RESULTADOS.forEach(function (R) {

        const D = R.resposta.dados || {};
        const PARTES = [];

        if (R.resposta.ok) {

            if (D.id_pedido) {
                PARTES.push("Pedido nº " + D.id_pedido);
            }

            if (D.total !== undefined && D.total !== null) {
                PARTES.push(FORMATAR_PRECO(D.total));
            }

        } else {

            PARTES.push(R.resposta.mensagem + " Os itens continuam no carrinho.");

        }

        LISTA.append(
            $("<li>").addClass(R.resposta.ok ? "ok" : "erro").append(
                $("<span>").addClass("cg-res-icone").text(R.resposta.ok ? "✓" : "!"),
                $("<div>").append(
                    $("<strong>").text(R.loja.nome || ("Loja #" + R.id_loja)),
                    $("<small>").text(PARTES.join(" · ") || "Pedido enviado.")
                )
            )
        );
    });

    CAIXA.append(LISTA).prop("hidden", false);
}
