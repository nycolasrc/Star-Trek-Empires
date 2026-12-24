# Star Trek Empires

Jogo de estratégia espacial em tempo real com galáxias procedurais, cinco civilizações, mineração orbital, comércio, pesquisa e combate.

## Jogar localmente

Use o Python 3 para gerar o jogo e iniciar o servidor local.

```sh
python3 build.py
python3 serve.py
```

Abra [http://localhost:3000](http://localhost:3000) no navegador. Também é possível abrir diretamente o arquivo `meridiano-estelar.html` gerado pelo build.

## Multiplayer na rede local

No computador anfitrião, use Python 3 e Node.js 18 ou superior.

```sh
python3 build.py
python3 serve.py --lan
```

Abra [http://localhost:3000](http://localhost:3000), entre em **Multiplayer LAN** e clique em **Criar sala**. No cliente Windows, os demais jogadores escolhem **Multiplayer LAN → Entrar em uma partida** e clicam em **Entrar** na sala encontrada. Salas abertas ficam visíveis para todos na rede local. A descoberta usa UDP 39335 na mesma sub-rede IPv4 privada e requer versões iguais. Se a rede bloquear a descoberta, use o convite manual. Pelo navegador, abra o endereço do anfitrião e escolha uma sala desse servidor ou informe o código. Cada jogador escolhe a civilização, uma cor de frota exclusiva e uma equipe de 1 a 8. Participantes da mesma equipe são aliados. O anfitrião configura o mapa, os eventos e a quantidade de comandos IA e escolhe o nome, a civilização, a cor da frota, a equipe e a dificuldade de cada um.

Se o anfitrião tiver vários adaptadores, escolha no menu da sala o Wi-Fi ou a Ethernet que compartilha com os convidados. No Windows, execute `ipconfig` em outro terminal para conferir o endereço IPv4 desse adaptador. Para reiniciar o servidor, encerre com **Ctrl+C**, execute `python3 serve.py --lan` de novo e crie outra sala.

Se a porta 3000 estiver em uso, abra o servidor em outra porta. No PowerShell, por exemplo:

```powershell
$env:PORT = "3001"
py serve.py --lan
```

Abra `http://localhost:3001` no anfitrião e copie um novo convite da sala. No Linux ou macOS, use `PORT=3001 python3 serve.py --lan`.

Mantenha o servidor aberto durante a partida. Em uma queda de conexão, o jogador tem até dois minutos para retomar a sala na mesma sessão do navegador. Usar **Sair da partida** conta como rendição. Caso a conexão seja bloqueada, permita conexões ao servidor pela porta TCP escolhida na rede local. A porta padrão é 3000.

Em partida LAN, selecione um planeta identificado e use **Agrupar**, **Defender** ou **Atacar** para sinalizá-lo à sua equipe. O aviso no canto superior direito centraliza o mapa no planeta ao ser clicado. Os sinais duram 60 segundos de jogo.

## Cliente Windows x64

Baixe o [instalador da versão estável mais recente](https://github.com/nycolasrc/Star-Trek-Empires/releases/latest/download/Star-Trek-Empires-Setup.exe) e consulte o [histórico de versões](https://github.com/nycolasrc/Star-Trek-Empires/releases). O instalador ainda não tem certificado de assinatura digital. Confira a origem antes de executar. O cliente inclui o motor do jogo e o servidor LAN, sem dependências externas para o jogador.

- **Jogar** abre o jogo local, inclusive sem conexão. F11 alterna a tela cheia.
- **Hospedar LAN** inicia o servidor na porta 3000. No menu do jogo, escolha Multiplayer LAN e crie a sala. Compartilhe o convite para os participantes abrirem no navegador da mesma rede. Use uma rede privada de confiança e mantenha o cliente aberto durante a partida.
- Ao iniciar, o cliente procura uma versão estável mais recente no GitHub. Se houver, escolha **Atualizar agora** para baixar e reiniciar, ou **Mais tarde** para jogar com a versão instalada.
- Os salvamentos pertencem ao perfil e à origem do jogo. Para trazer partidas do navegador ou trocar de modo, exporte o arquivo JSON e importe no destino. A atualização mantém o perfil do aplicativo.

### Compilar e distribuir

No Windows com Python 3 e Node.js 24, execute na raiz do projeto:

```powershell
npm ci
python build.py
npm run dist
node desktop/smoke.cjs
```

O instalador fica em `dist/Star-Trek-Empires-Setup.exe`. Para testar uma compilação no GitHub sem publicar, execute o fluxo **Cliente Windows** manualmente na branch main.

Para uma nova versão estável, atualize as novidades do launcher, incremente a versão com `npm version patch --no-git-tag-version` (ou minor/major), faça o commit e envie a tag correspondente, por exemplo `v1.0.2`. O GitHub Actions confere a versão, executa os testes, monta o instalador e abre o cliente Windows nos dois modos antes da publicação. Mantenha o instalador, o arquivo blockmap e o latest.yml juntos na mesma versão. Commits sem tag não disparam atualizações.

## Atualizações 1.0.3 a 1.0.6

- Em Conquista, todos os sobreviventes precisam ser aliados entre si para encerrar a partida por aliança. Com diplomacia desbloqueada, propostas entre humanos expiram após 60 segundos de jogo.
- Use a mesma versão do jogo em toda a sala. No modo local do cliente, Multiplayer LAN permite hospedar ou abrir um convite de uma rede privada. O launcher também permite procurar atualizações manualmente.
- Em Configurações, ajuste a taxa de quadros, o minimapa e os efeitos visuais. No modo individual, a cada cinco minutos de simulação o jogo grava uma das três cópias rotativas disponíveis em Carregar partida. Desativar a opção preserva as cópias existentes. O salvamento manual é separado. A exportação JSON usa névoa compactada e o leitor aceita os dois formatos.
- A IA pode atender alertas verdes e tenta se reorganizar após perdas. Se cancelar uma entrega em voo, a Apollo devolve os recursos ao chegar a uma Estação de Comando própria. A destruição ou assimilação da nave perde a carga. O cancelamento antes da partida restitui imediatamente os recursos.
- O Registro Estelar mantém até 500 ocorrências recentes por jogador, com filtros e contadores de perdas independentes. Em partidas anteriores a esta versão o total de estruturas perdidas começa ao carregar.

## Desempenho na versão 1.1.0

Durante a partida, F3 mostra FPS, tempo médio de simulação e desenho por quadro, pico de processamento e setores ocupados. O tempo de IA faz parte da simulação. Na LAN, o cliente mostra a visão local e a simulação continua no servidor.

O navegador pode usar Web Workers para compactar saves e antecipar rotas longas. Ordens simultâneas de grandes frotas podem começar em ondas. A simulação continua processando as batalhas fora da tela.

Execute na raiz com Node.js 24 para comparar o tempo de simulação em milissegundos, sem renderização.

- `node tools/benchmark.js 10` simula cerca de 20 minutos no Universo Profundo com sete IAs e um jogador inativo.
- `node tools/benchmark.js 10 --fleet` adiciona 2.000 fragatas em deslocamento, acima dos limites normais, durante 300 passos.
- Troque 10 por 1 para comparar com o mapa pequeno.

## Comando e estratégia na versão 1.2.0

- Selecione naves militares e abra **Postura**. A troca substitui as ordens atuais. O padrão mantém a lógica anterior. Agressivo persegue contatos, Defensivo protege uma área e Passivo evita confrontos quando livre. Manter posição atira em alcance. Para Escolta, clique em outra nave sua ou aliada. Retirada automática interrompe a ordem com até 25% de casco e procura a Estação de Comando mais próxima.
- Para uma **Patrulha**, marque de 2 a 12 pontos no mapa ou minimapa e clique em Patrulhar. A última etapa retorna à primeira. Uma nova ordem direta substitui a rota. Uma ordem enfileirada começa no próximo ponto. A patrulha orbital anterior continua disponível.
- A grade de setores usa de 4 a 8 colunas e linhas conforme o tamanho da galáxia. A1 corresponde a Alfa 1. Consulte o setor sob o cursor e os alertas de ataque.
- Cada civilização tem prioridades militares distintas. A IA avalia forças, instalações e atividade econômica observadas nos últimos 55 segundos. O histórico de ataques identificados, ajuda, alianças e rupturas vale durante a partida e acompanha o salvamento.
- Para ver coalizões e propostas de rendição, habilite a diplomacia e desbloqueie as equipes. Esses eventos podem ocorrer após dois minutos, fora de campanhas, Horda, Nave-mãe e Base súbita. Duas IAs ameaçadas podem suspender as hostilidades entre si por até dois minutos e priorizar o rival comum, sem compartilhar visão ou vitória. Uma IA cercada e com a base em estado crítico pode propor rendição. Há 45 segundos para decidir. O pagamento por neutralidade depende das ligas disponíveis. A opção de aliança exige confiança.
- **Qualidade gráfica adaptativa** nas configurações reduz partículas, brilhos e impactos após quedas sustentadas, com recuperação gradual. F3 mostra o nível atual. O ajuste é local e preserva a simulação.

## Atualizações do cliente 1.3

O launcher verifica o manifesto da última versão estável. A primeira passagem de clientes antigos ainda usa o instalador anterior. Na v1.3, mudanças de conteúdo usam blocos gzip de game.pack, com reaproveitamento local por SHA-256. O servidor pode responder com o pacote inteiro se não aceitar intervalos. A cópia ativa só muda após validação de todos os arquivos. O cliente verifica a assinatura Sigstore do fluxo windows.yml, inclusive offline, usando a raiz pública distribuída pelo pacote @sigstore/tuf. A assinatura do manifesto não é uma assinatura Authenticode do executável.

Para publicar, atualize a versão no package.json e no lockfile, descreva as novidades em release.txt e crie a tag vX.Y.Z correspondente. O fluxo de distribuição gera o índice base antes de empacotar e assina o manifesto usando a identidade do GitHub Actions. Para uma atualização de conteúdo, mantenha inalterados a pasta desktop, o servidor LAN, o Electron, as dependências de execução e as opções de empacotamento. Mudanças nessas partes exigem atualização do executável e reinício. A versão do jogo controla a compatibilidade LAN.

Para testar localmente, execute npm ci, python build.py e npm start. Para conferir a atualização incremental e a recuperação após corrupção, execute node tests/content.js após a compilação. A demonstração de progresso no navegador usa desktop/launcher.html#atualizar e não modifica arquivos.

### Continuidade na versão 1.4

Voltar ao launcher durante uma partida solo grava uma cópia separada em `continue.json` na pasta de dados do cliente. Fechar o jogo diretamente não cria essa cópia. A inicialização registra falhas em `startup.log`. Em atualizações completas iniciadas pela versão 1.4 ou posterior, o Windows tenta reabrir uma vez com o conteúdo de fábrica se a janela não aparecer. O mecanismo depende do Windows PowerShell. O botão Reparar procura uma cópia local íntegra e consulta o pacote publicado. Arquivos nativos danificados podem exigir reinstalação.

Na LAN, o anfitrião escolhe o prazo de reconexão, a pausa ou a substituição temporária por IA. A desconexão é detectada após 12 segundos. A IA devolve o controle ao reconectar dentro de 10 minutos. Sair explicitamente significa rendição. Para continuar em outro dia, use **LAN · Salvar** e feche a sessão sem sair individualmente. Há também uma cópia a cada dois minutos. Reinicie o servidor com a mesma versão e abra **Retomar sala** no mesmo navegador, perfil e endereço. Cada jogador precisa da própria sessão local. O anfitrião libera a pausa em **Retomar**.

A pasta `lan` nos dados do cliente (ou `~/.star-trek-empires/lan` no servidor independente) guarda uma cópia por código, incluindo credenciais da sala. Mantenha esses arquivos privados. Use apenas redes locais confiáveis. Uma recuperação pode descartar ações posteriores à última cópia.
