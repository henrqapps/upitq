# UpItQ

Plataforma para organizar, preparar e agendar vídeos para TikTok, Instagram e YouTube.

## Estado atual
Primeira interface de demonstração preparada para Cloudflare Pages.

- Painel responsivo com identidade visual própria.
- Seleção local de vídeos e validação demonstrativa de formato/tamanho.
- Seleção de redes sociais.
- Validação de agendamento de 1 minuto a 7 dias.
- Rascunhos mantidos apenas em memória durante a sessão.

## Ainda não implementado
Login, banco de dados, upload remoto, OAuth, publicação automática, agendamento persistente, Worker/Cron e exclusão de dados. Nenhum vídeo é enviado e nenhuma rede social é acessada nesta versão.

## Deploy no Cloudflare Pages
1. Conecte este repositório ao Cloudflare Pages.
2. Framework preset: None.
3. Build command: deixe vazio.
4. Build output directory: `/` (raiz do repositório).
5. Salve e faça o deploy.

## Arquivos
- `index.html`: interface.
- `styles.css`: visual e responsividade.
- `app.js`: interações locais.

## Segurança
Nunca coloque tokens, segredos OAuth, chaves privadas ou credenciais de serviço no frontend. Integrações devem ser executadas no backend com autenticação e autorização no servidor.

## Próximas etapas
1. Implantar e validar interface no Pages.
2. Configurar autenticação.
3. Modelar dados e regras de acesso por usuário.
4. Implementar armazenamento seguro de vídeos.
5. Implementar OAuth por plataforma.
6. Implementar publicação, agendamento, retentativas, idempotência e logs.
7. Testar com contas de teste antes do lançamento.

Limites gratuitos e custos de armazenamento/tráfego de vídeo devem ser verificados antes do lançamento.