# Especificação de Segurança — Ponto & Camada

## Invariantes de Dados
1. Apenas administradores verificados (`email == 'yuridene50@gmail.com' && email_verified == true` ou registro em `/admins/{uid}`) podem criar, editar ou remover produtos, editar configurações globais e ler/listar pedidos contendo dados pessoais (PII).
2. Produtos inativos (`active == false`) não ficam expostos para leitura pública em `/products`.
3. Pedidos em `/orders` exigem validação estrita de esquema, valores numéricos positivos, lista limitada de itens (`<= 20`), CEP de 8 dígitos, UF de 2 letras maiúsculas e carimbo de data do servidor (`request.time`).
4. Clientes não podem alterar o status, valores, itens, endereço ou `accessKey` de um pedido após a criação; apenas o envio único de foto e descrição de personalização é permitido quando `hasCustomDoll == true`, `customizationSubmitted == false` e `accessKey` coincide.
5. Todos os IDs de documento são validados por `^[a-zA-Z0-9_\-]+$` com tamanho máximo de 128 caracteres.

## Payloads de Teste (Dirty Dozen)
1. **Produto sem auth**: `CREATE /products/p1` por usuário anônimo -> `PERMISSION_DENIED`.
2. **Produto com spoof de email**: `CREATE /products/p2` com `email: 'yuridene50@gmail.com'` e `email_verified: false` -> `PERMISSION_DENIED`.
3. **Produto com campo fantasma**: `CREATE /products/p3` por admin contendo `isAdmin: true` -> `PERMISSION_DENIED`.
4. **Produto com preço negativo**: `CREATE /products/p4` com `price: -10` -> `PERMISSION_DENIED`.
5. **Produto com URL maliciosa**: `CREATE /products/p5` com `mercadoPagoUrl: 'javascript:alert(1)'` -> `PERMISSION_DENIED`.
6. **Leitura de pedido por não-admin (PII)**: `GET /orders/o1` por usuário comum -> `PERMISSION_DENIED`.
7. **Listagem de pedidos por não-admin**: `LIST /orders` por usuário comum -> `PERMISSION_DENIED`.
8. **Pedido com status já pago**: `CREATE /orders/o2` com `status: 'pagamento_confirmado'` -> `PERMISSION_DENIED`.
9. **Pedido com timestamp forjado**: `CREATE /orders/o3` com `createdAt: '2020-01-01T00:00:00Z'` -> `PERMISSION_DENIED`.
10. **Pedido com mais de 20 itens**: `CREATE /orders/o4` com `items.length: 25` -> `PERMISSION_DENIED`.
11. **Atualização de preço em pedido existente**: `UPDATE /orders/o1` por cliente tentando alterar `total` -> `PERMISSION_DENIED`.
12. **Sobrescrita de personalização já enviada**: `UPDATE /orders/o1` com `customizationSubmitted` já `true` por cliente -> `PERMISSION_DENIED`.
