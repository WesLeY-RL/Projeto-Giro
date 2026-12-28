# Backend de homologação

A migração `migrations/001_core.sql` cria o primeiro núcleo PostgreSQL/Supabase. O HTML público continua demonstrativo e não está conectado a um banco real.

## Fluxos implementados no SQL (ainda não executado no servidor)

- Empresas vinculadas à identidade autenticada e cadastro inicial gratuito.
- Perfis por empresa, RLS em todas as tabelas públicas e nenhuma escrita direta por clientes.
- Planos com versões imutáveis, preços em centavos, assinatura com referência à versão contratada e cota nominal separada de cota de espaço efetivamente provisionada (zero inicialmente).
- Identidade exclusiva da conta mestre provisionada pelo operador, vinculada ao UUID do provedor de autenticação. Para publicação de preços, o JWT do Supabase precisa indicar autenticação multifator AAL2. Ser mestre não concede acesso implícito às operações privadas de clientes.
- Auditoria de criação de empresa, alteração de perfil, versão de plano, produto e venda.
- Cadastro atômico de produto com movimento de inventário inicial e venda transacional mediante chamada única. Para venda, o banco valida quantidade, calcula valor e custo, baixa estoque de itens físicos, registra lançamentos de pagamentos mistos e impede o processamento repetido de uma mesma chave UUID. Uma retentativa com conteúdo divergente é rejeitada.

## Interfaces de integração

| RPC autenticada | Requisito |
| --- | --- |
| `gz_create_company(p_name,p_segment,p_plan)` | JWT válido, uma empresa própria nessa fase |
| `gz_create_product(...)` | Owner, manager ou stock da empresa |
| `gz_record_sale(...)` | Owner, manager ou sales, assinatura vigente |
| `gz_manage_member(p_company,p_user,p_role)` | Owner da empresa + AAL2. Só altera membros existentes, null revoga, owner protegido |
| `gz_publish_plan(...)` | Mestre vinculado por UUID + AAL2. Cria nova versão para novas assinaturas |

Todos os campos de tenant são validados no banco. As funções SECURITY DEFINER não herdam nomes de esquema do cliente e não são executáveis por anon. Os objetos internos são inacessíveis para alteração pelo navegador.

## Preparação da identidade mestre

Em ambiente isolado, configure Auth com confirmação de e-mail, provedor Google validado e MFA. O operador confere a identidade Google e o e-mail institucional autorizado através do provedor, localiza o UUID real desse usuário e o vincula em `gz_private.master_owner` por conexão administrativa com autenticação reforçada. Não existe conta mestre sem esse vínculo. Não se deve inserir identidade sintética em produção.

A identidade mestre situada fora do cliente não é criada pelo site. O processo de vinculação, recuperação, rotatividade de credenciais e transferência de identidade ainda exige integração e homologação. Não use chaves service_role no frontend.

## Testes

- `python backend/tests/test_static.py` verifica a estrutura SQL, mas não executa o banco.
- Após a migração em Supabase local ou de homologação vazio, execute `backend/tests/integration.sql`. Usa identidades sintéticas e JWTs de teste para verificar RLS, ausência de escrita direta, replay, divergência de valores, baixa de estoque, isolamento, MFA e preservação dos contratos. O script é revertido ao fim. Nunca execute em ambiente com clientes reais. 
- Para homologar concorrência, use duas conexões autenticadas que chamem a mesma chave de operação, verifique uma venda única e estoque final consistente; também teste duas chaves distintas competindo pelo último item.
- O executor atual não possui PostgreSQL/Supabase local; a sintaxe e lógica de banco precisam ser validadas na homologação. Não se consideram os testes de integração executados.

## Pendências

Integração Auth e frontend real, convite de novos membros (aceite verificado, cota, expiração), escopos avançados, onboarding por segmento, catálogo completo, fechamento do caixa no servidor, estornos/baixas e conciliação real, gestão de filiais, importações e migração do histórico, cobrança, aplicação de adicionais/cupons, armazenamento e jobs, segurança operacional e políticas completas. O módulo de plano publica nova versão sem alterar contratos prévios; ainda não há fluxo de aprovação comercial/aviso contratual. Não há banco de dados contratado, API habilitada nem deploy. Não habilite a integração pública antes de concluir as validações.
