## MODIFIED Requirements

### Requirement: Lista de requisitos para confirmar tarefa
Quando o botão de confirmar tarefa ou demanda estiver visível porém desabilitado, o sistema MUST exibir junto a ele uma lista de requisitos de confirmação, indicando para cada um se está satisfeito ou não. A lista MUST conter ao menos um requisito não satisfeito (a causa do bloqueio). Os textos MUST usar linguagem simples, descrever o que o usuário precisa fazer ou entender, e não expor termos técnicos (nomes de campos, métodos internos, códigos). A lista MUST NOT ser exibida quando o botão estiver habilitado.

Além disso, quando o usuário logado for um executor impedido de confirmar seu próprio trabalho, a interface MUST identificar claramente quem são as pessoas elegíveis para confirmar a tarefa registrada:
- No método `requester_approval`, a mensagem ou detalhe do requisito MUST exibir o nome do solicitante/beneficiário responsável pela confirmação (indicando também que administradores podem aprovar).
- No método `community_consensus`, a mensagem ou detalhe do requisito MUST explicitar que a confirmação pode ser realizada por qualquer membro da comunidade que não seja executor da atividade.

#### Scenario: Executor não pode confirmar o próprio trabalho em aprovação do solicitante
- **WHEN** um usuário que é executor da tarefa, sem ser o solicitante nem administrador, abre uma tarefa em validação com `validation_method = requester_approval`
- **THEN** o botão de confirmar está desabilitado
- **AND** a lista mostra como não satisfeito um requisito que indica que a confirmação deve ser feita pelo solicitante/beneficiário, informando explicitamente o nome deste (ex.: "Apenas o solicitante [Nome] ou um administrador pode confirmar")

#### Scenario: Executor não pode confirmar o próprio trabalho em consenso comunitário
- **WHEN** um usuário que é executor da tarefa abre uma tarefa em validação com `validation_method = community_consensus`
- **THEN** o botão de confirmar está desabilitado
- **AND** a lista mostra como não satisfeito um requisito indicando que outro membro da comunidade que não participou da execução precisa confirmar a tarefa

#### Scenario: Usuário já confirmou
- **WHEN** um usuário que já confirmou a tarefa a abre novamente
- **THEN** o botão está desabilitado
- **AND** a lista mostra como não satisfeito o requisito "Você ainda não confirmou esta tarefa"

#### Scenario: Requisitos satisfeitos aparecem junto aos pendentes
- **WHEN** a lista é exibida e alguns requisitos estão satisfeitos
- **THEN** cada requisito satisfeito aparece com indicação visual de concluído, distinta dos pendentes

#### Scenario: Botão habilitado
- **WHEN** o usuário pode confirmar a tarefa
- **THEN** o botão está habilitado e a lista de requisitos não é exibida

#### Scenario: Idioma
- **WHEN** o usuário usa o idioma inglês ou português
- **THEN** as indicações de quem pode confirmar a tarefa são exibidas no idioma selecionado
