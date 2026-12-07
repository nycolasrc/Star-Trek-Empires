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

Abra [http://localhost:3000](http://localhost:3000), entre em **Multiplayer LAN** e clique em **Criar sala**. Envie o convite aos jogadores conectados à mesma rede. Eles também podem abrir o endereço de rede mostrado no terminal do anfitrião e digitar o código da sala. Cada jogador escolhe civilização e equipe. O anfitrião configura o mapa, os eventos e a quantidade de adversários IA.

Mantenha o servidor aberto durante a partida. Se o navegador de um jogador fechar, ele pode recarregar a sala na mesma aba ou sessão do navegador enquanto o servidor estiver ativo. Caso a conexão seja bloqueada, permita conexões ao servidor pela porta TCP 3000 na rede local.
