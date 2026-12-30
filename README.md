# UpItQ

Plataforma para organizar, preparar e agendar vídeos para TikTok, Instagram e YouTube.

## Estado atual
A interface está publicada no Cloudflare Pages e usa uma API Pages Functions com Cloudflare D1 para guardar os metadados dos rascunhos.

- Os rascunhos são persistidos no D1 e recarregados ao abrir a página.
- A separação atual é feita por um identificador aleatório guardado no navegador. Isto é uma etapa beta, não substitui autenticação: não use para dados confidenciais nem como multiusuário seguro.
- O vídeo permanece no computador; apenas nome, título, legenda, plataformas e data são guardados. O upload real de mídia ainda não existe.
- Não há OAuth nem publicação automática nas redes sociais.

## Configuração obrigatória do Cloudflare D1
1. No Cloudflare Dashboard, abra **Workers & Pages → D1 SQL Database** e crie um banco chamado `upitq-db`.
2. Abra o banco, vá em **Console** e execute todo o SQL de `migrations/0001_create_posts.sql`.
3. Abra **Workers & Pages → Overview → upitq → Settings → Functions → D1 database bindings**.
4. Adicione um binding com **Variable name** `DB` e selecione o banco `upitq-db`.
5. Salve e faça um novo deploy (ou aguarde o deploy automático após este commit).

Sem o binding D1, a API retorna erro 503 e os rascunhos não serão guardados.

## Arquivos
- `index.html`: interface.
- `styles.css`: visual.
- `app.js`: interação e chamadas à API.
- `functions/api/posts.js`: API para listar e salvar rascunhos.
- `migrations/0001_create_posts.sql`: estrutura do D1.

## Próximas etapas
Autenticação real e autorização no servidor, upload de vídeos para R2, integrações OAuth, publicação e agendamento confiáveis via Worker/Cron.
