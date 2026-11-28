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
 * Usado por: produtos_vendedor.html (modal "Horário de atendimento")
 * Só para loja da categoria "servicos".
 *
 * Recebe "horarios" em JSON, só com os dias em que a loja atende:
 * [{"dia":1,"abre":"08:00","fecha":"18:00","pausa_inicio":"12:00","pausa_fim":"13:00"}, ...]
 * dia: 0 = domingo ... 6 = sábado. Pausa é opcional (as duas vazias).
 *
 * Substitui a semana inteira (apaga e grava de novo, numa transação).
 */

$NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/* ===================== DADOS ===================== */
$idVendedor   = (int) ($_POST['id_vendedor'] ?? 0);
$horariosJson = (string) ($_POST['horarios'] ?? '');

if ($idVendedor <= 0) {
    resposta(400, 'erro', 'Vendedor inválido.');
}

$horarios = json_decode($horariosJson, true);

if (!is_array($horarios)) {
    resposta(400, 'erro', 'Horários inválidos.');
}

if (count($horarios) === 0) {
    resposta(400, 'erro', 'Marque pelo menos um dia de atendimento.');
}

if (count($horarios) > 7) {
    resposta(400, 'erro', 'Horários inválidos.');
}

/* ===================== VALIDA CADA DIA ===================== */

// Aceita só "HH:MM" (00:00 a 23:59)
function hora_valida($valor)
{
    return is_string($valor) && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $valor) === 1;
}

$dias = [];   // [dia => linha validada]

foreach ($horarios as $h) {

    if (!is_array($h)) {
        resposta(400, 'erro', 'Horários inválidos.');
    }

    $dia = filter_var($h['dia'] ?? null, FILTER_VALIDATE_INT);

    if ($dia === false || $dia < 0 || $dia > 6) {
        resposta(400, 'erro', 'Dia da semana inválido.');
    }

    if (isset($dias[$dia])) {
        resposta(400, 'erro', 'Dia repetido: ' . $NOMES_DIAS[$dia] . '.');
    }

    $nomeDia     = $NOMES_DIAS[$dia];
    $abre        = $h['abre']  ?? '';
    $fecha       = $h['fecha'] ?? '';
    $pausaInicio = $h['pausa_inicio'] ?? '';
    $pausaFim    = $h['pausa_fim'] ?? '';

    $pausaInicio = $pausaInicio === null ? '' : $pausaInicio;
    $pausaFim    = $pausaFim === null ? '' : $pausaFim;

    if (!hora_valida($abre) || !hora_valida($fecha)) {
        resposta(400, 'erro', "$nomeDia: informe o horário de início e de fim.");
    }

    // "HH:MM" dá para comparar como texto
    if ($abre >= $fecha) {
        resposta(400, 'erro', "$nomeDia: o horário de início tem que ser antes do fim.");
    }

    $temPausa = $pausaInicio !== '' || $pausaFim !== '';

    if ($temPausa) {

        if (!hora_valida($pausaInicio) || !hora_valida($pausaFim)) {
            resposta(400, 'erro', "$nomeDia: preencha o início e o fim da pausa (ou tire a pausa).");
        }

        if (!($abre < $pausaInicio && $pausaInicio < $pausaFim && $pausaFim < $fecha)) {
            resposta(400, 'erro', "$nomeDia: a pausa tem que ficar dentro do horário de atendimento.");
        }
    }

    $dias[$dia] = [
        'abre'         => $abre,
        'fecha'        => $fecha,
        'pausa_inicio' => $temPausa ? $pausaInicio : null,
        'pausa_fim'    => $temPausa ? $pausaFim : null
    ];
}

ksort($dias);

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

if ($loja['categoria'] !== 'servicos') {
    resposta(400, 'erro', 'Horário de atendimento é só para lojas de serviços.');
}

/* ===================== GRAVA (TRANSAÇÃO) ===================== */
mysqli_begin_transaction($conn);

if (!mysqli_query($conn, "DELETE FROM lojas_horarios WHERE id_loja = $idLoja")) {

    error_log('Erro ao limpar horários: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível salvar os horários.');
}

foreach ($dias as $dia => $h) {

    // Todos já validados no formato HH:MM
    $pausaInicioSql = $h['pausa_inicio'] === null ? 'NULL' : "'" . $h['pausa_inicio'] . ":00'";
    $pausaFimSql    = $h['pausa_fim'] === null ? 'NULL' : "'" . $h['pausa_fim'] . ":00'";

    $sql = "INSERT INTO lojas_horarios
                (id_loja, dia_semana, abre, fecha, pausa_inicio, pausa_fim)
            VALUES
                ($idLoja, $dia, '{$h['abre']}:00', '{$h['fecha']}:00', $pausaInicioSql, $pausaFimSql)";

    if (!mysqli_query($conn, $sql)) {

        error_log('Erro ao salvar horário: ' . mysqli_error($conn));

        mysqli_rollback($conn);

        resposta(500, 'erro', 'Não foi possível salvar os horários.');
    }
}

if (!mysqli_commit($conn)) {

    error_log('Erro no commit dos horários: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível salvar os horários.');
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Horário de atendimento salvo!', [
    'dias' => count($dias)
]);
