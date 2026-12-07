# Ativar a agenda compartilhada (Firebase)

Sem este passo, o site funciona em **modo demonstração**: os agendamentos ficam salvos só no navegador de quem marcou, e o pedido chega ao salão pelo WhatsApp. O painel do salão agora é um site separado (pasta `studio-flavinho-admin`) e, sem Firebase, não enxerga os agendamentos deste site. Cole o mesmo `firebaseConfig` no `js/config.js` dos dois.

Com o Firebase ligado, todas as clientes veem os horários realmente livres e o salão acompanha tudo no painel, de qualquer celular. O plano grátis (Spark) é suficiente para um salão. Leva uns 10 minutos.

## 1. Criar o projeto

1. Entre em https://console.firebase.google.com com uma conta Google.
2. Clique em **Criar um projeto** e dê um nome, por exemplo `studio-flavinho-hair`.
3. Pode desativar o Google Analytics. Clique em **Criar projeto**.
4. Não precisa trocar de plano: o Spark (grátis) já vem selecionado.

## 2. Registrar o site

1. Na página inicial do projeto, clique no ícone **Web** (`</>`).
2. Dê um apelido ao app, por exemplo `site`, e **não** marque o Firebase Hosting.
3. Vai aparecer um bloco chamado `firebaseConfig`. Deixe essa tela aberta, você vai copiar esse bloco no passo 5.

## 3. Ativar o Firestore (onde ficam os agendamentos)

1. No menu lateral, abra **Criação > Firestore Database** e clique em **Criar banco de dados**.
2. Escolha o local mais próximo (por exemplo `southamerica-east1`, São Paulo).
3. Escolha **Iniciar no modo de produção** e conclua.

## 4. Ativar o login e criar o usuário do salão

1. Abra **Criação > Authentication** e clique em **Vamos começar**.
2. Em **Método de login**, ative **E-mail/senha** e salve.
3. Na aba **Usuários**, clique em **Adicionar usuário**. Coloque o e-mail e uma senha forte que só o salão vai usar. Esse é o login do painel.

## 5. Colar a configuração no site

Abra o arquivo `js/config.js`, procure o campo `firebase: null` e troque pelo bloco que o Firebase mostrou, assim:

```js
firebase: {
  apiKey: "...",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "...",
  appId: "...",
},
```

Fica só o conteúdo entre as chaves, com a vírgula no final. Não precisa esconder a `apiKey`: ela é pública por natureza. Quem protege os dados são as regras do passo 6.

## 6. Publicar as regras de segurança

1. Em **Firestore Database**, abra a aba **Regras**.
2. Apague o que estiver lá e cole todo o conteúdo do arquivo `firestore.rules` desta pasta.
3. Clique em **Publicar**.

O que essas regras garantem:

- Qualquer pessoa pode ver quais horários estão ocupados (sem nome nem telefone) e criar um pedido pendente.
- Nome e WhatsApp das clientes só aparecem para quem entra no painel com o e-mail e a senha do salão.
- Só o salão confirma, conclui, cancela agendamentos e fecha horários.

## 7. Autorizar o endereço do site

Se o site for publicado num endereço próprio (por exemplo GitHub Pages), vá em **Authentication > Configurações > Domínios autorizados** e adicione esse endereço. Sem isso o login do painel pode falhar fora do computador local.

## 8. Testar

1. Abra o site, faça um agendamento de teste e veja o horário ficar ocupado.
2. Abra o painel (site `studio-flavinho-admin`), entre com o e-mail e a senha do passo 4 e confira se o agendamento aparece.
3. Confirme, conclua ou cancele o teste e remova depois.

## Se algo não funcionar

- **"Não consegui entrar"**: confira o e-mail e a senha criados no passo 4 e se o login por E-mail/senha está ativo.
- **Horários não aparecem para as clientes**: confira se as regras do passo 6 foram publicadas.
- **O painel pede índice**: não deve acontecer, as consultas usam só o campo de data.
