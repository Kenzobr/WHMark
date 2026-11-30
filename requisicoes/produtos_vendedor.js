const USUARIO_ATUAL = GET_USUARIO();

/* Loja de serviços (categoria "servicos") muda os textos, mostra a
   duração no cadastro e o horário de atendimento da semana */
let E_SERVICOS = false;

function TERMO() {
    return E_SERVICOS ? "serviço" : "produto/serviço";
}

/* ===================== LISTA ===================== */

function CARREGAR_LISTA() {

    CARREGAR_PRODUTOS(
        USUARIO_ATUAL,
        function (LISTA) {
            RENDER_PRODUTOS($("#produtos"), LISTA, false, EXCLUIR_PRODUTO, ABRIR_EDICAO);
        },
        function (MENSAGEM) {
            $("#produtos").text(
                MENSAGEM || "Não foi possível carregar os produtos."
            );
        }
    );
}

/* ===================== EXCLUIR ===================== */

function EXCLUIR_PRODUTO(PRODUTO, BOTAO) {

    const CONFIRMOU = confirm(
        "Excluir \"" + PRODUTO.nome + "\"?\n\n" +
        "A imagem também será apagada e o produto sai do carrinho dos clientes. " +
        "Não dá para desfazer."
    );

    if (!CONFIRMOU) {
        return;
    }

    $.ajax({
        url: API("api/vendedor/produtos/excluir_produto.php"),
        type: "POST",
        data: {
            id_vendedor: USUARIO_ATUAL.id,
            id_produto: PRODUTO.id
        },
        dataType: "json",

        beforeSend: function () {

            BOTAO.prop("disabled", true).text("Excluindo...");

        },

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                // Some da tela e recarrega a lista (para atualizar o "vazio")
                BOTAO.closest(".produto-item").fadeOut(200, CARREGAR_LISTA);

                return;
            }

            alert(RESPOSTA.mensagem || "Não foi possível excluir o produto.");

            BOTAO.prop("disabled", false).text("Excluir");
        },

        error: function (XHR) {

            alert(
                XHR.responseJSON?.mensagem ||
                "Erro ao conectar com o servidor."
            );

            BOTAO.prop("disabled", false).text("Excluir");
        }
    });
}

/* ===================== CATEGORIAS (select2) ===================== */

function CARREGAR_CATEGORIAS() {

    const SELECT = $("#id_categoria");

    $.ajax({
        url: API("api/comum/categorias_produtos.php"),
        type: "POST",
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {
                return;
            }

            SELECT.empty().append($("<option>"));

            RESPOSTA.dados.forEach(function (CATEGORIA) {

                SELECT.append(
                    $("<option>")
                        .val(CATEGORIA.id)
                        .text(CATEGORIA.nome)
                );

            });

            // dropdownParent é obrigatório para o select2 funcionar dentro do modal
            SELECT.select2({
                dropdownParent: $("#modalProduto"),
                placeholder: "Selecione a categoria",
                width: "100%"
            });
        },

        error: function () {

            $("#carregar").text("Não foi possível carregar as categorias.");

        }
    });
}

/* ===================== MODAL ===================== */
/* O mesmo modal serve para CRIAR e para EDITAR.
   Editando = #id_produto preenchido. */

let IMAGEM_ATUAL = "";   // imagem do produto que está sendo editado

/* Prévia: a imagem atual (editando) ou nada (criando) */
function VOLTAR_PREVIA() {

    if (EDITANDO() && IMAGEM_ATUAL) {
        $("#imagemPreview").attr("src", API(IMAGEM_ATUAL)).show();
    } else {
        $("#imagemPreview").hide().attr("src", "");
    }
}

function EDITANDO() {

    return $("#id_produto").val() !== "";
}

function ABRIR_MODAL() {

    $("#modalProduto").addClass("aberto");
    $("body").addClass("modal-aberto");

}

/* Botão "+ Adicionar": modal limpo, modo criar */
function ABRIR_CRIACAO() {

    FECHAR_MODAL();

    $("#tituloModal").text("Novo " + TERMO());
    $("#btnSalvarProduto").text("Salvar");
    $("#dicaImagem").prop("hidden", true);

    ABRIR_MODAL();
}

/* Botão "Editar" do produto: modal preenchido, modo editar */
function ABRIR_EDICAO(P) {

    FECHAR_MODAL();

    $("#id_produto").val(P.id);
    $("#nome").val(P.nome);
    $("#valor").val(Number(P.valor).toFixed(2));
    $("#descricao").val(P.descricao || "");
    $("#especificacao").val(P.especificacao || "");

    if (E_SERVICOS && P.duracao) {

        // Duração fora da lista (ex.: 20 min): cria a opção na hora
        if (!$("#duracao option[value='" + Number(P.duracao) + "']").length) {
            $("#duracao").append(
                $("<option>").val(Number(P.duracao)).text(FORMATAR_DURACAO(P.duracao))
            );
        }

        $("#duracao").val(String(Number(P.duracao)));
    }

    $("#id_categoria").val(P.id_categoria ? String(P.id_categoria) : null).trigger("change");

    IMAGEM_ATUAL = P.imagem || "";

    VOLTAR_PREVIA();

    $("#tituloModal").text("Editar " + TERMO());
    $("#btnSalvarProduto").text("Salvar alterações");
    $("#dicaImagem").prop("hidden", false);

    ABRIR_MODAL();
}

function FECHAR_MODAL() {

    $("#modalProduto").removeClass("aberto");
    $("body").removeClass("modal-aberto");

    $("#form_produto")[0].reset();

    // Hidden não volta com o reset(): limpa na mão
    $("#id_produto").val("");
    $("#id_vendedor").val(USUARIO_ATUAL.id);
    $("#id_categoria").val(null).trigger("change");
    IMAGEM_ATUAL = "";
    IMAGEM_PRONTA = null;
    $("#imagemPreview").hide().attr("src", "");
    $("#carregar").empty();

}

$("#btnAdicionar").on("click", ABRIR_CRIACAO);
$("#btnFecharModal").on("click", FECHAR_MODAL);

// Clique fora da caixa fecha o modal
$("#modalProduto").on("click", function (EVENTO) {

    if (EVENTO.target === this) {
        FECHAR_MODAL();
    }

});

$(document).on("keydown", function (EVENTO) {

    if (EVENTO.key === "Escape") {

        if ($("#modalHorarios").hasClass("aberto")) {
            FECHAR_HORARIOS();
        } else {
            FECHAR_MODAL();
        }
    }

});

/* ===================== IMAGEM ===================== */

/* Foto de celular costuma ter 3-8 MB e passa do limite de 2 MB.
   Aqui a imagem é reduzida (no máximo 1280px, JPEG) antes de enviar,
   e fica com uns 100-300 KB. */
let IMAGEM_PRONTA = null;   // Blob reduzido que vai no envio

function REDUZIR_IMAGEM(ARQUIVO, PRONTO, ERRO) {

    const URL_TEMP = URL.createObjectURL(ARQUIVO);
    const IMG = new Image();

    IMG.onload = function () {

        const MAXIMO = 1280;
        const ESCALA = Math.min(1, MAXIMO / Math.max(IMG.naturalWidth, IMG.naturalHeight));
        const LARGURA = Math.round(IMG.naturalWidth * ESCALA);
        const ALTURA = Math.round(IMG.naturalHeight * ESCALA);

        const CANVAS = document.createElement("canvas");
        CANVAS.width = LARGURA;
        CANVAS.height = ALTURA;

        const CTX = CANVAS.getContext("2d");
        CTX.fillStyle = "#ffffff";   // PNG transparente fica com fundo branco
        CTX.fillRect(0, 0, LARGURA, ALTURA);
        CTX.drawImage(IMG, 0, 0, LARGURA, ALTURA);

        URL.revokeObjectURL(URL_TEMP);

        CANVAS.toBlob(function (BLOB) {

            if (BLOB) {
                PRONTO(BLOB);
            } else {
                ERRO();
            }

        }, "image/jpeg", 0.82);
    };

    IMG.onerror = function () {

        URL.revokeObjectURL(URL_TEMP);

        ERRO();
    };

    IMG.src = URL_TEMP;
}

$("#imagem").on("change", function () {

    const CAMPO = this;
    const ARQUIVO = CAMPO.files[0];

    IMAGEM_PRONTA = null;

    if (!ARQUIVO) {

        // Editando: sem arquivo novo, continua a imagem atual
        VOLTAR_PREVIA();

        return;
    }

    $("#carregar").text("Preparando imagem...");

    REDUZIR_IMAGEM(
        ARQUIVO,
        function (BLOB) {

            IMAGEM_PRONTA = BLOB;

            $("#carregar").empty();
            $("#imagemPreview").attr("src", URL.createObjectURL(BLOB)).show();

        },
        function () {

            $("#carregar").text("Não foi possível ler essa imagem. Use JPG, PNG ou WEBP.");

            CAMPO.value = "";

            VOLTAR_PREVIA();

        }
    );

});

/* ===================== ENVIO ===================== */

/* Os campos do formulário + a imagem já reduzida */
function MONTAR_DADOS(FORM) {

    const DADOS = new FormData(FORM[0]);

    DADOS.delete("imagem");

    if (IMAGEM_PRONTA) {
        DADOS.append("imagem", IMAGEM_PRONTA, "produto.jpg");
    }

    return DADOS;
}

function POST_PRODUTO() {

    const FORM = $("#form_produto");
    const CARREGAR = $("#carregar");

    $.ajax({
        url: API(
            EDITANDO()
                ? "api/vendedor/produtos/atualizar_produto.php"
                : "api/vendedor/produtos/criar_produto.php"
        ),
        type: "POST",
        data: MONTAR_DADOS(FORM),
        processData: false,
        contentType: false,
        dataType: "json",

        beforeSend: function () {

            CARREGAR
                .empty()
                .append("<p>Salvando...</p>");

            FORM.find("button[type='submit']")
                .prop("disabled", true);
        },

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                FECHAR_MODAL();

                CARREGAR_LISTA();

            } else {

                CARREGAR.text(
                    RESPOSTA.mensagem ||
                    "Não foi possível salvar o produto."
                );

            }
        },

        error: function (XHR) {

            const RESPOSTA = XHR.responseJSON;

            // Mostra o código para facilitar achar o problema
            // (0 = não chegou no servidor; 200/500 = o PHP respondeu algo que não é JSON)
            console.log("Erro ao salvar produto:", XHR.status, XHR.responseText);

            CARREGAR.text(
                RESPOSTA?.mensagem ||
                "Erro ao conectar com o servidor (código " + XHR.status + ")."
            );

        },

        complete: function () {

            FORM.find("button[type='submit']")
                .prop("disabled", false);

        }
    });
}

$("#form_produto").on("submit", function (EVENTO) {

    EVENTO.preventDefault();

    // O select2 esconde o <select>, então a categoria é conferida aqui
    if (!$("#id_categoria").val()) {

        $("#carregar").text("Selecione uma categoria.");

        return;
    }

    // Imagem é obrigatória só para produto novo
    if (!EDITANDO() && !IMAGEM_PRONTA) {

        $("#carregar").text(
            $("#imagem")[0].files.length
                ? "Aguarde a imagem terminar de carregar."
                : "Envie a imagem do produto."
        );

        return;
    }

    // Escolheu imagem nova mas ela ainda está sendo preparada
    if ($("#imagem")[0].files.length && !IMAGEM_PRONTA) {

        $("#carregar").text("Aguarde a imagem terminar de carregar.");

        return;
    }

    POST_PRODUTO();

});

/* =========================================================
   LOJA DE SERVIÇOS: HORÁRIO DE ATENDIMENTO
   - api/vendedor/lojas/listar_horarios.php
   - api/vendedor/lojas/salvar_horarios.php
========================================================= */

const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Só os dias em que a loja atende: [{ dia, abre, fecha, pausa_inicio, pausa_fim }]
let HORARIOS = [];

/* Ajusta a página para loja de serviços */
function PREPARAR_SERVICOS() {

    $("#tituloPagina").text("Serviços");
    $("#btnAdicionar").text("+ Novo serviço");
    $("#nome").attr("placeholder", "Ex: Corte de cabelo");
    $("#especificacao").attr("placeholder", "Ex: Inclui lavagem e finalização");
    $("#grupoDuracao").prop("hidden", false);
    $("#cardHorarios").prop("hidden", false);

    CARREGAR_HORARIOS();
}

function CARREGAR_HORARIOS() {

    $.ajax({
        url: API("api/vendedor/lojas/listar_horarios.php"),
        type: "POST",
        data: { id_vendedor: USUARIO_ATUAL.id },
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                $("#horariosAviso").text(RESPOSTA.mensagem || "Não foi possível carregar os horários.");

                return;
            }

            HORARIOS = RESPOSTA.dados.horarios || [];

            RENDER_RESUMO_HORARIOS();
        },

        error: function (XHR) {

            $("#horariosAviso").text(
                XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor."
            );

        }
    });
}

/* Cartão do topo: Seg 08:00–18:00 (pausa 12:00–13:00) */
function RENDER_RESUMO_HORARIOS() {

    const LISTA = $("#horariosResumo").empty();

    $("#cardHorarios").toggleClass("sem-horario", HORARIOS.length === 0);

    if (!HORARIOS.length) {

        $("#horariosAviso").text(
            "Você ainda não cadastrou seus horários. Configure para os clientes saberem quando você atende."
        );

        $("#btnEditarHorarios").text("Configurar");

        return;
    }

    $("#horariosAviso").text("Os dias e horários em que você atende.");
    $("#btnEditarHorarios").text("Editar");

    for (let DIA = 0; DIA < 7; DIA++) {

        const H = HORARIOS.find(function (X) { return X.dia === DIA; });

        const TEXTO = H
            ? H.abre + " – " + H.fecha + (H.pausa_inicio ? "  ·  pausa " + H.pausa_inicio + " – " + H.pausa_fim : "")
            : "Fechado";

        LISTA.append(
            $("<li>").toggleClass("fechado", !H).append(
                $("<strong>").text(DIAS_CURTOS[DIA]),
                $("<span>").text(TEXTO)
            )
        );
    }
}

/* ----- modal ----- */

function ABRIR_HORARIOS() {

    const LISTA = $("#listaDias").empty();

    for (let DIA = 0; DIA < 7; DIA++) {

        const H = HORARIOS.find(function (X) { return X.dia === DIA; });

        LISTA.append(CRIAR_LINHA_DIA(DIA, H));
    }

    $("#msgHorarios").removeClass("erro ok").text("");

    $("#modalHorarios").addClass("aberto");
    $("body").addClass("modal-aberto");
}

function FECHAR_HORARIOS() {

    $("#modalHorarios").removeClass("aberto");
    $("body").removeClass("modal-aberto");
}

/* Uma linha: [x] Segunda   08:00 – 18:00   [ ] Pausa 12:00 – 13:00 */
function CRIAR_LINHA_DIA(DIA, H) {

    const ATIVO = !!H;
    const TEM_PAUSA = !!(H && H.pausa_inicio);

    function CAMPO_HORA(CLASSE, VALOR, ROTULO) {
        return $("<input>")
            .attr({ type: "time", step: 300, "aria-label": DIAS_SEMANA[DIA] + ": " + ROTULO })
            .addClass(CLASSE)
            .val(VALOR);
    }

    const LINHA = $("<div>")
        .addClass("dia-linha")
        .toggleClass("ativo", ATIVO)
        .attr("data-dia", DIA);

    const CHECK = $("<input>")
        .attr("type", "checkbox")
        .addClass("dia-ativo")
        .prop("checked", ATIVO)
        .on("change", function () {
            LINHA.toggleClass("ativo", this.checked);
        });

    const PAUSA_CHECK = $("<input>")
        .attr("type", "checkbox")
        .addClass("pausa-ativa")
        .prop("checked", TEM_PAUSA)
        .on("change", function () {
            LINHA.toggleClass("com-pausa", this.checked);
        });

    LINHA.toggleClass("com-pausa", TEM_PAUSA);

    LINHA.append(

        $("<label>").addClass("dia-nome").append(CHECK, $("<span>").text(DIAS_SEMANA[DIA])),

        $("<span>").addClass("dia-fechado").text("Fechado"),

        $("<div>").addClass("dia-horas").append(
            CAMPO_HORA("hora-abre", H ? H.abre : "08:00", "início"),
            $("<span>").text("às"),
            CAMPO_HORA("hora-fecha", H ? H.fecha : "18:00", "fim")
        ),

        $("<div>").addClass("dia-pausa").append(
            $("<label>").addClass("pausa-rotulo").append(PAUSA_CHECK, $("<span>").text("Pausa")),
            $("<div>").addClass("pausa-horas").append(
                CAMPO_HORA("pausa-inicio", H && H.pausa_inicio ? H.pausa_inicio : "12:00", "início da pausa"),
                $("<span>").text("às"),
                CAMPO_HORA("pausa-fim", H && H.pausa_fim ? H.pausa_fim : "13:00", "fim da pausa")
            )
        )
    );

    return LINHA;
}

/* Lê o modal e confere (mesmas regras do backend) */
function LER_HORARIOS() {

    const LISTA = [];
    let ERRO = "";

    $("#listaDias .dia-linha").each(function () {

        if (ERRO) {
            return;
        }

        const LINHA = $(this);

        if (!LINHA.find(".dia-ativo").prop("checked")) {
            return;
        }

        const DIA = Number(LINHA.data("dia"));
        const NOME = DIAS_SEMANA[DIA];
        const ABRE = LINHA.find(".hora-abre").val();
        const FECHA = LINHA.find(".hora-fecha").val();
        const PAUSA = LINHA.find(".pausa-ativa").prop("checked");
        const P_INI = LINHA.find(".pausa-inicio").val();
        const P_FIM = LINHA.find(".pausa-fim").val();

        if (!ABRE || !FECHA) {
            ERRO = NOME + ": informe o horário de início e de fim.";
            return;
        }

        if (ABRE >= FECHA) {
            ERRO = NOME + ": o horário de início tem que ser antes do fim.";
            return;
        }

        if (PAUSA) {

            if (!P_INI || !P_FIM) {
                ERRO = NOME + ": preencha o início e o fim da pausa (ou desmarque a pausa).";
                return;
            }

            if (!(ABRE < P_INI && P_INI < P_FIM && P_FIM < FECHA)) {
                ERRO = NOME + ": a pausa tem que ficar dentro do horário de atendimento.";
                return;
            }
        }

        LISTA.push({
            dia: DIA,
            abre: ABRE,
            fecha: FECHA,
            pausa_inicio: PAUSA ? P_INI : "",
            pausa_fim: PAUSA ? P_FIM : ""
        });
    });

    if (!ERRO && !LISTA.length) {
        ERRO = "Marque pelo menos um dia de atendimento.";
    }

    return { lista: LISTA, erro: ERRO };
}

/* Copia o horário do primeiro dia marcado para os outros dias marcados */
$("#btnCopiarHorario").on("click", function () {

    const MARCADAS = $("#listaDias .dia-linha").filter(function () {
        return $(this).find(".dia-ativo").prop("checked");
    });

    if (MARCADAS.length < 2) {

        $("#msgHorarios").removeClass("ok").addClass("erro").text("Marque pelo menos dois dias para copiar.");

        return;
    }

    const MODELO = MARCADAS.first();
    const CAMPOS = [".hora-abre", ".hora-fecha", ".pausa-inicio", ".pausa-fim"];
    const PAUSA = MODELO.find(".pausa-ativa").prop("checked");

    MARCADAS.slice(1).each(function () {

        const LINHA = $(this);

        CAMPOS.forEach(function (C) {
            LINHA.find(C).val(MODELO.find(C).val());
        });

        LINHA.find(".pausa-ativa").prop("checked", PAUSA);
        LINHA.toggleClass("com-pausa", PAUSA);
    });

    $("#msgHorarios").removeClass("erro").addClass("ok").text(
        "Horário de " + DIAS_SEMANA[Number(MODELO.data("dia"))] + " copiado."
    );
});

$("#form_horarios").on("submit", function (EVENTO) {

    EVENTO.preventDefault();

    const LIDO = LER_HORARIOS();
    const MSG = $("#msgHorarios");
    const BOTAO = $("#btnSalvarHorarios");

    if (LIDO.erro) {

        MSG.removeClass("ok").addClass("erro").text(LIDO.erro);

        return;
    }

    $.ajax({
        url: API("api/vendedor/lojas/salvar_horarios.php"),
        type: "POST",
        data: {
            id_vendedor: USUARIO_ATUAL.id,
            horarios: JSON.stringify(LIDO.lista)
        },
        dataType: "json",

        beforeSend: function () {

            MSG.removeClass("erro ok").text("Salvando...");
            BOTAO.prop("disabled", true);
        },

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                HORARIOS = LIDO.lista.map(function (H) {
                    return Object.assign({}, H, {
                        pausa_inicio: H.pausa_inicio || null,
                        pausa_fim: H.pausa_fim || null
                    });
                });

                RENDER_RESUMO_HORARIOS();
                FECHAR_HORARIOS();

                return;
            }

            MSG.removeClass("ok").addClass("erro").text(RESPOSTA.mensagem || "Não foi possível salvar.");
        },

        error: function (XHR) {

            MSG.removeClass("ok").addClass("erro").text(
                XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor."
            );

        },

        complete: function () {
            BOTAO.prop("disabled", false);
        }
    });
});

$("#btnEditarHorarios").on("click", ABRIR_HORARIOS);
$("#btnFecharHorarios").on("click", FECHAR_HORARIOS);

$("#modalHorarios").on("click", function (EVENTO) {

    if (EVENTO.target === this) {
        FECHAR_HORARIOS();
    }

});

/* ===================== INÍCIO ===================== */

function INICIAR_PRODUTOS() {

    // Precisa estar logado como vendedor
    if (!USUARIO_ATUAL || USUARIO_ATUAL.tipo !== "vendedor") {

        window.location.href = "login.html";

        return;
    }

    $("#id_vendedor").val(USUARIO_ATUAL.id);

    CARREGAR_LOJA(
        USUARIO_ATUAL,
        function (LOJA) {

            // Sem loja não tem o que listar: volta para a home criar a loja
            if (!LOJA) {

                window.location.href = "index_vendedor.html";

                return;
            }

            E_SERVICOS = LOJA.categoria === "servicos";

            if (E_SERVICOS) {
                PREPARAR_SERVICOS();
            }

            CARREGAR_LISTA();
            CARREGAR_CATEGORIAS();
        },
        function (MENSAGEM) {

            $("#produtos").text(
                MENSAGEM || "Não foi possível carregar a sua loja."
            );

        }
    );
}

$(document).ready(INICIAR_PRODUTOS);
