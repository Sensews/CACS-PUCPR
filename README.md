# CACS PUCPR

Site do Centro Academico de Ciberseguranca da PUCPR.

O projeto contem paginas institucionais, blog, agenda de CTFs, matriz curricular e uma loja em formato de catalogo. Produtos e postagens sao gerenciados por um painel protegido por login Google via Firebase.

## Tecnologias

- HTML, CSS e JavaScript no frontend
- Firebase Authentication para login admin com Google
- Cloud Firestore para produtos da loja
- Cloud Firestore para postagens e rascunhos do blog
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

## Blog

A pagina principal exibe ate seis postagens publicadas da colecao `blog_posts`. O conteudo completo abre em um modal, sem sair da home.

No painel admin, a aba **Blog** permite criar, editar, publicar, despublicar e remover postagens. Documentos com `published: false` sao rascunhos e nao aparecem publicamente.

A home tambem possui inscricao por e-mail com confirmacao e descadastro. No plano Spark, o envio acontece pelo Google Apps Script em `apps-script/`; nenhuma senha de e-mail e usada ou exposta ao navegador. Consulte [FIREBASE_SETUP.md](FIREBASE_SETUP.md) para publicar o servico.

## Admin

O painel `pages/admin-loja.html` usa Firebase Authentication com Google e administra tanto a loja quanto o blog.

Para uma conta conseguir cadastrar, editar ou remover produtos, o UID dessa conta precisa existir como documento na colecao `admins`.

Exemplo:

```text
admins/{UID_DA_CONTA_GOOGLE}
```

As regras recomendadas do Firestore estao em [FIREBASE_SETUP.md](FIREBASE_SETUP.md).

## CTF

A pagina `pages/ctf.html` le o cache local em `data/ctftime-events.json`. A API do CTFtime nao permite chamadas diretas do navegador por CORS.

Para atualizar a agenda pelo terminal, execute:

```powershell
node scripts/update-ctftime.mjs
```

Em uma rede que exige proxy configurado nas variaveis de ambiente, use:

```powershell
$env:NODE_USE_ENV_PROXY='1'; node scripts/update-ctftime.mjs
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
