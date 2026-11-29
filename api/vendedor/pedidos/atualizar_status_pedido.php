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



// Para onde cada status pode ir (1 aguardando, 2 em andamento, 3 concluído, 4 cancelado)
$TRANSICOES = [
    PEDIDO_AGUARDANDO   => [PEDIDO_EM_ANDAMENTO, PEDIDO_CANCELADO],
    PEDIDO_EM_ANDAMENTO => [PEDIDO_CONCLUIDO, PEDIDO_CANCELADO]
];

$NOMES = NOMES_STATUS_PEDIDO;

$MENSAGENS = [
    PEDIDO_EM_ANDAMENTO => 'Pedido em andamento!',
    PEDIDO_CONCLUIDO    => 'Pedido concluído!',
    PEDIDO_CANCELADO    => 'Pedido cancelado.'
];

/* ===================== DADOS ===================== */
$idVendedor = (int) ($_POST['id_vendedor'] ?? 0);
$idPedido   = (int) ($_POST['id_pedido']   ?? 0);
$novoStatus = (int) ($_POST['status'] ?? 0);
$codigo     = preg_replace('/\D/', '', (string) ($_POST['codigo'] ?? ''));   // só para concluir

if ($idVendedor <= 0) {
    resposta(400, 'erro', 'Vendedor inválido.');
}

if ($idPedido <= 0) {
    resposta(400, 'erro', 'Pedido inválido.');
}

if (!isset($MENSAGENS[$novoStatus])) {
    resposta(400, 'erro', 'Status inválido.');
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

/* ===================== PEDIDO É DESSA LOJA? ===================== */
$sqlPedido = "SELECT p.id, p.status, u.telefone
              FROM pedidos p
              LEFT JOIN usuarios u ON u.id = p.id_usuario
              WHERE p.id = $idPedido
              AND p.id_loja = $idLoja
              LIMIT 1";

$resPedido = mysqli_query($conn, $sqlPedido);

if (!$resPedido) {
    resposta(500, 'erro', 'Erro ao consultar o pedido.');
}

if (mysqli_num_rows($resPedido) === 0) {
    resposta(404, 'erro', 'Pedido não encontrado.');
}

$pedido      = mysqli_fetch_assoc($resPedido);
$statusAtual = (int) $pedido['status'];

/* ===================== PODE MUDAR? ===================== */
if (!in_array($novoStatus, $TRANSICOES[$statusAtual] ?? [], true)) {

    $nomeAtual = $NOMES[$statusAtual] ?? $statusAtual;

    // Concluído / cancelado: não muda mais
    if (!isset($TRANSICOES[$statusAtual])) {
        resposta(409, 'erro', "Este pedido já está $nomeAtual e não pode mais ser alterado.");
    }

    resposta(409, 'erro', "Este pedido está $nomeAtual e não pode ir para " . ($NOMES[$novoStatus] ?? $novoStatus) . ". Atualize a lista.");
}

/* ===================== CÓDIGO DO CLIENTE (CONCLUIR) ===================== */
if ($novoStatus === PEDIDO_CONCLUIDO) {

    if (strlen($codigo) !== 4) {
        resposta(400, 'erro', 'Digite os 4 números do código do cliente.');
    }

    $telefoneCliente = preg_replace('/\D/', '', (string) ($pedido['telefone'] ?? ''));

    // Cliente que excluiu a conta não tem mais telefone: não tem como conferir
    if (strlen($telefoneCliente) >= 4) {

        $codigoCerto = substr($telefoneCliente, -4);

        if (!hash_equals($codigoCerto, $codigo)) {
            resposta(400, 'erro', 'Código incorreto. Peça ao cliente o código que aparece em "Meus pedidos".');
        }
    }
}

/* ===================== UPDATE ===================== */
// Os dois são int; "AND status = atual": se mudou entre a consulta e agora, não sobrescreve
$sql = "UPDATE pedidos
        SET status = $novoStatus
        WHERE id = $idPedido
        AND id_loja = $idLoja
        AND status = $statusAtual";

if (!mysqli_query($conn, $sql)) {
    error_log("Erro ao atualizar status do pedido: " . mysqli_error($conn));
    resposta(500, 'erro', 'Não foi possível atualizar o pedido.');
}

if (mysqli_affected_rows($conn) === 0) {
    resposta(409, 'erro', 'O pedido foi alterado ao mesmo tempo. Atualize a lista.');
}

mysqli_close($conn);

resposta(200, 'sucesso', $MENSAGENS[$novoStatus], [
    'id'     => $idPedido,
    'status' => $novoStatus
]);
