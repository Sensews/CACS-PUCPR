# Configuracao Do Firebase

Este projeto usa Firebase no plano gratuito para:

- login admin apenas com Google, via Firebase Authentication
- banco da loja no Cloud Firestore
- leitura publica dos produtos da loja
- escrita de produtos apenas para contas Google liberadas como admin

O frontend e HTML, CSS e JavaScript puro. Nao ha build lendo `.env`, entao os valores do Firebase precisam ficar em dois lugares:

- `.env`, para referencia local e deploy
- `scripts/firebase-config.js`, que e o arquivo realmente carregado pelo navegador

As chaves web do Firebase nao sao senha secreta. A seguranca fica nas regras do Firestore e nos dominios autorizados do Authentication.

## 1. Pegar As Chaves Do App Web

1. Abra o projeto no Firebase Console.
2. Entre em **Project settings**.
3. Em **Your apps**, clique em **Web app**.
4. Registre o app, se ainda nao existir.
5. Copie o objeto `firebaseConfig`.
6. Preencha `.env` com esses valores.
7. Preencha tambem `scripts/firebase-config.js`.

Exemplo:

```js
export const firebaseConfig = {
  apiKey: "sua-api-key",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxxxxxxxxxxxxxxxx",
};
```

## 2. Ativar Login Com Google

1. No Firebase Console, abra **Authentication**.
2. Clique em **Get started**, se ainda nao estiver ativo.
3. Va em **Sign-in method**.
4. Ative o provedor **Google**.
5. Escolha um email de suporte do projeto.
6. Salve.

Em **Authentication > Settings > Authorized domains**, confira os dominios permitidos:

- `localhost`, para teste local
- dominio final do site, quando for publicado

## 3. Criar O Firestore

1. No Firebase Console, abra **Firestore Database**.
2. Clique em **Create database**.
3. Escolha **Production mode**.
4. Escolha uma regiao.
5. Conclua a criacao.

O projeto usa estas colecoes:

- `store_products`: produtos da loja
- `blog_posts`: postagens publicadas e rascunhos do blog
- `admins`: usuarios Google autorizados a administrar

## 4. Regras Do Firestore

Em **Firestore Database > Rules**, use:

```txt
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }

    function isAdmin() {
      return signedIn()
        && exists(/databases/$(database)/documents/admins/$(request.auth.uid));
    }

    match /store_products/{productId} {
      allow read: if true;
      allow create, update, delete: if isAdmin();
    }

    match /blog_posts/{postId} {
      allow read: if resource.data.published == true || isAdmin();
      allow create, update, delete: if isAdmin();
    }

    match /blog_subscribers/{subscriberId} {
      allow read, write: if false;
    }

    match /admins/{adminId} {
      allow read: if signedIn() && request.auth.uid == adminId;
      allow write: if false;
    }
  }
}
```

Essas regras permitem que qualquer pessoa veja a loja e as postagens publicadas. Apenas admins podem ver rascunhos e gravar produtos ou postagens. O mesmo conteudo esta pronto para uso em `firestore.rules`.

## 5. Liberar O Primeiro Admin

1. Abra `pages/admin-loja.html` pelo site.
2. Clique em **Entrar com Google**.
3. Se a conta ainda nao for admin, a tela mostra o UID da conta.
4. Copie esse UID.
5. No Firebase Console, abra **Firestore Database > Data**.
6. Crie a colecao `admins`.
7. Crie um documento com o ID exatamente igual ao UID copiado.
8. Dentro do documento, adicione campos simples para controle, por exemplo:

```txt
email: "seu-email@gmail.com"
role: "admin"
createdAt: "2026-06-22"
```

Depois disso, recarregue o painel admin ou entre novamente com Google para revalidar a permissao.

## 6. Estrutura Dos Produtos

Cada documento em `store_products` usa o ID como slug do produto. O painel admin gera esse slug automaticamente a partir do nome.

Campos usados:

```txt
name: string
category: string
price: string
status: string
description: string
image: string
images: array de strings
featured: boolean
createdAt: timestamp
updatedAt: timestamp
updatedBy: string
```

As imagens podem ser caminhos do proprio site, como:

```txt
../Assets/Produtos/Garrafa.png
../Assets/Mascote/Mascote Casaco.svg
```

Ou URLs externas.

## 7. Estrutura Das Postagens

Cada documento em `blog_posts` usa o titulo convertido em slug como ID.

```txt
title: string
category: string
summary: string
content: string
coverImage: string
authorName: string
published: boolean
publishedAt: timestamp
createdAt: timestamp
updatedAt: timestamp
updatedBy: string
```

A pagina principal consulta apenas documentos com `published == true`. Os rascunhos ficam disponiveis somente no painel admin.

## 8. Inscricoes Por E-mail

No plano Spark, o Firebase Hosting publica apenas os arquivos estaticos. O envio de e-mail usa um aplicativo da web do Google Apps Script executado pela conta do CACS, sem Cloud Functions, Secret Manager ou senha de app.

- enviar uma confirmacao antes de ativar a inscricao
- guardar os inscritos nas propriedades privadas do Apps Script
- enviar um aviso quando o admin publica um post pela primeira vez
- oferecer um link individual de descadastro

O Apps Script envia pela conta que publicou o aplicativo. A senha de app do Gmail nao e usada. Revogue a senha que foi compartilhada anteriormente; nao gere outra para este projeto.

1. Entre em [script.google.com](https://script.google.com) com `ca.ciberseguranca@gmail.com` e crie um projeto.
2. Copie `apps-script/Code.gs` para o arquivo `Code.gs` do projeto.
3. Em **Configuracoes do projeto**, habilite a exibicao do manifesto e copie `apps-script/appsscript.json` para `appsscript.json`.
4. No editor, selecione a funcao `configure`, clique em **Executar** uma vez e autorize o acesso ao envio de e-mails e ao Firestore.
5. Abra **Implantar > Nova implantacao > Aplicativo da web**.
6. Escolha **Executar como: eu** e **Quem pode acessar: qualquer pessoa**.
7. Implante e copie a URL terminada em `/exec`.
8. Cole essa URL em `scripts/blog-service-config.js`.

A URL `/exec` e publica e pode ficar no JavaScript. Ela nao concede acesso a senha ou caixa postal. O pedido administrativo inclui o token atual do Firebase, e o Apps Script confirma no Firestore se o UID pertence a colecao `admins` antes de enviar avisos.

Ao alterar `Code.gs`, crie uma nova versao em **Implantar > Gerenciar implantacoes > Editar**. A conta Gmail gratuita tem uma cota diaria de destinatarios do Apps Script; este fluxo foi pensado para uma lista pequena do centro academico.

## 9. Publicar No Firebase Hosting

O `firebase.json` ja aponta o Hosting para este projeto e redireciona `/` para `pages/index.html`. Autentique a CLI e publique o site e as regras:

```powershell
npx firebase-tools@15.27.0 login
npx firebase-tools@15.27.0 deploy --only hosting,firestore:rules
```

Depois do primeiro deploy, confirme que `DEFAULT_SITE_URL` em `apps-script/Code.gs` corresponde ao dominio publicado. Se alterar esse valor, execute `configure` novamente e atualize a implantacao do Apps Script.

## 10. Teste Local

Como os scripts usam imports de modulo, abra o projeto por um servidor local, nao diretamente pelo arquivo `file://`.

Opcoes simples:

```powershell
python -m http.server 5600
```

Depois acesse:

```txt
http://127.0.0.1:5600/pages/loja.html
http://127.0.0.1:5600/pages/admin-loja.html
```

O projeto pode ser publicado em Firebase Hosting, GitHub Pages ou outro host estatico.
