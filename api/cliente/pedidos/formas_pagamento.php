<?php

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../../comum/conexao.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    resposta(405, 'erro', 'Método não permitido.');
}

/*
 * Usado por: carrinho.html e carrinho_geral.html (select "Forma de pagamento")
 *
 * CONFIRA: nome da tabela e das colunas das formas de pagamento.
 * Se for diferente, troque só aqui e no criar_pedido.php.
 */
$TABELA_FORMAS = 'formas_pagamentos';

/* ===================== BUSCA AS FORMAS ===================== */

$sql = "SELECT id, forma FROM formas_pagamentos ORDER BY forma ASC";

$res = mysqli_query($conn, $sql);

if (!$res) {
    error_log("Erro SQL formas de pagamento: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar as formas de pagamento.');
}

$formas = [];

while ($linha = mysqli_fetch_assoc($res)) {

    $formas[] = [
        'id'   => (int) $linha['id'],
        'nome' => $linha['forma']
    ];
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Formas de pagamento carregadas.', $formas);
