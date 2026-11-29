const URL_BASE = "https://tariff-category-subdivision-sir.trycloudflare.com/";

function API(ROTA) {
    return URL_BASE + ROTA.replace(/^\/+/, "");
}
