# Endpoints novos do lado do cliente (já implementados)

As telas `produtos.html`, `produto.html`, `carrinho.html` e `carrinho_geral.html` usam **3 endpoints novos**.
Siga o mesmo padrão dos outros arquivos da pasta `api/`:
headers de CORS, `require_once("conexao.php")`, `OPTIONS` → 204, só `POST`,
e sempre responder com `resposta($codigo, $status, $mensagem, $dados)`.

Diferente do `loja_dados.php`, esses dois devolvem **JSON puro** (igual o `listar_produtos.php`);
quem monta o HTML é o JS. Assim não precisa escrever HTML no PHP.

---

## 1. `api/produtos_loja.php`

Usado pela listagem, pelo detalhe do produto e pelo carrinho (pra atualizar preços).

**Recebe (POST)**

| campo     | tipo | obs                                |
|-----------|------|------------------------------------|
| `id_user` | int  | validar igual o `loja_dados.php`   |
| `id_loja` | int  | id da tabela `lojas`               |

**Responde** `resposta(200, 'sucesso', 'Produtos carregados.', $dados)` com:

```json
{
  "loja": {
    "id": 3,
    "nome": "Urban Clothes",
    "descricao": "Estilo urbano...",
    "logo": "uploads/lojas/loja_7_ab12.png",
    "cor_header": "#d90429",
    "cor_texto_header": "#ffffff",
    "cor_fundo": "#f7f7f7",
    "cor_texto": "#111111",
    "cor_destaque": "#d90429"
  },
  "produtos": [
    {
      "id": 5,
      "id_categoria": 2,
      "categoria": "Camisetas",
      "nome": "Camiseta Urban Basic",
      "valor": "79.90",
      "descricao": "Camiseta básica de algodão.",
      "especificacao": "100% algodão\nTamanhos P, M, G",
      "imagem": "uploads/produtos/produto_3_abc.jpg"
    }
  ]
}
```

Observações:
- O SELECT dos produtos pode ser **o mesmo do `listar_produtos.php`**, só trocando
  `WHERE p.id_loja = $idLoja` pelo id recebido (com `(int)`).
- `logo` e `imagem` podem vir **relativos** (`uploads/...`): o JS junta com o `URL_BASE` do `api.js`.
  Se preferir mandar já com `$acs['link']` na frente, também funciona (o JS detecta `http`).
- `valor` com ponto decimal (como vem do banco). Quem formata em R$ é o JS.
- As cores precisam estar no formato `#rrggbb`; se vier outra coisa, o JS ignora e usa a cor padrão.
- Loja inexistente → `resposta(404, 'erro', 'Loja não encontrada.')` (o JS mostra a mensagem).
- As categorias do filtro saem dos próprios produtos, não precisa mandar lista separada.

---

## 2. `api/formas_pagamento.php`

Preenche o select "Forma de pagamento" dos dois carrinhos. Igual ao `categorias_produtos.php`:
sem parâmetros, só um SELECT na tabela das formas de pagamento.

```php
$sql = "SELECT id, nome FROM <sua_tabela_de_formas> ORDER BY nome ASC";
...
resposta(200, 'sucesso', 'Formas carregadas.', $formas);   // [{ "id": 1, "nome": "PIX" }, ...]
```

O JS usa `id` como valor e `nome` como texto. Se vier só uma forma, ela já fica selecionada.

---

## 3. `api/criar_pedido.php`

Chamado no **Finalizar pedido** do carrinho da loja e no carrinho geral
(no geral, uma chamada por loja; cada loja vira um pedido).

**Recebe (POST)**

| campo                   | tipo        | obs |
|-------------------------|-------------|-----|
| `id_user`               | int         | vai para `pedidos.id_usuario` |
| `id_loja`               | int         | vai para `pedidos.id_loja` |
| `itens`                 | string JSON | `[{"id_produto":5,"quantidade":2}, ...]` → `json_decode($_POST['itens'], true)` |
| `id_forma_de_pagamento` | int         | vai para `pedidos.id_forma_de_pagamento` (conferir se existe na tabela) |
| `observacao`            | string      | opcional, até 500 caracteres |

**Importante:** o frontend **não manda preço**. O backend busca o `valor` de cada produto
(`WHERE id IN (...) AND id_loja = $idLoja`), confere se todos são dessa loja e calcula o total.

Validações sugeridas: usuário existe, loja existe, `itens` é array não vazio,
`quantidade` entre 1 e 99, produtos existem nessa loja, forma de pagamento existe.

**Gravação** (com transação):

1. `mysqli_begin_transaction($conn)`
2. `INSERT INTO pedidos (id_usuario, id_loja, total, id_forma_de_pagamento, observacao, status, data_cadastro) VALUES (..., 'pendente', NOW())`
3. `$idPedido = mysqli_insert_id($conn)`
4. Para cada item: `INSERT INTO pedidos_itens (id_pedido, id_produto, nome, valor_unitario, quantidade)`
   com o nome e o valor **do banco**
5. Tudo ok → `mysqli_commit($conn)`; qualquer erro → `mysqli_rollback($conn)` e `resposta(500, ...)`

**Responde** `resposta(201, 'sucesso', 'Pedido enviado com sucesso!', $dados)` com:

```json
{ "id_pedido": 12, "total": "239.70" }
```

Os dois campos são opcionais pro JS (se vierem, aparecem na tela de sucesso).
Em erro, qualquer `resposta(4xx, 'erro', 'mensagem')`: o JS mostra a mensagem.

---

## Ajustes feitos no `loja_dados.php`

1. Card de produto abre `produto.html?id_l=X&id_p=Y`.
2. Card de categoria abre `produtos.html?id_l=X&cat=ID` (já filtrado).
3. Footer ganhou o "Voltar" para `index_user.html`.
4. Textos escapados com `htmlspecialchars` (função `e()`), cores validadas (`#rrggbb`, função `cor()`).
5. `id_loja` com `(int)`; loja inexistente responde 404.
6. Resposta agora também traz `dados.loja` (nome/logo/cores); o `loja_dados.js`
   guarda isso no localStorage e as páginas novas já abrem com as cores da loja.

## Ajuste que eu fiz no frontend

- `requisicoes/loja_dados.js` agora aceita `?id=` **e** `?id_l=`. Antes o "Home" do footer
  da loja (que manda `id_l`) abria a página vazia.

## Como o carrinho funciona

- Fica no `localStorage`, um por usuário + loja: chave `carrinho_<id_user>_<id_loja>`.
- O badge com a quantidade aparece no ícone 🛒 do footer.
- Ao abrir o carrinho, ele consulta o `produtos_loja.php`, atualiza nome/preço
  e remove produtos que a loja apagou.
- O tema (cores/nome/logo) da última visita fica em `tema_loja_<id_loja>`, pra
  pintar a página na hora (mesma ideia do `loja_comum.js`).
