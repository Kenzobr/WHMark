/* =========================================================
   TELA DE CARREGAMENTO (LOADING) - todas as páginas
   Incluir no <head> de cada página:
       <script src="js/carregando.js"></script>

   Cobre a página assim que ela abre e só sai quando:
     1) todas as requisições (jQuery $.ajax e fetch) terminaram, e
     2) as imagens que estão na tela (logos, fotos) terminaram de carregar.
   Assim não aparece card sem imagem ou pela metade por causa da internet.

   - Só aparece na ABERTURA da página. As atualizações automáticas
     (Vendas, Meus pedidos a cada 30s) não mostram o loading de novo.
   - Segurança: se a internet travar, sai sozinho depois de 12 segundos.
   - Pode ser usado na mão:  CARREGANDO.mostrar("Enviando...")  /  CARREGANDO.esconder()

   Não depende de jQuery (roda antes dele carregar).
========================================================= */

(function () {

    const TEMPO_MAXIMO = 12000;   // ms: sai de qualquer jeito depois disso
    const ESPERA_IMAGENS = 8000;  // ms: no máximo isso esperando imagens
    const FOLGA = 150;            // ms sem requisição nova para considerar "terminou"

    let pendentes = 0;            // requisições em andamento
    let abertura = true;          // ainda na abertura da página?
    let paginaCarregou = false;   // evento "load" já aconteceu?
    let timerFolga = null;

    /* ===================== ESTILO ===================== */
    // Usa as cores da loja quando existirem (--loja-fundo / --loja-destaque)
    const ESTILO = document.createElement("style");

    ESTILO.textContent = `
        .carregando-tela {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 14px;
            background-color: var(--loja-fundo, #f5f5f5);
            color: var(--loja-texto, #111);
            /* fica fora do <body>: não herda a fonte, então define aqui */
            font-family: "Poppins", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
            transition: opacity 0.25s ease;
        }
        .carregando-tela.saindo {
            opacity: 0;
            pointer-events: none;
        }
        .carregando-girando {
            width: 44px;
            height: 44px;
            border: 4px solid rgba(128, 128, 128, 0.25);
            border-top-color: var(--loja-destaque, #111);
            border-radius: 50%;
            animation: carregando-girar 0.8s linear infinite;
        }
        .carregando-texto {
            font-size: 14px;
            font-weight: 600;
            opacity: 0.7;
        }
        @keyframes carregando-girar {
            to { transform: rotate(360deg); }
        }
    `;

    document.head.appendChild(ESTILO);

    /* ===================== ELEMENTO ===================== */
    let tela = null;

    function criarTela(texto) {

        const div = document.createElement("div");

        div.className = "carregando-tela";
        div.setAttribute("role", "status");
        div.setAttribute("aria-live", "polite");

        div.innerHTML =
            '<div class="carregando-girando"></div>' +
            '<div class="carregando-texto"></div>';

        div.querySelector(".carregando-texto").textContent = texto || "Carregando...";

        // <html> já existe no <head>; o <body> ainda não
        document.documentElement.appendChild(div);

        return div;
    }

    function mostrar(texto) {

        if (tela) {
            tela.querySelector(".carregando-texto").textContent = texto || "Carregando...";
            tela.classList.remove("saindo");
            return;
        }

        tela = criarTela(texto);
    }

    function esconder() {

        if (!tela) {
            return;
        }

        const saindo = tela;

        tela = null;
        saindo.classList.add("saindo");

        setTimeout(function () {
            saindo.remove();
        }, 260);
    }

    /* ===================== CONTA AS REQUISIÇÕES ===================== */

    function comecou() {
        pendentes++;
        clearTimeout(timerFolga);
    }

    function terminou() {

        pendentes = Math.max(0, pendentes - 1);

        if (pendentes === 0) {
            agendarVerificacao();
        }
    }

    // jQuery $.ajax usa XMLHttpRequest por baixo
    const enviarOriginal = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.send = function () {

        if (abertura) {

            comecou();

            this.addEventListener("loadend", terminou, { once: true });
        }

        return enviarOriginal.apply(this, arguments);
    };

    // fetch (footer.js, footer_vendedor.js)
    if (window.fetch) {

        const fetchOriginal = window.fetch;

        window.fetch = function () {

            if (!abertura) {
                return fetchOriginal.apply(this, arguments);
            }

            comecou();

            return fetchOriginal.apply(this, arguments).then(
                function (resposta) { terminou(); return resposta; },
                function (erro) { terminou(); throw erro; }
            );
        };
    }

    /* ===================== TERMINOU? ===================== */

    // Espera as imagens que estão visíveis na página
    function esperarImagens() {

        const imagens = Array.prototype.filter.call(
            document.images,
            function (img) {
                return img.getAttribute("src") && !img.complete;
            }
        );

        if (!imagens.length) {
            return Promise.resolve();
        }

        const todas = Promise.all(imagens.map(function (img) {

            return new Promise(function (ok) {

                // erro também conta: imagem quebrada não pode travar o loading
                img.addEventListener("load", ok, { once: true });
                img.addEventListener("error", ok, { once: true });
            });
        }));

        const limite = new Promise(function (ok) {
            setTimeout(ok, ESPERA_IMAGENS);
        });

        return Promise.race([todas, limite]);
    }

    function agendarVerificacao() {

        clearTimeout(timerFolga);

        // Uma requisição costuma disparar outra logo em seguida (ex.: loja -> produtos)
        timerFolga = setTimeout(verificar, FOLGA);
    }

    function verificar() {

        if (!abertura || !paginaCarregou || pendentes > 0) {
            return;
        }

        esperarImagens().then(function () {

            // Chegou requisição nova enquanto esperava imagem: espera de novo
            if (pendentes > 0) {
                return;
            }

            finalizar();
        });
    }

    function finalizar() {

        if (!abertura) {
            return;
        }

        abertura = false;

        esconder();
    }

    window.addEventListener("load", function () {

        paginaCarregou = true;

        agendarVerificacao();
    });

    // Segurança: nunca prende a pessoa no loading
    setTimeout(finalizar, TEMPO_MAXIMO);

    // Voltou para a página pelo "voltar" do navegador (cache): não mostra loading
    window.addEventListener("pageshow", function (evento) {

        if (evento.persisted) {
            finalizar();
        }
    });

    /* ===================== COMEÇA ===================== */
    mostrar();

    // Para usar na mão em outras telas: CARREGANDO.mostrar("Enviando pedido...")
    window.CARREGANDO = {
        mostrar: mostrar,
        esconder: esconder
    };

})();
