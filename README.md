# UpItQ

Plataforma para organizar vídeos para redes sociais.

## Arquitetura em migração (não destrutiva)
- Cloudflare Pages: frontend.
- Cloudflare D1: banco principal planejado para usuários e metadados.
- Google Identity Services / OAuth: autenticação planejada.
- YouTube Data API: upload direto do navegador para o YouTube e agendamento nativo.
- O envio do arquivo de vídeo não deve passar pelo corpo de uma requisição do Worker; o navegador fará o upload resumable diretamente ao endpoint do YouTube.

## Migração segura
1. O schema aditivo `migrations/0002_cloudflare_core.sql` cria `upitq_users` e `upitq_posts` sem alterar a tabela legada `posts`.
2. A tabela legada `posts` (D1) deve permanecer intacta até validar a importação e o vínculo de propriedade.
3. Os registros do Supabase devem ser exportados e importados para D1 após mapear cada `user_id` para a identidade Google correspondente. Não apagar o projeto Supabase nem o bucket antes da validação.
4. A autenticação e o CRUD do frontend só devem mudar para D1 depois de configurar e validar o Google Client ID e o binding D1 `DB` no Cloudflare Pages.
5. Os vídeos que já estão no bucket Supabase não serão apagados nesta fase. O novo fluxo de vídeos vai direto do navegador ao YouTube.

## Limites e custos
- A arquitetura deve permanecer no plano gratuito, sem adicionar cartão ou habilitar faturamento.
- Cloudflare Workers Free tem limites de requisições/CPU e D1 tem limites diários; verificar uso antes de ampliar a operação.
- O limite de corpo de requisição de Workers Free é 100 MB. Por isso, arquivos de 300 MB NÃO devem ser enviados através do Worker. Upload direto/resumable do navegador para o YouTube evita esse limite.
- Não usar R2 como requisito, pois a conta do usuário não deve cadastrar cartão.

## Estado atual
- O frontend publicado ainda usa Supabase Auth, Postgres e Storage.
- O endpoint `functions/api/posts.js` legado usa a tabela D1 `posts` e o header antigo `X-UpItQ-Client`; não tratar esse mecanismo antigo como autenticação segura.
- O schema Cloudflare novo foi adicionado de forma não destrutiva, mas ainda precisa ser aplicado no D1 e integrado ao frontend.
- Nenhuma migração de dados foi executada ainda. Supabase e D1 antigos permanecem como fontes preservadas.
- Não há publicação automática real implementada ainda. O upload direto e o agendamento do YouTube ainda precisam de OAuth, implementação e teste.
- Nunca incluir Google Client Secret, Supabase service_role key ou tokens privados no navegador, no GitHub ou em arquivos versionados.
