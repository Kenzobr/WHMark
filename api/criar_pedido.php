<?php

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

require_once("conexao.php");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    resposta(405, 'erro', 'Método não permitido.');
}

/*
 * Usado por: carrinho.html (1 loja) e carrinho_geral.html (1 chamada por loja)
 *
 * Recebe só id_produto + quantidade. Nome e preço vêm do BANCO,
 * nunca do navegador (senão dá para alterar o preço pelo F12).
 */

/* CONFIRA: mesma tabela do formas_pagamento.php */
$TABELA_FORMAS = 'formas_pagamento';

$QTD_MAXIMA       = 99;   // por produto
$MAX_ITENS        = 100;  // produtos diferentes por pedido
$STATUS_INICIAL   = 'pendente';

/* ===================== RECEBER CAMPOS ===================== */

$id_user    = (int) ($_POST['id_user'] ?? 0);
$id_loja    = (int) ($_POST['id_loja'] ?? 0);
$id_forma   = (int) ($_POST['id_forma_de_pagamento'] ?? 0);
$observacao = trim($_POST['observacao'] ?? '');
$itens_json = (string) ($_POST['itens'] ?? '');

/* ===================== VALIDAÇÕES BÁSICAS ===================== */

if ($id_user <= 0) {
    resposta(400, 'erro', 'User inválido.');
}

if ($id_loja <= 0) {
    resposta(400, 'erro', 'Loja inválida.');
}

if ($id_forma <= 0) {
    resposta(400, 'erro', 'Escolha a forma de pagamento.');
}

if (mb_strlen($observacao) > 500) {
    resposta(400, 'erro', 'A observação deve ter no máximo 500 caracteres.');
}

/* ===================== ITENS (JSON) ===================== */

$itens = json_decode($itens_json, true);

if (!is_array($itens) || count($itens) === 0) {
    resposta(400, 'erro', 'O carrinho está vazio.');
}

/*
 * Junta itens repetidos: [{5,1},{5,2}] vira {5 => 3}
 * $quantidades[id_produto] = quantidade
 */
$quantidades = [];

foreach ($itens as $item) {

    if (!is_array($item)) {
        resposta(400, 'erro', 'Itens do carrinho inválidos.');
    }

    $id_produto = (int) ($item['id_produto'] ?? 0);
    $quantidade = (int) ($item['quantidade'] ?? 0);

    if ($id_produto <= 0 || $quantidade <= 0) {
        resposta(400, 'erro', 'Itens do carrinho inválidos.');
    }

    $quantidades[$id_produto] = ($quantidades[$id_produto] ?? 0) + $quantidade;

    if ($quantidades[$id_produto] > $QTD_MAXIMA) {
        resposta(400, 'erro', "Quantidade máxima por produto: $QTD_MAXIMA.");
    }
}

if (count($quantidades) > $MAX_ITENS) {
    resposta(400, 'erro', 'Itens demais no pedido.');
}

/* ===================== USUÁRIO EXISTE? ===================== */

$sql_user = "SELECT id FROM usuarios WHERE id = $id_user LIMIT 1";
$res_user = mysqli_query($conn, $sql_user);

if (!$res_user) {
    error_log("Erro SQL usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o usuário.');
}

if (mysqli_num_rows($res_user) === 0) {
    resposta(404, 'erro', 'Usuário não encontrado.');
}

/* ===================== LOJA EXISTE? ===================== */

$sql_loja = "SELECT id, nome FROM lojas WHERE id = $id_loja LIMIT 1";
$res_loja = mysqli_query($conn, $sql_loja);

if (!$res_loja) {
    error_log("Erro SQL loja: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar a loja.');
}

if (mysqli_num_rows($res_loja) === 0) {
    resposta(404, 'erro', 'Loja não encontrada.');
}

/* ===================== FORMA DE PAGAMENTO EXISTE? ===================== */

$sql_forma = "SELECT id FROM $TABELA_FORMAS WHERE id = $id_forma LIMIT 1";
$res_forma = mysqli_query($conn, $sql_forma);

if (!$res_forma) {
    error_log("Erro SQL forma de pagamento: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar a forma de pagamento.');
}

if (mysqli_num_rows($res_forma) === 0) {
    resposta(400, 'erro', 'Forma de pagamento inválida.');
}

/* ===================== PRODUTOS (PREÇO DO BANCO) ===================== */

// Todos são int (passaram pelo (int) lá em cima), então é seguro no IN
$lista_ids = implode(',', array_keys($quantidades));

$sql_produtos = "SELECT id, nome, valor
                 FROM produtos
                 WHERE id_loja = $id_loja
                 AND id IN ($lista_ids)";

$res_produtos = mysqli_query($conn, $sql_produtos);

if (!$res_produtos) {
    error_log("Erro SQL produtos do pedido: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os produtos.');
}

$produtos = [];

while ($produto = mysqli_fetch_assoc($res_produtos)) {
    $produtos[(int) $produto['id']] = $produto;
}

// Algum id não existe ou é de outra loja
if (count($produtos) !== count($quantidades)) {
    resposta(400, 'erro', 'Algum produto do carrinho não está mais disponível nesta loja. Atualize o carrinho.');
}

/* ===================== CALCULA O TOTAL ===================== */

// Em centavos (inteiro) para não ter erro de arredondamento com float
$total_centavos = 0;

foreach ($quantidades as $id_produto => $quantidade) {

    $valor_centavos = (int) round(((float) $produtos[$id_produto]['valor']) * 100);

    $total_centavos += $valor_centavos * $quantidade;
}

$total_sql = number_format($total_centavos / 100, 2, '.', '');

/* ===================== ESCAPAR VALORES SQL ===================== */

$observacao_sql = $observacao === ''
    ? 'NULL'
    : "'" . limpar($conn, $observacao) . "'";

$status_sql = limpar($conn, $STATUS_INICIAL);

/* ===================== GRAVA (TRANSAÇÃO) ===================== */

mysqli_begin_transaction($conn);

$sql_pedido = "
    INSERT INTO pedidos
        (id_usuario, id_loja, total, id_forma_de_pagamento, observacao, status, data_cadastro)
    VALUES
        ($id_user, $id_loja, '$total_sql', $id_forma, $observacao_sql, '$status_sql', NOW())
";

if (!mysqli_query($conn, $sql_pedido)) {

    error_log('Erro ao criar pedido: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível salvar o pedido.');
}

$id_pedido = (int) mysqli_insert_id($conn);

foreach ($quantidades as $id_produto => $quantidade) {

    $nome_sql  = limpar($conn, $produtos[$id_produto]['nome']);
    $valor_sql = number_format((float) $produtos[$id_produto]['valor'], 2, '.', '');

    $sql_item = "
        INSERT INTO pedidos_itens
            (id_pedido, id_produto, nome, valor_unitario, quantidade)
        VALUES
            ($id_pedido, $id_produto, '$nome_sql', '$valor_sql', $quantidade)
    ";

    if (!mysqli_query($conn, $sql_item)) {

        error_log('Erro ao salvar item do pedido: ' . mysqli_error($conn));

        // Desfaz o pedido inteiro: não fica pedido sem item
        mysqli_rollback($conn);

        resposta(500, 'erro', 'Não foi possível salvar os itens do pedido.');
    }
}

if (!mysqli_commit($conn)) {

    error_log('Erro no commit do pedido: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível concluir o pedido.');
}

mysqli_close($conn);

resposta(201, 'sucesso', 'Pedido enviado com sucesso!', [
    'id_pedido' => $id_pedido,
    'total'     => $total_sql
]);
