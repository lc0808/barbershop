---
spec: web-redesign
module: booking
status: approved
---

# Spec — redesign profissional do site público (apps/web)

Substitui a identidade "B · Barbearia" (condensada, caixa alta, monoespaçada, letreiro, senha) por uma direção profissional aprovada no canvas de design ("Direção profissional"), com as cores do poste de barbeiro. Comportamento, rotas, contratos e regras da spec `public-site` continuam valendo; muda a apresentação e alguns textos.

## Tokens

Revisado de novo em 14/12/2026 (paleta **tabaco e terracota**): o verde-garrafa brigava com o vermelho do poste e da logo. Tokens semânticos: `brand` #2B211C (base escura: faixa do rodapé, selo da logo, seleção), `brand-soft` #3B2E27, `action` #B04A25 (terracota: botões, links de ação, listras da logo), `action-dark` #923C1D, `brass` #C2A06A, `brass-light` #D9BF91 (texto sobre a base escura), fundo `paper` #FAF7F2 e `mist` #F1EAE0; `red` #B3282D fica só para erro e cancelamento. Versão anterior: verde-garrafa (`forest` #1E3B2F, azulejo e couro de poltrona antiga) no lugar do azul-marinho, fundo claro quente (`paper` #FBF9F5, `mist` #F2EDE5), `cognac` #8A4B22 e `brass` #B8955A como detalhe, vermelho #B3282D só nas ações. Preto com dourado foi descartado por ser o visual mais comum do setor. Fotos do estabelecimento (topo, serviços, salão) vêm de `GET /public/business` (`images`); a demo usa fotos do Unsplash (`apps/web/public/demo/CREDITS.md`). A tabela abaixo é da primeira versão.

| Token   | Valor     | Uso                                                         |
| ------- | --------- | ----------------------------------------------------------- |
| `paper` | `#FFFFFF` | Fundo                                                       |
| `mist`  | `#F3F5F8` | Faixas alternadas, fundo do fluxo                           |
| `line`  | `#E2E6EC` | Bordas e divisórias                                         |
| `ink`   | `#162033` | Texto                                                       |
| `muted` | `#5A6477` | Texto secundário (contraste ≥ 4.5:1 no branco e no `mist`)  |
| `navy`  | `#17294D` | Estrutura: faixa de endereço/horários, etapa atual, marca   |
| `red`   | `#C4262E` | Ações: botão principal, horário escolhido, links de agendar |

- Tipografia: Instrument Sans (auto-hospedada), uma família; títulos 600 com tracking −2%, frase normal, nunca caixa alta; números tabulares.
- Sem: monoespaçada, rótulos em caixa alta, "01/02/03", separador "·", seta "→" em botões, palavra colorida no título, slogans.
- Vermelho e azul são configuráveis por estabelecimento no futuro (painel); nesta entrega ficam como tokens.

## Movimento

O elemento memorável é o poste de barbeiro (vermelho, branco, azul). A marca usa um ícone de poste parado; as listras aparecem na etapa atual do fluxo. O resto é quieto. Testados e descartados: pulso, linha de corte, poste animado na marca e divisórias com o poste entre seções.

| Efeito             | Quando                                      | Como                                                                  |
| ------------------ | ------------------------------------------- | --------------------------------------------------------------------- |
| Etapa atual        | Fluxo                                       | Segmento com as listras do poste (estático)                           |
| Passada de máquina | Ao escolher um horário                      | Preenchimento vermelho da esquerda (clip-path, 260 ms, interrompível) |
| Brilho da navalha  | Hover no botão principal (só mouse)         | Reflexo atravessa uma vez (700 ms, ease-out)                          |
| Horários chegando  | Quando a lista de próximos horários carrega | Entrada em cascata curta (opacidade + 8 px, 280 ms, 0/50/90/120 ms)   |
| Confirmação        | Uma vez, logo após agendar                  | Selo de 0.9 → 1 com opacidade e visto desenhado                       |
| Clique             | Todo botão e link-botão                     | `scale(0.97)` no `:active`, 160 ms                                    |

Curva padrão `cubic-bezier(0.23, 1, 0.32, 1)`. Com `prefers-reduced-motion`, nada se move (só opacidade).

## Telas

- **Início:** cabeçalho (marca, Serviços, Equipe, Endereço e horários, Agendar horário); hero com status aberto/fechado, título, texto, dois botões, endereço e pagamento; cartão "Próximos horários" com abas dos serviços (até 4) e até 4 horários com o profissional; serviços em lista (nome, descrição, duração, preço, Agendar); equipe; faixa azul com endereço, "Como chegar", WhatsApp e horário da semana com hoje destacado.
- **Fluxo (passos 1–4):** cabeçalho com marca e etapas nomeadas (desktop) ou "Etapa N de 4" com barra (celular); conteúdo num cartão; resumo fixo na lateral (≥ 1024 px) ou barra inferior (celular) com serviços, profissional, data/horário, total e a ação.
  - Passo 3: semana com setas (de hoje até o horizonte), cada dia com a contagem de horários livres ou "fechado"; escolher um horário marca-o e libera "Continuar".
- **Agendamento (`/agendamento/:token`):** "Horário confirmado" (com `?novo=1`) ou o status; data por extenso; serviços, profissional, local, total; Adicionar à agenda; Enviar para o WhatsApp (o cliente manda o link para si); "Precisa mudar?" com prazo, Remarcar e Cancelar (confirmação inline); fora do prazo, "Fale com a barbearia". Código curto discreto no rodapé do cartão.
- **Remarcar:** mesmo seletor de semana e horários, resumo com o horário atual e o novo, "Confirmar novo horário".
- **404:** "Página não encontrada" e "Voltar ao início".

## Testes

- Componentes e E2E existentes atualizados para os novos textos e estrutura; mesmos cenários.
- Layout + axe em 360/768/1440 (e fluxo em 360/390/1440) continuam obrigatórios; prints revisados antes do commit.

## Regras de tela

- Escolher um dos próximos horários no início abre uma janela de conferência (dia, horário, profissional, serviço, total) com "Continuar" para os dados e "Escolher outro horário"; horário, profissional e serviço têm "Alterar", e há "Adicionar outro serviço", cada um abrindo o passo correspondente com o resto já preenchido; fecha com Esc, no fundo ou no X e devolve o foco.
- Os passos levam adiante o que já foi escolhido: mudar os serviços mantém profissional e dia (só o horário sai, porque a duração mudou); trocar de profissional mantém o dia e só mantém o horário se for o mesmo profissional, que aparece destacado.
- As abas de serviço do cartão ficam numa linha só; se não couberem, rolam na horizontal.
- Equipe com foto do profissional (`photoUrl`); sem foto, a inicial sobre o verde.
- Sem data na URL, a escolha de horário abre no primeiro dia aberto a partir de hoje.

## Fora do escopo

Fotos da equipe e foto de capa (dependem do cadastro no painel), cores configuráveis pelo painel.
