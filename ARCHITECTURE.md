# Arquitetura do GiroZelo — homologação

GiroZelo Tecnologia Ltda. é a razão social proposta. Sem constituição ou registro verificado. O lançamento gratuito é o estado comercial inicial. O site GitHub Pages existente é a demonstração pública. Esta branch não publica produção, registra domínio ou executa cobrança.

## Decisões

- **Frontend** — HTML, CSS, JS e PWA. Layout por assinatura e segmento. Dados fictícios em sessionStorage. Os perfis locais são simulação; não existe conexão entre esta interface e o backend autenticado.
- **Transações** — PostgreSQL/Supabase como fonte principal. A migração em backend/migrations cria empresas, associações, versões comerciais, assinaturas, produtos, vendas, movimentos e auditoria. A RPC de venda verifica associação, estoque, total e identificador idempotente em uma transação.
- **Identidade** — Supabase Auth para Google e senha. O adaptador de servidor verifica sessão no Auth antes de encaminhar RPC com token do usuário. A conta mestre é provisionada por UUID verificado fora do aplicativo e exige AAL2. A política evita acesso automático a dados de clientes. O portal separado usa o SDK Supabase com PKCE, e-mail, Google, MFA TOTP e operações de sessão. O cliente usa PostgREST diretamente com RLS e RPC. O adaptador de servidor permanece opcional. Falta configurar e validar o provedor real.
- **Armazenamento** — Drive institucional para arquivos e backups, não como banco transacional. O piloto Apps Script permanece separado. O adaptador consulta cota total pela API. A raiz institucional foi restringida e oito diretórios foram criados. Validar novamente as permissões antes de cada provisionamento. Não publique ID da pasta, token OAuth ou identidade pessoal no código. Backups voluntários exigem concessão OAuth separada do login.
- **Comercial** — catálogo inicial, regras de cotas, promoções, carteira e agendamento. Versões contratuais serão persistidas, preservando contratos. No modo gratuito não pedir cartão. Cotas promocionais previstas: 50/100/200/300 MB; dependem de reserva física transacional antes de ativar. O frontend usa um artefato gerado do catálogo; a seed SQL tem verificação de consistência.
- **Pagamentos** — adaptador Asaas exclusivamente Sandbox valida token de webhook, consulta a cobrança e requer persistência transacional para vincular ID, valor, estado e evento. Não cria cobrança, assinatura paga ou transferência.
- **Backup e monitoramento** — módulos de backup criptografado e cálculo de armazenamento; job preparado para agendador de seis horas, com lease e outbox. Os recursos de servidor ainda não foram implantados.
- **Privacidade** — minimizar dados, menor privilégio, opt-ins independentes sem marcação prévia no futuro. A demonstração não transmite telemetria opcional. A migração 002 registra consentimentos e solicitações, com atendimento auditado. A execução do direito solicitado e a revisão jurídica permanecem pendentes.
- **Hospedagem** — GitHub para código, futura Cloudflare Pages para frontend, Supabase para dados/Auth, processamento server-side para adaptadores, Drive para arquivos. Workers/R2, Redis e filas dependem de demanda comprovada. Resend/Brevo para notificações após autorização. Domínios institucionais são propostas sem configuração.
- **Segurança** — segredos em variáveis protegidas, HTTPS, origens restritas, RLS, MFA e tokens validados em servidor. Cotas reais, auditoria, CSP, limites de requisição, convites, testes concorrentes e isolamento real são critérios de homologação.

## Fluxos alvo

1. Provedor Auth valida identidade; servidor confere sessão e RPC valida empresa, papel e AAL2 quando exigido.
2. Venda em centavos usa chave idempotente. Transação calcula valores e grava venda, estoque, financeiro e auditoria.
3. Upload exige associação, cota fresca e reserva atômica antes da gravação. Arquivos por UUID de empresa e permissões privadas. Falhas preservam consultas.
4. Proposta comercial versionada e aceite quando exigido → ativação gratuita direta ou pagamento Sandbox verificado. Alteração comercial requer revisão e registro de aceite. Outbox para avisos.
5. Backup pessoal e institucional com chaves distintas, envelopes autenticados e prévia para restaurar. Não sobrescrever automaticamente dados recentes.

## Ambientes e recuperação

Desenvolvimento: Node 20+ e Python 3, rode `node scripts/check.cjs`. Sirva a demonstração localmente com `python3 -m http.server 8080 --directory docs`. Homologação: configurar projeto Supabase isolado, aplicar migração apenas após backup, rodar os testes SQL usando identidades sintéticas. Produção: exclusivamente com autorização e aprovação dos gates de ROADMAP.md. Revert de commit para frontend; alterações de banco exigem backup e migração compatível, sem DROP automático.

## Referências

https://supabase.com/docs/guides/auth/auth-mfa

https://developers.google.com/workspace/drive/api/reference/rest/v3/about

https://docs.asaas.com/docs/about-webhooks
