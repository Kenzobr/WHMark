/* =========================================================
   VENDAS DO VENDEDOR - vendas_vendedor.html
   Depende de: requisicoes/api.js, requisicoes/loja_comum.js

   - api/vendedor/pedidos/listar_pedidos.php          (resumo + pedidos)
   - api/vendedor/pedidos/atualizar_status_pedido.php (aceitar, concluir...)

   Por enquanto os pedidos são de PRODUTOS.
   (Serviço com horário marcado entra depois, com outros status.)
========================================================= */

const USUARIO_ATUAL = GET_USUARIO();

let FILTRO_ATUAL = "";          // "" = todos
let CARREGANDO = false;
let TIMER_ATUALIZAR = null;

const SEGUNDOS_ATUALIZAR = 30;  // atualiza sozinho a cada 30s

/* Como cada status aparece e quais botões ele tem */
const STATUS = {
    pendente: {
        texto: "Novo",
        acoes: [
            { status: "aceito", texto: "Aceitar pedido", classe: "principal" },
            { status: "cancelado", texto: "Recusar", classe: "perigo", confirmar: "Recusar este pedido? O cliente verá como cancelado." }
        ]
    },
    aceito: {
        texto: "Em preparo",
        acoes: [
            { status: "concluido", texto: "Marcar como concluído", classe: "principal" },
            { status: "cancelado", texto: "Cancelar", classe: "perigo", confirmar: "Cancelar este pedido já aceito?" }
        ]
    },
    concluido: { texto: "Concluído", acoes: [] },
    cancelado: { texto: "Cancelado", acoes: [] }
};

/* ===================== AUXILIARES ===================== */

/* "2026-11-28 14:05:00" -> "28/11 às 14:05" */
function FORMATAR_DATA_HORA(TEXTO) {

    const M = String(TEXTO || "").match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);

    if (!M) {
        return "";
    }

    return M[3] + "/" + M[2] + " às " + M[4] + ":" + M[5];
}

function FORMATAR_TELEFONE(VALOR) {

    const N = String(VALOR || "").replace(/\D/g, "");

    if (N.length === 11) {
        return N.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    }

    if (N.length === 10) {
        return N.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
    }

    return VALOR || "";
}

/* Link do WhatsApp do cliente (Brasil: 55 + DDD + número) */
function LINK_WHATSAPP(TELEFONE, ID_PEDIDO) {

    const N = String(TELEFONE || "").replace(/\D/g, "");

    if (N.length < 10) {
        return "";
    }

    const TEXTO = "Olá! Sobre o seu pedido nº " + ID_PEDIDO + " na nossa loja:";

    return "https://wa.me/55" + N + "?text=" + encodeURIComponent(TEXTO);
}

let TIMER_AVISO = null;

function AVISO(TEXTO, ERRO) {

    $("#aviso")
        .text(TEXTO)
        .toggleClass("erro", !!ERRO)
        .addClass("visivel");

    clearTimeout(TIMER_AVISO);

    TIMER_AVISO = setTimeout(function () {
        $("#aviso").removeClass("visivel");
    }, 2600);
}

/* ===================== CARREGAR ===================== */

function CARREGAR_PEDIDOS(SILENCIOSO) {

    if (CARREGANDO) {
        return;
    }

    CARREGANDO = true;

    if (!SILENCIOSO) {
        $("#pedidos").empty().append(
            $("<p>").addClass("loja-status").text("Carregando pedidos...")
        );
    }

    $.ajax({
        url: API("api/vendedor/pedidos/listar_pedidos.php"),
        type: "POST",
        data: {
            id_vendedor: USUARIO_ATUAL.id,
            status: FILTRO_ATUAL
        },
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                $("#pedidos").text(RESPOSTA.mensagem || "Não foi possível carregar os pedidos.");

                return;
            }

            const D = RESPOSTA.dados;

            RENDER_RESUMO(D.resumo, D.mes);
            RENDER_PEDIDOS(D.pedidos || []);

            const AGORA = new Date();

            $("#atualizadoEm").text(
                "Atualizado às " +
                String(AGORA.getHours()).padStart(2, "0") + ":" +
                String(AGORA.getMinutes()).padStart(2, "0")
            );

            // Mantém o número do footer igual ao da tela
            if (typeof ATUALIZAR_BADGE_VENDAS === "function") {
                ATUALIZAR_BADGE_VENDAS(D.resumo.pendente);
            }
        },

        error: function (XHR) {

            if (!SILENCIOSO) {
                $("#pedidos").text(
                    XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor."
                );
            }
        },

        complete: function () {
            CARREGANDO = false;
        }
    });
}

/* ===================== RENDER ===================== */

function RENDER_RESUMO(RESUMO, MES) {

    $("#r_pendente").text(RESUMO.pendente || 0);
    $("#r_aceito").text(RESUMO.aceito || 0);

    $(".resumo-card[data-filtro='pendente']").toggleClass("tem-novos", (RESUMO.pendente || 0) > 0);

    $("#r_mes_total").text(FORMATAR_PRECO(MES.total || 0));
    $("#r_mes_qtd").text(
        MES.quantidade === 1 ? "1 pedido concluído" : (MES.quantidade || 0) + " pedidos concluídos"
    );
}

function RENDER_PEDIDOS(PEDIDOS) {

    const LISTA = $("#pedidos").empty();

    if (!PEDIDOS.length) {

        const TEXTOS = {
            "": "Nenhum pedido ainda. Quando um cliente comprar, ele aparece aqui.",
            pendente: "Nenhum pedido novo.",
            aceito: "Nenhum pedido em preparo.",
            concluido: "Nenhum pedido concluído.",
            cancelado: "Nenhum pedido cancelado."
        };

        LISTA.append(
            $("<div>").addClass("vazio").append(
                $("<p>").text(TEXTOS[FILTRO_ATUAL] || TEXTOS[""])
            )
        );

        return;
    }

    PEDIDOS.forEach(function (P) {
        LISTA.append(CRIAR_PEDIDO(P));
    });
}

function CRIAR_PEDIDO(P) {

    const INFO = STATUS[P.status] || { texto: P.status, acoes: [] };
    const QTD = P.itens.reduce(function (S, I) { return S + I.quantidade; }, 0);

    /* ----- topo: número, data, status ----- */
    const TOPO = $("<div>").addClass("pedido-topo").append(
        $("<div>").append(
            $("<strong>").text("Pedido nº " + P.id),
            $("<small>").text(FORMATAR_DATA_HORA(P.data))
        ),
        $("<span>").addClass("status status-" + P.status).text(INFO.texto)
    );

    /* ----- cliente ----- */
    const CONTATO = $("<div>").addClass("cliente-contato");
    const WHATS = LINK_WHATSAPP(P.cliente.telefone, P.id);

    if (P.cliente.telefone) {
        CONTATO.append($("<span>").text(FORMATAR_TELEFONE(P.cliente.telefone)));
    }

    if (WHATS) {
        CONTATO.append(
            $("<a>")
                .addClass("btn-whats")
                .attr({ href: WHATS, target: "_blank", rel: "noopener" })
                .text("WhatsApp")
        );
    }

    const CLIENTE = $("<div>").addClass("pedido-cliente").append(
        $("<div>").addClass("cliente-avatar").text((P.cliente.nome || "?").trim().charAt(0).toUpperCase()),
        $("<div>").addClass("cliente-dados").append(
            $("<strong>").text(P.cliente.nome),
            CONTATO
        )
    );

    /* ----- itens ----- */
    const ITENS = $("<ul>").addClass("pedido-itens");

    P.itens.forEach(function (I) {

        ITENS.append(
            $("<li>").append(
                $("<span>").addClass("item-qtd").text(I.quantidade + "×"),
                $("<span>").addClass("item-nome").text(I.nome),
                $("<span>").addClass("item-valor").text(
                    FORMATAR_PRECO(Number(I.valor_unitario) * I.quantidade)
                )
            )
        );
    });

    /* ----- pagamento + observação + total ----- */
    const EXTRA = $("<div>").addClass("pedido-extra");

    if (P.forma_pagamento) {
        EXTRA.append(
            $("<p>").append($("<b>").text("Pagamento: "), document.createTextNode(P.forma_pagamento))
        );
    }

    if (P.observacao) {
        EXTRA.append(
            $("<p>").addClass("pedido-obs").append($("<b>").text("Observação: "), document.createTextNode(P.observacao))
        );
    }

    const TOTAL = $("<div>").addClass("pedido-total").append(
        $("<span>").text(QTD === 1 ? "1 item" : QTD + " itens"),
        $("<strong>").text(FORMATAR_PRECO(P.total))
    );

    /* ----- ações ----- */
    const CARD = $("<article>")
        .addClass("pedido-card")
        .toggleClass("novo", P.status === "pendente")
        .attr("data-id", P.id);

    CARD.append(TOPO, CLIENTE, ITENS, EXTRA, TOTAL);

    if (INFO.acoes.length) {

        const ACOES = $("<div>").addClass("pedido-acoes");

        INFO.acoes.forEach(function (A) {

            ACOES.append(
                $("<button>")
                    .attr("type", "button")
                    .addClass("acao " + A.classe)
                    .text(A.texto)
                    .on("click", function () {
                        MUDAR_STATUS(P, A, CARD);
                    })
            );
        });

        CARD.append(ACOES);
    }

    return CARD;
}

/* ===================== MUDAR STATUS ===================== */

function MUDAR_STATUS(PEDIDO, ACAO, CARD) {

    if (ACAO.confirmar && !confirm(ACAO.confirmar)) {
        return;
    }

    const BOTOES = CARD.find(".acao");

    $.ajax({
        url: API("api/vendedor/pedidos/atualizar_status_pedido.php"),
        type: "POST",
        data: {
            id_vendedor: USUARIO_ATUAL.id,
            id_pedido: PEDIDO.id,
            status: ACAO.status
        },
        dataType: "json",

        beforeSend: function () {
            BOTOES.prop("disabled", true);
        },

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                AVISO(RESPOSTA.mensagem);

                CARREGAR_PEDIDOS(true);

                return;
            }

            AVISO(RESPOSTA.mensagem || "Não foi possível atualizar o pedido.", true);
            BOTOES.prop("disabled", false);
        },

        error: function (XHR) {

            AVISO(XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor.", true);

            // Pode ter mudado em outro aparelho: mostra o estado real
            CARREGAR_PEDIDOS(true);
        }
    });
}

/* ===================== FILTROS ===================== */

function TROCAR_FILTRO(FILTRO) {

    FILTRO_ATUAL = FILTRO;

    $(".filtro")
        .removeClass("ativo")
        .filter("[data-filtro='" + FILTRO + "']")
        .addClass("ativo");

    CARREGAR_PEDIDOS(false);
}

$(".filtro, .resumo-card[data-filtro]").on("click", function () {
    TROCAR_FILTRO($(this).data("filtro") || "");
});

$("#btnAtualizar").on("click", function () {
    CARREGAR_PEDIDOS(false);
});

/* ===================== INÍCIO ===================== */

function INICIAR_VENDAS() {

    // Precisa estar logado como vendedor
    if (!USUARIO_ATUAL || USUARIO_ATUAL.tipo !== "vendedor") {

        window.location.href = "login.html";

        return;
    }

    CARREGAR_LOJA(
        USUARIO_ATUAL,
        function (LOJA) {

            // Sem loja não tem venda: volta para a home criar a loja
            if (!LOJA) {

                window.location.href = "index_vendedor.html";

                return;
            }

            CARREGAR_PEDIDOS(false);

            // Pedido novo aparece sozinho (só com a aba aberta na tela)
            TIMER_ATUALIZAR = setInterval(function () {

                if (document.visibilityState === "visible") {
                    CARREGAR_PEDIDOS(true);
                }

            }, SEGUNDOS_ATUALIZAR * 1000);
        },
        function (MENSAGEM) {

            $("#pedidos").text(MENSAGEM || "Não foi possível carregar a sua loja.");

        }
    );
}

// Voltou para a aba: atualiza na hora
document.addEventListener("visibilitychange", function () {

    if (document.visibilityState === "visible" && USUARIO_ATUAL) {
        CARREGAR_PEDIDOS(true);
    }
});

$(document).ready(INICIAR_VENDAS);
