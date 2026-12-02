
function CARREGAR_LOJA() {
    // const USUARIO = GET_USUARIO();
    const params = new URLSearchParams(window.location.search);
    // index_user manda ?id= e o footer da loja manda ?id_l=
    const idLoja = params.get('id') || params.get('id_l');
    // const id_user = USUARIO.id;


    $.ajax({
        url: API("api/cliente/lojas/loja_dados.php"),
        type: "POST",
        data: { 
            // id_user: id_user,
            id_loja: idLoja
         },  
        dataType: "json",

        success: function (RESPOSTA) {

            if (RESPOSTA.status !== "sucesso") {

                alert(RESPOSTA.mensagem);

                return;
            }
            const DADOS = RESPOSTA.dados;

            $("#all").empty();
        

            $("#all").html(DADOS.html || "");

            // Guarda nome/cores da loja: produtos.html e carrinho.html já abrem pintadas
            if (DADOS.loja && DADOS.loja.id) {
                try {
                    localStorage.setItem("tema_loja_" + DADOS.loja.id, JSON.stringify(DADOS.loja));
                } catch (ERRO) { }

                document.title = DADOS.loja.nome + " · WHMARK";
            }

          


            
        },

        error: function (XHR) {

            alert(
                XHR.responseJSON?.mensagem ||
                "Erro ao conectar com o servidor."
            );

        }
    });
}




function GET_USUARIO() {

    try {

        return JSON.parse(localStorage.getItem("usuario") || "null");

    } catch (ERRO) {

        return null;

    }
}

