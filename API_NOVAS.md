# Endpoints novos do lado do cliente (já implementados)

As telas `produtos.html`, `produto.html`, `carrinho.html` e `carrinho_geral.html` usam os endpoints abaixo.
O **carrinho fica no banco** (tabela `carrinho`), ligado ao usuário.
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
$sql = "SELECT id, forma FROM formas_pagamentos ORDER BY forma ASC";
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
| `id_forma_de_pagamento` | int         | vai para `pedidos.id_forma_pagamento` (confere em `formas_pagamentos`) |
| `observacao`            | string      | opcional, até 500 caracteres |

**Os itens não vêm do navegador:** o backend lê a tabela `carrinho` do usuário
(só os produtos dessa loja), pega nome e preço da tabela `produtos` e calcula o total.
Depois do pedido criado, esses itens são apagados do carrinho **na mesma transação**.

Validações: usuário existe, loja existe, forma de pagamento existe, carrinho dessa loja não está vazio.

**Gravação** (com transação):

1. `mysqli_begin_transaction($conn)`
2. `INSERT INTO pedidos (id_usuario, id_loja, total, id_forma_pagamento, observacao, status) VALUES (..., 'pendente')` (`data_cadastro` o banco preenche)
3. `$idPedido = mysqli_insert_id($conn)`
4. Para cada item: `INSERT INTO pedidos_itens (id_pedido, id_produto, nome, valor_unitario, quantidade)`
   com o nome e o valor **do banco**
5. `DELETE FROM carrinho WHERE id_usuario = X AND id_produto IN (...)`
6. Tudo ok → `mysqli_commit($conn)`; qualquer erro → `mysqli_rollback($conn)` e `resposta(500, ...)`
   (se der erro, o carrinho continua como estava)

**Responde** `resposta(201, 'sucesso', 'Pedido enviado com sucesso!', $dados)` com:

```json
{ "id_pedido": 12, "total": "239.70", "contagem": { ... } }
```

Os dois campos são opcionais pro JS (se vierem, aparecem na tela de sucesso).
Em erro, qualquer `resposta(4xx, 'erro', 'mensagem')`: o JS mostra a mensagem.

---

## 4. Carrinho no banco

### Tabela (criar no phpMyAdmin)

```sql
CREATE TABLE carrinho (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_produto INT NOT NULL,
    quantidade INT NOT NULL DEFAULT 1,
    data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uk_carrinho_usuario_produto (id_usuario, id_produto),
    INDEX idx_carrinho_usuario (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- Uma linha por usuário + produto (o `UNIQUE` garante isso). A loja vem de `produtos.id_loja`.
- Se o vendedor apagar o produto, o item some da listagem (os SELECTs usam `INNER JOIN produtos`).

### Endpoints (todos POST, todos recebem `id_user`)

| arquivo | recebe | faz |
|---|---|---|
| `carrinho_listar.php` | `id_loja` (opcional), `apenas_contagem=1` (opcional) | lista itens + lojas; sem `id_loja` = todas |
| `carrinho_adicionar.php` | `id_produto`, `quantidade` | soma no que já tem (máx. 99) |
| `carrinho_alterar.php` | `id_produto`, `quantidade` | troca a quantidade; `0` remove |
| `carrinho_limpar.php` | `id_loja` (opcional) | esvazia a loja (ou tudo) |

`carrinho_funcoes.php` tem o que eles usam juntos: `validar_usuario()` e `contagem_carrinho()`.

Todos devolvem `dados.contagem`:

```json
{ "total": 5, "lojas": [ { "id_loja": 3, "quantidade": 4 }, { "id_loja": 4, "quantidade": 1 } ] }
```

O frontend guarda isso em `carrinho_contagem_<id_user>` só para o número do 🛒 aparecer na hora.

`carrinho_listar.php` devolve:

```json
{
  "itens": [ { "id_produto": 5, "id_loja": 3, "nome": "...", "valor": "79.90",
               "imagem": "uploads/...", "categoria": "Camisetas", "quantidade": 2 } ],
  "lojas": [ { "id": 3, "nome": "...", "logo": "...", "cor_header": "#...", ... } ],
  "contagem": { ... }
}
```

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

- Fica na tabela `carrinho` (por usuário), então aparece em qualquer aparelho.
- Dois jeitos de ver o mesmo carrinho:
  - `carrinho.html?id_l=X`: dentro da loja, só os itens dela, com as cores dela.
  - `carrinho_geral.html`: pelo 🛒 da home, todas as lojas separadas; finaliza tudo ou loja por loja.
- Finalizar = `criar_pedido.php` por loja: vira pedido e sai do carrinho.
- O tema (cores/nome/logo) da loja fica em `tema_loja_<id_loja>` no navegador,
  para pintar a página na hora (mesma ideia do `loja_comum.js`).
