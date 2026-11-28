/* =========================================================
   FUNÇÕES COMPARTILHADAS DA LOJA (LADO DO CLIENTE)
   Usado em: produtos.html, produto.html, carrinho.html

   Incluir no <head>, DEPOIS do requisicoes/api.js, para o tema
   da loja ser aplicado antes da página aparecer (mesma ideia do
   requisicoes/loja_comum.js do vendedor).
========================================================= */

const COR_HEX = /^#[0-9a-fA-F]{6}$/;

const VARIAVEIS_TEMA = [
    "--loja-header",
    "--loja-texto-header",
    "--loja-fundo",
    "--loja-texto",
    "--loja-destaque",
    "--loja-texto-destaque"
];

/* ===================== USUÁRIO / URL ===================== */

function GET_USUARIO() {

    try {

        return JSON.parse(localStorage.getItem("usuario") || "null");

    } catch (ERRO) {

        return null;

    }
}

/* Sem login volta para o login (retorna o usuário quando está logado) */
function EXIGIR_LOGIN() {

    const USUARIO = GET_USUARIO();

    if (!USUARIO || !USUARIO.id) {

        window.location.href = "login.html";

        return null;
    }

    return USUARIO;
}

function GET_PARAM(NOME) {

    return new URLSearchParams(window.location.search).get(NOME) || "";
}

/* Aceita ?id_l= (footer da loja) e ?id= (index_user) */
function GET_ID_LOJA() {

    return GET_PARAM("id_l") || GET_PARAM("id");
}

/* ===================== FORMATAÇÃO ===================== */

function FORMATAR_PRECO(VALOR) {

    return Number(VALOR || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

/* O banco guarda "uploads/produtos/arquivo.jpg"; se vier URL completa, usa direto */
function URL_IMAGEM(CAMINHO) {

    if (!CAMINHO) {
        return "";
    }

    if (/^https?:\/\//i.test(CAMINHO)) {
        return CAMINHO;
    }

    return API(CAMINHO);
}

/* ===================== TEMA DA LOJA ===================== */

/* Escolhe texto preto ou branco conforme a cor de fundo */
function COR_CONTRASTE(HEX) {

    const R = parseInt(HEX.substring(1, 3), 16);
    const G = parseInt(HEX.substring(3, 5), 16);
    const B = parseInt(HEX.substring(5, 7), 16);

    return ((R * 299 + G * 587 + B * 114) / 1000) > 150
        ? "#111111"
        : "#ffffff";
}

function APLICAR_TEMA_LOJA(L) {

    if (!L) {
        return;
    }

    const RAIZ = document.documentElement;

    const CORES = {
        "--loja-header": L.cor_header,
        "--loja-texto-header": L.cor_texto_header,
        "--loja-fundo": L.cor_fundo,
        "--loja-texto": L.cor_texto,
        "--loja-destaque": L.cor_destaque
    };

    for (const VARIAVEL in CORES) {

        if (COR_HEX.test(CORES[VARIAVEL])) {

            RAIZ.style.setProperty(VARIAVEL, CORES[VARIAVEL]);

        }
    }

    if (COR_HEX.test(L.cor_destaque)) {

        RAIZ.style.setProperty(
            "--loja-texto-destaque",
            COR_CONTRASTE(L.cor_destaque)
        );

    }

    RAIZ.classList.add("tema-loja");
}

function LIMPAR_TEMA_LOJA() {

    const RAIZ = document.documentElement;

    VARIAVEIS_TEMA.forEach(function (VARIAVEL) {
        RAIZ.style.removeProperty(VARIAVEL);
    });

    RAIZ.classList.remove("tema-loja");
}

/* Guarda só o necessário para pintar a próxima página na hora */
function SALVAR_TEMA_LOJA(L) {

    if (!L || !L.id) {
        return;
    }

    try {

        localStorage.setItem("tema_loja_" + L.id, JSON.stringify({
            id: L.id,
            nome: L.nome,
            descricao: L.descricao,
            logo: L.logo,
            cor_header: L.cor_header,
            cor_texto_header: L.cor_texto_header,
            cor_fundo: L.cor_fundo,
            cor_texto: L.cor_texto,
            cor_destaque: L.cor_destaque
        }));

    } catch (ERRO) { }
}

function GET_TEMA_SALVO(ID_LOJA) {

    try {

        return JSON.parse(localStorage.getItem("tema_loja_" + ID_LOJA) || "null");

    } catch (ERRO) {

        return null;

    }
}

/* Aplica o tema guardado antes de a página aparecer (evita "piscar") */
(function () {

    const ID_LOJA = GET_ID_LOJA();

    if (ID_LOJA) {

        APLICAR_TEMA_LOJA(GET_TEMA_SALVO(ID_LOJA));

    }

})();

/* ===================== CARRINHO (BANCO DE DADOS) =====================
   O carrinho fica na tabela "carrinho" (api/cliente/carrinho/carrinho_*.php).
   No navegador fica só a CONTAGEM, para o número do 🛒 aparecer na hora:
   carrinho_contagem_<id_user> = { total: 5, lojas: { "3": 4, "4": 1 } }

   Cada item que vem do backend:
   { id_produto, id_loja, nome, valor, imagem, categoria, quantidade }
==================================================================== */

const QTD_MAXIMA = 99;

function CHAVE_CONTAGEM() {

    const USUARIO = GET_USUARIO();

    return "carrinho_contagem_" + (USUARIO ? USUARIO.id : "anon");
}

function GET_CONTAGEM() {

    try {

        const C = JSON.parse(localStorage.getItem(CHAVE_CONTAGEM()) || "null");

        if (C && typeof C.total === "number" && C.lojas) {
            return C;
        }

    } catch (ERRO) { }

    return { total: 0, lojas: {} };
}

/* Guarda a contagem que veio do backend ({ total, lojas: [{ id_loja, quantidade }] }) */
function SALVAR_CONTAGEM(CONTAGEM) {

    if (!CONTAGEM) {
        return;
    }

    const LOJAS = {};

    (CONTAGEM.lojas || []).forEach(function (L) {
        LOJAS[String(L.id_loja)] = Number(L.quantidade) || 0;
    });

    try {

        localStorage.setItem(CHAVE_CONTAGEM(), JSON.stringify({
            total: Number(CONTAGEM.total) || 0,
            lojas: LOJAS
        }));

    } catch (ERRO) { }

    ATUALIZAR_BADGE_CARRINHO();
}

/* Requisição padrão do carrinho. Resolve { dados, mensagem } e já atualiza a contagem */
function REQ_CARRINHO(ROTA, DADOS) {

    const USUARIO = GET_USUARIO();

    return new Promise(function (RESOLVER, REJEITAR) {

        $.ajax({
            url: API(ROTA),
            type: "POST",
            data: $.extend({ id_user: USUARIO ? USUARIO.id : 0 }, DADOS || {}),
            dataType: "json",

            success: function (RESPOSTA) {

                if (RESPOSTA.status !== "sucesso") {

                    REJEITAR(RESPOSTA.mensagem || "Erro no carrinho.");

                    return;
                }

                const D = RESPOSTA.dados || {};

                SALVAR_CONTAGEM(D.contagem);

                RESOLVER({ dados: D, mensagem: RESPOSTA.mensagem });
            },

            error: function (XHR) {

                REJEITAR(
                    XHR.responseJSON?.mensagem ||
                    "Erro ao conectar com o servidor."
                );

            }
        });
    });
}

/* Sem ID_LOJA = todas as lojas. Resolve { itens: [...], lojas: [...] } */
function CARRINHO_LISTAR(ID_LOJA) {

    return REQ_CARRINHO(
        "api/cliente/carrinho/carrinho_listar.php",
        ID_LOJA ? { id_loja: ID_LOJA } : {}
    ).then(function (R) {

        return {
            itens: R.dados.itens || [],
            lojas: R.dados.lojas || []
        };

    });
}

/* Soma QTD ao que já tem no carrinho */
function CARRINHO_ADICIONAR(ID_PRODUTO, QTD) {

    return REQ_CARRINHO("api/cliente/carrinho/carrinho_adicionar.php", {
        id_produto: ID_PRODUTO,
        quantidade: Math.min(QTD_MAXIMA, Math.max(1, parseInt(QTD, 10) || 1))
    });
}

/* Troca a quantidade (0 remove) */
function CARRINHO_ALTERAR(ID_PRODUTO, QTD) {

    return REQ_CARRINHO("api/cliente/carrinho/carrinho_alterar.php", {
        id_produto: ID_PRODUTO,
        quantidade: Math.max(0, Math.min(QTD_MAXIMA, parseInt(QTD, 10) || 0))
    });
}

function CARRINHO_REMOVER(ID_PRODUTO) {

    return CARRINHO_ALTERAR(ID_PRODUTO, 0);
}

/* Com ID_LOJA tira só os itens dessa loja */
function CARRINHO_LIMPAR(ID_LOJA) {

    return REQ_CARRINHO(
        "api/cliente/carrinho/carrinho_limpar.php",
        ID_LOJA ? { id_loja: ID_LOJA } : {}
    );
}

/* Busca só o número do 🛒 (usado pelos footers) */
function ATUALIZAR_CONTAGEM_CARRINHO() {

    if (!GET_USUARIO()) {
        return;
    }

    REQ_CARRINHO("api/cliente/carrinho/carrinho_listar.php", { apenas_contagem: "1" })
        .catch(function () { });
}

function TOTAL_ITENS(ITENS) {

    return ITENS.reduce(function (SOMA, I) {
        return SOMA + (Number(I.quantidade) || 0);
    }, 0);
}

function TOTAL_CARRINHO(ITENS) {

    return ITENS.reduce(function (SOMA, I) {
        return SOMA + (Number(I.valor) || 0) * (Number(I.quantidade) || 0);
    }, 0);
}

/* O carrinho antigo ficava no localStorage (carrinho_<user>_<loja>): apaga o que sobrou */
(function () {

    try {

        const VELHAS = [];

        for (let I = 0; I < localStorage.length; I++) {

            const CHAVE = localStorage.key(I);

            if (/^carrinho_\d+_\d+$/.test(CHAVE || "")) {
                VELHAS.push(CHAVE);
            }
        }

        VELHAS.forEach(function (CHAVE) {
            localStorage.removeItem(CHAVE);
        });

    } catch (ERRO) { }

})();

/* ===================== REQUISIÇÕES ===================== */

/*
   POST api/cliente/produtos/produtos_loja.php  { id_user, id_loja }
   dados: { loja: {...}, produtos: [...] }   (ver API_NOVAS.md)
*/
/* SEM_TEMA = true: não pinta a página com as cores da loja
   (o carrinho geral carrega várias lojas na mesma tela) */
function CARREGAR_PRODUTOS_LOJA(ID_LOJA, AO_CARREGAR, AO_ERRO, SEM_TEMA) {

    const USUARIO = GET_USUARIO();

    $.ajax({
        url: API("api/cliente/produtos/produtos_loja.php"),
        type: "POST",
        data: {
            id_user: USUARIO ? USUARIO.id : 0,
            id_loja: ID_LOJA
        },
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                AO_ERRO(RESPOSTA.mensagem || "Não foi possível carregar a loja.");

                return;
            }

            const DADOS = RESPOSTA.dados || {};

            if (DADOS.loja) {

                if (!SEM_TEMA) {
                    APLICAR_TEMA_LOJA(DADOS.loja);
                }

                SALVAR_TEMA_LOJA(DADOS.loja);

            }

            AO_CARREGAR({
                loja: DADOS.loja || null,
                produtos: Array.isArray(DADOS.produtos) ? DADOS.produtos : []
            });
        },

        error: function (XHR) {

            AO_ERRO(
                XHR.responseJSON?.mensagem ||
                "Erro ao conectar com o servidor."
            );

        }
    });
}

/*
   POST api/cliente/pedidos/criar_pedido.php
   { id_user, id_loja, id_forma_de_pagamento, observacao }
   (os itens o backend lê da tabela carrinho)
*/
function ENVIAR_PEDIDO(DADOS, ANTES, AO_SUCESSO, AO_ERRO) {

    $.ajax({
        url: API("api/cliente/pedidos/criar_pedido.php"),
        type: "POST",
        data: DADOS,
        dataType: "json",

        beforeSend: ANTES,

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                SALVAR_CONTAGEM((RESPOSTA.dados || {}).contagem);

                AO_SUCESSO(RESPOSTA.dados || {}, RESPOSTA.mensagem);

            } else {

                AO_ERRO(RESPOSTA.mensagem || "Não foi possível finalizar o pedido.");

            }
        },

        error: function (XHR) {

            AO_ERRO(
                XHR.responseJSON?.mensagem ||
                "Erro ao conectar com o servidor."
            );

        }
    });
}

/* ===================== HEADER / FOOTER DA LOJA ===================== */

function RENDER_HEADER_LOJA(L, SUBTITULO, COMPACTO) {

    const HEADER = $("<header>").addClass("store-header");

    if (COMPACTO) {
        HEADER.addClass("compacto");
    }

    const CONTEUDO = $("<div>").addClass("store-header-content");

    if (L && L.logo) {

        CONTEUDO.addClass("com-logo").append(
            $("<img>")
                .addClass("store-logo-cliente")
                .attr({ src: URL_IMAGEM(L.logo), alt: L.nome || "Logo" })
                .on("error", function () { $(this).remove(); })
        );

    }

    const TEXTOS = $("<div>").addClass("store-header-textos").append(
        $("<h1>").text(L && L.nome ? L.nome : "Loja")
    );

    if (SUBTITULO) {
        TEXTOS.append($("<p>").text(SUBTITULO));
    }

    CONTEUDO.append(TEXTOS);
    HEADER.append(CONTEUDO);

    $("#header_loja").empty().append(HEADER);

    if (L && L.nome) {
        document.title = L.nome + " · WHMARK";
    }
}

/* ATIVO: "home" | "produtos" | "carrinho" */
function RENDER_FOOTER_LOJA(ID_LOJA, ATIVO) {

    const ID = encodeURIComponent(ID_LOJA);

    const ITENS = [
        { chave: "home", href: "loja_dados.html?id_l=" + ID, icone: "⌂", texto: "Home" },
        { chave: "produtos", href: "produtos.html?id_l=" + ID, icone: "⌕", texto: "Produtos/Serviços" },
        { chave: "carrinho", href: "carrinho.html?id_l=" + ID, icone: "🛒", texto: "Carrinho" },
        { chave: "voltar", href: "index_user.html", icone: "↩", texto: "Voltar" }
    ];

    const FOOTER = $("#footer").empty().addClass("bottom-menu");

    ITENS.forEach(function (ITEM) {

        const LINK = $("<a>")
            .addClass("menu-item")
            .toggleClass("active", ITEM.chave === ATIVO)
            .attr("href", ITEM.href)
            .append(
                $("<span>").addClass("menu-icon").text(ITEM.icone),
                $("<span>").text(ITEM.texto)
            );

        if (ITEM.chave === "carrinho") {
            LINK.append($("<span>").addClass("carrinho-badge"));
        }

        FOOTER.append(LINK);
    });

    // Mostra o número guardado e confere no banco
    ATUALIZAR_BADGE_CARRINHO();
    ATUALIZAR_CONTAGEM_CARRINHO();
}

/* Número no 🛒 do footer da loja (só aquela loja) e do footer da home (todas) */
function ATUALIZAR_BADGE_CARRINHO() {

    const CONTAGEM = GET_CONTAGEM();

    if (typeof $ !== "undefined") {

        const ID_LOJA = GET_ID_LOJA();
        const TOTAL = ID_LOJA ? (CONTAGEM.lojas[String(ID_LOJA)] || 0) : 0;

        $(".carrinho-badge")
            .text(TOTAL > 99 ? "99+" : TOTAL)
            .toggleClass("visivel", TOTAL > 0);
    }

    // Badge do footer da home (js/footer.js), quando existir na página
    if (typeof ATUALIZAR_BADGE_GERAL === "function") {
        ATUALIZAR_BADGE_GERAL();
    }
}

/*
   POST api/cliente/pedidos/formas_pagamento.php  (sem parâmetros)
   dados: [{ id, nome }, ...]  -> preenche o <select> com value = id
*/
function CARREGAR_FORMAS_PAGAMENTO(SELECT) {

    SELECT.prop("disabled", true);

    $.ajax({
        url: API("api/cliente/pedidos/formas_pagamento.php"),
        type: "POST",
        dataType: "json",

        success: function (RESPOSTA) {

            const LISTA = RESPOSTA.status === "sucesso" && Array.isArray(RESPOSTA.dados)
                ? RESPOSTA.dados
                : [];

            SELECT.empty();

            if (!LISTA.length) {

                SELECT.append($("<option>").val("").text("Nenhuma forma de pagamento"));

                return;
            }

            SELECT.append($("<option>").val("").text("Selecione..."));

            LISTA.forEach(function (F) {
                SELECT.append($("<option>").val(F.id).text(F.nome));
            });

            // Se só tiver uma, já deixa escolhida
            if (LISTA.length === 1) {
                SELECT.val(String(LISTA[0].id));
            }

            SELECT.prop("disabled", false);
        },

        error: function () {

            SELECT.empty().append(
                $("<option>").val("").text("Erro ao carregar")
            );

        }
    });
}

/* Mesma coisa do ENVIAR_PEDIDO, mas em Promise (para enviar várias lojas em sequência) */
function ENVIAR_PEDIDO_PROMISE(DADOS) {

    return new Promise(function (RESOLVER) {

        ENVIAR_PEDIDO(
            DADOS,
            function () { },
            function (RESPOSTA, MENSAGEM) {
                RESOLVER({ ok: true, dados: RESPOSTA, mensagem: MENSAGEM });
            },
            function (MENSAGEM) {
                RESOLVER({ ok: false, mensagem: MENSAGEM });
            }
        );
    });
}

/* ===================== CARD DE PRODUTO ===================== */

function LINK_PRODUTO(ID_LOJA, ID_PRODUTO) {

    return "produto.html?id_l=" + encodeURIComponent(ID_LOJA) +
        "&id_p=" + encodeURIComponent(ID_PRODUTO);
}

function CRIAR_CARD_PRODUTO(ID_LOJA, P) {

    const LINK = LINK_PRODUTO(ID_LOJA, P.id);

    const IMAGEM = P.imagem
        ? $("<img>")
            .addClass("product-image")
            .attr({ src: URL_IMAGEM(P.imagem), alt: P.nome, loading: "lazy" })
        : $("<div>").addClass("product-image sem-imagem").text("Sem imagem");

    const BOTAO_ADD = $("<button>")
        .attr({ type: "button", title: "Adicionar ao carrinho", "aria-label": "Adicionar ao carrinho" })
        .addClass("btn-add-rapido")
        .text("🛒+")
        .on("click", function (EVENTO) {

            EVENTO.stopPropagation();

            const BOTAO = $(this).prop("disabled", true);

            CARRINHO_ADICIONAR(P.id, 1)
                .then(function (R) {

                    MOSTRAR_AVISO(
                        R.mensagem === "Adicionado ao carrinho."
                            ? P.nome + " adicionado ao carrinho."
                            : R.mensagem
                    );

                })
                .catch(function (MENSAGEM) {
                    MOSTRAR_AVISO(MENSAGEM, "erro");
                })
                .finally(function () {
                    BOTAO.prop("disabled", false);
                });
        });

    const BOTAO_VER = $("<button>")
        .attr("type", "button")
        .text("Ver produto")
        .on("click", function (EVENTO) {

            EVENTO.stopPropagation();

            window.location.href = LINK;
        });

    const CARD = $("<article>")
        .addClass("product-card")
        .attr("data-categoria", P.id_categoria || "")
        .append(
            IMAGEM,
            $("<div>").addClass("product-info").append(
                $("<span>").addClass("product-category").text(P.categoria || "Sem categoria"),
                $("<h3>").text(P.nome),
                $("<p>").addClass("product-description").text(P.descricao || ""),
                $("<div>").addClass("product-bottom").append(
                    $("<strong>").text(FORMATAR_PRECO(P.valor)),
                    $("<div>").addClass("product-acoes").append(BOTAO_ADD, BOTAO_VER)
                )
            )
        )
        .on("click", function () {
            window.location.href = LINK;
        });

    return CARD;
}

/* ===================== ESTADOS / AVISOS ===================== */

function HTML_VAZIO(TEXTO, LINK_TEXTO, LINK_HREF) {

    const VAZIO = $("<div>").addClass("estado-vazio").append(
        $("<p>").text(TEXTO)
    );

    if (LINK_TEXTO && LINK_HREF) {

        VAZIO.append(
            $("<a>").addClass("btn-loja").attr("href", LINK_HREF).text(LINK_TEXTO)
        );

    }

    return VAZIO;
}

let TIMER_AVISO = null;

function MOSTRAR_AVISO(TEXTO, TIPO) {

    let AVISO = $("#aviso");

    if (!AVISO.length) {
        AVISO = $("<div>").attr("id", "aviso").addClass("aviso").appendTo("body");
    }

    AVISO
        .text(TEXTO)
        .toggleClass("erro", TIPO === "erro")
        .addClass("visivel");

    clearTimeout(TIMER_AVISO);

    TIMER_AVISO = setTimeout(function () {
        AVISO.removeClass("visivel");
    }, 2600);
}
