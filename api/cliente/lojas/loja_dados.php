<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}


require_once __DIR__ . '/../../comum/conexao.php';

/* ===================== FUNÇÕES DO HTML ===================== */

// Escapa texto para colocar no HTML (nome com ' ou < não quebra a página)
function e($valor)
{
    return htmlspecialchars((string) $valor, ENT_QUOTES, 'UTF-8');
}

// Só aceita cor no formato #rrggbb; senão usa a padrão
function cor($valor, $padrao)
{
    return preg_match('/^#[0-9a-fA-F]{6}$/', (string) $valor) ? $valor : $padrao;
}

// $id_user = (int) ($_POST['id_user'] ?? 0);
$id_loja = (int) ($_POST['id_loja'] ?? 0);


// if ($id_user <= 0) {
//     resposta(400, 'erro', 'User inválido.');
// }

if ($id_loja <= 0) {
    resposta(400, 'erro', 'Loja inválida.');
}

// $sql_user = "SELECT id, nome FROM usuarios WHERE id = $id_user LIMIT 1";

// $res_user = mysqli_query($conn, $sql_user);

// if (!$res_user) {
//     error_log("Erro SQL usuário: " . mysqli_error($conn));
//     resposta(500, 'erro', 'Erro ao consultar o usuário.');
// }

// if (mysqli_num_rows($res_user) === 0) {
//     resposta(404, 'erro', 'Usuário não encontrado.');
// }

// $res_usuario = mysqli_fetch_assoc($res_user);
// $nome_user = $res_usuario['nome'];

// try {
//     $id_loja_des = descriptografar($id_loja);
// } catch (InvalidArgumentException $e) {
//     resposta(400, 'erro', 'ID da loja inválido ou malformado.');
// } catch (RuntimeException $e) {
//     resposta(400, 'erro', 'Não foi possível validar o ID da loja.');
// }

$sql_lojas = "SELECT * FROM lojas WHERE id = $id_loja LIMIT 1";

$query_lojas = mysqli_query($conn, $sql_lojas);

if (!$query_lojas) {
    error_log("Erro SQL lojas: " . mysqli_error($conn));
    resposta(500, 'erro', 'Erro ao consultar as lojas.');
}

if (mysqli_num_rows($query_lojas) === 0) {
    resposta(404, 'erro', 'Loja não encontrada.');
}

$html_lojas = "";
$dados_loja = null;

$html_header = "";

$link = $acs['link'];


while ($loja = mysqli_fetch_assoc($query_lojas)) {

    $html_produtos = "";
    $html_categorias = "";

    $id_loja = (int) $loja['id'];
    $nome = e($loja['nome']);
    $especialidade = e($loja['especialidade']);
    $categoria = e($loja['categoria']);
    $descricao_loja = e($loja['descricao']);
    $logo = $loja['logo'];
    $cor_header = cor($loja['cor_header'], '#d90429');
    $cor_texto_header = cor($loja['cor_texto_header'], '#ffffff');
    $cor_fundo = cor($loja['cor_fundo'], '#f7f7f7');
    $cor_texto = cor($loja['cor_texto'], '#111111');
    $cor_destaque = cor($loja['cor_destaque'], '#d90429');

    $dados_loja = [
        'id'               => $id_loja,
        'nome'             => $loja['nome'],
        'descricao'        => $loja['descricao'],
        'logo'             => $loja['logo'],
        'cor_header'       => $cor_header,
        'cor_texto_header' => $cor_texto_header,
        'cor_fundo'        => $cor_fundo,
        'cor_texto'        => $cor_texto,
        'cor_destaque'     => $cor_destaque
    ];




    //////////////// produtos

    $sql_produtos = "SELECT
                    p.*,
                    c.nome as categoria_nome

                    from produtos p
                    left join categorias_produtos c on c.id = p.id_categoria

                    where p.id_loja = $id_loja and p.ativo = 1
                    order by p.id desc

                        ";

    $sql_query_produtos = mysqli_query($conn, $sql_produtos);

    if (!$sql_query_produtos) {
        error_log("Erro SQL produtos: " . mysqli_error($conn));
        resposta(500, 'erro', 'Erro ao consultar os produtos.');
    }

    while($produto = mysqli_fetch_assoc($sql_query_produtos)){

        $id_produto = (int) $produto['id'];
        $link_produtos = e($link.$produto['imagem']);
        $produto_nome = e($produto['nome']);
        $categoria_produto = e($produto['categoria_nome'] ?? 'Sem categoria');
        $descricao_produto = e($produto['descricao']);
        $valor = number_format($produto['valor'], 2, ',', '.');
        $valor = 'R$ ' . $valor;

        // Abre o detalhe do produto (produto.html)
        $link_produto = "produto.html?id_l={$id_loja}&id_p={$id_produto}";



        $html_produtos .= "

                            <article class='product-card' onclick=\"window.location.href='{$link_produto}'\" style='cursor:pointer'>

                                <img
                                    src='{$link_produtos}'
                                    alt='{$produto_nome}'
                                    class='product-image'
                                >

                                <div class='product-info'>

                                    <span class='product-category' style='color:{$cor_destaque}'>
                                        {$categoria_produto}
                                    </span>

                                    <h3>{$produto_nome}</h3>

                                    <p class='product-description' style='color:{$cor_texto}'>
                                        {$descricao_produto}
                                    </p>

                                    <div class='product-bottom'>

                                        <strong style='color:{$cor_destaque}'>
                                            {$valor}
                                        </strong>

                                        <button type='button' style='background:{$cor_destaque}'>
                                            Ver produto
                                        </button>

                                    </div>

                                </div>

                            </article>

        ";

    }

    /////////////CATEGORIAS

    $sql_categorias = "
        SELECT
            c.id AS categoria_id,
            c.nome AS categoria_nome,
            p.imagem AS categoria_imagem
        FROM categorias_produtos c
        INNER JOIN (
            SELECT
                id_categoria,
                MIN(id) AS produto_id
            FROM produtos
            WHERE id_loja = $id_loja
            AND id_categoria IS NOT NULL
            GROUP BY id_categoria
        ) AS escolhidos
            ON escolhidos.id_categoria = c.id
        INNER JOIN produtos p
            ON p.id = escolhidos.produto_id
        ORDER BY c.nome ASC
    ";


    $query_categorias = mysqli_query($conn, $sql_categorias);

    if (!$query_categorias) {
        error_log("Erro SQL categorias: " . mysqli_error($conn));
        resposta(500, 'erro', 'Erro ao consultar as categorias.');
    }


    while ($cat = mysqli_fetch_assoc($query_categorias)) {

    $categoria_id = (int) $cat['categoria_id'];
    $categoria_nome = e($cat['categoria_nome']);

    $categoria_imagem = e($link . $cat['categoria_imagem']);

    // Abre a listagem já filtrada pela categoria (produtos.html lê o ?cat=)
    $link_categoria = "produtos.html?id_l={$id_loja}&cat={$categoria_id}";


    $html_categorias .= "

                    <article class='category-card' onclick=\"window.location.href='{$link_categoria}'\">

                        <img
                            src='{$categoria_imagem}'
                            alt='{$categoria_nome}'
                        >

                        <div class='category-info'>

                            <h3>{$categoria_nome}</h3>

                            <span style='color: {$cor_texto}'>Ver produtos →</span>

                        </div>

                    </article>


    ";


    }



    if ($html_produtos === "") {

        $html_produtos = "<p style='color:{$cor_texto}'>Esta loja ainda não cadastrou produtos.</p>";

    }



    /////////////////LOJAAAAA
    $html_lojas .= "
            <div id='header'>
                <header class='store-header' style='background: {$cor_header}'>

                    <div class='store-header-content'>

                        <h1 style='color:{$cor_texto_header}'>{$nome}</h1>

                        <p style='color:{$cor_texto_header}'>
                           {$descricao_loja}
                        </p>

                    </div>

                </header>
            </div>

            <div id='main'>
                <main class='store-container' style='background: {$cor_fundo}'>


                    <!-- =========================
                        CATEGORIAS
                    ========================== -->

                    <section class='categories-section' id='categorias'>

                        <div class='section-title'>

                            <h2 style='color:{$cor_texto}'>Categorias</h2>

                        </div>


                        <div class='categories-list'>

                                {$html_categorias}

                        </div>

                    </section>




                    <section class='products-section' id='produtos'>

                        <div class='section-title'>

                            <h2 style='color:{$cor_texto}'>Produtos</h2>

                            <p style='color:{$cor_texto}'>
                                Confira alguns dos nossos produtos.
                            </p>

                        </div>


                        <div class='products-list'>


                            {$html_produtos}




                        </div>

                    </section>

                </main>
            </div>


            <footer class='bottom-menu' id='footer' style='background: {$cor_header}'>

                <a href='loja_dados.html?id_l={$id_loja}' class='menu-item active'>

                    <span class='menu-icon' style='color:{$cor_texto_header}'>⌂</span >

                    <span style='color: {$cor_texto_header}'>Home</span>

                </a>


                <a href='produtos.html?id_l={$id_loja}' class='menu-item'>

                        <span class='menu-icon' style='color: {$cor_texto_header}'>⌕</span>

                        <span style='color: {$cor_texto_header}'>Produtos/Serviços</span>



                </a>


                <a href='carrinho.html?id_l={$id_loja}' class='menu-item'>

                    <span class='menu-icon' style='color: {$cor_texto_header}'>🛒</span>
                    <span style='color: {$cor_texto_header}'>Carrinho</span>

                </a>


                <a href='index_user.html' class='menu-item'>

                    <span class='menu-icon' style='color: {$cor_texto_header}'>↩</span>
                    <span style='color: {$cor_texto_header}'>Voltar</span>

                </a>



            </footer>



    ";



}

resposta(
    200,
    "sucesso",
    "DEU BOA",
    [
            "html" => $html_lojas,
            // Usado pelo loja_dados.js para guardar o tema (as páginas novas já abrem com as cores)
            "loja" => $dados_loja
    ]
);
