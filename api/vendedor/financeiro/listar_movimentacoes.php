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
 * Usado por: vendas_vendedor.html (aba "Movimentações")
 * Extrato da loja: totais de hoje / últimos 7 dias / mês e as últimas movimentações.
 *
 * Tabela movimentacoes:
 *   tipo 1 = entrada (gravada quando o pedido é concluído)
 *   tipo 2 = estorno (valor negativo, para o futuro)
 */

$LIMITE = 100;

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

/* ===================== TOTAIS ===================== */
$inicioHoje   = date('Y-m-d 00:00:00');
$inicioSemana = date('Y-m-d 00:00:00', strtotime('-6 days'));   // hoje + 6 dias antes
$inicioMes    = date('Y-m-01 00:00:00');

$sqlTotais = "SELECT
                  COALESCE(SUM(CASE WHEN data_cadastro >= '$inicioHoje'   THEN valor END), 0) AS hoje,
                  COALESCE(SUM(CASE WHEN data_cadastro >= '$inicioSemana' THEN valor END), 0) AS semana,
                  COALESCE(SUM(CASE WHEN data_cadastro >= '$inicioMes'    THEN valor END), 0) AS mes,
                  COALESCE(SUM(CASE WHEN data_cadastro >= '$inicioMes' AND tipo = 1 THEN 1 ELSE 0 END), 0) AS vendas_mes
              FROM movimentacoes
              WHERE id_loja = $idLoja";

$resTotais = mysqli_query($conn, $sqlTotais);

if (!$resTotais) {
    error_log("Erro SQL totais de movimentações: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar as movimentações.');
}

$totais = mysqli_fetch_assoc($resTotais);

/* ===================== LISTA ===================== */
$sqlLista = "SELECT m.id, m.id_pedido, m.tipo, m.valor, m.descricao, m.data_cadastro,
                    f.forma AS forma_pagamento
             FROM movimentacoes m
             LEFT JOIN formas_pagamentos f ON f.id = m.id_forma_pagamento
             WHERE m.id_loja = $idLoja
             ORDER BY m.data_cadastro DESC, m.id DESC
             LIMIT $LIMITE";

$resLista = mysqli_query($conn, $sqlLista);

if (!$resLista) {
    error_log("Erro SQL lista de movimentações: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar as movimentações.');
}

$movimentacoes = [];

while ($m = mysqli_fetch_assoc($resLista)) {

    $movimentacoes[] = [
        'id'              => (int) $m['id'],
        'id_pedido'       => $m['id_pedido'] !== null ? (int) $m['id_pedido'] : null,
        'tipo'            => (int) $m['tipo'],
        'valor'           => $m['valor'],
        'descricao'       => $m['descricao'] ?? '',
        'forma_pagamento' => $m['forma_pagamento'] ?? '',
        'data_doback' => $inicioHoje,
        'data'            => $m['data_cadastro']
    ];
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Movimentações carregadas.', [
    'totais' => [
        'hoje'       => $totais['hoje'],
        'semana'     => $totais['semana'],
        'mes'        => $totais['mes'],
        'vendas_mes' => (int) $totais['vendas_mes']
    ],
    'movimentacoes' => $movimentacoes
]);
