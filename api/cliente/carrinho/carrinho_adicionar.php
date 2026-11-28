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
 * Usado por: produtos.html (botão 🛒+) e produto.html ("Adicionar ao carrinho")
 * Se o produto já está no carrinho, SOMA a quantidade (até 99).
 */

/* ===================== DADOS ===================== */

$id_user    = (int) ($_POST['id_user'] ?? 0);
$id_produto = (int) ($_POST['id_produto'] ?? 0);
$quantidade = (int) ($_POST['quantidade'] ?? 1);

if ($id_produto <= 0) {
    resposta(400, 'erro', 'Produto inválido.');
}

if ($quantidade <= 0 || $quantidade > CARRINHO_QTD_MAXIMA) {
    resposta(400, 'erro', 'Quantidade inválida.');
}

validar_usuario($conn, $id_user);

/* ===================== PRODUTO EXISTE? ===================== */

$sql_produto = "SELECT id, id_loja, nome FROM produtos WHERE id = $id_produto LIMIT 1";
$res_produto = mysqli_query($conn, $sql_produto);

if (!$res_produto) {
    error_log("Erro SQL produto: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o produto.');
}

if (mysqli_num_rows($res_produto) === 0) {
    resposta(404, 'erro', 'Produto não encontrado.');
}

$produto = mysqli_fetch_assoc($res_produto);

/* ===================== JÁ ESTÁ NO CARRINHO? ===================== */

$sql_existe = "SELECT id, quantidade
               FROM carrinho
               WHERE id_usuario = $id_user
               AND id_produto = $id_produto
               LIMIT 1";

$res_existe = mysqli_query($conn, $sql_existe);

if (!$res_existe) {
    error_log("Erro SQL carrinho: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o carrinho.');
}

$limitou = false;

if (mysqli_num_rows($res_existe) > 0) {

    $linha = mysqli_fetch_assoc($res_existe);
    $id_linha = (int) $linha['id'];

    $nova_quantidade = (int) $linha['quantidade'] + $quantidade;

    if ($nova_quantidade > CARRINHO_QTD_MAXIMA) {
        $nova_quantidade = CARRINHO_QTD_MAXIMA;
        $limitou = true;
    }

    $sql = "UPDATE carrinho
            SET quantidade = $nova_quantidade
            WHERE id = $id_linha";

} else {

    $nova_quantidade = $quantidade;

    $sql = "INSERT INTO carrinho (id_usuario, id_produto, quantidade, data_cadastro)
            VALUES ($id_user, $id_produto, $nova_quantidade, NOW())";
}

if (!mysqli_query($conn, $sql)) {
    error_log("Erro ao salvar no carrinho: " . mysqli_error($conn));
    resposta(500, 'erro', 'Não foi possível adicionar ao carrinho.');
}

$contagem = contagem_carrinho($conn, $id_user);

mysqli_close($conn);

resposta(200, 'sucesso', $limitou
    ? 'Quantidade máxima atingida (' . CARRINHO_QTD_MAXIMA . ').'
    : 'Adicionado ao carrinho.', [
    'id_produto' => $id_produto,
    'id_loja'    => (int) $produto['id_loja'],
    'quantidade' => $nova_quantidade,
    'contagem'   => $contagem
]);
