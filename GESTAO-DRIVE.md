# GiroZelo • acesso central
O GitHub Pages serve docs/drive.html por meio de docs/index.html. Atualize a versão do cache em docs/sw.js a cada publicação. O gerador antigo de uso individual não deve sobrescrever esta página.

O Firebase Authentication usa Google ou e-mail verificado com senha. A sessão fica em memória. O navegador envia um token de identidade no corpo de cada chamada ao Apps Script privado. O servidor valida a identidade, exige o provedor Google para o proprietário e determina a pasta pelo identificador autenticado. Nunca publique o arquivo do servidor ou IDs de pastas no Pages.

Cada empresa tem um titular e arquivos de vendas, financeiro, estoque, cadastros, operação e configurações. O teto inicial é 4 MB por empresa. O controle de versão evita gravar sobre uma revisão diferente. Após conflito, exporte uma cópia privada e confira os registros antes de reaplicar. Não há migração automática dos arquivos locais anteriores.

O painel de administração consulta o armazenamento ao abrir ou atualizar e exibe avisos em 70%, 85% e 95%. A partir de 95%, novos cadastros de empresa ficam suspensos. Bloqueios valem nas requisições ao servidor. Os backups são manuais e ficam no mesmo Drive. O histórico apresenta até 300 atividades. Cupons registram dias gratuitos. A escolha de plano é livre e não inicia faturamento. A equipe é um cadastro, sem login de funcionários nesta etapa. A conferência de maquininhas é manual e as análises usam regras locais.

## Despesas
O arquivo docs/despesas.js usa as contas existentes de cada empresa. Testes de navegador em testes/despesas.cjs. Para atualizar, ajuste o identificador do cache em docs/sw.js e mantenha a versão do script igual no HTML e no cache.

Valores em centavos. Entrada e parcelas são lançamentos individuais. O principal operacional segue a data da compra e juros seguem cada vencimento. Investimentos e devolução de principal não reduzem o resultado. Pagamentos parciais cobrem primeiro os encargos. Transferências internas não alteram o saldo. O aplicativo usa os valores do acordo informado, sem simular taxas bancárias, depreciação ou descontos automaticamente.

O cronograma tem até 600 ocorrências. A amortização reduz as últimas parcelas primeiro. A renegociação substitui apenas o saldo em aberto pelo novo acordo. Edições em série ignoram contas com pagamentos. Histórico de ajustes preservado no registro. O Drive mantém o limite configurado por empresa.

## Vendas
O Essencial permite cadastrar produtos e serviços em Vendas. A seleção de produto e a baixa no estoque são opcionais. A correção reverte a baixa antiga antes de aplicar a nova. O estorno desfaz apenas a baixa registrada. Turnos antigos são preservados sem condicionar novas vendas. Teste em testes/vendas.cjs.
