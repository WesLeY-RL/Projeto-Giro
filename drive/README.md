# GiroZelo individual com Google Drive
Execute `node scripts/build-drive.cjs` na raiz ou obtenha GiroZelo-Drive na seção de artefatos do GitHub Actions. A versão em docs é apenas a demonstração. Não usa Supabase, não exige criar tabelas nem usa o login do portal.

## Computador com Google Drive sincronizado
Abra Index.html no Chrome ou Edge, selecione Criar arquivo e escolha uma pasta privada sincronizada, por exemplo Aplicação → Empresas. Nas próximas sessões, use Abrir meu arquivo e selecione o mesmo JSON. Use apenas arquivos que você criou. A confirmação local não garante o envio para a nuvem. Verifique o estado no Drive antes de mudar de máquina. Não trabalhe em cópias simultâneas. Não abra o HTML no visualizador do Drive.

## Navegador e celular com Apps Script
Na conta proprietária, crie um projeto independente em https://script.google.com/. Copie Code.gs e adicione Index como HTML com o conteúdo de Index.html. Em Configurações, exiba o manifesto e copie appsscript.json, que ativa o serviço avançado Drive v3. Implante como aplicativo da Web executando como proprietário, acesso **Somente eu**. Verifique isso na tela de implantação. Autorize o acesso e abra o endereço /exec com a mesma conta.

Ao abrir, o projeto cria GiroZelo - Gestão privada/Gestao.json no Meu Drive do proprietário. A pasta nova evita pedir acesso a todo o Drive. Se quiser organizá-la em Aplicação, mova a pasta inteira para dentro de uma pasta restrita da mesma conta. Não troque o arquivo de pasta isoladamente. A versão local e o Apps Script não se sincronizam entre si. Escolha um modo por negócio. Não edite o JSON manualmente. O piloto Caixa.json anterior permanece independente.

## Limites
Uso individual. Arquivo de até 4 MB por empresa neste piloto, incluindo históricos. As planilhas são convertidas em registros, sem guardar os anexos originais. Carrinho ainda não finalizado e campos em edição não são gravados. A gravação substitui o estado completo. Em caso de conflito exporte uma cópia local, reabra o arquivo confirmado e confira os lançamentos antes de reaplicá-los. Cópias JSON contêm os dados legíveis. Mantenha-as privadas. Não há restauração automática, cofre de chaves, cobrança, multiusuário real ou cópia institucional independente. Não use o piloto como único registro financeiro.
