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
 * Usado por: produtos_vendedor.html (botão "Excluir produto")
 * Apaga o produto (só se for da loja do vendedor), tira ele dos carrinhos
 * e apaga a imagem da pasta uploads/produtos.
 * Os pedidos já feitos continuam (pedidos_itens guarda nome e valor).
 */

/* ===================== DADOS ===================== */
$idVendedor = (int) ($_POST['id_vendedor'] ?? 0);
$idProduto  = (int) ($_POST['id_produto']  ?? 0);

if ($idVendedor <= 0) {
    resposta(400, 'erro', 'Vendedor inválido.');
}

if ($idProduto <= 0) {
    resposta(400, 'erro', 'Produto inválido.');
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

/* ===================== PRODUTO É DESSA LOJA? ===================== */
$sqlProduto = "SELECT id, nome, imagem
               FROM produtos
               WHERE id = $idProduto
               AND id_loja = $idLoja
               LIMIT 1";

$resProduto = mysqli_query($conn, $sqlProduto);

if (!$resProduto) {
    resposta(500, 'erro', 'Erro ao consultar o produto.');
}

// Não existe ou é de outra loja: mesma resposta (não revela produtos dos outros)
if (mysqli_num_rows($resProduto) === 0) {
    resposta(404, 'erro', 'Produto não encontrado.');
}

$produto = mysqli_fetch_assoc($resProduto);
$imagem  = (string) ($produto['imagem'] ?? '');

/* ===================== APAGA (TRANSAÇÃO) ===================== */
mysqli_begin_transaction($conn);

// Tira dos carrinhos dos clientes
if (!mysqli_query($conn, "DELETE FROM carrinho WHERE id_produto = $idProduto")) {

    error_log('Erro ao tirar produto dos carrinhos: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível excluir o produto.');
}

if (!mysqli_query($conn, "DELETE FROM produtos WHERE id = $idProduto AND id_loja = $idLoja LIMIT 1")) {

    $erroNumero = mysqli_errno($conn);

    error_log('Erro ao excluir produto: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    // 1451 = alguma tabela tem chave estrangeira apontando para o produto
    if ($erroNumero === 1451) {
        resposta(409, 'erro', 'Não foi possível excluir: este produto está ligado a outros registros.');
    }

    resposta(500, 'erro', 'Não foi possível excluir o produto.');
}

if (!mysqli_commit($conn)) {

    error_log('Erro no commit ao excluir produto: ' . mysqli_error($conn));

    mysqli_rollback($conn);

    resposta(500, 'erro', 'Não foi possível excluir o produto.');
}

/* ===================== APAGA A IMAGEM ===================== */
/*
 * Só depois do commit: se o banco falhar, a imagem continua.
 * E só apaga arquivo dentro de uploads/produtos (mesma proteção do atualizar_loja.php).
 */
$imagemApagada = false;
$prefixoPermitido = 'uploads/produtos/';

if ($imagem !== '' && strpos($imagem, $prefixoPermitido) === 0) {

    $nomeArquivo = substr($imagem, strlen($prefixoPermitido));

    // Evita caminhos com diretórios ou traversal
    if ($nomeArquivo !== '' && basename($nomeArquivo) === $nomeArquivo) {

        $arquivo = PASTA_UPLOADS . 'produtos/' . $nomeArquivo;

        if (is_file($arquivo)) {

            $imagemApagada = @unlink($arquivo);

            if (!$imagemApagada) {
                error_log('Não foi possível apagar a imagem do produto: ' . $arquivo);
            }
        }
    }
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Produto excluído.', [
    'id'             => $idProduto,
    'imagem_apagada' => $imagemApagada
]);
