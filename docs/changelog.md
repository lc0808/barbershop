# Changelog

## Não lançado

### Adicionado

- Aviso de servidor acordando: na hospedagem gratuita a API dorme sem uso; se a primeira resposta passar de 3 s, o site e o painel explicam a espera e o aviso some sozinho.
- Deploy: `render.yaml` (API no Render), build da Vercel em `apps/web/vercel.json` e guia de publicação com Neon em `docs/personalizacao.md`. `TRUST_PROXY=true` faz os limites por IP usarem o IP do visitante atrás do proxy.
- Fotos pelo painel, fase (d), só para administradores: foto do profissional (com preto e branco opcional), fotos do topo, dos serviços e do espaço em **Configurações**, e tela **Galeria** com envio, descrição, estilo, profissional, ordem e exclusão (até 60). Enquadramento arrastando ou pelo teclado com zoom, redução no aparelho e progresso do envio. A API (`/admin/images`, `/admin/gallery`, `/admin/professionals/:id/photo`, `/admin/settings/images`) guarda as fotos no Postgres em WebP sem metadados, entrega em `/public/images/<id>.webp` com cache imutável e apaga as que ficam sem uso.
- Painel da equipe, fase (c), só para administradores, no menu **Mais**:
  - Serviços (`/admin/services`): lista por categoria, ordem, criação e edição com combo, quem faz e desativação (sem excluir).
  - Profissionais (`/admin/professionals`): cadastro, ordem, serviços, aviso de quem está sem horários e desativação com prévia dos agendamentos futuros e lista para remarcar ou cancelar; o acesso dele ao painel cai junto.
  - Acessos ao painel (`/admin/staff`): login de profissional ou admin com senha provisória mostrada uma vez, nova senha e desativação, que encerram as sessões; nunca fica sem admin ativo.
  - Configurações (`/admin/settings`): dados da barbearia e regras de agendamento com explicação de cada uma; o fuso fica só para leitura.
  - Perguntas frequentes (`/admin/faq`): criar, editar, excluir e ordenar.
- Painel da equipe, fase (b): menu Agenda, Folgas e Horários (barra no rodapé no celular, abas no desktop).
- Folgas e bloqueios (`/admin/time-off`): por profissional ou da barbearia inteira, dia todo ou trecho de horas, com motivo; prévia dos agendamentos que ficam dentro e lista para remarcar ou cancelar cada um. Tocar num bloqueio na agenda mostra os detalhes e permite excluir.
- Expediente semanal (`/admin/professionals/:id/hours`, só admin): até 3 turnos por dia, folga, copiar para os outros dias, validação no aparelho e prévia dos agendamentos que ficam fora do horário.
- Novo agendamento pelo painel avisa quando o WhatsApp já tem cadastro (`GET /admin/customers/lookup`): preenche o nome ou alerta que outro nome troca o do cliente.

### Corrigido

- O horário de funcionamento não mostra mais "Fechado" em todos os dias enquanto os dados carregam.
- O link da marca no topo tem nome para leitores de tela enquanto os dados da barbearia carregam.
- Agenda do painel: respiro acima e abaixo da grade; o último horário não fica mais sobre a borda nem cortado.
- Expediente semanal: "Copiar para outros dias" abre uma escolha dos dias e só aplica ao confirmar, em vez de sobrescrever todos os dias de trabalho.
- Agendamento: marcar um combo que contém outro (ex.: corte + barba + sobrancelha) desmarca o combo menor, que passa a aparecer como incluído.
- Formulários do menu **Mais**: campos lado a lado alinhados mesmo quando só um tem dica, prévias de foto com a mesma altura, listas de opção com a mesma altura e seta dos campos, e espaço entre o título e o primeiro campo das janelas.
- Cartão compacto da agenda informa o status (concluído, faltou, cancelado) também em texto para leitores de tela, não só pela cor.
- Painel da equipe em `/painel` (fase a): login por e-mail e senha com sessão de 14 dias, agenda do dia em colunas por profissional no desktop e em lista no celular, detalhes com WhatsApp do cliente, novo agendamento, remarcar, cancelar e marcar concluído ou falta. Profissional vê só a própria agenda.
- API do painel (`/admin/auth/*`, `/admin/agenda`, `/admin/slots`, `/admin/bookings/*`), comando `admin:create` e login de teste no seed de desenvolvimento; guia em `docs/personalizacao.md`.
- O site chama a API por `/api` no próprio domínio (repasse no Vite e rewrite na Vercel).
- Paleta tabaco e terracota no site público, com tokens semânticos (`brand`, `action`) no lugar de nomes de cor; vermelho só para erro e cancelamento.
- Faixas de botões que rolam (próximos horários, filtros da galeria, índice de serviços) ficam dentro dos limites, com borda esmaecida e encaixe; próximos horários com todos os serviços.
- No passo 1, marcar um combo desmarca as partes dele, que ficam travadas com "Incluso em <combo>" (sem cobrar o mesmo serviço duas vezes).
- Perguntas frequentes (`GET /public/faq`) numa seção antes do rodapé, com atalho para o WhatsApp, e nota do Google no topo (`reviews` em `GET /public/business`), só quando configurada.
- "Onde estamos" completo (`location`, `paymentMethods`, `amenities` e `booking.lateToleranceMin` em `GET /public/business`): referência, estacionamento, mapa do OpenStreetMap, rotas no Google Maps e no Waze, formas de pagamento e comodidades com ícone, tolerância de atraso e prazo para remarcar ou cancelar.
- Serviços agrupados por categoria, com o que está incluso, selo "Mais pedido" e combos com a economia em relação aos serviços separados (`category`, `includes`, `popular`, `comboOf` em `GET /public/services`); mesmo selo e economia no passo 1. Índice das categorias com o menor preço, numa coluna que acompanha a rolagem em telas grandes.
- Galeria de trabalhos no início (`GET /public/gallery`): filtro por estilo, foto ampliada com navegação por teclado e "Agendar com" o profissional; 8 fotos gratuitas do Unsplash na demo.
- Perfil da equipe: especialidade, tempo de profissão, Instagram, "Ver trabalhos" (filtra a galeria) e "Agendar com" direto no cartão.
- Foto de cada profissional (`photoUrl` em `GET /public/professionals`) na equipe, no passo de profissional e nos próximos horários.
- Janela de conferência ao escolher um dos próximos horários no início, antes de seguir para os dados, com "Alterar" em horário, profissional e serviço e "Adicionar outro serviço", levando ao passo com o resto já preenchido.
- Fotos do estabelecimento (`images` em `GET /public/business`: topo, serviços e salão), com fotos de demonstração no seed, e paleta verde-garrafa, conhaque e latão no site público.
- Novo visual do site público (spec `web/booking/redesign`): paleta azul e vermelha do poste de barbeiro, Instrument Sans, próximos horários com o profissional no início, semana com a quantidade de horários por dia, resumo lateral no fluxo e confirmação com envio para o WhatsApp.
- Estrutura do monorepo (api, web, contracts, core), CI e regras de pureza do domínio.
- Cálculo de horários livres (`computeAvailableSlots`): expediente com intervalos, grade, duração somada, intervalo entre atendimentos, agendamentos e bloqueios, antecedência mínima, janela de agendamento, fuso do estabelecimento e horário de verão.
- Banco PostgreSQL com Drizzle, migrations e restrição que impede dois agendamentos sobrepostos do mesmo profissional.
- API pública de agendamento: horários livres (`GET /public/slots`), confirmação (`POST /public/bookings`) e arquivo de agenda (`GET /public/bookings/:token/ics`).
- Barbearia de demonstração via `db:seed` e desenvolvimento local sem Postgres instalado (PGlite).
- Gerenciamento pelo link do cliente: consultar (`GET /public/bookings/:token`), cancelar e remarcar até 2 h antes, com troca atômica de horário.
- Testes de concorrência contra Postgres real no CI.
- Catálogo público: `GET /public/business` (com horário de funcionamento), `/public/services` e `/public/professionals`; endereço e contatos configuráveis no banco.
- Site público: página inicial com próximos horários reais, status aberto/fechado no fuso da barbearia, tabela de serviços, equipe e rodapé com contatos configurados; página 404.
- Fluxo de agendamento em 4 passos (serviços, profissional, dia e horário, dados) com estado na URL; conflito de horário volta ao passo 3 sem perder nome e telefone.
- Senha do agendamento (`/agendamento/:token`): confirmação, salvar na agenda, avisar no WhatsApp, remarcar e cancelar pelo link.
- E2E com Playwright: sem rolagem horizontal e acessibilidade (axe) em 360, 768 e 1440 px.

### Corrigido

- A escolha de horário abre no próximo dia aberto quando hoje o estabelecimento está fechado.
- Máscara do celular no formato `(11) 98765-4321`.
- Agendamentos simultâneos no mesmo horário podiam responder `INTERNAL` (deadlock no Postgres) em vez de `SLOT_TAKEN`; gravações do mesmo profissional agora entram em fila.
