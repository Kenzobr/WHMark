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
 * Usado por: produtos_vendedor.html (loja de SERVIÇOS)
 * Retorna o horário de atendimento da loja (só os dias em que ela atende).
 *
 * Tabela lojas_horarios: uma linha por dia que a loja atende
 *   dia_semana: 0 = domingo ... 6 = sábado
 *   abre / fecha: horário do dia
 *   pausa_inicio / pausa_fim: intervalo opcional (ex.: almoço)
 */

/* ===================== DADOS ===================== */
$idVendedor = (int) ($_POST['id_vendedor'] ?? 0);

if ($idVendedor <= 0) {
    resposta(400, 'erro', 'Vendedor inválido.');
}

/* ===================== LOJA DO VENDEDOR ===================== */
$sqlLoja = "SELECT id, categoria FROM lojas WHERE id_vendedor = $idVendedor LIMIT 1";
$resLoja = mysqli_query($conn, $sqlLoja);

if (!$resLoja) {
    resposta(500, 'erro', 'Erro ao consultar a loja.');
}

if (mysqli_num_rows($resLoja) === 0) {
    resposta(404, 'erro', 'Você ainda não tem uma loja.');
}

$loja   = mysqli_fetch_assoc($resLoja);
$idLoja = (int) $loja['id'];

/* ===================== HORÁRIOS ===================== */
$sql = "SELECT dia_semana, abre, fecha, pausa_inicio, pausa_fim
        FROM lojas_horarios
        WHERE id_loja = $idLoja
        ORDER BY dia_semana ASC";

$res = mysqli_query($conn, $sql);

if (!$res) {
    error_log("Erro SQL horários da loja: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os horários.');
}

// "08:00:00" -> "08:00"
function hora_curta($valor)
{
    return $valor === null || $valor === '' ? null : substr($valor, 0, 5);
}

$horarios = [];

while ($h = mysqli_fetch_assoc($res)) {

    $horarios[] = [
        'dia'          => (int) $h['dia_semana'],
        'abre'         => hora_curta($h['abre']),
        'fecha'        => hora_curta($h['fecha']),
        'pausa_inicio' => hora_curta($h['pausa_inicio']),
        'pausa_fim'    => hora_curta($h['pausa_fim'])
    ];
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Horários carregados.', [
    'categoria' => $loja['categoria'],
    'horarios'  => $horarios
]);
