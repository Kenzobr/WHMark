<?php

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../../comum/conexao.php';
require_once __DIR__ . '/../../comum/status_pedido.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    resposta(405, 'erro', 'Método não permitido.');
}

/*
 * Usado por: vendas_vendedor.html (lista) e footer do vendedor (apenas_contagem=1,
 * para o número de pedidos novos no ícone "Vendas").
 *
 * Por enquanto os pedidos são de PRODUTOS.
 * Status em número (tabela pedido_status), ver comum/status_pedido.php:
 *   1 aguardando, 2 em andamento, 3 concluído, 4 cancelado
 */

$STATUS_VALIDOS = [PEDIDO_AGUARDANDO, PEDIDO_EM_ANDAMENTO, PEDIDO_CONCLUIDO, PEDIDO_CANCELADO];
$LIMITE         = 100;

/* ===================== DADOS ===================== */
$idVendedor     = (int) ($_POST['id_vendedor'] ?? 0);
$status         = (int) ($_POST['status'] ?? 0);           // 0 = todos
$apenasContagem = ($_POST['apenas_contagem'] ?? '') === '1';

if ($idVendedor <= 0) {
    resposta(400, 'erro', 'Vendedor inválido.');
}

if ($status !== 0 && !in_array($status, $STATUS_VALIDOS, true)) {
    resposta(400, 'erro', 'Filtro de status inválido.');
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

/* ===================== RESUMO ===================== */
// Quantos pedidos em cada status (o front usa estes nomes)
$resumo = [
    'aguardando'   => 0,
    'em_andamento' => 0,
    'concluido'    => 0,
    'cancelado'    => 0
];

$CHAVES_RESUMO = [
    PEDIDO_AGUARDANDO   => 'aguardando',
    PEDIDO_EM_ANDAMENTO => 'em_andamento',
    PEDIDO_CONCLUIDO    => 'concluido',
    PEDIDO_CANCELADO    => 'cancelado'
];

$sqlResumo = "SELECT status, COUNT(*) AS qtd
              FROM pedidos
              WHERE id_loja = $idLoja
              GROUP BY status";

$resResumo = mysqli_query($conn, $sqlResumo);

if (!$resResumo) {
    error_log("Erro SQL resumo pedidos: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os pedidos.');
}

while ($linha = mysqli_fetch_assoc($resResumo)) {

    $chave = $CHAVES_RESUMO[(int) $linha['status']] ?? null;

    if ($chave !== null) {
        $resumo[$chave] = (int) $linha['qtd'];
    }
}

if ($apenasContagem) {

    mysqli_close($conn);

    resposta(200, 'sucesso', 'Contagem carregada.', [
        'resumo' => $resumo
    ]);
}

// Vendido no mês: o que entrou em movimentacoes desde o dia 1 deste mês
// (a entrada é gravada quando o pedido é concluído)
$inicioMes = date('Y-m-01 00:00:00');

$sqlMes = "SELECT COALESCE(SUM(CASE WHEN tipo = 1 THEN 1 ELSE 0 END), 0) AS qtd,
                  COALESCE(SUM(valor), 0) AS total
           FROM movimentacoes
           WHERE id_loja = $idLoja
           AND data_cadastro >= '$inicioMes'";

$resMes = mysqli_query($conn, $sqlMes);

if (!$resMes) {
    error_log("Erro SQL vendas do mês: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os pedidos.');
}

$mes = mysqli_fetch_assoc($resMes);

/* ===================== PEDIDOS ===================== */
$filtroStatus = $status !== 0 ? "AND p.status = $status" : '';

$sqlPedidos = "SELECT p.id, p.total, p.status, p.observacao, p.data_cadastro,
                      u.nome AS cliente,
                      f.forma AS forma_pagamento
               FROM pedidos p
               LEFT JOIN usuarios u ON u.id = p.id_usuario
               LEFT JOIN formas_pagamentos f ON f.id = p.id_forma_pagamento
               WHERE p.id_loja = $idLoja
               $filtroStatus
               ORDER BY
                   -- 1º os em aberto (fila: do mais antigo pro mais recente)
                   CASE WHEN p.status IN (" . PEDIDOS_EM_ABERTO_SQL . ") THEN 0 ELSE 1 END ASC,
                   -- depois os finalizados (do mais recente pro mais antigo)
                   CASE WHEN p.status IN (" . PEDIDOS_EM_ABERTO_SQL . ") THEN p.id ELSE -p.id END ASC
               LIMIT $LIMITE";

$resPedidos = mysqli_query($conn, $sqlPedidos);

if (!$resPedidos) {
    error_log("Erro SQL pedidos da loja: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os pedidos.');
}

$pedidos = [];   // [id => pedido]

while ($p = mysqli_fetch_assoc($resPedidos)) {

    $id = (int) $p['id'];

    $pedidos[$id] = [
        'id'              => $id,
        'total'           => $p['total'],
        'status'          => (int) $p['status'],
        'observacao'      => $p['observacao'] ?? '',
        'data'            => $p['data_cadastro'],
        'forma_pagamento' => $p['forma_pagamento'] ?? '',
        // Sem telefone de propósito: os 4 últimos números são o código
        // que o cliente informa para o pedido ser concluído
        'cliente'         => [
            'nome' => $p['cliente'] ?? 'Cliente removido'
        ],
        'itens'           => []
    ];
}

/* ===================== ITENS DOS PEDIDOS ===================== */
if (count($pedidos) > 0) {

    // Todos são int (vieram do banco)
    $listaIds = implode(',', array_keys($pedidos));

    $sqlItens = "SELECT id_pedido, id_produto, nome, valor_unitario, quantidade
                 FROM pedidos_itens
                 WHERE id_pedido IN ($listaIds)
                 ORDER BY id ASC";

    $resItens = mysqli_query($conn, $sqlItens);

    if (!$resItens) {
        error_log("Erro SQL itens dos pedidos: " . mysqli_error($conn));
        resposta(500, 'erro', 'Erro ao consultar os itens dos pedidos.');
    }

    while ($item = mysqli_fetch_assoc($resItens)) {

        $idPedido = (int) $item['id_pedido'];

        $pedidos[$idPedido]['itens'][] = [
            'id_produto'     => (int) $item['id_produto'],
            'nome'           => $item['nome'],
            'valor_unitario' => $item['valor_unitario'],
            'quantidade'     => (int) $item['quantidade']
        ];
    }
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Pedidos carregados.', [
    'resumo'  => $resumo,
    'mes'     => [
        'quantidade' => (int) $mes['qtd'],
        'total'      => $mes['total']
    ],
    'pedidos' => array_values($pedidos)
]);
