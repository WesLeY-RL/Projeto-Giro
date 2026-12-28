# Armazenamento e backup

Módulo independente do frontend. Executa em Node.js moderno (20+). Não contém credenciais e não acessa uma conta real nos testes.

## Decisões de capacidade

- Os 15 GB são referência de planejamento; o backend usa o limite e uso agregados efetivamente retornados pela API Drive v3 `about.get`, inclusive consumo de outros serviços Google. Se a API não fornecer ambos, rejeite novos compromissos até reconciliar.
- A distribuição editável de 60/15/10/5/10 é aplicada à capacidade após descontar consumo externo ao GiroZelo. Arquivos sem empresa identificada continuam comprometendo o espaço. Cota, uso, uploads em andamento e reserva são considerados.
- Cotas promocionais sugeridas em MB decimais: 50 Essencial, 100 Starter, 200 Gestão, 300 Business. São separadas dos limites comerciais previstos. Só conceder após `grantDecision`, com capacidade verificada.
- `uploadDecision` preserva consultas a 100% e restringe uploads não essenciais a 95%. As reservas de upload/cota devem ser criadas atomicamente na base, sob lock/CAS, com expiração e reconciliação de bytes após a operação. As funções puras não criam reserva persistente sozinhas.
- `growthForecast` usa regressão linear de observações dos últimos 30 dias, exige três pontos com pelo menos 24 horas, projeta uso absoluto de 90/180/360 dias e trata crescimento anormal. Não inventa previsão sem dados suficientes.

Referência da API oficial: https://developers.google.com/drive/api/reference/rest/v3/about/get e https://developers.google.com/drive/api/reference/rest/v3/about.

## Job e notificações

`runStorageCheck` consulta cota, mantém histórico e prepara alertas agregados. O repositório deve implementar lease de execução, armazenamento de histórico, estado e outbox transacional. Invoque o job num agendador servidor a cada seis horas, inclusive com o proprietário offline (pendente de implantação). Use identificadores dos eventos como chaves únicas na outbox. Um dispatcher deverá entregar e-mails ao contato institucional configurado, registrar falhas, aplicar retentativa com backoff e deduplicação. Após subida de limite ou redução de uso, as condições deixam de estar ativas. Alertas críticos podem repetir após 24 horas. Não há aquisição automática de armazenamento.

## Backup

`createPersonalBackup` exige principal proprietário, AAL2 e autorização de backup separada do login, específica para aquela empresa. `createInstitutionalBackup` exige identidade técnica distinta, vinculada à finalidade institucional. Os campos de identidade são verificados na camada de autenticação/autorizações do servidor antes das chamadas. Nunca os aceite de um corpo HTTP sem verificação.

Snapshots são projetados dos módulos permitidos e devem excluir campos secretos na consulta de origem. A função valida nomes de campos conhecidos de credenciais, mas não substitui uma projeção explícita de colunas por módulo. Compressão gzip, AES-256-GCM com IV aleatório, metadados autenticados e IDs de tenant/conta vinculados ao envelope. A verificação do SHA-256 facilita detectar corrupção, enquanto o GCM protege a autenticidade mesmo se adulterarem o SHA. O snapshot usa chave de 32 bytes fornecida por cofre de segredos/KMS. Nunca persista a chave com o arquivo de backup. Rotacionar e preservar chaves antigas de forma segura.

`previewPersonalRestore` e `previewInstitutionalRestore` apenas verificam e devolvem conteúdo para revisão. Antes de efetivar a restauração, autentique novamente, confirme a operação, gere um backup do estado atual e aplique migração compatível/atômica. A cópia não deve sobrescrever dados automaticamente. `nextBackupAt` fornece frequência diária, semanal e mensal (30 dias).

## Bloqueios para homologação real

1. Configurar credenciais e OAuth da conta Drive institucional e habilitar API no projeto Google. Para backup pessoal, fluxo OAuth separado com consentimento e escopo mínimo; token revogado impede novos backups.
2. Criar os metadados de cotas/pastas/arquivos, leases e outbox na base transacional. Verificar ownership de cada objeto e projeções dos snapshots.
3. Implantar job, armazenamento de chaves e dispatcher, upload/download autenticado de envelopes e cópia institucional independente. Não execute backups nem envie alertas a usuários reais durante a homologação simulada.
4. Implementar interface do Control Center e tela de consumo por empresa. A API deve consultar apenas registros autorizados.
5. Fazer testes de restauração em sandbox e verificar consumo real. Retenção, compactação avançada de imagens, deduplicação de objetos, limpeza segura e sincronização ficam para a fase de armazenamento remoto; não são resultados já comprovados.

## Testes locais

```sh
node --test backend/storage/storage.test.mjs
```
