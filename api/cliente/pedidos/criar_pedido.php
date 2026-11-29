<?php

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../../comum/conexao.php';
require_once __DIR__ . '/../carrinho/carrinho_funcoes.php';
require_once __DIR__ . '/../../comum/status_pedido.php';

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
 * Os itens vêm da tabela CARRINHO do usuário (só os produtos dessa loja).
 * Nome e preço vêm do BANCO, nunca do navegador.
 * Depois de criar o pedido, esses itens saem do carrinho (mesma transação).
 */

/* CONFIRA: mesma tabela do formas_pagamento.php */
$TABELA_FORMAS = 'formas_pagamentos';

// Pedido novo começa como "aguardando" (1)
$statusInicial = PEDIDO_AGUARDANDO;

/* ===================== RECEBER CAMPOS ===================== */

$id_user    = (int) ($_POST['id_user'] ?? 0);
$id_loja    = (int) ($_POST['id_loja'] ?? 0);
$id_forma   = (int) ($_POST['id_forma_de_pagamento'] ?? 0);
$observacao = trim($_POST['observacao'] ?? '');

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

/* ===================== ITENS DO CARRINHO (PREÇO DO BANCO) ===================== */

$sql_itens = "SELECT c.id_produto, c.quantidade, p.nome, p.valor
              FROM carrinho c
              INNER JOIN produtos p ON p.id = c.id_produto
              WHERE c.id_usuario = $id_user
              AND p.id_loja = $id_loja
              ORDER BY c.id ASC";

$res_itens = mysqli_query($conn, $sql_itens);

if (!$res_itens) {
    error_log("Erro SQL itens do carrinho: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o carrinho.');
}

$quantidades = [];   // [id_produto => quantidade]
$produtos    = [];   // [id_produto => ['nome' => ..., 'valor' => ...]]

while ($item = mysqli_fetch_assoc($res_itens)) {

    $id_produto = (int) $item['id_produto'];
    $quantidade = (int) $item['quantidade'];

    if ($quantidade <= 0) {
        continue;
    }

    $quantidades[$id_produto] = min($quantidade, CARRINHO_QTD_MAXIMA);
    $produtos[$id_produto]    = $item;
}

if (count($quantidades) === 0) {
    resposta(400, 'erro', 'Seu carrinho desta loja está vazio.');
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

/* ===================== GRAVA (TRANSAÇÃO) ===================== */

mysqli_begin_transaction($conn);

$sql_pedido = "
    INSERT INTO pedidos SET
        id_usuario = '$id_user',
        id_loja = '$id_loja',
        total = $total_sql,
        id_forma_pagamento = $id_forma,
        observacao = $observacao_sql,
        status = $statusInicial
";
// $observacao_sql já vem com aspas ('texto') ou é NULL: não pode ter aspas em volta


// $sql_pedido = "
//     INSERT INTO pedidos
//         (id_usuario, id_loja, total, id_forma_pagamento, observacao, status)
//     VALUES
//         ($id_user, $id_loja, '$total_sql', $id_forma, $observacao_sql, '$status_sql')
// ";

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

/* ===================== TIRA DO CARRINHO ===================== */

// Só os produtos que entraram no pedido (todos int)
$lista_ids = implode(',', array_keys($quantidades));

$sql_limpar = "DELETE FROM carrinho
               WHERE id_usuario = $id_user
               AND id_produto IN ($lista_ids)";

if (!mysqli_query($conn, $sql_limpar)) {

    error_log('Erro ao limpar carrinho do pedido: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível concluir o pedido.');
}

if (!mysqli_commit($conn)) {

    error_log('Erro no commit do pedido: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível concluir o pedido.');
}

$contagem = contagem_carrinho($conn, $id_user);

mysqli_close($conn);

resposta(201, 'sucesso', 'Pedido enviado com sucesso!', [
    'id_pedido' => $id_pedido,
    'total'     => $total_sql,
    'contagem'  => $contagem
]);
