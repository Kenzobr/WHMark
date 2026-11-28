const URL_BASE = "https://texture-balanced-ordering-termination.trycloudflare.com/";

function API(ROTA) {
    return URL_BASE + ROTA.replace(/^\/+/, "");
}
