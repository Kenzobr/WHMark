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
 * Usado por: perfil_usuario.html ("Excluir conta")
 * Pede a senha. Apaga o carrinho e a conta, numa transação.
 * Os PEDIDOS ficam (são o histórico da loja que vendeu).
 */

/* ===================== DADOS ===================== */
$idUsuario = (int) ($_POST['id_user'] ?? 0);
$senha     = $_POST['senha'] ?? '';

if ($idUsuario <= 0) {
    resposta(400, 'erro', 'Usuário inválido.');
}

if ($senha === '') {
    resposta(400, 'erro', 'Informe sua senha para excluir a conta.');
}

/* ===================== CONFERE A SENHA ===================== */
$sql = "SELECT senha FROM usuarios WHERE id = $idUsuario LIMIT 1";
$res = mysqli_query($conn, $sql);

if (!$res) {
    error_log("Erro SQL usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o usuário.');
}

if (mysqli_num_rows($res) === 0) {
    resposta(404, 'erro', 'Usuário não encontrado.');
}

$usuario = mysqli_fetch_assoc($res);

if (!password_verify($senha, $usuario['senha'])) {
    resposta(401, 'erro', 'Senha incorreta.');
}

/* ===================== APAGA (TRANSAÇÃO) ===================== */
mysqli_begin_transaction($conn);

if (!mysqli_query($conn, "DELETE FROM carrinho WHERE id_usuario = $idUsuario")) {

    error_log('Erro ao apagar carrinho do usuário: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível excluir a conta.');
}

if (!mysqli_query($conn, "DELETE FROM usuarios WHERE id = $idUsuario LIMIT 1")) {

    $erroNumero = mysqli_errno($conn);

    error_log('Erro ao apagar usuário: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    // 1451 = alguma tabela tem chave estrangeira apontando para o usuário
    if ($erroNumero === 1451) {
        resposta(409, 'erro', 'Não foi possível excluir: existem registros ligados a esta conta.');
    }

    resposta(500, 'erro', 'Não foi possível excluir a conta.');
}

if (!mysqli_commit($conn)) {

    error_log('Erro no commit ao excluir usuário: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível excluir a conta.');
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Conta excluída. Sentiremos sua falta!');
