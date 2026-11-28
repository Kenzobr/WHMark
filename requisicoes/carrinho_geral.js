/* =========================================================
   CARRINHO GERAL (TODAS AS LOJAS) - carrinho_geral.html
   Depende de: requisicoes/api.js, requisicoes/loja_cliente.js

   O carrinho fica no BANCO (tabela carrinho):
   - api/cliente/carrinho/carrinho_listar.php  (sem id_loja: todas as lojas)
   - api/cliente/carrinho/carrinho_alterar.php (− / + / digitar / ×)
   - api/cliente/pedidos/criar_pedido.php     (1 chamada por loja; cada loja vira um pedido)
========================================================= */

let FINALIZANDO = false;
let OCUPADO_GERAL = false;

let ITENS_GERAL = [];   // itens de todas as lojas
let LOJAS_GERAL = {};   // { "3": { id, nome, logo, cor_* }, ... }
let ORDEM_LOJAS = [];   // ids na ordem do backend (por nome)

function INICIAR_CARRINHO_GERAL() {

    const USUARIO = EXIGIR_LOGIN();

    if (!USUARIO) {
        return;
    }

    $("#cg_lojas").empty().append(
        $("<div>").addClass("estado-vazio").append($("<p>").text("Carregando carrinho..."))
    );

    $("#cg_form").on("submit", function (EVENTO) {

        EVENTO.preventDefault();

        FINALIZAR_LOJAS(IDS_COM_ITENS());
    });

    CARREGAR_FORMAS_PAGAMENTO($("#cg_pagamento"));

    RECARREGAR_GERAL();
}

/* ===================== CARREGAR DO BANCO ===================== */

function RECARREGAR_GERAL() {

    return CARRINHO_LISTAR()
        .then(function (DADOS) {

            ITENS_GERAL = DADOS.itens;
            LOJAS_GERAL = {};
            ORDEM_LOJAS = [];

            DADOS.lojas.forEach(function (L) {

                LOJAS_GERAL[String(L.id)] = L;
                ORDEM_LOJAS.push(String(L.id));

                // Guarda o tema: ao entrar na loja ela já abre com as cores
                SALVAR_TEMA_LOJA(L);
            });

            RENDER_CARRINHO_GERAL();
        })
        .catch(function (MENSAGEM) {

            $("#cg_layout").addClass("vazio");
            $("#cg_subtitulo").text("");

            $("#cg_lojas").empty().append(
                HTML_VAZIO(MENSAGEM, "Voltar para o início", "index_user.html")
            );
        });
}

function EXECUTAR_GERAL(PROMESSA) {

    OCUPADO_GERAL = true;

    $("#cg_lojas").addClass("ocupado");

    return PROMESSA
        .catch(function (MENSAGEM) {
            MOSTRAR_AVISO(MENSAGEM, "erro");
        })
        .then(RECARREGAR_GERAL)
        .finally(function () {

            OCUPADO_GERAL = false;

            $("#cg_lojas").removeClass("ocupado");
        });
}

/* ===================== DADOS ===================== */

function ITENS_DA_LOJA(ID_LOJA) {

    return ITENS_GERAL.filter(function (I) {
        return String(I.id_loja) === String(ID_LOJA);
    });
}

function IDS_COM_ITENS() {

    return ORDEM_LOJAS.filter(function (ID) {
        return ITENS_DA_LOJA(ID).length > 0;
    });
}

function INFO_LOJA(ID_LOJA) {

    return LOJAS_GERAL[String(ID_LOJA)] ||
        GET_TEMA_SALVO(ID_LOJA) ||
        { id: ID_LOJA, nome: "Loja #" + ID_LOJA };
}

function COR_OU(VALOR, PADRAO) {

    return COR_HEX.test(VALOR || "") ? VALOR : PADRAO;
}

/* ===================== RENDER ===================== */

function RENDER_CARRINHO_GERAL() {

    const IDS = IDS_COM_ITENS();
    const LISTA = $("#cg_lojas").empty();
    const RESUMO = $("#cg_resumo_lojas").empty();

    if (!IDS.length) {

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
    let QTD_GERAL = 0;

    IDS.forEach(function (ID_LOJA) {

        const LOJA = INFO_LOJA(ID_LOJA);
        const ITENS = ITENS_DA_LOJA(ID_LOJA);
        const SUBTOTAL = TOTAL_CARRINHO(ITENS);

        TOTAL_GERAL += SUBTOTAL;
        QTD_GERAL += TOTAL_ITENS(ITENS);

        LISTA.append(CRIAR_BLOCO_LOJA(ID_LOJA, LOJA, ITENS));

        RESUMO.append(
            $("<div>").addClass("cg-resumo-linha").append(
                $("<span>").text(LOJA.nome || ("Loja #" + ID_LOJA)),
                $("<span>").text(FORMATAR_PRECO(SUBTOTAL))
            )
        );
    });

    $("#cg_subtitulo").text(
        (QTD_GERAL === 1 ? "1 item" : QTD_GERAL + " itens") +
        " de " +
        (IDS.length === 1 ? "1 loja" : IDS.length + " lojas") + "."
    );

    $("#cg_total").text(FORMATAR_PRECO(TOTAL_GERAL));

    $("#cg_finalizar_tudo")
        .text(IDS.length === 1 ? "Finalizar pedido" : "Finalizar tudo (" + IDS.length + " lojas)")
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

    const LINK = LINK_PRODUTO(ID_LOJA, I.id_produto);
    const QTD = Number(I.quantidade);

    const IMAGEM = I.imagem
        ? $("<img>").addClass("cg-item-img").attr({ src: URL_IMAGEM(I.imagem), alt: I.nome })
        : $("<div>").addClass("cg-item-img sem-imagem").text("—");

    const INPUT = $("<input>")
        .attr({ type: "number", min: 1, max: QTD_MAXIMA, inputmode: "numeric", "aria-label": "Quantidade" })
        .val(QTD)
        .on("change", function () {
            MUDAR_QTD_GERAL(I.id_produto, Math.max(1, parseInt($(this).val(), 10) || 1));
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
                    .on("click", function () { MUDAR_QTD_GERAL(I.id_produto, QTD - 1); }),
                INPUT,
                $("<button>").attr({ type: "button", "aria-label": "Aumentar" }).text("+")
                    .on("click", function () { MUDAR_QTD_GERAL(I.id_produto, QTD + 1); })
            ),
            $("<strong>").text(FORMATAR_PRECO(I.valor * QTD))
        ),

        $("<button>")
            .attr({ type: "button", title: "Remover", "aria-label": "Remover " + I.nome })
            .addClass("cg-remover")
            .text("×")
            .on("click", function () {
                MUDAR_QTD_GERAL(I.id_produto, 0);
            })
    );
}

function MUDAR_QTD_GERAL(ID_PRODUTO, QTD) {

    if (OCUPADO_GERAL || FINALIZANDO) {
        return;
    }

    EXECUTAR_GERAL(CARRINHO_ALTERAR(ID_PRODUTO, QTD));
}

/* ===================== FINALIZAR ===================== */

/* Um pedido por loja, uma de cada vez.
   O backend tira do carrinho as que deram certo; as que falharam continuam. */
async function FINALIZAR_LOJAS(IDS_LOJAS) {

    if (FINALIZANDO || OCUPADO_GERAL || !IDS_LOJAS.length) {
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
        const LOJA = INFO_LOJA(ID_LOJA);

        MENSAGEM.text(
            "Enviando pedido " + (N + 1) + " de " + IDS_LOJAS.length +
            " (" + (LOJA.nome || "loja") + ")..."
        );

        const RESPOSTA = await ENVIAR_PEDIDO_PROMISE({
            id_user: USUARIO.id,
            id_loja: ID_LOJA,
            id_forma_de_pagamento: PAGAMENTO,
            observacao: OBSERVACAO
        });

        RESULTADOS.push({ id_loja: ID_LOJA, loja: LOJA, resposta: RESPOSTA });
    }

    FINALIZANDO = false;
    MENSAGEM.text("");

    RENDER_RESULTADO(RESULTADOS);

    await RECARREGAR_GERAL();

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
