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
 * Usado por: vendas_vendedor.html (Aceitar / Recusar / Concluir / Cancelar)
 *
 * Caminhos permitidos (pedido de PRODUTO):
 *   pendente -> aceito     (Aceitar)
 *   pendente -> cancelado  (Recusar)
 *   aceito   -> concluido  (Marcar como concluído)
 *   aceito   -> cancelado  (Cancelar)
 * Concluído e cancelado não mudam mais.
 */

$TRANSICOES = [
    'pendente' => ['aceito', 'cancelado'],
    'aceito'   => ['concluido', 'cancelado']
];

// Como cada status aparece para o vendedor
$NOMES = [
    'pendente'  => 'novo',
    'aceito'    => 'em preparo',
    'concluido' => 'concluído',
    'cancelado' => 'cancelado'
];

$MENSAGENS = [
    'aceito'    => 'Pedido aceito!',
    'concluido' => 'Pedido concluído!',
    'cancelado' => 'Pedido cancelado.'
];

/* ===================== DADOS ===================== */
$idVendedor = (int) ($_POST['id_vendedor'] ?? 0);
$idPedido   = (int) ($_POST['id_pedido']   ?? 0);
$novoStatus = trim($_POST['status'] ?? '');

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
$sqlPedido = "SELECT id, status
              FROM pedidos
              WHERE id = $idPedido
              AND id_loja = $idLoja
              LIMIT 1";

$resPedido = mysqli_query($conn, $sqlPedido);

if (!$resPedido) {
    resposta(500, 'erro', 'Erro ao consultar o pedido.');
}

if (mysqli_num_rows($resPedido) === 0) {
    resposta(404, 'erro', 'Pedido não encontrado.');
}

$pedido      = mysqli_fetch_assoc($resPedido);
$statusAtual = $pedido['status'];

/* ===================== PODE MUDAR? ===================== */
if (!in_array($novoStatus, $TRANSICOES[$statusAtual] ?? [], true)) {

    $nomeAtual = $NOMES[$statusAtual] ?? $statusAtual;

    // Concluído / cancelado: não muda mais
    if (!isset($TRANSICOES[$statusAtual])) {
        resposta(409, 'erro', "Este pedido já está $nomeAtual e não pode mais ser alterado.");
    }

    resposta(409, 'erro', "Este pedido está $nomeAtual e não pode ir para " . ($NOMES[$novoStatus] ?? $novoStatus) . ". Atualize a lista.");
}

/* ===================== UPDATE ===================== */
$novoSql  = limpar($conn, $novoStatus);
$atualSql = limpar($conn, $statusAtual);

// "AND status = atual": se mudou entre a consulta e agora, não sobrescreve
$sql = "UPDATE pedidos
        SET status = '$novoSql'
        WHERE id = $idPedido
        AND id_loja = $idLoja
        AND status = '$atualSql'";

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
