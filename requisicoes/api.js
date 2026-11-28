const URL_BASE = "https://question-scuba-ranger-hebrew.trycloudflare.com/";

function API(ROTA) {
    return URL_BASE + ROTA.replace(/^\/+/, "");
}
