/* =========================================================
   MEUS PEDIDOS (CLIENTE) - pedidos_usuario.html
   - api/cliente/pedidos/meus_pedidos.php

   Em cima: pedidos em aberto (pedido atual), com o andamento e o
   CÓDIGO DE ENTREGA (4 últimos números do celular do cliente).
   O vendedor só conclui o pedido digitando esse código.
   Embaixo: histórico (concluídos e cancelados).
========================================================= */

function GET_USUARIO() {

    try {

        return JSON.parse(localStorage.getItem("usuario") || "null");

    } catch (ERRO) {

        return null;

    }
}

const USUARIO_ATUAL = GET_USUARIO();

if (!USUARIO_ATUAL || !USUARIO_ATUAL.id) {

    window.location.href = "login.html";

} else if (USUARIO_ATUAL.tipo === "vendedor") {

    window.location.href = "vendas_vendedor.html";

}

const SEGUNDOS_ATUALIZAR = 30;

const COR_HEX = /^#[0-9a-fA-F]{6}$/;

/* Status em número (tabela pedido_status):
   1 aguardando, 2 em andamento, 3 concluído, 4 cancelado */
const STATUS_AGUARDANDO = 1;
const STATUS_EM_ANDAMENTO = 2;

function EM_ABERTO(P) {
    return Number(P.status) === STATUS_AGUARDANDO || Number(P.status) === STATUS_EM_ANDAMENTO;
}

/* Etapas que aparecem no pedido em aberto */
const ETAPAS = [
    { status: 1, texto: "Pedido enviado" },
    { status: 2, texto: "Em andamento" },
    { status: 3, texto: "Concluído" }
];

const NOMES_STATUS = {
    1: "Aguardando a loja",
    2: "Em andamento",
    3: "Concluído",
    4: "Cancelado"
};

/* Classe CSS do selo: status-concluido, status-cancelado... */
const CLASSES_STATUS = {
    1: "aguardando",
    2: "andamento",
    3: "concluido",
    4: "cancelado"
};

const EXPLICACAO = {
    1: "Aguardando a loja começar o seu pedido.",
    2: "A loja está fazendo o seu pedido."
};

/* ===================== AUXILIARES ===================== */

function FORMATAR_PRECO(VALOR) {

    return Number(VALOR || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

/* "2026-11-28 14:05:00" -> "28/11/2026 às 14:05" */
function FORMATAR_DATA_HORA(TEXTO) {

    const M = String(TEXTO || "").match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);

    return M ? M[3] + "/" + M[2] + "/" + M[1] + " às " + M[4] + ":" + M[5] : "";
}

function URL_IMAGEM(CAMINHO) {

    if (!CAMINHO) {
        return "";
    }

    return /^https?:\/\//i.test(CAMINHO) ? CAMINHO : API(CAMINHO);
}

function TOTAL_ITENS(ITENS) {

    return ITENS.reduce(function (S, I) { return S + (Number(I.quantidade) || 0); }, 0);
}

/* ===================== CARREGAR ===================== */

let CARREGANDO = false;

function CARREGAR_PEDIDOS() {

    if (CARREGANDO) {
        return;
    }

    CARREGANDO = true;

    $.ajax({
        url: API("api/cliente/pedidos/meus_pedidos.php"),
        type: "POST",
        data: { id_user: USUARIO_ATUAL.id },
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                $("#pedidos_subtitulo").text(RESPOSTA.mensagem || "Não foi possível carregar os pedidos.");

                return;
            }

            RENDER(RESPOSTA.dados.pedidos || []);
        },

        error: function (XHR) {

            $("#pedidos_subtitulo").text(
                XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor."
            );

        },

        complete: function () {
            CARREGANDO = false;
        }
    });
}

/* ===================== RENDER ===================== */

function RENDER(PEDIDOS) {

    const ATUAIS = PEDIDOS.filter(EM_ABERTO);

    const HISTORICO = PEDIDOS.filter(function (P) {
        return !EM_ABERTO(P);
    });

    $("#pedidos_vazio").prop("hidden", PEDIDOS.length > 0);

    $("#pedidos_subtitulo").text(
        !PEDIDOS.length
            ? ""
            : ATUAIS.length
                ? (ATUAIS.length === 1 ? "Você tem 1 pedido em andamento." : "Você tem " + ATUAIS.length + " pedidos em andamento.")
                : "Nenhum pedido em andamento."
    );

    const LISTA_ATUAIS = $("#lista_atuais").empty();
    const LISTA_HIST = $("#lista_historico").empty();

    ATUAIS.forEach(function (P) {
        LISTA_ATUAIS.append(CRIAR_ATUAL(P));
    });

    HISTORICO.forEach(function (P) {
        LISTA_HIST.append(CRIAR_HISTORICO(P));
    });

    $("#bloco_atuais").prop("hidden", ATUAIS.length === 0);
    $("#bloco_historico").prop("hidden", HISTORICO.length === 0);
}

/* Cabeçalho com logo/inicial e nome da loja */
function CABECALHO_LOJA(P) {

    const LOGO = P.loja.logo
        ? $("<img>").addClass("loja-logo").attr({ src: URL_IMAGEM(P.loja.logo), alt: "" })
            .on("error", function () {
                $(this).replaceWith($("<div>").addClass("loja-logo inicial").text((P.loja.nome || "?").charAt(0).toUpperCase()));
            })
        : $("<div>").addClass("loja-logo inicial").text((P.loja.nome || "?").charAt(0).toUpperCase());

    return $("<div>").addClass("pedido-loja").append(
        LOGO,
        $("<div>").addClass("loja-textos").append(
            $("<strong>").text(P.loja.nome),
            $("<small>").text("Pedido nº " + P.id + " · " + FORMATAR_DATA_HORA(P.data))
        )
    );
}

function LISTA_ITENS(P) {

    const UL = $("<ul>").addClass("pedido-itens");

    P.itens.forEach(function (I) {

        UL.append(
            $("<li>").append(
                $("<span>").addClass("item-qtd").text(I.quantidade + "×"),
                $("<span>").addClass("item-nome").text(I.nome),
                $("<span>").addClass("item-valor").text(FORMATAR_PRECO(Number(I.valor_unitario) * I.quantidade))
            )
        );
    });

    return UL;
}

/* Pedido em aberto: andamento + código de entrega */
function CRIAR_ATUAL(P) {

    const CARD = $("<article>").addClass("pedido-atual");

    // Cor da loja só no card dela
    if (COR_HEX.test(P.loja.cor_destaque || "")) {
        CARD[0].style.setProperty("--cor-loja", P.loja.cor_destaque);
    }

    /* ----- andamento ----- */
    const ATUAL = ETAPAS.findIndex(function (E) { return E.status === Number(P.status); });

    const PASSOS = $("<ol>").addClass("etapas");

    ETAPAS.forEach(function (E, I) {

        PASSOS.append(
            $("<li>")
                .toggleClass("feita", I < ATUAL)
                .toggleClass("atual", I === ATUAL)
                .append($("<span>").addClass("bolinha"), $("<span>").addClass("etapa-texto").text(E.texto))
        );
    });

    /* ----- código ----- */
    const CODIGO = $("<div>").addClass("codigo-entrega");

    if (P.codigo) {

        const DIGITOS = $("<div>").addClass("codigo-digitos");

        String(P.codigo).split("").forEach(function (D) {
            DIGITOS.append($("<span>").text(D));
        });

        CODIGO.append(
            $("<small>").text("Código de entrega"),
            DIGITOS,
            $("<p>").text("Informe este código à loja na hora de receber o pedido. Só passe o código quando o pedido estiver com você.")
        );

    } else {

        CODIGO.append(
            $("<p>").text("Cadastre um celular no seu perfil para ter o código de entrega.")
        );
    }

    const RODAPE = $("<div>").addClass("pedido-total").append(
        $("<span>").text(
            (TOTAL_ITENS(P.itens) === 1 ? "1 item" : TOTAL_ITENS(P.itens) + " itens") +
            (P.forma_pagamento ? " · " + P.forma_pagamento : "")
        ),
        $("<strong>").text(FORMATAR_PRECO(P.total))
    );

    CARD.append(
        CABECALHO_LOJA(P),
        $("<p>").addClass("pedido-explicacao").text(EXPLICACAO[Number(P.status)] || ""),
        PASSOS,
        CODIGO,
        LISTA_ITENS(P),
        RODAPE
    );

    if (P.observacao) {
        CARD.append($("<p>").addClass("pedido-obs").text("Observação: " + P.observacao));
    }

    return CARD;
}

/* Pedido finalizado: compacto */
function CRIAR_HISTORICO(P) {

    const RESUMO = P.itens.map(function (I) {
        return I.quantidade + "× " + I.nome;
    }).join(", ");

    const CARD = $("<article>").addClass("pedido-historico");

    if (COR_HEX.test(P.loja.cor_destaque || "")) {
        CARD[0].style.setProperty("--cor-loja", P.loja.cor_destaque);
    }

    return CARD.append(
        $("<div>").addClass("historico-topo").append(
            CABECALHO_LOJA(P),
            $("<span>")
                .addClass("status status-" + (CLASSES_STATUS[Number(P.status)] || ""))
                .text(NOMES_STATUS[Number(P.status)] || "Status " + P.status)
        ),
        $("<p>").addClass("historico-itens").text(RESUMO),
        $("<div>").addClass("pedido-total").append(
            $("<a>").addClass("link-loja").attr("href", "loja_dados.html?id_l=" + encodeURIComponent(P.id_loja)).text("Ver loja"),
            $("<strong>").text(FORMATAR_PRECO(P.total))
        )
    );
}

/* ===================== INÍCIO ===================== */

if (USUARIO_ATUAL && USUARIO_ATUAL.id && USUARIO_ATUAL.tipo !== "vendedor") {

    CARREGAR_PEDIDOS();

    // Atualiza sozinho: quando a loja muda o status, aparece aqui
    setInterval(function () {

        if (document.visibilityState === "visible") {
            CARREGAR_PEDIDOS();
        }

    }, SEGUNDOS_ATUALIZAR * 1000);

    document.addEventListener("visibilitychange", function () {

        if (document.visibilityState === "visible") {
            CARREGAR_PEDIDOS();
        }
    });
}
