# Acesso de homologação
Esta aplicação separada de docs/ usa Supabase Auth e o JWT do próprio usuário em requisições PostgREST e RPC. O banco valida as permissões. Não publicar o diretório no GitHub Pages da demonstração.

1. Em projeto Supabase isolado, aplicar backend/migrations/*.sql em ordem, uma vez. Nunca executar backend/tests/fixture.sql no Supabase. O arquivo simula Auth somente em PostgreSQL vazio de CI.
2. Habilitar confirmação de e-mail, Google e MFA TOTP, registrar o callback Google do projeto e permitir http://localhost:8080/ nos redirecionamentos de teste. Definir SMTP, limites de tentativas e proteção contra abuso antes de abrir cadastro. Utilizar mesma aba e navegador de origem para o fluxo PKCE com sessão temporária. Links em outra aba podem exigir nova solicitação.
3. Com Node 22, na pasta portal, instalar com npm install. Definir no ambiente SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY do projeto de testes e executar npm run dev. A compilação só aceita a chave pública sb_publishable_. Jamais usar service_role, segredo OAuth ou chaves de pagamentos no navegador.
4. Criar conta de teste, confirmar identidade e ativar TOTP. Para provisionar o proprietário, o operador do banco deve verificar a identidade Google institucional, o UUID correto e o fator verificado antes de inserir o UUID em gz_private.master_owner. A relação é única e não é preenchida automaticamente. O Control Center de atendimento exige MFA no servidor.
5. Validar cadastro, redefinição no mesmo navegador, logout, venda, acesso entre empresas e atendimento com dados fictícios. Confirmação de pedido de privacidade não executa automaticamente exclusão ou portabilidade.

A venda rápida trabalha com um item e uma forma de pagamento. O caixa completo e as importações continuam na demonstração, sem sincronização automática. Não há integração de pagamentos ou Drive nesse portal. CI compila com parâmetros fictícios. O teste real requer projeto e provedores autorizados.
