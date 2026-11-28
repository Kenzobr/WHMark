<?php



const CARRINHO_QTD_MAXIMA = 99;

/* Para o script com 404 se o usuário não existir */
function validar_usuario($conn, $id_user)
{
    $id_user = (int) $id_user;

    if ($id_user <= 0) {
        resposta(400, 'erro', 'User inválido.');
    }

    $res = mysqli_query($conn, "SELECT id FROM usuarios WHERE id = $id_user LIMIT 1");

    if (!$res) {
        error_log("Erro SQL usuário: " . mysqli_error($conn));
        resposta(500, 'erro', 'Erro ao consultar o usuário.');
    }

    if (mysqli_num_rows($res) === 0) {
        resposta(404, 'erro', 'Usuário não encontrado.');
    }
}

/*
 * Quantidade de itens no carrinho, no total e por loja.
 * Retorna: ['total' => 5, 'lojas' => [['id_loja' => 3, 'quantidade' => 4], ...]]
 * (lista em vez de mapa para o json_encode não virar array quando a chave é número)
 */
function contagem_carrinho($conn, $id_user)
{
    $id_user = (int) $id_user;

    $sql = "SELECT p.id_loja, SUM(c.quantidade) AS quantidade
            FROM carrinho c
            INNER JOIN produtos p ON p.id = c.id_produto
            WHERE c.id_usuario = $id_user
            GROUP BY p.id_loja";

    $res = mysqli_query($conn, $sql);

    if (!$res) {
        error_log("Erro SQL contagem carrinho: " . mysqli_error($conn));
        resposta(500, 'erro', 'Erro ao consultar o carrinho.');
    }

    $total = 0;
    $lojas = [];

    while ($linha = mysqli_fetch_assoc($res)) {

        $quantidade = (int) $linha['quantidade'];

        $total += $quantidade;

        $lojas[] = [
            'id_loja'    => (int) $linha['id_loja'],
            'quantidade' => $quantidade
        ];
    }

    return [
        'total' => $total,
        'lojas' => $lojas
    ];
}
