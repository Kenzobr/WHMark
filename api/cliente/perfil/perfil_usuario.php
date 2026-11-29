<?php

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

/* O conexao.php precisa ter as funções criptografar() e descriptografar() */
require_once __DIR__ . '/../../comum/conexao.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    resposta(405, 'erro', 'Método não permitido.');
}

/*
 * Usado por: perfil_usuario.html
 * Retorna os dados do usuário (documento descriptografado) e os últimos pedidos.
 */

/* ===================== DADOS ===================== */
$idUsuario = (int) ($_POST['id_user'] ?? 0);

if ($idUsuario <= 0) {
    resposta(400, 'erro', 'Usuário inválido.');
}

/* Documento: aceita o antigo (só números) e o criptografado */
function ler_documento($valor)
{
    if ($valor === null || $valor === '') {
        return '';
    }

    if (preg_match('/^(\d{11}|\d{14})$/', $valor)) {
        return $valor;
    }

    try {
        return descriptografar($valor);
    } catch (Throwable $e) {
        error_log('Erro ao descriptografar documento do usuário: ' . $e->getMessage());
        return '';
    }
}

/* ===================== BUSCA O USUÁRIO ===================== */
$sql = "SELECT id, nome, email, telefone, documento
        FROM usuarios
        WHERE id = $idUsuario
        LIMIT 1";

$res = mysqli_query($conn, $sql);

if (!$res) {
    error_log("Erro SQL usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o usuário.');
}

if (mysqli_num_rows($res) === 0) {
    resposta(404, 'erro', 'Usuário não encontrado.');
}

$u = mysqli_fetch_assoc($res);

/* ===================== ÚLTIMOS PEDIDOS ===================== */
$sqlPedidos = "SELECT p.id, p.total, p.status, p.data_cadastro,
                      l.nome AS loja,
                      f.forma AS forma_pagamento,
                      (SELECT SUM(i.quantidade) FROM pedidos_itens i WHERE i.id_pedido = p.id) AS itens
               FROM pedidos p
               LEFT JOIN lojas l ON l.id = p.id_loja
               LEFT JOIN formas_pagamentos f ON f.id = p.id_forma_pagamento
               WHERE p.id_usuario = $idUsuario
               ORDER BY p.id DESC
               LIMIT 10";

$resPedidos = mysqli_query($conn, $sqlPedidos);

$pedidos = [];

if ($resPedidos) {

    while ($p = mysqli_fetch_assoc($resPedidos)) {

        $pedidos[] = [
            'id'              => (int) $p['id'],
            'loja'            => $p['loja'] ?? 'Loja removida',
            'total'           => $p['total'],
            'status'          => (int) $p['status'],   // 1 aguardando, 2 em andamento, 3 concluído, 4 cancelado
            'forma_pagamento' => $p['forma_pagamento'] ?? '',
            'itens'           => (int) $p['itens'],
            'data'            => $p['data_cadastro']
        ];
    }

} else {

    // Não trava o perfil se a consulta de pedidos falhar
    error_log("Erro SQL pedidos do usuário: " . mysqli_error($conn));
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Dados carregados.', [
    'id'        => (int) $u['id'],
    'nome'      => $u['nome'],
    'email'     => $u['email'],
    'telefone'  => $u['telefone'],
    'documento' => ler_documento($u['documento']),
    'pedidos'   => $pedidos
]);
