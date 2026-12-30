# UpItQ

Plataforma para organizar vídeos para redes sociais.

## Arquitetura atual
- Cloudflare Pages: hospedagem do frontend.
- Supabase Auth: login Google.
- Supabase Postgres: metadados dos rascunhos.
- Supabase Storage: arquivos de vídeo privados.

## Configuração Supabase
1. O projeto deve ter o provedor Google habilitado em Authentication → Sign In / Providers.
2. Em Authentication → URL Configuration, Site URL deve ser `https://upitq.pages.dev` e Redirect URLs deve incluir `https://upitq.pages.dev/**`.
3. O bucket privado `upitq-videos` deve existir. Configure o limite do bucket para 50 MB e tipos de vídeo permitidos.
4. Execute o SQL completo de `migrations/0002_supabase_posts_and_storage.sql` no SQL Editor.
5. O frontend usa a URL do projeto e a chave publishable, que é pública por definição. Nunca inclua a secret/service_role key no navegador ou no GitHub.

## Estado e limitações
- Login Google e gravação de posts são implementados no frontend com Supabase JS.
- Os vídeos são enviados ao bucket privado e cada usuário só pode acessar sua própria pasta via RLS.
- O limite de 50 MB por vídeo é intencional para respeitar a configuração gratuita atual.
- A migração dos registros antigos do D1 ainda precisa ser feita; os dados antigos continuam preservados no Cloudflare D1.
- Não há publicação automática real no YouTube, Instagram ou TikTok. A data salva é metadado de agendamento, não um job que publica sozinho.
- Plano gratuito tem limites de armazenamento, transferência e uso. Não há garantia de operação ilimitada sem custos.
