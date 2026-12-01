const URL_BASE = "https://educators-leaves-workshop-insert.trycloudflare.com/";

function API(ROTA) {
    return URL_BASE + ROTA.replace(/^\/+/, "");
}
