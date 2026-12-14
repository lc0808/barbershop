# Spec — site público e fluxo de agendamento (apps/web)

status: approved

Implementa o design aprovado no canvas (direção **B · Barbearia**: https://claude.ai/artifact/YTAdGC8KGfc2CXvN38eWED) sobre a API pública.

## Rotas

| Rota                    | Tela                                                                            |
| ----------------------- | ------------------------------------------------------------------------------- |
| `/`                     | Página inicial (B · Barbearia)                                                  |
| `/agendar/servicos`     | Passo 1 — serviços (múltipla escolha)                                           |
| `/agendar/profissional` | Passo 2 — profissional ou "qualquer um"                                         |
| `/agendar/horario`      | Passo 3 — dia e horário                                                         |
| `/agendar/dados`        | Passo 4 — nome, WhatsApp, observação                                            |
| `/agendamento/:token`   | Passo 5 / gerenciamento — senha, salvar na agenda, WhatsApp, remarcar, cancelar |
| `*`                     | 404 no mesmo estilo                                                             |

- O estado do fluxo fica **na URL** (`?servicos=id,id&profissional=id|any&data=YYYY-MM-DD&hora=ISO`): recarregar, voltar do navegador e compartilhar o link funcionam. Passo sem os dados anteriores redireciona para o primeiro passo que falta.
- Depois de confirmar, o front navega para `/agendamento/:token?novo=1` (mostra "Tá marcado."); sem `novo`, a mesma rota é a tela de gerenciamento.
- O token nunca vai para analytics, título da aba, logs do console ou `localStorage`.

## Dados

- `GET /public/business`, `/public/services`, `/public/professionals` (spec `catalog-read`), `GET /public/slots`, `POST /public/bookings`, rotas de gerenciamento.
- Cliente HTTP tipado com os schemas/tipos de `packages/contracts`; erros pelo `ErrorCode` → texto em pt-BR centralizado.
- TanStack Query: catálogo com `staleTime` de 5 min; horários sempre revalidados ao abrir o passo 3.
- Datas e horas exibidas **no fuso do estabelecimento** (`Intl.DateTimeFormat` com `timeZone` de `/public/business`), nunca no fuso do aparelho.
- `SLOT_TAKEN` / `SLOT_UNAVAILABLE` ao confirmar → volta ao passo 3 com aviso e lista atualizada, mantendo nome e telefone digitados.

## Comportamento por tela

- **Início:** "Próximos horários" mostra até 4 horários livres de hoje (ou do próximo dia com horário) para o primeiro serviço do catálogo, qualquer profissional; tocar num horário abre o passo 4 já com serviço, profissional e horário preenchidos. "Aberto agora · fecha 19h" vem de `openingHours`.
- **Passo 1:** pelo menos um serviço; resumo fixo embaixo com duração e preço somados.
- **Passo 2:** "Qualquer um" primeiro; profissional que não faz todos os serviços aparece desabilitado com o motivo.
- **Passo 3:** faixa de dias de hoje até `horizonDays` (rolagem horizontal), horários em grade por manhã/tarde/noite; sem horário no dia → mensagem e atalho para o próximo dia com horário.
- **Passo 4:** máscara de celular, validação igual à da API (nome 2–60, celular BR), mensagens inline acessíveis.
- **Senha:** número curto exibido = 4 últimos caracteres do id do agendamento em maiúsculas (ex.: `Nº 3F9A`); é só um identificador visual, não uma fila.
- **Gerenciamento:** mostra status, detalhes e o prazo; remarcar reaproveita o passo 3 (mesmos serviços); cancelar pede confirmação; ações somem quando `canChange` é falso, com o telefone da loja como alternativa.

## Visual e movimento

- Tokens do canvas: `#E7E4DE`, `#111111`, destaque `#FF5A1F` (vindo de configuração no futuro), Archivo (condensada) + JetBrains Mono, fontes auto-hospedadas (`@fontsource`).
- Animações: poste e faixas listradas, letreiro corrido, dígitos do painel virando ao carregar, títulos entrando ao rolar, transição entre passos. Todas desligadas com `prefers-reduced-motion`.
- Sem biblioteca de animação pesada: CSS + `IntersectionObserver`; avaliar `motion` só se a transição entre passos exigir.

## Responsividade (prioridade explícita)

- Mobile-first. Larguras de referência: **360, 390, 768, 1024, 1440**.
- Títulos com `clamp()`; nada de largura fixa em px além de ícones; sem rolagem horizontal da página em nenhuma largura (só em faixas que rolam de propósito).
- No celular a ação principal fica fixa embaixo, respeitando `env(safe-area-inset-bottom)`; toques ≥ 44 px.
- No desktop o fluxo de agendamento vira coluna central com o resumo ao lado.

## Acessibilidade

- Contraste AA, foco visível, navegação por teclado no fluxo inteiro, `aria-live` para erros e para "horário confirmado", labels reais nos campos, `lang="pt-BR"`.

## Testes

- **Unit (Vitest + Testing Library):** formatação de data/hora no fuso, máscara/validação de telefone, leitura e escrita do estado do fluxo na URL, mapeamento ErrorCode → mensagem.
- **Componentes (Testing Library + MSW):** cada passo — happy path, vazio, erro da API, redirecionamento por dado faltando; tela de gerenciamento com `canChange` verdadeiro e falso.
- **E2E (Playwright) contra a API real (PGlite + seed):** agendar do início ao fim; remarcar e cancelar pelo link; conflito de horário volta ao passo 3; tudo em 390 e 1440.
- **Responsividade:** teste que falha se `document.scrollingElement.scrollWidth > innerWidth` em 360/768/1440 para cada rota; screenshots das telas principais nas 3 larguras anexadas na entrega.
- **Acessibilidade:** `@axe-core/playwright` sem violações sérias nas rotas principais.

## Fora do escopo desta entrega

Painel da equipe, login, edição da marca pelo painel, envio de mensagens automáticas, PWA/offline.

## Definition of done

- Gate verde (lint, typecheck, unit, E2E) local e no CI; screenshots revisados; deploy de preview na Vercel apontando para a API.
- `docs/changelog.md`, README (como rodar web + api juntos) e bloco de entrega nesta spec.

## Entrega

- **Data:** 2026-12-13 · **branch:** `main`
- **Rotas extras:** `/agendar` redireciona para o passo 1; remarcar ganhou rota própria, `/agendamento/:token/remarcar` (mesmos serviços e profissional, escolha de dia e horário e confirmação num botão).
- **Conflito:** o rascunho (nome, telefone, observação) volta ao passo 3 pelo `state` da navegação, sem `localStorage`/`sessionStorage`.
- **Contraste:** laranja sobre o papel não atinge 3:1; títulos usam texto preto sobre faixa laranja.
- **Testes:** 53 unit/componente no web; 22 E2E (fluxo completo em 360/390/1440, conflito, layout + axe em home, passos 1–4, senha, remarcar, cancelado e 404).
- **Pendente:** deploy de preview (Vercel + API no Render) — aguarda decisão de hospedagem.
