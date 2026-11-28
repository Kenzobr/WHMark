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
 * Usado por: carrinho.html (com id_loja), carrinho_geral.html (sem id_loja)
 * e pelos footers (apenas_contagem = 1, só para o número no ícone 🛒).
 *
 * Preço, nome e foto vêm sempre do produto (se o vendedor mudar, já aparece).
 */

/* ===================== DADOS ===================== */

$id_user         = (int) ($_POST['id_user'] ?? 0);
$id_loja         = (int) ($_POST['id_loja'] ?? 0);   // 0 = todas as lojas
$apenas_contagem = ($_POST['apenas_contagem'] ?? '') === '1';

validar_usuario($conn, $id_user);

/* ===================== SÓ A CONTAGEM ===================== */

if ($apenas_contagem) {

    $contagem = contagem_carrinho($conn, $id_user);

    mysqli_close($conn);

    resposta(200, 'sucesso', 'Contagem carregada.', [
        'contagem' => $contagem
    ]);
}

/* ===================== ITENS ===================== */

$filtro_loja = $id_loja > 0 ? "AND p.id_loja = $id_loja" : "";

$sql_itens = "SELECT c.id_produto, c.quantidade,
                     p.id_loja, p.nome, p.valor, p.imagem,
                     cat.nome AS categoria
              FROM carrinho c
              INNER JOIN produtos p ON p.id = c.id_produto
              LEFT JOIN categorias_produtos cat ON cat.id = p.id_categoria
              WHERE c.id_usuario = $id_user
              $filtro_loja
              ORDER BY p.id_loja ASC, c.id ASC";

$res_itens = mysqli_query($conn, $sql_itens);

if (!$res_itens) {
    error_log("Erro SQL itens do carrinho: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o carrinho.');
}

$itens    = [];
$ids_loja = [];

while ($item = mysqli_fetch_assoc($res_itens)) {

    $item['id_produto'] = (int) $item['id_produto'];
    $item['id_loja']    = (int) $item['id_loja'];
    $item['quantidade'] = (int) $item['quantidade'];

    $itens[] = $item;

    $ids_loja[$item['id_loja']] = true;
}

// Mesmo com carrinho vazio, a página da loja precisa do nome/cores
if ($id_loja > 0) {
    $ids_loja[$id_loja] = true;
}

/* ===================== LOJAS DOS ITENS ===================== */

$lojas = [];

if (count($ids_loja) > 0) {

    // Todos são int (vieram do banco / do (int) lá em cima)
    $lista_ids = implode(',', array_keys($ids_loja));

    $sql_lojas = "SELECT id, nome, descricao, logo,
                         cor_header, cor_texto_header, cor_fundo, cor_texto, cor_destaque
                  FROM lojas
                  WHERE id IN ($lista_ids)
                  ORDER BY nome ASC";

    $res_lojas = mysqli_query($conn, $sql_lojas);

    if (!$res_lojas) {
        error_log("Erro SQL lojas do carrinho: " . mysqli_error($conn));
        resposta(500, 'erro', 'Erro ao consultar as lojas.');
    }

    while ($loja = mysqli_fetch_assoc($res_lojas)) {

        $loja['id'] = (int) $loja['id'];

        $lojas[] = $loja;
    }
}

if ($id_loja > 0 && count($lojas) === 0) {
    resposta(404, 'erro', 'Loja não encontrada.');
}

$contagem = contagem_carrinho($conn, $id_user);

mysqli_close($conn);

resposta(200, 'sucesso', 'Carrinho carregado.', [
    'itens'    => $itens,
    'lojas'    => $lojas,
    'contagem' => $contagem
]);
