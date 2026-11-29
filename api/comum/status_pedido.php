<?php

/*
 * Status do pedido: mesmos ids da tabela pedido_status.
 * Use as constantes no lugar dos números soltos (1, 2, 3, 4).
 *
 *   1 = aguardando    (pedido novo, esperando o vendedor)
 *   2 = em andamento  (o vendedor está fazendo o pedido)
 *   3 = concluído     (entregue: o vendedor digitou o código do cliente)
 *   4 = cancelado     (recusado ou cancelado pelo vendedor)
 */

const PEDIDO_AGUARDANDO   = 1;
const PEDIDO_EM_ANDAMENTO = 2;
const PEDIDO_CONCLUIDO    = 3;
const PEDIDO_CANCELADO    = 4;

// Pedidos "em aberto" (para usar dentro de IN (...) no SQL)
const PEDIDOS_EM_ABERTO_SQL = PEDIDO_AGUARDANDO . ', ' . PEDIDO_EM_ANDAMENTO;

// Para mensagens de erro
const NOMES_STATUS_PEDIDO = [
    PEDIDO_AGUARDANDO   => 'aguardando',
    PEDIDO_EM_ANDAMENTO => 'em andamento',
    PEDIDO_CONCLUIDO    => 'concluído',
    PEDIDO_CANCELADO    => 'cancelado'
];
