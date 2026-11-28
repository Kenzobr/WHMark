<?php

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../../comum/conexao.php';
require_once __DIR__ . '/carrinho_funcoes.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    resposta(405, 'erro', 'Método não permitido.');
}

/*
 * Usado por: carrinho.html ("Esvaziar carrinho")
 * Com id_loja: tira só os itens daquela loja. Sem id_loja: esvazia tudo.
 */

/* ===================== DADOS ===================== */

$id_user = (int) ($_POST['id_user'] ?? 0);
$id_loja = (int) ($_POST['id_loja'] ?? 0);

validar_usuario($conn, $id_user);

/* ===================== APAGA ===================== */

if ($id_loja > 0) {

    $sql = "DELETE FROM carrinho
            WHERE id_usuario = $id_user
            AND id_produto IN (SELECT id FROM produtos WHERE id_loja = $id_loja)";

} else {

    $sql = "DELETE FROM carrinho WHERE id_usuario = $id_user";
}

if (!mysqli_query($conn, $sql)) {
    error_log("Erro ao limpar carrinho: " . mysqli_error($conn));
    resposta(500, 'erro', 'Não foi possível esvaziar o carrinho.');
}

$contagem = contagem_carrinho($conn, $id_user);

mysqli_close($conn);

resposta(200, 'sucesso', 'Carrinho esvaziado.', [
    'contagem' => $contagem
]);
