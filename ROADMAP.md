# GiroZelo — roteiro de implementação

Atualização de 29/12/2026. Trabalho em branch separada. O documento de requisitos do usuário, com 32 seções, é o escopo integral. A tabela diferencia entregas locais de operação real.

| Fase | Estado | Entrega | Critério restante |
|---|---|---|---|
| 01 Diagnóstico | Realizado para este marco | GitHub Pages estático, revisão de versões, sessão local e compartilhamento do Drive | Medir Web Vitals e disponibilidade |
| 02 Infraestrutura | Parcial | Esquema PostgreSQL, adaptadores e configuração sem segredos | Conectar projeto Supabase e validar Auth real |
| 03 Autenticação | Parcial | Portal com SDK, Google, cadastro, recuperação, sessões e TOTP, associações e UUID mestre/AAL2 | Verificação com provedor, convites, passkeys quando suportadas e provisionamento administrativo |
| 04 Segurança e LGPD | Parcial | RLS, papéis, auditoria, segredos fora do Git e nove minutas | Concorrência, execução dos direitos dos titulares e revisão jurídica |
| 05 Armazenamento | Parcial | Adaptador de quota real, alocação, alertas, job e backup criptografado testados localmente | OAuth institucional/pessoal, criar diretórios, persistir quotas, agendar job e notificações, restaurar backup real |
| 06 Gestão | Parcial | Caixa integrado/turnos, pagamentos mistos, CSV/XLSX, modelos, mapeamento, deduplicação, serviços, reversão imediata, dashboard por plano, checklist | Integrar caixa completo, filiais/logística completas, exportação XLSX/PDF, importação transacional e testes visuais |
| 07 Monetização | Parcial | Catálogo, lançamento gratuito, regras de cupom, vales/créditos, adicionais, agendamento e adaptador Asaas Sandbox | Cota transacional, checkout, assinaturas, conciliação real, inadimplência, reembolso/cancelamento e testes e2e |
| 08 Control Center | Parcial | Atendimento e campanhas com MFA no portal | Gestão comercial/financeira completa, suporte, notificações e infraestrutura |
| 09 Otimização | Parcial | Paginação de catálogo/histórico, agregação por dia, cache versionado, CSS adaptado e limite de importação | Métricas, carga, dispositivos, acessibilidade, fila e observabilidade |
| 10 Homologação | Parcial | Scripts locais, roteiro SQL e primeira execução do GitHub Actions aprovada | Provedores, e2e, isolamento real, recuperação, segurança e aprovação |

## Mapeamento das 32 seções

01–04 identidade institucional, Master Owner, Auth e onboarding; 05 e 15 gestão e dados; 06–10 e 16 planos, lançamento gratuito, benefícios, pagamentos e finanças do proprietário; 11–14 Drive, cotas, alertas e backup; 17–20 e 29 notificações, segurança, privacidade, Insights, suporte; 21–24 regras de atualizações, aceite e contratos; 25–28 hospedagem, infraestrutura, crescimento, desempenho e rollback; 30–32 roadmap, testes e execução econômica. O motor comercial agenda avisos com antecedência mínima interna de 30 dias; não autoriza cobranças. As nove minutas contratuais e LGPD estão em POLITICAS_MINUTAS.md; a revisão jurídica e a implementação efetiva dos controles permanecem pendentes.

## Próximo marco

1. Configurar ambiente Supabase de teste, Google Auth e identidade institucional verificada com MFA. Aplicar migração e executar casos SQL com usuários sintéticos.
2. Conectar OAuth institucional, verificar capacidade via API, criar diretórios privados por empresa e agendar monitor.
3. Ligar interface à persistência autenticada. Integrar cotas, versões comerciais, carteira, resgates e outbox em transações.
4. Autorizar Asaas no Sandbox e notificações, sem cobrança real; validar a jornada.
5. Revisar políticas jurídicas, testar, aprovar infraestrutura e publicar após autorização.

Metas ainda não mensuradas: LCP até 2,5 s, INP até 200 ms, CLS até 0,1, disponibilidade mensal 99,9% e WCAG 2.2 AA. Testes locais não substituem e2e, segurança ou integrações reais.

## Histórico de 28/12/2026

- 24 testes unitários Node, seis verificações SQL estáticas e cinco scripts de regressão local.
- CI 52342097853, primeiro commit: concluído com sucesso.
- Regressões adicionais: pagamento misto, troco, fechamento com diferença, estorno bloqueado após fechamento, importação de serviços e reversão somente sem mudanças posteriores.
- Banco PostgreSQL real e serviços externos não exercitados; revisão visual em navegadores pendente.


## Entrega de 29/12/2026

- CI 52517385431 aprovada. PostgreSQL descartável com contrato Auth simulado, isolamento, permissões, consentimentos, solicitações, resposta auditada, resgate idempotente e bloqueio administrativo. Compilação do portal com chave fictícia. A execução do Chrome em 390 e 1366 px validou a compra, contagem, abertura e venda com troco. Não equivale a certificação de acessibilidade ou inspeção de cada tela.
- Na demonstração, compra imediata ou a prazo, custo médio, contagem e histórico. A aquisição reduz caixa quando paga. O custo do estoque vendido compõe resultado sem repetir a aquisição como despesa operacional.
- Portal separado em portal/ com cadastro de empresa e produto, venda rápida persistente por RPC, consentimentos, atendimento e promoções. Carteira de concessões com vencimento e um resgate por empresa/campanha. Falta consumo de saldo em checkout, processamento de notificações e contratação. Não usar dados reais.
- Drive institucional restrito pelo proprietário. Oito pastas verificadas na interface web. A preparação do servidor em backend/storage/folders.mjs exige token do proprietário verificado, ID da raiz em ambiente protegido e removePublicLink explícito. Quatro testes com respostas simuladas. Integração OAuth pelo servidor ainda pendente.
- Sem publicação, cobrança ou projeto externo criado. A demonstração pode ser baixada como artefato GiroZelo-Demo de uma execução aprovada da branch. Validade configurada em sete dias.

## Registro após o expediente
A partir da migração 005 o portal registra vendas avulsas com data comercial separada do instante de gravação, quantidade e custo opcional. O calendário do portal usa São Paulo. Não há baixa de estoque nem alteração de turno. O cartão fica a receber no banco. A demonstração usa a data do dispositivo e trata cartão como entrada simulada. A data passada atualiza os totais do período sem reescrever vendas anteriores. A chave de retentativa evita repetir a mesma requisição, mas não detecta dois lançamentos independentes do mesmo valor.

## Reformulação financeira e atualização dinâmica • 29/12/2026
- Demonstração em docs/ com resumo por pagamentos, complemento do dia e correção com histórico. Despesas por competência, previsões recorrentes finitas, baixas parciais, aportes e retiradas, projeções de equipe, preços e metas. Filtros limitados a 366 dias. Cálculos e fichas locais persistem somente na sessão. Estoque opcional com desativação e reativação.
- Portal em portal/ com migração 006 para contas por empresa e baixas idempotentes. Até 100 contas recentes na tela. Revalidação da tela principal a cada 90 segundos quando visível, ao retornar, reconectar ou atualizar manualmente. Ações invalidam grupos relacionados. Conferência do saldo anterior nas baixas. A tela de atendimento aberta não é revalidada em segundo plano.
- CI 52521582907 aprovada em PostgreSQL descartável, Chrome e provedor de autenticação simulado. Testes automatizados não comprovam tempo humano de preenchimento nem sincronização em dois dispositivos reais.
- Pendentes no portal conectado: resumo detalhado, fichas e recorrências da demonstração, extrato da operadora, integrações externas e validação com usuários reais. Alertas de armazenamento configuráveis em 70/85/95%, sem agendador institucional ativo.
