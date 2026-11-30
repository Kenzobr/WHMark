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
 * Retorna a quantidade de produtos da loja do vendedor que estão
 * no carrinho de algum cliente (tabela carrinho JOIN produtos).
 */

/* ===================== DADOS ===================== */
$idVendedor = (int) ($_POST['id_vendedor'] ?? 0);

if ($idVendedor <= 0) {
    resposta(400, 'erro', 'Vendedor inválido.');
}

/* ===================== LOJA DO VENDEDOR ===================== */
$sqlLoja = "SELECT id FROM lojas WHERE id_vendedor = $idVendedor LIMIT 1";
$resLoja = mysqli_query($conn, $sqlLoja);

if (!$resLoja) {
    resposta(500, 'erro', 'Erro ao consultar a loja.');
}

if (mysqli_num_rows($resLoja) === 0) {
    resposta(404, 'erro', 'Você ainda não tem uma loja.');
}

$loja   = mysqli_fetch_assoc($resLoja);
$idLoja = (int) $loja['id'];

/* ===================== PRODUTOS NO CARRINHO ===================== */
$sql = "SELECT COALESCE(SUM(c.quantidade), 0) AS total_unidades,
               COUNT(DISTINCT c.id_produto)   AS produtos_distintos,
               COUNT(DISTINCT c.id_usuario)   AS clientes
        FROM carrinho c
        INNER JOIN produtos p ON p.id = c.id_produto
        WHERE p.id_loja = $idLoja";

$res = mysqli_query($conn, $sql);

if (!$res) {
    error_log('Erro SQL produtos no carrinho: ' . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os carrinhos.');
}

$dados = mysqli_fetch_assoc($res);

mysqli_close($conn);

resposta(200, 'sucesso', 'Produtos no carrinho carregados.', [
    'total_unidades'     => (int) ($dados['total_unidades'] ?? 0),
    'produtos_distintos' => (int) ($dados['produtos_distintos'] ?? 0),
    'clientes'           => (int) ($dados['clientes'] ?? 0)
]);
