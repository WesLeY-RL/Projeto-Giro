# GiroZelo • Desenvolvimento SaaS

Este pacote deriva do ponto de venda v1.9. Use dados fictícios. A demonstração e o caixa privado são independentes. Nenhuma venda digitada na página pública é enviada ao Drive. O piloto não cobra cartões, não emite documentos fiscais e não migra os dados da API local.

## Desenvolvimento e homologação

Esta versão em branch separada não foi publicada. Consulte [ROADMAP.md](ROADMAP.md), [ARCHITECTURE.md](ARCHITECTURE.md) e o [backend](backend/README.md). Execute `node scripts/check.cjs` para testes locais; o GitHub Actions executa SQL em PostgreSQL descartável com Auth simulado. Veja o [portal separado](portal/README.md) para homologar o provedor real. O fluxo de navegador gera GiroZelo-Demo com os arquivos estáticos de docs para teste local por sete dias. Extraia e abra index.html. O catálogo de preços é gerado com `node scripts/build-catalog.cjs`. O lançamento gratuito é o modo inicial de referência, sem cobrança nem contratação. O Drive institucional requer revisão de permissões e OAuth; mantenha os segredos fora do Git. O .env.example documenta as variáveis sem valores reais.

## 1. Demonstração pública anterior e piloto Apps Script

[Abrir painel](https://wesley-rl.github.io/Projeto-Giro/) · [Caixa clássico](https://wesley-rl.github.io/Projeto-Giro/caixa.html)

No perfil Proprietário, use o seletor no topo para experimentar Essencial, Starter, Gestão e Business. A mudança é simulada. Na demonstração desta branch, o novo caixa integrado abre e encerra turno em Vendas; o caixa clássico antigo continua acessível diretamente na URL de referência da versão publicada, com dados independentes. A Giro IA funciona por regras locais e os perfis não autenticam usuários. Para testar os planos, execute `node tests/planos.cjs`.


Este é o repositório único do piloto. A pasta [docs](docs/) contém a página estática. [privado](privado/) contém o código do Apps Script. [tests](tests/) contém os testes locais. A pasta privado só separa o código da publicação. Quem tem acesso ao repositório também pode ler esses arquivos. Mantenha dados, senhas e tokens fora do Git.

1. Abra docs/index.html no navegador para testar localmente.
2. Em [Settings → Pages](https://github.com/WesLeY-RL/Projeto-Giro/settings/pages), escolha Deploy from a branch, main e /docs. Salve. A disponibilidade em repositório privado depende do plano. Evite publicar a raiz do projeto.
3. Confira o endereço exibido após a implantação. Ao recarregar a página de demonstração, a simulação recomeça. Use o endereço privado do Apps Script separadamente.

O [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) restringe hospedagem comercial de SaaS. Reserve a página para demonstração. Para vender assinaturas, planeje uma hospedagem compatível e uma base transacional com isolamento por empresa.

## 2. Caixa individual no Google

1. Entre em [Apps Script](https://script.google.com/) com a conta dona do Drive. Crie um projeto independente chamado GiroZelo Piloto.
2. Em Configurações do projeto, habilite a exibição de appsscript.json no editor. Substitua o conteúdo desse arquivo pelo de privado/appsscript.json e salve. Em Serviços, confirme que o Drive v3 aparece uma vez. Se vinculou um projeto próprio do Google Cloud, habilite a API Google Drive nesse projeto.
3. Cole o conteúdo de privado/Code.gs no arquivo de código padrão. No botão + ao lado de Arquivos, escolha HTML e dê o nome Index. Substitua o conteúdo pelo de privado/Index.html. Salve os arquivos.
4. Clique em Implantar → Nova implantação → Aplicativo da Web. Execute como a sua conta e selecione Somente eu em quem tem acesso. Confirme os dois campos antes de implantar. Revise as permissões na conta Google. O script usa drive.file para os arquivos criados pelo aplicativo e solicitação externa para ler o arquivo na API do Google. Mantenha o projeto e a pasta privados.
5. Abra o endereço terminado em /exec com a mesma conta. A primeira consulta cria GiroZelo - Piloto privado/Caixa.json em Meu Drive. A mensagem Drive conectado indica que a leitura funcionou. Guarde o link nos favoritos. Para atualizar, edite a implantação existente e selecione uma nova versão.

## 3. Conferência antes do uso

Abra com R$ 50,00 e registre R$ 50,00 em vendas, com R$ 10,00 em dinheiro, R$ 20,00 no Pix e R$ 20,00 no cartão. Recarregue a versão privada e confira a permanência da venda. Feche com R$ 59,00. O esperado é R$ 60,00 e a diferença é de –R$ 1,00. Confira o histórico em Caixa.json. Em uma janela anônima sem login, verifique se o Google bloqueia o acesso ao caixa privado.

Se a gravação falhar, confira o histórico antes de repetir a operação. Use uma aba por vez. Os valores são inteiros em centavos e os horários são registrados em UTC. A pasta e o arquivo são identificados pelas propriedades GZ_FOLDER e GZ_FILE. Não edite o JSON manualmente. Faça cópias privadas periódicas. O piloto regrava o arquivo inteiro e limita novas vendas a menos de 3,95 MB, reservando espaço até 4 MB para fechamento. Ao se aproximar desse limite, planeje a migração antes de abrir outro turno. Essa limitação independe da capacidade da conta Google.

Para repetir os testes locais com Node.js 20 ou superior, execute na pasta extraída os dois comandos abaixo. Eles simulam navegador e Drive. A autorização e a persistência real precisam ser verificadas na conta.

```sh
node tests/publico.cjs
node tests/drive.cjs
```

[Configuração do Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Aplicativos da Web](https://developers.google.com/apps-script/guides/web) · [Serviço avançado do Drive](https://developers.google.com/apps-script/advanced/drive)
