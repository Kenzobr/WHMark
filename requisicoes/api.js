const URL_BASE = "https://john-fonts-cemetery-mysterious.trycloudflare.com/";

function API(ROTA) {
    return URL_BASE + ROTA.replace(/^\/+/, "");
}
