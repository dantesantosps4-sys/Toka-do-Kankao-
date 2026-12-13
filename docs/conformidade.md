# Conformidade empresarial, jurídica e segurança digital

> Isto não substitui um advogado. Os textos publicados são modelos de boa-fé, em revisão.
> Checklist público (sem indexação): `/conformidade`. Fonte dos itens: `public/js/legal.js` (`ITENS`).

## O que o site realmente faz com dados (base da Política de Privacidade)
- Pedido/checkout: montado no navegador; só sai do aparelho quando o cliente envia a mensagem pelo WhatsApp. O servidor **não** grava pedidos.
- Armazenamento local: `kk_cart_v2` (necessário), `kk_consent_v1` (necessário), `kk_form_v1` (preferências, só com aceite). Cookie HTTP `kk_sid` só para login administrativo.
- Servidor: tabelas `privacy_requests` (Canal do titular) e `security_log` (login ok/falho, solicitações do titular; sem senhas, tokens ou texto das mensagens; retenção 6 meses, limpeza automática).
- Sem analytics, sem pixels, sem scripts/fontes de terceiros (CSP `default-src 'self'`).

## Dados da empresa — NÃO publicados até confirmação do dono
Candidato encontrado em agregadores de terceiros (não é fonte oficial): TIBERIO CARVALHO MELO LTDA, fantasia TOCA DO KANKAO CONSTRUCOES, CNPJ 06.139.129/0001-61, Rua São Sebastião, 20, Centro, Monsenhor Tabosa/CE. Pendentes: conferir na Receita Federal, qual estabelecimento (matriz/filial) opera a loja virtual, e-mail de contato/encarregado (DPO), prazo de entrega, foro, política própria de trocas (corte sob medida, tintas tingidas).

## Segurança (auditoria)
HTTPS na Vercel; HSTS 1 ano; CSP restritiva; X-Frame-Options DENY; nosniff; Referrer-Policy; Permissions-Policy; COOP same-origin; cookie de sessão HttpOnly+SameSite=Strict+Secure; CSRF no admin; bloqueio após 6 tentativas de login/15 min; formulário do titular com isca anti-robô e limite de 5/h por IP. Não alteradas: RLS/migrações no Supabase (o app acessa via servidor; revisão de RLS recomendada em tarefa própria, sem migração destrutiva).

## Imagens e fontes (item 9 do vídeo)
- Montserrat (`public/fonts`): licença SIL OFL 1.1 — uso e redistribuição livres.
- Logo e mascote Kankão: criados/fornecidos pelo dono — **comprovar autoria/cessão**.
- Fotos de produtos: origem a confirmar (fabricantes/fornecedores/próprias) — **verificar direito de uso**.

## Registros de acesso (Marco Civil, art. 15)
Prazo mínimo de 6 meses para provedores de aplicação; o `security_log` cobre eventos de segurança e a Vercel mantém os logs HTTP. Validar com advogado se isso basta.
