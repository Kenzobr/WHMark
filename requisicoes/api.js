const URL_BASE = "https://reviewing-jack-stocks-trek.trycloudflare.com/";

function API(ROTA) {
    return URL_BASE + ROTA.replace(/^\/+/, "");
}
