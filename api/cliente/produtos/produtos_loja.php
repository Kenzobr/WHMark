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


/* ===================== DADOS ===================== */

$id_user = (int) ($_POST['id_user'] ?? 0);
$id_loja = (int) ($_POST['id_loja'] ?? 0);

if ($id_user <= 0) {
    resposta(400, 'erro', 'User inválido.');
}

if ($id_loja <= 0) {
    resposta(400, 'erro', 'Loja inválida.');
}

/* ===================== USUÁRIO EXISTE? ===================== */

$sql_user = "SELECT id FROM usuarios WHERE id = $id_user LIMIT 1";

$res_user = mysqli_query($conn, $sql_user);

if (!$res_user) {
    error_log("Erro SQL usuário: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar o usuário.');
}

if (mysqli_num_rows($res_user) === 0) {
    resposta(404, 'erro', 'Usuário não encontrado.');
}

/* ===================== BUSCA A LOJA ===================== */

$sql_loja = "SELECT id, nome, especialidade, categoria, descricao, logo,
                    cor_header, cor_texto_header, cor_fundo, cor_texto, cor_destaque
             FROM lojas
             WHERE id = $id_loja
             LIMIT 1";

$res_loja = mysqli_query($conn, $sql_loja);

if (!$res_loja) {
    error_log("Erro SQL loja: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar a loja.');
}

if (mysqli_num_rows($res_loja) === 0) {
    resposta(404, 'erro', 'Loja não encontrada.');
}

$loja = mysqli_fetch_assoc($res_loja);
$loja['id'] = (int) $loja['id'];

/* ===================== PRODUTOS ===================== */

$sql_produtos = "SELECT p.id, p.id_categoria, p.nome, p.valor, p.descricao,
                        p.especificacao, p.imagem, p.duracao, c.nome AS categoria
                 FROM produtos p
                 LEFT JOIN categorias_produtos c ON c.id = p.id_categoria
                 WHERE p.id_loja = $id_loja and p.ativo = 1
                 ORDER BY p.id DESC";

$res_produtos = mysqli_query($conn, $sql_produtos);

if (!$res_produtos) {
    error_log("Erro SQL produtos: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar os produtos.');
}

$produtos = [];

while ($produto = mysqli_fetch_assoc($res_produtos)) {

    $produto['id']           = (int) $produto['id'];
    $produto['id_categoria'] = $produto['id_categoria'] !== null ? (int) $produto['id_categoria'] : null;

    $produtos[] = $produto;
}

mysqli_close($conn);

/*
 * logo e imagem vão relativos (uploads/...), o JS junta com o URL_BASE do api.js.
 * Assim, se o link do túnel mudar, só o api.js precisa ser trocado.
 */
resposta(200, 'sucesso', 'Produtos carregados.', [
    'loja'     => $loja,
    'produtos' => $produtos
]);
