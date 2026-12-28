# GiroZelo — roteiro de implementação

Marco de 28/12/2026. Trabalho em branch separada. O documento de requisitos do usuário, com 32 seções, é o escopo integral. A tabela diferencia entregas locais de operação real.

| Fase | Estado | Entrega | Critério restante |
|---|---|---|---|
| 01 Diagnóstico | Realizado para este marco | GitHub Pages estático, revisão de versões, sessão local e compartilhamento do Drive | Medir Web Vitals e disponibilidade |
| 02 Infraestrutura | Parcial | Esquema PostgreSQL, adaptadores e configuração sem segredos | Criar Supabase de homologação e testar SQL real |
| 03 Autenticação | Parcial | Verificador de sessão, associações e UUID mestre/AAL2 | OAuth, cadastro, recuperação, MFA, sessões, convites, passkeys quando suportadas e provisionamento administrativo |
| 04 Segurança e LGPD | Parcial | RLS, papéis, auditoria, segredos fora do Git e nove minutas | Testes RLS e concorrência reais, opt-ins, direitos dos titulares e revisão jurídica |
| 05 Armazenamento | Parcial | Adaptador de quota real, alocação, alertas, job e backup criptografado testados localmente | Tornar Drive privado, OAuth institucional/pessoal, criar diretórios, persistir quotas, agendar job e notificações, restaurar backup real |
| 06 Gestão | Parcial | Caixa integrado/turnos, pagamentos mistos, CSV/XLSX, modelos, mapeamento, deduplicação, serviços, reversão imediata, dashboard por plano, checklist | Persistência, compras/inventário, filiais/logística completas, exportação XLSX/PDF, importação transacional e testes visuais |
| 07 Monetização | Parcial | Catálogo, lançamento gratuito, regras de cupom, vales/créditos, adicionais, agendamento e adaptador Asaas Sandbox | Resgate e cota transacionais, checkout, assinaturas, conciliação real, inadimplência, reembolso/cancelamento e testes e2e |
| 08 Control Center | Parcial | Simulação preservada, receita simulada zerada; regras de domínio | Painel protegido por MFA, gestão comercial/financeira, suporte, notificações e infraestrutura |
| 09 Otimização | Parcial | Paginação de catálogo/histórico, agregação por dia, cache versionado, CSS adaptado e limite de importação | Métricas, carga, dispositivos, acessibilidade, fila e observabilidade |
| 10 Homologação | Pendente | Scripts locais, roteiro SQL e primeira execução do GitHub Actions aprovada | Provedores, e2e, isolamento real, recuperação, segurança e aprovação |

## Mapeamento das 32 seções

01–04 identidade institucional, Master Owner, Auth e onboarding; 05 e 15 gestão e dados; 06–10 e 16 planos, lançamento gratuito, benefícios, pagamentos e finanças do proprietário; 11–14 Drive, cotas, alertas e backup; 17–20 e 29 notificações, segurança, privacidade, Insights, suporte; 21–24 regras de atualizações, aceite e contratos; 25–28 hospedagem, infraestrutura, crescimento, desempenho e rollback; 30–32 roadmap, testes e execução econômica. O motor comercial agenda avisos com antecedência mínima interna de 30 dias; não autoriza cobranças. As nove minutas contratuais e LGPD estão em POLITICAS_MINUTAS.md; a revisão jurídica e a implementação efetiva dos controles permanecem pendentes.

## Próximo marco

1. Configurar ambiente Supabase de teste, Google Auth e identidade institucional verificada com MFA. Aplicar migração e executar casos SQL com usuários sintéticos.
2. Corrigir acesso público de edição da pasta Drive institucional, verificar capacidade real, criar diretórios privados por empresa e agendar monitor.
3. Ligar interface à persistência autenticada. Integrar cotas, versões comerciais, carteira, resgates e outbox em transações.
4. Autorizar Asaas no Sandbox e notificações, sem cobrança real; validar a jornada.
5. Revisar políticas jurídicas, testar, aprovar infraestrutura e publicar após autorização.

Metas ainda não mensuradas: LCP até 2,5 s, INP até 200 ms, CLS até 0,1, disponibilidade mensal 99,9% e WCAG 2.2 AA. Testes locais não substituem e2e, segurança ou integrações reais.

## Verificação do marco

- 24 testes unitários Node, seis verificações SQL estáticas e cinco scripts de regressão local.
- CI 52342097853, primeiro commit: concluído com sucesso.
- Regressões adicionais: pagamento misto, troco, fechamento com diferença, estorno bloqueado após fechamento, importação de serviços e reversão somente sem mudanças posteriores.
- Banco PostgreSQL real e serviços externos não exercitados; revisão visual em navegadores pendente.

