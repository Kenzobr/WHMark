/* =========================================================
   VENDAS DO VENDEDOR - vendas_vendedor.html
   Depende de: requisicoes/api.js, requisicoes/loja_comum.js

   - api/vendedor/pedidos/listar_pedidos.php          (resumo + pedidos)
   - api/vendedor/pedidos/atualizar_status_pedido.php (aceitar, concluir...)

   Por enquanto os pedidos são de PRODUTOS.
   (Serviço com horário marcado entra depois, com outros status.)
========================================================= */

const USUARIO_ATUAL = GET_USUARIO();

let FILTRO_ATUAL = 0;           // 0 = todos; 1 a 4 = status
let CARREGANDO = false;
let TIMER_ATUALIZAR = null;
let DIGITANDO_CODIGO = false;   // não atualiza sozinho enquanto digita o código
let ABA_ATUAL = "pedidos";      // "pedidos" ou "movimentacoes"

const SEGUNDOS_ATUALIZAR = 30;  // atualiza sozinho a cada 30s

/* Como cada status aparece e quais botões ele tem.
   Status em número (tabela pedido_status):
   1 aguardando, 2 em andamento, 3 concluído, 4 cancelado.
   "classe" vira a classe CSS do selo (status-aguardando etc.) */
const STATUS = {
    1: {
        texto: "Novo",
        classe: "aguardando",
        acoes: [
            { status: 2, texto: "Colocar em andamento", classe: "principal" },
            { status: 4, texto: "Recusar", classe: "perigo", confirmar: "Recusar este pedido? O cliente verá como cancelado." }
        ]
    },
    2: {
        texto: "Em andamento",
        classe: "andamento",
        acoes: [
            // Concluir pede o código do cliente (4 últimos números do celular dele)
            { status: 3, texto: "Concluir pedido", classe: "principal", pedeCodigo: true },
            { status: 4, texto: "Cancelar", classe: "perigo", confirmar: "Cancelar este pedido que já está em andamento?" }
        ]
    },
    3: { texto: "Concluído", classe: "concluido", acoes: [] },
    4: { texto: "Cancelado", classe: "cancelado", acoes: [] }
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
            status: FILTRO_ATUAL || 0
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
                ATUALIZAR_BADGE_VENDAS(D.resumo.aguardando);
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

    $("#r_aguardando").text(RESUMO.aguardando || 0);
    $("#r_andamento").text(RESUMO.em_andamento || 0);

    $(".resumo-card[data-filtro='1']").toggleClass("tem-novos", (RESUMO.aguardando || 0) > 0);

    $("#r_mes_total").text(FORMATAR_PRECO(MES.total || 0));
    $("#r_mes_qtd").text(
        (MES.quantidade === 1 ? "1 pedido concluído" : (MES.quantidade || 0) + " pedidos concluídos") +
        " · ver extrato"
    );
}

function RENDER_PEDIDOS(PEDIDOS) {

    const LISTA = $("#pedidos").empty();

    if (!PEDIDOS.length) {

        const TEXTOS = {
            0: "Nenhum pedido ainda. Quando um cliente comprar, ele aparece aqui.",
            1: "Nenhum pedido novo.",
            2: "Nenhum pedido em andamento.",
            3: "Nenhum pedido concluído.",
            4: "Nenhum pedido cancelado."
        };

        LISTA.append(
            $("<div>").addClass("vazio").append(
                $("<p>").text(TEXTOS[FILTRO_ATUAL] || TEXTOS[0])
            )
        );

        return;
    }

    PEDIDOS.forEach(function (P) {
        LISTA.append(CRIAR_PEDIDO(P));
    });
}

function CRIAR_PEDIDO(P) {

    const INFO = STATUS[Number(P.status)] || { texto: "Status " + P.status, classe: "", acoes: [] };
    const QTD = P.itens.reduce(function (S, I) { return S + I.quantidade; }, 0);

    /* ----- topo: número, data, status ----- */
    const TOPO = $("<div>").addClass("pedido-topo").append(
        $("<div>").append(
            $("<strong>").text("Pedido nº " + P.id),
            $("<small>").text(FORMATAR_DATA_HORA(P.data))
        ),
        $("<span>").addClass("status status-" + INFO.classe).text(INFO.texto)
    );

    /* ----- cliente (sem telefone: os 4 últimos números são o código) ----- */
    const CLIENTE = $("<div>").addClass("pedido-cliente").append(
        $("<div>").addClass("cliente-avatar").text((P.cliente.nome || "?").trim().charAt(0).toUpperCase()),
        $("<div>").addClass("cliente-dados").append(
            $("<small>").text("Cliente"),
            $("<strong>").text(P.cliente.nome)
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
        .toggleClass("novo", Number(P.status) === 1)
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

                        if (A.pedeCodigo) {
                            ABRIR_CODIGO(P, A, CARD);
                        } else {
                            MUDAR_STATUS(P, A, CARD);
                        }
                    })
            );
        });

        CARD.append(ACOES);
    }

    return CARD;
}

/* ===================== CÓDIGO DO CLIENTE (CONCLUIR) ===================== */

/* Troca os botões do card pelo campo do código */
function ABRIR_CODIGO(PEDIDO, ACAO, CARD) {

    // Enquanto digita, não atualiza a lista sozinha (senão o campo some)
    DIGITANDO_CODIGO = true;

    const ACOES = CARD.find(".pedido-acoes").prop("hidden", true);

    const INPUT = $("<input>")
        .attr({
            type: "text",
            inputmode: "numeric",
            maxlength: 4,
            autocomplete: "off",
            placeholder: "0000",
            "aria-label": "Código do cliente"
        })
        .addClass("codigo-input")
        .on("input", function () {
            this.value = this.value.replace(/\D/g, "").substring(0, 4);
            MSG.text("");
        });

    const MSG = $("<p>").addClass("codigo-msg");

    function FECHAR() {

        DIGITANDO_CODIGO = false;

        CAIXA.remove();

        // Reativa "Concluir pedido" / "Cancelar" (podem ter ficado desabilitados)
        ACOES.prop("hidden", false).find("button").prop("disabled", false);
    }

    function CONFIRMAR() {

        const CODIGO = INPUT.val();

        if (CODIGO.length !== 4) {

            MSG.text("Digite os 4 números.");
            INPUT.trigger("focus");

            return;
        }

        MUDAR_STATUS(PEDIDO, ACAO, CARD, CODIGO, function (ERRO) {

            // Código errado: continua na caixa para tentar de novo
            MSG.text(ERRO);
            INPUT.val("").trigger("focus");
            CAIXA.find("button").prop("disabled", false);

        }, function () {
            DIGITANDO_CODIGO = false;
        });

        CAIXA.find("button").prop("disabled", true);
    }

    const CAIXA = $("<form>").addClass("codigo-box").append(
        $("<label>").text("Para concluir, insira o código do cliente"),
        $("<small>").text("São os 4 últimos números do celular dele, que aparecem no app em \"Meus pedidos\"."),
        INPUT,
        MSG,
        $("<div>").addClass("codigo-botoes").append(
            $("<button>").attr("type", "button").addClass("acao secundaria").text("Voltar").on("click", FECHAR),
            $("<button>").attr("type", "submit").addClass("acao principal").text("Confirmar")
        )
    ).on("submit", function (EVENTO) {

        EVENTO.preventDefault();

        CONFIRMAR();
    });

    CARD.append(CAIXA);

    INPUT.trigger("focus");
}

/* ===================== MUDAR STATUS ===================== */

/* AO_ERRO / AO_SUCESSO (opcionais): usados pela caixa do código */
function MUDAR_STATUS(PEDIDO, ACAO, CARD, CODIGO, AO_ERRO, AO_SUCESSO) {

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
            status: ACAO.status,
            codigo: CODIGO || ""
        },
        dataType: "json",

        beforeSend: function () {
            BOTOES.prop("disabled", true);
        },

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                if (AO_SUCESSO) {
                    AO_SUCESSO();
                }

                AVISO(RESPOSTA.mensagem);

                CARREGAR_PEDIDOS(true);

                return;
            }

            if (AO_ERRO) {
                BOTOES.prop("disabled", false);
                AO_ERRO(RESPOSTA.mensagem || "Não foi possível concluir.");
                return;
            }

            AVISO(RESPOSTA.mensagem || "Não foi possível atualizar o pedido.", true);
            BOTOES.prop("disabled", false);
        },

        error: function (XHR) {

            const MENSAGEM = XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor.";

            // Código errado (400): mostra na caixa do código
            if (AO_ERRO && XHR.status === 400) {
                BOTOES.prop("disabled", false);
                AO_ERRO(MENSAGEM);
                return;
            }

            if (AO_SUCESSO) {
                AO_SUCESSO();   // fecha o modo "digitando"
            }

            AVISO(MENSAGEM, true);

            // Pode ter mudado em outro aparelho: mostra o estado real
            CARREGAR_PEDIDOS(true);
        }
    });
}

/* =========================================================
   ABA MOVIMENTAÇÕES (extrato)
   - api/vendedor/financeiro/listar_movimentacoes.php
   Uma entrada é gravada sempre que um pedido é concluído.
========================================================= */

let CARREGANDO_MOV = false;

function CARREGAR_MOVIMENTACOES(SILENCIOSO) {

    if (CARREGANDO_MOV) {
        return;
    }

    CARREGANDO_MOV = true;

    if (!SILENCIOSO) {
        $("#movimentacoes").empty().append(
            $("<p>").addClass("loja-status").text("Carregando movimentações...")
        );
    }

    $.ajax({
        url: API("api/vendedor/financeiro/listar_movimentacoes.php"),
        type: "POST",
        data: { id_vendedor: USUARIO_ATUAL.id },
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                $("#movimentacoes").text(RESPOSTA.mensagem || "Não foi possível carregar as movimentações.");

                return;
            }

            const D = RESPOSTA.dados;

            $("#m_hoje").text(FORMATAR_PRECO(D.totais.hoje));
            $("#m_semana").text(FORMATAR_PRECO(D.totais.semana));
            $("#m_mes").text(FORMATAR_PRECO(D.totais.mes));
            $("#m_vendas_mes").text(D.totais.vendas_mes === 1 ? "1 venda" : D.totais.vendas_mes + " vendas");

            RENDER_MOVIMENTACOES(D.movimentacoes || []);
        },

        error: function (XHR) {

            if (!SILENCIOSO) {
                $("#movimentacoes").text(
                    XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor."
                );
            }
        },

        complete: function () {
            CARREGANDO_MOV = false;
        }
    });
}

/* "2026-11-28 14:05:00" -> "Hoje" / "Ontem" / "28/11/2026" */
function NOME_DIA(TEXTO) {

    const DIA = String(TEXTO || "").substring(0, 10);

    function ISO(D) {
        return D.getFullYear() + "-" +
            String(D.getMonth() + 1).padStart(2, "0") + "-" +
            String(D.getDate()).padStart(2, "0");
    }

    const HOJE = new Date();
    const ONTEM = new Date(HOJE.getTime() - 24 * 60 * 60 * 1000);

    if (DIA === ISO(HOJE)) {
        return "Hoje";
    }

    if (DIA === ISO(ONTEM)) {
        return "Ontem";
    }

    const P = DIA.split("-");

    return P.length === 3 ? P[2] + "/" + P[1] + "/" + P[0] : DIA;
}

function RENDER_MOVIMENTACOES(LISTA) {

    const CAIXA = $("#movimentacoes").empty();

    if (!LISTA.length) {

        CAIXA.append(
            $("<div>").addClass("vazio").append(
                $("<p>").text("Nenhuma movimentação ainda. Quando você concluir um pedido, o valor entra aqui.")
            )
        );

        return;
    }

    let DIA_ATUAL = null;
    let GRUPO = null;

    LISTA.forEach(function (M) {

        const DIA = NOME_DIA(M.data);

        // Um bloco por dia
        if (DIA !== DIA_ATUAL) {

            DIA_ATUAL = DIA;
            GRUPO = $("<div>").addClass("mov-grupo");

            CAIXA.append($("<h3>").addClass("mov-dia").text(DIA), GRUPO);
        }

        const VALOR = Number(M.valor) || 0;
        const ENTRADA = VALOR >= 0;
        const HORA = String(M.data || "").substring(11, 16);

        const DETALHES = [M.forma_pagamento, HORA].filter(Boolean).join(" · ");

        GRUPO.append(
            $("<div>").addClass("mov-item").append(
                $("<span>").addClass("mov-icone " + (ENTRADA ? "entrada" : "saida")).text(ENTRADA ? "+" : "−"),
                $("<div>").addClass("mov-textos").append(
                    $("<strong>").text(M.descricao || (M.tipo === 2 ? "Estorno" : "Venda")),
                    $("<small>").text(DETALHES)
                ),
                $("<strong>")
                    .addClass("mov-valor " + (ENTRADA ? "entrada" : "saida"))
                    .text((ENTRADA ? "+ " : "− ") + FORMATAR_PRECO(Math.abs(VALOR)))
            )
        );
    });
}

/* ===================== ABAS ===================== */

function TROCAR_ABA(ABA) {

    ABA_ATUAL = ABA;
    DIGITANDO_CODIGO = false;

    $(".aba-vendas")
        .removeClass("ativa")
        .filter("[data-aba='" + ABA + "']")
        .addClass("ativa");

    $("#secaoPedidos").prop("hidden", ABA !== "pedidos");
    $("#secaoMovimentacoes").prop("hidden", ABA !== "movimentacoes");

    if (ABA === "movimentacoes") {
        CARREGAR_MOVIMENTACOES(false);
    } else {
        CARREGAR_PEDIDOS(false);
    }

    window.scrollTo(0, 0);
}

$(".aba-vendas").on("click", function () {
    TROCAR_ABA($(this).attr("data-aba"));
});

// "Vendido no mês" leva para o extrato
$("#cardMes").on("click", function () {
    TROCAR_ABA("movimentacoes");
});

/* Atualiza o que estiver na tela */
function ATUALIZAR_ABA_ATUAL(SILENCIOSO) {

    if (ABA_ATUAL === "movimentacoes") {
        CARREGAR_MOVIMENTACOES(SILENCIOSO);
    } else {
        CARREGAR_PEDIDOS(SILENCIOSO);
    }
}

/* ===================== FILTROS ===================== */

function TROCAR_FILTRO(FILTRO) {

    FILTRO_ATUAL = Number(FILTRO) || 0;
    DIGITANDO_CODIGO = false;

    $(".filtro")
        .removeClass("ativo")
        .filter("[data-filtro='" + FILTRO_ATUAL + "']")
        .addClass("ativo");

    CARREGAR_PEDIDOS(false);
}

$(".filtro, .resumo-card[data-filtro]").on("click", function () {
    TROCAR_FILTRO($(this).attr("data-filtro"));
});

$("#btnAtualizar").on("click", function () {
    DIGITANDO_CODIGO = false;
    ATUALIZAR_ABA_ATUAL(false);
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

                if (document.visibilityState === "visible" && !DIGITANDO_CODIGO) {
                    ATUALIZAR_ABA_ATUAL(true);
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

    if (document.visibilityState === "visible" && USUARIO_ATUAL && !DIGITANDO_CODIGO) {
        ATUALIZAR_ABA_ATUAL(true);
    }
});

$(document).ready(INICIAR_VENDAS);
