# Módulo de domínio comercial

Node.js, sem pacotes externos. Executar os testes com `node --test backend/comercial/comercial.test.cjs` a partir da raiz do projeto. Este módulo não chama processadoras, não cria assinaturas reais e não concede privilégios. Os cálculos usam inteiros em centavos, descontos em pontos-base e armazenamento em bytes decimais.

## Integração

- `INITIAL_CATALOG` é a configuração de semente da primeira versão, não uma tabela de preços vigente em produção. Carregue a versão imutável aceita pelo cliente do banco e use `quote`. Alterar uma versão exige criar outra.
- `INITIAL_MODE` começa em `launch_free`. Durante esse modo, a capacidade inicial efetiva por empresa é menor que a anunciada para a futura assinatura paga. Adicionais continuam limitados pela capacidade física. O modo gratuito nunca exige cartão.
- `quote` recebe plano, periodicidade, versão de catálogo, capacidade disponível e reserva da empresa, adicionais, benefícios vigentes, eventual cupom e créditos. O resultado é proposta ilustrativa. `benefit_direct` significa que o preço final é zero e não requer processador. Em todos os demais estados, `canCharge` permanece falso. A transição para cobrança depende de consentimento explícito e integração autenticada com o provedor.
- `ownerAuthorized`, `acceptedPaidContract`, `allowQuoteRepricing`, identidade, grupos, cupons, créditos, limites, data/hora e versões devem ser derivados de dados autorizados no servidor. Nunca aceite diretamente esses campos da requisição do navegador.
- Cupons fixos e percentuais, inclusive 100%, permitem aplicação na base ou adicionais e restrição por empresa, pessoa, plano e grupo. Benefícios gratuitos podem ter validade, capacidade adicional e unidades adicionais.
- Créditos são consumidos por vencimento, apenas dentro da empresa titular. Não há saque nem transferência.

## Operação atômica e persistência obrigatória

A prévia não é uma reserva de capacidade nem contabiliza o saldo de créditos. A futura rota de ativação precisa:

1. Identificar usuário e empresa pela sessão verificada. Exigir autorização para contratação, MFA para ações de Master e consentimento específico para operações pagas.
2. Localizar chave de idempotência, empresa e hash estável da solicitação normalizada (`payloadHash`). Rejeitar reaproveitamento de chave com payload diferente. Devolver o resultado gravado quando a chave já tiver sido usada com o mesmo payload. Criar chave exclusiva por empresa e operação.
3. Bloquear dentro de uma transação os registros da assinatura, versão de catálogo, saldo de carteira, resgates e capacidade de armazenamento. A quantidade disponível precisa ser calculada a partir da capacidade real e de compromissos vigentes. Executar novamente `quote` e `checkRedemption` com valores do banco.
4. Gravar resultado, consumo de crédito, origens, prazos de vencimento, reserva de capacidade e resgate como uma unidade atômica. Não ativar se capacidade comprometida exceder a física. Use constraints de unicidade para códigos, idempotência, lançamentos da carteira e resgates, inclusive o identificador da operação. `generateCode` fornece entropia, mas o banco garante a unicidade.
5. Para proposta paga, preserve a versão contratada, a aceitação e os períodos já pagos. Só grave solicitação pendente ao provedor pela fila transacional após autorização de cobrança. O webhook verificado e idempotente será a fonte de confirmação do provedor.
6. Cupons de upgrades devem primeiro validar a promoção e então selecionar o plano elegível para nova proposta. Sua recorrência, uso limitado e duração após resgate precisam ser mantidos pelo registro persistente.

`scheduleCommercialUpdate` calcula diferenças e lembretes internos com antecedência mínima de 30 dias. O chamador precisa validar a identidade reforçada, contratos e legislação aplicável, e agendar as notificações efetivamente. Não reprecifica contratos, não envia e-mail e não cobra valores.

Limitações desta etapa: sem adaptador SQL transacional do domínio comercial, checkout de processador, fila, carteira persistida, tela Control Center, alteração segura de identidade, renovação automática, benefícios de recorrência e cancelamento. O cálculo e validação locais são testados. Essas interfaces e dependências externas ainda exigem implementação e homologação.
