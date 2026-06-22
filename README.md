# CACS PUCPR

Site do Centro Academico de Ciberseguranca da PUCPR.

O projeto contem paginas institucionais, agenda de CTFs, matriz curricular e uma loja em formato de catalogo. A loja nao processa pagamento diretamente; ela serve para cadastrar e exibir produtos, com administracao protegida por login Google via Firebase.

## Tecnologias

- HTML, CSS e JavaScript no frontend
- Firebase Authentication para login admin com Google
- Cloud Firestore para produtos da loja
- API do CTFtime consumida pela pagina de CTF

## Estrutura

```text
Assets/             logos, mascotes e imagens do projeto
pages/              paginas do site
scripts/            scripts do frontend
styles/             CSS principal
FIREBASE_SETUP.md   passo a passo para configurar Firebase
```

## Setup Do Firebase

Crie o arquivo de ambiente local a partir do exemplo:

```powershell
copy .env.example .env
```

Preencha `.env` com os dados do app web do Firebase:

```env
FIREBASE_API_KEY=
FIREBASE_AUTH_DOMAIN=
FIREBASE_PROJECT_ID=
FIREBASE_STORAGE_BUCKET=
FIREBASE_MESSAGING_SENDER_ID=
FIREBASE_APP_ID=
```

Como este projeto nao usa bundler, copie os mesmos valores para `scripts/firebase-config.js`.

O passo a passo completo esta em [FIREBASE_SETUP.md](FIREBASE_SETUP.md).

## Rodando Localmente

Os scripts da loja usam imports ES Module, entao abra o site por um servidor local:

```powershell
python -m http.server 5600
```

Abra:

```text
http://127.0.0.1:5600/pages/index.html
```

Paginas principais:

- Home: `http://127.0.0.1:5600/pages/index.html`
- CTF: `http://127.0.0.1:5600/pages/ctf.html`
- Matriz curricular: `http://127.0.0.1:5600/pages/matriz.html`
- Loja: `http://127.0.0.1:5600/pages/loja.html`
- Admin da loja: `http://127.0.0.1:5600/pages/admin-loja.html`

## Loja

A pagina `pages/loja.html` le a colecao `store_products` no Firestore.

Cada produto possui:

- nome
- categoria
- preco
- status
- descricao
- imagem principal
- imagens adicionais
- destaque

No painel admin, as imagens sao cadastradas uma por linha. A primeira imagem vira a capa do produto.

Cada imagem pode usar um caminho local, como:

```text
../Assets/Produtos/Garrafa.png
```

Ou uma URL externa.

## Admin

O painel `pages/admin-loja.html` usa Firebase Authentication com Google.

Para uma conta conseguir cadastrar, editar ou remover produtos, o UID dessa conta precisa existir como documento na colecao `admins`.

Exemplo:

```text
admins/{UID_DA_CONTA_GOOGLE}
```

As regras recomendadas do Firestore estao em [FIREBASE_SETUP.md](FIREBASE_SETUP.md).

## CTF

A pagina `pages/ctf.html` tenta consultar a API publica do CTFtime. Como o navegador pode bloquear essa chamada por CORS, ela tambem usa o cache local em `data/ctftime-events.json`.

Para atualizar a agenda sem backend, gere novamente esse JSON a partir de:

```text
https://ctftime.org/api/v1/events/?limit=80
```

## Verificacao

Para checar sintaxe dos arquivos principais:

```powershell
node --check scripts/main.js
node --check scripts/ctf.js
node --check scripts/matriz.js
node --check scripts/matriz-data.js
node --check scripts/loja.js
node --check scripts/admin-loja.js
node --check scripts/firebase-config.js
```

## Observacoes De Deploy

- Configure o app web do Firebase antes de publicar.
- Ative Google em Firebase Authentication.
- Crie o Firestore em modo producao.
- Publique as regras do Firestore antes de usar o admin.
- Adicione o dominio final em **Authentication > Settings > Authorized domains**.
- O `.env` nao deve ser commitado.
