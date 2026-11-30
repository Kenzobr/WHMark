const URL_BASE = "https://packs-angle-egg-postage.trycloudflare.com/";

function API(ROTA) {
    return URL_BASE + ROTA.replace(/^\/+/, "");
}
