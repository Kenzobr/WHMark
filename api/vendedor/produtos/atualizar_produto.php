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
 * Usado por: produtos_vendedor.html (modal em modo "Editar")
 * Mesmas regras do criar_produto.php, mas a imagem é OPCIONAL:
 * se vier uma nova, a antiga é apagada depois que o banco confirmar
 * (mesma ideia da logo no atualizar_loja.php).
 */

/* ===================== DADOS DO FORM ===================== */
$idVendedor   = (int) ($_POST['id_vendedor']  ?? 0);
$idProduto    = (int) ($_POST['id_produto']   ?? 0);
$idCategoria  = (int) ($_POST['id_categoria'] ?? 0);
$nomeBruto    = trim($_POST['nome']           ?? '');
$valorBruto   = str_replace(',', '.', trim($_POST['valor'] ?? ''));
$descBruta    = trim($_POST['descricao']      ?? '');
$especBruta   = trim($_POST['especificacao']  ?? '');
$duracaoBruta = trim($_POST['duracao']        ?? '');   // minutos, só serviço

/* ===================== VALIDAÇÕES ===================== */
if ($idVendedor <= 0) {
    resposta(400, 'erro', 'Vendedor inválido.');
}

if ($idProduto <= 0) {
    resposta(400, 'erro', 'Produto inválido.');
}

if ($idCategoria <= 0) {
    resposta(400, 'erro', 'Selecione uma categoria.');
}

if ($nomeBruto === '' || $descBruta === '') {
    resposta(400, 'erro', 'Preencha nome e descrição.');
}

if (mb_strlen($nomeBruto) > 100) {
    resposta(400, 'erro', 'O nome deve ter no máximo 100 caracteres.');
}

if (mb_strlen($descBruta) > 500) {
    resposta(400, 'erro', 'A descrição deve ter no máximo 500 caracteres.');
}

if (mb_strlen($especBruta) > 1000) {
    resposta(400, 'erro', 'A especificação deve ter no máximo 1000 caracteres.');
}

if (!preg_match('/^\d{1,8}(\.\d{1,2})?$/', $valorBruto) || (float) $valorBruto <= 0) {
    resposta(400, 'erro', 'Informe um valor válido.');
}

$valorNumero = number_format((float) $valorBruto, 2, '.', '');

$enviouImagem = isset($_FILES['imagem'])
    && $_FILES['imagem']['error'] !== UPLOAD_ERR_NO_FILE;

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

/* ===================== DURAÇÃO (SÓ LOJA DE SERVIÇOS) ===================== */
// Em minutos. Loja de produtos grava NULL.
$duracaoSql = 'NULL';

if ($loja['categoria'] === 'servicos') {

    $duracao = filter_var($duracaoBruta, FILTER_VALIDATE_INT);

    if ($duracao === false || $duracao < 5 || $duracao > 720) {
        resposta(400, 'erro', 'Informe a duração do serviço (de 5 minutos a 12 horas).');
    }

    $duracaoSql = (string) $duracao;
}

/* ===================== PRODUTO É DESSA LOJA? ===================== */
$sqlProduto = "SELECT id, imagem
               FROM produtos
               WHERE id = $idProduto
               AND id_loja = $idLoja
               LIMIT 1";

$resProduto = mysqli_query($conn, $sqlProduto);

if (!$resProduto) {
    resposta(500, 'erro', 'Erro ao consultar o produto.');
}

if (mysqli_num_rows($resProduto) === 0) {
    resposta(404, 'erro', 'Produto não encontrado.');
}

$produto      = mysqli_fetch_assoc($resProduto);
$imagemAntiga = (string) ($produto['imagem'] ?? '');

/* ===================== CATEGORIA EXISTE? ===================== */
$sqlCategoria = "SELECT id FROM categorias_produtos WHERE id = $idCategoria LIMIT 1";
$resCategoria = mysqli_query($conn, $sqlCategoria);

if (!$resCategoria) {
    resposta(500, 'erro', 'Erro ao consultar a categoria.');
}

if (mysqli_num_rows($resCategoria) === 0) {
    resposta(400, 'erro', 'Categoria inválida.');
}

/* ===================== UPLOAD DA IMAGEM NOVA (OPCIONAL) ===================== */
$pasta         = PASTA_UPLOADS . 'produtos/';
$imagemNova    = null;   // caminho salvo no banco
$arquivoNovo   = null;   // caminho no disco (para apagar se o banco falhar)

if ($enviouImagem) {

    if ($_FILES['imagem']['error'] !== UPLOAD_ERR_OK) {
        resposta(400, 'erro', 'Erro ao enviar a imagem.');
    }

    if ($_FILES['imagem']['size'] > 2 * 1024 * 1024) {
        resposta(400, 'erro', 'A imagem deve ter no máximo 2 MB.');
    }

    $info = getimagesize($_FILES['imagem']['tmp_name']);

    $tiposPermitidos = [
        IMAGETYPE_JPEG => 'jpg',
        IMAGETYPE_PNG  => 'png',
        IMAGETYPE_WEBP => 'webp'
    ];

    if (!$info || !isset($tiposPermitidos[$info[2]])) {
        resposta(400, 'erro', 'A imagem deve ser JPG, PNG ou WEBP.');
    }

    if (!is_dir($pasta)) {
        mkdir($pasta, 0755, true);
    }

    $nomeArquivo = 'produto_' . $idLoja . '_' . uniqid() . '.' . $tiposPermitidos[$info[2]];

    $arquivoNovo = $pasta . $nomeArquivo;

    if (!move_uploaded_file($_FILES['imagem']['tmp_name'], $arquivoNovo)) {
        resposta(500, 'erro', 'Não foi possível salvar a imagem.');
    }

    $imagemNova = 'uploads/produtos/' . $nomeArquivo;
}

/* ===================== LIMPANDO DADOS ===================== */
$nome          = limpar($conn, $nomeBruto);
$descricao     = limpar($conn, $descBruta);
$especificacao = limpar($conn, $especBruta);

$setImagem = '';

if ($imagemNova !== null) {
    $setImagem = ", imagem = '" . limpar($conn, $imagemNova) . "'";
}

/* ===================== UPDATE ===================== */
$sql = "UPDATE produtos SET
            id_categoria  = $idCategoria,
            nome          = '$nome',
            valor         = '$valorNumero',
            descricao     = '$descricao',
            especificacao = '$especificacao',
            duracao       = $duracaoSql
            $setImagem
        WHERE id = $idProduto
        AND id_loja = $idLoja";

if (!mysqli_query($conn, $sql)) {

    error_log('Erro ao atualizar produto: ' . mysqli_error($conn));

    // O banco falhou: não deixa a imagem nova órfã na pasta
    if ($arquivoNovo !== null && is_file($arquivoNovo)) {
        @unlink($arquivoNovo);
    }

    resposta(500, 'erro', 'Não foi possível salvar o produto.');
}

/* ===================== APAGA A IMAGEM ANTIGA ===================== */
/* Só se trocou de imagem, e só dentro de uploads/produtos */
$prefixoPermitido = 'uploads/produtos/';

if (
    $imagemNova !== null &&
    $imagemAntiga !== '' &&
    $imagemAntiga !== $imagemNova &&
    strpos($imagemAntiga, $prefixoPermitido) === 0
) {
    $nomeAntigo = substr($imagemAntiga, strlen($prefixoPermitido));

    // Evita caminhos com diretórios ou traversal
    if ($nomeAntigo !== '' && basename($nomeAntigo) === $nomeAntigo) {

        $arquivoAntigo = $pasta . $nomeAntigo;

        if (is_file($arquivoAntigo) && !@unlink($arquivoAntigo)) {
            error_log('Não foi possível apagar a imagem antiga do produto: ' . $arquivoAntigo);
        }
    }
}

mysqli_close($conn);

resposta(200, 'sucesso', 'Produto atualizado com sucesso!', [
    'id'     => $idProduto,
    'nome'   => $nomeBruto,
    'imagem' => $imagemNova ?? $imagemAntiga
]);
