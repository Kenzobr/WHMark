<?php

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

/* O conexao.php precisa ter a função criptografar() */
require_once __DIR__ . '/../../comum/conexao.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    resposta(405, 'erro', 'Método não permitido.');
}

/*
 * Usado por: perfil_usuario.html ("Salvar perfil")
 * Altera telefone e documento. A senha só muda se "nova_senha" vier preenchida
 * (aí a senha atual é obrigatória).
 */

/* ===================== DADOS DO FORM ===================== */
$idUsuario      = (int) ($_POST['id_user'] ?? 0);
$telefoneBruto  = trim($_POST['telefone']    ?? '');
$documentoBruto = trim($_POST['documento']   ?? '');
$senhaAtual     = $_POST['senha_atual']      ?? '';
$novaSenha      = $_POST['nova_senha']       ?? '';
$confirmacao    = $_POST['confirmacao']      ?? '';

/* ===================== VALIDAÇÕES ===================== */
if ($idUsuario <= 0) {
    resposta(400, 'erro', 'Usuário inválido.');
}

$telefoneNumeros  = preg_replace('/\D/', '', $telefoneBruto);
$documentoNumeros = preg_replace('/\D/', '', $documentoBruto);

if (strlen($telefoneNumeros) < 10 || strlen($telefoneNumeros) > 11) {
    resposta(400, 'erro', 'Telefone inválido.');
}

// Documento é opcional para o usuário; se vier, tem que ser CPF ou CNPJ
if ($documentoNumeros !== '' && strlen($documentoNumeros) !== 11 && strlen($documentoNumeros) !== 14) {
    resposta(400, 'erro', 'Informe um CPF ou CNPJ válido.');
}

$trocarSenha = $novaSenha !== '' || $confirmacao !== '';

if ($trocarSenha) {

    if ($senhaAtual === '') {
        resposta(400, 'erro', 'Informe a senha atual para trocar a senha.');
    }

    if (strlen($novaSenha) < 6) {
        resposta(400, 'erro', 'A nova senha deve ter pelo menos 6 caracteres.');
    }

    if ($novaSenha !== $confirmacao) {
        resposta(400, 'erro', 'As senhas não conferem.');
    }
}

/* ===================== USUÁRIO EXISTE? ===================== */
$sqlUsuario = "SELECT id, nome, email, senha FROM usuarios WHERE id = $idUsuario LIMIT 1";
$resUsuario = mysqli_query($conn, $sqlUsuario);

if (!$resUsuario) {
    error_log("Erro SQL usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o usuário.');
}

if (mysqli_num_rows($resUsuario) === 0) {
    resposta(404, 'erro', 'Usuário não encontrado.');
}

$usuario = mysqli_fetch_assoc($resUsuario);

/* ===================== CONFERE A SENHA ATUAL ===================== */
if ($trocarSenha && !password_verify($senhaAtual, $usuario['senha'])) {
    resposta(401, 'erro', 'A senha atual está incorreta.');
}

/* ===================== CRIPTOGRAFIA + LIMPEZA ===================== */
$telefone = limpar($conn, $telefoneNumeros);

$documentoSql = $documentoNumeros === ''
    ? "NULL"
    : "'" . limpar($conn, criptografar($documentoNumeros)) . "'";

$setSenha = '';

if ($trocarSenha) {
    $senhaHash = limpar($conn, password_hash($novaSenha, PASSWORD_DEFAULT));
    $setSenha  = ", senha = '$senhaHash'";
}

/* ===================== UPDATE ===================== */
$sql = "UPDATE usuarios
        SET telefone  = '$telefone',
            documento = $documentoSql
            $setSenha
        WHERE id = $idUsuario";

if (!mysqli_query($conn, $sql)) {
    error_log("Erro ao atualizar usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Não foi possível atualizar os dados.');
}

mysqli_close($conn);

/* Sem documento na resposta: o front não precisa guardá-lo no localStorage */
resposta(200, 'sucesso', $trocarSenha
    ? 'Perfil e senha atualizados com sucesso!'
    : 'Perfil atualizado com sucesso!', [
    'id'       => $idUsuario,
    'tipo'     => 'usuario',
    'nome'     => $usuario['nome'],
    'email'    => $usuario['email'],
    'telefone' => $telefoneNumeros
]);
