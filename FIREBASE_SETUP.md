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

    match /admins/{adminId} {
      allow read: if signedIn() && request.auth.uid == adminId;
      allow write: if false;
    }
  }
}
```

Essas regras permitem que qualquer pessoa veja a loja, mas apenas admins gravem produtos.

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

## 7. Teste Local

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
