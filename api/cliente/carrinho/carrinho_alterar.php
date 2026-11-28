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
 * Usado por: carrinho.html e carrinho_geral.html (− / + / digitar / ×)
 * Troca a quantidade de um item. quantidade = 0 REMOVE o item.
 */

/* ===================== DADOS ===================== */

$id_user    = (int) ($_POST['id_user'] ?? 0);
$id_produto = (int) ($_POST['id_produto'] ?? 0);
$quantidade = (int) ($_POST['quantidade'] ?? -1);

if ($id_produto <= 0) {
    resposta(400, 'erro', 'Produto inválido.');
}

if ($quantidade < 0) {
    resposta(400, 'erro', 'Quantidade inválida.');
}

if ($quantidade > CARRINHO_QTD_MAXIMA) {
    $quantidade = CARRINHO_QTD_MAXIMA;
}

validar_usuario($conn, $id_user);

/* ===================== ATUALIZA / REMOVE ===================== */

if ($quantidade === 0) {

    $sql = "DELETE FROM carrinho
            WHERE id_usuario = $id_user
            AND id_produto = $id_produto";

    $mensagem = 'Item removido do carrinho.';

} else {

    $sql = "UPDATE carrinho
            SET quantidade = $quantidade
            WHERE id_usuario = $id_user
            AND id_produto = $id_produto";

    $mensagem = 'Quantidade atualizada.';
}

if (!mysqli_query($conn, $sql)) {
    error_log("Erro ao alterar carrinho: " . mysqli_error($conn));
    resposta(500, 'erro', 'Não foi possível atualizar o carrinho.');
}

$contagem = contagem_carrinho($conn, $id_user);

mysqli_close($conn);

resposta(200, 'sucesso', $mensagem, [
    'id_produto' => $id_produto,
    'quantidade' => $quantidade,
    'contagem'   => $contagem
]);
