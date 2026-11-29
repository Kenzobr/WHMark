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
 * Usado por: pedidos_usuario.html ("Meus pedidos" do cliente)
 * Lista todos os pedidos do cliente: primeiro os em aberto (pedido atual),
 * depois o histórico. Os em aberto trazem o CÓDIGO DE ENTREGA, que é o que
 * o cliente fala para o vendedor concluir (4 últimos números do celular).
 */

$LIMITE = 50;

/* ===================== DADOS ===================== */
$idUsuario = (int) ($_POST['id_user'] ?? 0);

if ($idUsuario <= 0) {
    resposta(400, 'erro', 'Usuário inválido.');
}

/* ===================== USUÁRIO + CÓDIGO ===================== */
$sqlUsuario = "SELECT id, telefone FROM usuarios WHERE id = $idUsuario LIMIT 1";
$resUsuario = mysqli_query($conn, $sqlUsuario);

if (!$resUsuario) {
    error_log("Erro SQL usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o usuário.');
}

if (mysqli_num_rows($resUsuario) === 0) {
    resposta(404, 'erro', 'Usuário não encontrado.');
}

$usuario  = mysqli_fetch_assoc($resUsuario);
$telefone = preg_replace('/\D/', '', (string) $usuario['telefone']);
$codigo   = strlen($telefone) >= 4 ? substr($telefone, -4) : '';

/* ===================== PEDIDOS ===================== */
$sqlPedidos = "SELECT p.id, p.id_loja, p.total, p.status, p.observacao, p.data_cadastro,
                      l.nome AS loja, l.logo, l.cor_header, l.cor_texto_header, l.cor_destaque,
                      f.forma AS forma_pagamento
               FROM pedidos p
               LEFT JOIN lojas l ON l.id = p.id_loja
               LEFT JOIN formas_pagamentos f ON f.id = p.id_forma_pagamento
               WHERE p.id_usuario = $idUsuario
               ORDER BY
                   -- em aberto primeiro, depois o histórico; os dois do mais recente pro mais antigo
                   CASE WHEN p.status IN (" . PEDIDOS_EM_ABERTO_SQL . ") THEN 0 ELSE 1 END ASC,
                   p.id DESC
               LIMIT $LIMITE";

$resPedidos = mysqli_query($conn, $sqlPedidos);

if (!$resPedidos) {
    error_log("Erro SQL pedidos do usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os pedidos.');
}

$pedidos = [];   // [id => pedido]

while ($p = mysqli_fetch_assoc($resPedidos)) {

    $id       = (int) $p['id'];
    $status   = (int) $p['status'];
    $emAberto = $status === PEDIDO_AGUARDANDO || $status === PEDIDO_EM_ANDAMENTO;

    $pedidos[$id] = [
        'id'              => $id,
        'id_loja'         => (int) $p['id_loja'],
        'total'           => $p['total'],
        'status'          => $status,
        'observacao'      => $p['observacao'] ?? '',
        'data'            => $p['data_cadastro'],
        'forma_pagamento' => $p['forma_pagamento'] ?? '',
        // Código só nos pedidos em aberto
        'codigo'          => $emAberto ? $codigo : '',
        'loja'            => [
            'nome'             => $p['loja'] ?? 'Loja removida',
            'logo'             => $p['logo'] ?? '',
            'cor_header'       => $p['cor_header'] ?? '',
            'cor_texto_header' => $p['cor_texto_header'] ?? '',
            'cor_destaque'     => $p['cor_destaque'] ?? ''
        ],
        'itens'           => []
    ];
}

/* ===================== ITENS ===================== */
if (count($pedidos) > 0) {

    // Todos são int (vieram do banco)
    $listaIds = implode(',', array_keys($pedidos));

    $sqlItens = "SELECT id_pedido, nome, valor_unitario, quantidade
                 FROM pedidos_itens
                 WHERE id_pedido IN ($listaIds)
                 ORDER BY id ASC";

    $resItens = mysqli_query($conn, $sqlItens);

    if (!$resItens) {
        error_log("Erro SQL itens dos pedidos: " . mysqli_error($conn));
        resposta(500, 'erro', 'Erro ao consultar os itens dos pedidos.');
    }

    while ($item = mysqli_fetch_assoc($resItens)) {

        $pedidos[(int) $item['id_pedido']]['itens'][] = [
            'nome'           => $item['nome'],
            'valor_unitario' => $item['valor_unitario'],
            'quantidade'     => (int) $item['quantidade']
        ];
    }
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Pedidos carregados.', [
    'pedidos' => array_values($pedidos)
]);
