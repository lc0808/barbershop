# Regras de agendamento

Regras oficiais de negócio. Valores marcados como _configurável_ ficam nas configurações do estabelecimento e podem ser alterados pelo admin no painel.

## Estabelecimento

- Uma instalação atende **um** estabelecimento, com um fuso horário (IANA, ex.: `America/Sao_Paulo`).
- Idioma pt-BR, moeda R$. Sem pagamento online: o preço do serviço é só informativo.
- Nome, logo, cores, endereço, contatos (WhatsApp, Instagram) e textos da página inicial são editados pelo admin em **Configurações**.

## Equipe e acesso

- **Admin (dono):** acessa tudo — agenda de todos, serviços, profissionais, bloqueios, configurações e relatórios.
- **Profissional:** acessa só a própria agenda e os próprios bloqueios.
- Login por e-mail e senha. Clientes não têm conta.

## Serviços e profissionais

- Serviço: nome, descrição opcional, duração (múltipla de 5 min), preço informativo, ativo/inativo.
- Cada profissional tem a **própria lista** de serviços que realiza.
- O cliente pode escolher **vários serviços** num mesmo agendamento, com o mesmo profissional; a duração é a soma.
- O cliente pode escolher **"qualquer profissional"**: entre os que realizam todos os serviços escolhidos e estão livres no horário, o sistema escolhe o que tem **menos agendamentos naquele dia** (empate → ordem de cadastro).

## Horários

- Horário de trabalho por profissional e por dia da semana, com um ou mais intervalos (ex.: 09:00–12:00 e 13:00–19:00).
- Bloqueios (folga, férias, feriado) por profissional ou para o estabelecimento todo, com início e fim.
- **Grade** de início dos horários: 15 min (_configurável_: 5, 10, 15, 20, 30 ou 60).
- **Antecedência mínima:** 1 h (_configurável_).
- **Janela de agendamento:** até 30 dias à frente (_configurável_).
- **Intervalo entre atendimentos:** 0 min (_configurável_), aplicado depois de cada atendimento.
- Um horário é oferecido se o atendimento inteiro (duração + intervalo) cabe dentro do horário de trabalho, sem cruzar bloqueio nem outro agendamento ativo. O intervalo após o último atendimento do turno pode ultrapassar o fim do turno.
- Agendamentos `cancelado` liberam o horário; `confirmado`, `concluído` e `não compareceu` ocupam.

## Cliente

- Informa **nome** (2–60 caracteres) e **WhatsApp** (celular brasileiro, normalizado para E.164) — obrigatórios — e uma **observação** opcional (até 280 caracteres).
- No máximo **2 agendamentos futuros ativos** por telefone (_configurável_). Agendamentos criados pela equipe não contam para esse limite.
- O agendamento entra **confirmado** direto.
- Ao confirmar, o cliente vê a tela de confirmação com: botão **Salvar na agenda** (arquivo `.ics`), botão **Falar no WhatsApp** da loja e o **link de gerenciamento**.
- Pelo link de gerenciamento o cliente pode **remarcar** ou **cancelar** até **2 h antes** do início (_configurável_). Depois disso, só falando com a loja.
- Remarcar mantém serviços e cliente; troca dia/horário (e opcionalmente o profissional). O horário antigo só é liberado se o novo for confirmado.

## Painel

- A equipe cria agendamentos pelo painel (cliente que ligou ou chegou), podendo ignorar a antecedência mínima, mas **nunca** a sobreposição.
- Status: `confirmed` → `completed` | `no_show` | `cancelled`. Só agendamentos já iniciados podem virar `completed` ou `no_show`.
- Cancelamento registra quem cancelou (cliente ou equipe).

## Relatórios (módulo posterior)

Só números que ajudam o profissional a decidir algo:

- **Faturamento estimado** do período (soma dos preços dos atendimentos concluídos), por profissional.
- **Taxa de faltas** e clientes com faltas repetidas.
- **Ocupação** da agenda por dia da semana e faixa de horário (onde vale abrir mais horário ou fazer promoção).
- **Clientes sumidos:** quem costumava vir e não volta há mais de N dias, com botão para chamar no WhatsApp.
