# GiroZelo • prévia de design

Esta branch mantém a demonstração de caixa atual em docs e apresenta uma proposta independente em previa. Nada nesta pasta depende de acesso ao Drive ou de conta de produção. Para testar, abra index.html nesta pasta com os arquivos vizinhos. Para experimentar o manifesto e o cache, sirva a pasta via HTTPS em ambiente de teste ou use localhost. Para executar os testes de lógica, use Node 20 ou superior e rode `node teste.cjs`.

## Roteiro de avaliação

1. No perfil Proprietário, escolha uma assinatura no topo para simular a experiência de cada nível. O layout é automático e não altera a cobrança. No Essencial aparecem vendas, saldo, últimas vendas e meta. O Starter acrescenta lucro, evolução e produtos. O Gestão traz a receber, uma tabela compacta e logística. O Business mantém o painel editável. Os ajustes do Business ficam guardados durante a sessão ao visitar outros planos. A troca é bloqueada se houver mais terminais do que a cota do plano escolhido. O segmento, as preferências de módulos e o cargo continuam filtrando a navegação. Clique na lua para alternar claro, escuro e automático.
2. Em Business, use o controle de ajustes ao lado do período. Oculte e recoloque indicadores. Arraste os blocos ou use a seta e altere a largura. Em celular a grade usa uma coluna. Marque estrelas no menu para fixar favoritos.
3. Faça uma venda de dois cafés por Pix. Verifique o aumento de R$ 10 no saldo e a redução de duas unidades no estoque. Estorne pelo histórico e confira a reversão. No fiado, informe o cliente e liquide em Financeiro.
4. Em Maquininhas, cadastre um terminal de exemplo e digite a taxa e o depósito de uma venda de cartão. Compare o repasse com o valor bruto. A conciliação não gera um novo movimento financeiro.
5. Em Estoque, baixe o CSV de exemplo e importe. Esse formato simplificado é próprio desta prévia. O modelo XLSX oficial permanece separado.
6. Abra Configurações para mudar a marca, o segmento, os módulos e a terminologia. Trocar de segmento substitui os exemplos. No salão aparece a agenda. Em Equipe, edite o perfil personalizado. Clique nas iniciais para simular os perfis e acessar Admin GiroZelo.
7. No rodapé do menu, selecione Conhecer o GiroZelo para ver a página comercial e a seleção de planos. Os limites aplicados na prévia são parciais. Os preços não geram cobranças.

## Limites da simulação

Use somente dados fictícios. A aba mantém alterações durante a sessão quando o navegador permite. Não há autenticação, autorização no servidor ou sincronização. O painel de administração usa exemplos editáveis. Giro IA é uma coleção de respostas por regras. Não há cobrança, conexão direta com maquininhas, emissão fiscal ou integrações externas. O PDV anterior com abertura e fechamento permanece em docs. O novo fluxo de pedidos usa um meio por venda. O estoque inicial já considera o histórico ilustrativo. O saldo usa o fundo de abertura e todos os movimentos liquidados. Os indicadores de resultado são gerenciais e não incluem tributação nem a conciliação de taxas. O gráfico compara dois períodos consecutivos de mesma duração.

A versão para produção requer validação visual, testes em aparelhos, persistência, permissões reais, auditoria, integração do caixa anterior e validação das regras comerciais. Não publique esta pasta como painel administrativo.

A fonte Inter segue a licença incluída em OFL.txt.
