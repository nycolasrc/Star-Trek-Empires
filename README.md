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

Abra [http://localhost:3000](http://localhost:3000), entre em **Multiplayer LAN** e clique em **Criar sala**. Envie o convite aos jogadores conectados à mesma rede. Eles também podem abrir o endereço de rede mostrado no terminal do anfitrião e digitar o código da sala. Cada jogador escolhe a civilização, uma cor de frota exclusiva e uma equipe de 1 a 8. Participantes da mesma equipe são aliados. O anfitrião configura o mapa, os eventos e a quantidade de comandos IA e escolhe o nome, a civilização, a cor da frota, a equipe e a dificuldade de cada um.

Se o anfitrião tiver vários adaptadores, escolha no menu da sala o Wi-Fi ou a Ethernet que compartilha com os convidados. No Windows, execute `ipconfig` em outro terminal para conferir o endereço IPv4 desse adaptador. Para reiniciar o servidor, encerre com **Ctrl+C**, execute `python3 serve.py --lan` de novo e crie outra sala.

Se a porta 3000 estiver em uso, abra o servidor em outra porta. No PowerShell, por exemplo:

```powershell
$env:PORT = "3001"
py serve.py --lan
```

Abra `http://localhost:3001` no anfitrião e copie um novo convite da sala. No Linux ou macOS, use `PORT=3001 python3 serve.py --lan`.

Mantenha o servidor aberto durante a partida. Em uma queda de conexão, o jogador tem até dois minutos para retomar a sala na mesma sessão do navegador. Usar **Sair da partida** conta como rendição. Caso a conexão seja bloqueada, permita conexões ao servidor pela porta TCP escolhida na rede local. A porta padrão é 3000.

Em partida LAN, selecione um planeta identificado e use **Agrupar**, **Defender** ou **Atacar** para sinalizá-lo à sua equipe. O aviso no canto superior direito centraliza o mapa no planeta ao ser clicado. Os sinais duram 60 segundos de jogo.
