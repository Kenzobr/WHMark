/* =========================================================
   HOME DO CLIENTE - index_user.html
   - api/cliente/lojas/index_user.php (devolve os cards das lojas em HTML)
   A busca e os chips de categoria filtram os cards aqui na tela.
========================================================= */

// Como a categoria salva na loja aparece no card
const NOMES_CATEGORIAS = {
    roupas: "Roupas",
    comidas: "Comidas",
    servicos: "Serviços",
    outros: "Outros"
};

let CATEGORIA_ATUAL = "";

/* Tira acento e deixa minúsculo: "Serviços" -> "servicos" */
function NORMALIZAR(TEXTO) {

    return String(TEXTO || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .trim();
}

/* Saudação e avatar com o nome salvo no login */
function PREPARAR_HOME() {

    const USUARIO = GET_USUARIO();

    if (!USUARIO || !USUARIO.id) {

        window.location.href = "login.html";

        return;
    }

    const PRIMEIRO_NOME = String(USUARIO.nome || "").trim().split(" ")[0];

    if (PRIMEIRO_NOME) {
        $("#saudacao").text("Olá, " + PRIMEIRO_NOME + "! 👋");
        $("#avatar_usuario").text(PRIMEIRO_NOME.charAt(0).toUpperCase());
    }

    $("#busca_lojas").on("input", FILTRAR_LOJAS);

    // Enter no teclado do celular: fecha o teclado
    $("#busca_lojas").on("keydown", function (EVENTO) {
        if (EVENTO.key === "Enter") {
            this.blur();
        }
    });

    // Veio pelo "Pesquisa" do footer (index_user.html#busca): já abre na busca
    if (window.location.hash === "#busca") {
        setTimeout(function () {
            $("#busca_lojas").trigger("focus");
        }, 300);
    }

    $(window).on("hashchange", function () {
        if (window.location.hash === "#busca") {
            $("#busca_lojas").trigger("focus");
        }
    });

    $("#chips_categorias").on("click", ".chip", function () {

        CATEGORIA_ATUAL = $(this).attr("data-categoria") || "";

        $(".chip").removeClass("ativo");
        $(this).addClass("ativo");

        FILTRAR_LOJAS();
    });
}

function CARREGAR_USER() {
    const USUARIO = GET_USUARIO();

    if (!USUARIO || !USUARIO.id) {
        return;
    }

    const id_user = USUARIO.id;
    const tipo = USUARIO.tipo;

    $.ajax({
        url: API("api/cliente/lojas/index_user.php"),
        type: "POST",
        data: {
            id_user: id_user,
            tipo: tipo
         },
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                alert(RESPOSTA.mensagem);

                return;
            }
            const DADOS = RESPOSTA.dados;

            $("#lista_lojas").empty();

            $("#lista_lojas").html(DADOS.html || "");

            PREPARAR_CARDS();
            FILTRAR_LOJAS();
        },

        error: function (XHR) {

            alert(
                "Erro ao conectar com o servidor."
            );

        }
    });
}

/* Guarda a categoria em cada card (para o filtro) e mostra o nome bonito */
function PREPARAR_CARDS() {

    $("#lista_lojas .business-card").each(function () {

        const CARD = $(this);
        const SELO = CARD.find(".category");
        const CATEGORIA = NORMALIZAR(SELO.text());

        CARD.attr("data-categoria", CATEGORIA);

        if (NOMES_CATEGORIAS[CATEGORIA]) {
            SELO.text(NOMES_CATEGORIAS[CATEGORIA]);
        }

        // Logo quebrada: mostra a inicial da loja no lugar
        CARD.find(".business-image").on("error", function () {

            const NOME = CARD.find("h3").text().trim();

            $(this).replaceWith(
                $("<div>").addClass("business-image sem-foto").text(NOME.charAt(0).toUpperCase() || "?")
            );
        });
    });
}

function FILTRAR_LOJAS() {

    const BUSCA = NORMALIZAR($("#busca_lojas").val());
    const CARDS = $("#lista_lojas .business-card");

    let VISIVEIS = 0;

    CARDS.each(function () {

        const CARD = $(this);
        const TEXTO = NORMALIZAR(CARD.find("h3").text() + " " + CARD.find(".category").text());

        const BATE_CATEGORIA = !CATEGORIA_ATUAL || CARD.attr("data-categoria") === CATEGORIA_ATUAL;
        const BATE_BUSCA = !BUSCA || TEXTO.indexOf(BUSCA) !== -1;

        const MOSTRA = BATE_CATEGORIA && BATE_BUSCA;

        CARD.prop("hidden", !MOSTRA);

        if (MOSTRA) {
            VISIVEIS++;
        }
    });

    $("#contador_lojas").text(
        VISIVEIS === 1 ? "1 loja" : VISIVEIS + " lojas"
    );

    $("#lojas_vazio").prop("hidden", VISIVEIS > 0);

    $("#lojas_vazio_texto").text(
        !CARDS.length
            ? "Ainda não tem lojas por aqui."
            : "Nenhuma loja encontrada" + (BUSCA ? " para \"" + $("#busca_lojas").val().trim() + "\"." : " nessa categoria.")
    );
}
