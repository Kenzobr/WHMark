/* =========================================================
   PERFIL DO USUÁRIO (CLIENTE) - perfil_usuario.html
   - api/cliente/perfil/perfil_usuario.php    (carrega dados + últimos pedidos)
   - api/cliente/perfil/atualizar_usuario.php (telefone, documento e senha)
   - api/cliente/perfil/excluir_usuario.php   (apaga a conta, pede a senha)
========================================================= */

function GET_USUARIO() {

    try {

        return JSON.parse(localStorage.getItem("usuario") || "null");

    } catch (ERRO) {

        return null;

    }
}

const USUARIO_ATUAL = GET_USUARIO();

// Sem login (ou logado como vendedor): não é a página dele
if (!USUARIO_ATUAL || !USUARIO_ATUAL.id) {

    window.location.href = "login.html";

} else if (USUARIO_ATUAL.tipo === "vendedor") {

    window.location.href = "perfil_vendedor.html";

}

/* ===================== AUXILIARES ===================== */

function MENSAGEM(SELETOR, TEXTO, SUCESSO) {

    $(SELETOR)
        .removeClass("ok erro")
        .addClass(TEXTO ? (SUCESSO ? "ok" : "erro") : "")
        .text(TEXTO || "");

}

function MASCARA_TELEFONE(VALOR) {

    VALOR = String(VALOR || "").replace(/\D/g, "").substring(0, 11);

    if (VALOR.length <= 10) {

        return VALOR.replace(/^(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");

    }

    return VALOR.replace(/^(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3");
}

function MASCARA_DOCUMENTO(VALOR) {

    VALOR = String(VALOR || "").replace(/\D/g, "").substring(0, 14);

    // CPF
    if (VALOR.length <= 11) {

        VALOR = VALOR.replace(/(\d{3})(\d)/, "$1.$2");
        VALOR = VALOR.replace(/(\d{3})(\d)/, "$1.$2");
        VALOR = VALOR.replace(/(\d{3})(\d{1,2})$/, "$1-$2");

        return VALOR;
    }

    // CNPJ
    VALOR = VALOR.replace(/^(\d{2})(\d)/, "$1.$2");
    VALOR = VALOR.replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3");
    VALOR = VALOR.replace(/\.(\d{3})(\d)/, ".$1/$2");
    VALOR = VALOR.replace(/(\d{4})(\d)/, "$1-$2");

    return VALOR;
}

function FORMATAR_PRECO(VALOR) {

    return Number(VALOR || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

/* "2026-11-28 14:05:00" -> "28/11/2026" */
function FORMATAR_DATA(TEXTO) {

    const PARTES = String(TEXTO || "").substring(0, 10).split("-");

    return PARTES.length === 3 ? PARTES[2] + "/" + PARTES[1] + "/" + PARTES[0] : "";
}

$("#p_telefone").on("input", function () {

    this.value = MASCARA_TELEFONE(this.value);

});

$("#p_documento").on("input", function () {

    this.value = MASCARA_DOCUMENTO(this.value);

});

/* ===================== CARREGAR ===================== */

function CARREGAR_PERFIL() {

    $.ajax({
        url: API("api/cliente/perfil/perfil_usuario.php"),
        type: "POST",
        data: { id_user: USUARIO_ATUAL.id },
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                MENSAGEM("#msgPerfil", RESPOSTA.mensagem || "Não foi possível carregar seus dados.", false);

                return;
            }

            const U = RESPOSTA.dados;

            $("#p_nome_titulo").text(U.nome);
            $("#p_email_titulo").text(U.email);
            $("#avatar").text((U.nome || "?").trim().charAt(0).toUpperCase());

            $("#p_nome").val(U.nome);
            $("#p_email").val(U.email);
            $("#p_telefone").val(MASCARA_TELEFONE(U.telefone));
            $("#p_documento").val(MASCARA_DOCUMENTO(U.documento));

            RENDER_PEDIDOS(U.pedidos || []);
        },

        error: function (XHR) {

            MENSAGEM(
                "#msgPerfil",
                XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor.",
                false
            );

            $("#lista_pedidos").empty().append(
                $("<p>").addClass("vazio-texto").text("Não foi possível carregar os pedidos.")
            );
        }
    });
}

function RENDER_PEDIDOS(PEDIDOS) {

    const LISTA = $("#lista_pedidos").empty();

    if (!PEDIDOS.length) {

        LISTA.append(
            $("<p>").addClass("vazio-texto").text("Você ainda não fez nenhum pedido.")
        );

        return;
    }

    PEDIDOS.forEach(function (P) {

        const DETALHES = [FORMATAR_DATA(P.data)];

        DETALHES.push(P.itens === 1 ? "1 item" : P.itens + " itens");

        if (P.forma_pagamento) {
            DETALHES.push(P.forma_pagamento);
        }

        // Status em número: 1 aguardando, 2 em andamento, 3 concluído, 4 cancelado
        const STATUS = Number(P.status) || 1;

        const NOMES_STATUS = {
            1: "Aguardando loja",
            2: "Em andamento",
            3: "Concluído",
            4: "Cancelado"
        };

        const CLASSES_STATUS = {
            1: "aguardando",
            2: "andamento",
            3: "concluido",
            4: "cancelado"
        };

        LISTA.append(
            $("<article>").addClass("pedido-item").append(
                $("<div>").addClass("pedido-info").append(
                    $("<strong>").text(P.loja),
                    $("<small>").text("Pedido nº " + P.id + " · " + DETALHES.filter(Boolean).join(" · "))
                ),
                $("<div>").addClass("pedido-lado").append(
                    $("<strong>").text(FORMATAR_PRECO(P.total)),
                    $("<span>")
                        .addClass("status status-" + (CLASSES_STATUS[STATUS] || ""))
                        .text(NOMES_STATUS[STATUS] || "Status " + STATUS)
                )
            )
        );
    });
}

/* ===================== SALVAR ===================== */

$("#form_perfil").on("submit", function (EVENTO) {

    EVENTO.preventDefault();

    const FORM = $(this);
    const NOVA = $("#p_nova_senha").val();

    if (NOVA !== "" || $("#p_confirmacao").val() !== "") {

        if ($("#p_senha_atual").val() === "") {

            MENSAGEM("#msgPerfil", "Informe a senha atual para trocar a senha.", false);

            return;
        }

        if (NOVA.length < 6) {

            MENSAGEM("#msgPerfil", "A nova senha deve ter pelo menos 6 caracteres.", false);

            return;
        }

        if (NOVA !== $("#p_confirmacao").val()) {

            MENSAGEM("#msgPerfil", "As senhas não conferem.", false);

            return;
        }
    }

    $.ajax({
        url: API("api/cliente/perfil/atualizar_usuario.php"),
        type: "POST",
        data: FORM.serialize() + "&id_user=" + encodeURIComponent(USUARIO_ATUAL.id),
        dataType: "json",

        beforeSend: function () {

            MENSAGEM("#msgPerfil", "Salvando...", true);

            FORM.find("button[type='submit']").prop("disabled", true);
        },

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                // Mantém o usuário do localStorage atualizado
                const USUARIO = GET_USUARIO() || {};

                localStorage.setItem(
                    "usuario",
                    JSON.stringify(Object.assign(USUARIO, RESPOSTA.dados))
                );

                // Limpa os campos de senha depois de salvar
                $("#p_senha_atual, #p_nova_senha, #p_confirmacao").val("");

                MENSAGEM("#msgPerfil", RESPOSTA.mensagem, true);

            } else {

                MENSAGEM("#msgPerfil", RESPOSTA.mensagem || "Não foi possível salvar.", false);

            }
        },

        error: function (XHR) {

            MENSAGEM(
                "#msgPerfil",
                XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor.",
                false
            );

        },

        complete: function () {

            FORM.find("button[type='submit']").prop("disabled", false);

        }
    });
});

/* ===================== EXCLUIR CONTA ===================== */

$("#btn_abrir_excluir").on("click", function () {

    $(this).prop("hidden", true);
    $("#form_excluir").prop("hidden", false);
    $("#e_senha").trigger("focus");

});

$("#btn_cancelar_excluir").on("click", function () {

    $("#form_excluir").prop("hidden", true)[0].reset();
    $("#btn_abrir_excluir").prop("hidden", false);

    MENSAGEM("#msgExcluir", "");
});

$("#form_excluir").on("submit", function (EVENTO) {

    EVENTO.preventDefault();

    const FORM = $(this);

    $.ajax({
        url: API("api/cliente/perfil/excluir_usuario.php"),
        type: "POST",
        data: {
            id_user: USUARIO_ATUAL.id,
            senha: $("#e_senha").val()
        },
        dataType: "json",

        beforeSend: function () {

            MENSAGEM("#msgExcluir", "Excluindo...", true);

            FORM.find("button").prop("disabled", true);
        },

        success: function (RESPOSTA) {

            if (RESPOSTA.status === "sucesso") {

                // Tira tudo da conta do navegador
                localStorage.removeItem("usuario");
                localStorage.removeItem("loja");
                localStorage.removeItem("carrinho_contagem_" + USUARIO_ATUAL.id);

                MENSAGEM("#msgExcluir", RESPOSTA.mensagem, true);

                setTimeout(function () {
                    window.location.href = "login.html";
                }, 1500);

                return;
            }

            MENSAGEM("#msgExcluir", RESPOSTA.mensagem || "Não foi possível excluir a conta.", false);

            FORM.find("button").prop("disabled", false);
        },

        error: function (XHR) {

            MENSAGEM(
                "#msgExcluir",
                XHR.responseJSON?.mensagem || "Erro ao conectar com o servidor.",
                false
            );

            FORM.find("button").prop("disabled", false);
        }
    });
});

/* ===================== INICIAR ===================== */

if (USUARIO_ATUAL && USUARIO_ATUAL.id && USUARIO_ATUAL.tipo !== "vendedor") {
    CARREGAR_PERFIL();
}
