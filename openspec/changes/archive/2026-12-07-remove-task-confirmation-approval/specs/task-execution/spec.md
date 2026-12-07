## MODIFIED Requirements

### Requirement: Task Progress Management
O sistema SHALL permitir que o executor (worker) conclua a tarefa diretamente para o status `completed`, com ou sem evidências de trabalho — a evidência é opcional e sua ausência **MUST NOT** impedir a conclusão nem gerar erro. As evidências de trabalho, quando fornecidas, DEVEM ser exibidas em um modal integrado, garantindo que o usuário não seja redirecionado para outra aba durante a visualização.

#### Scenario: Completing task with multiple evidences
- **WHEN** o executor fornece um conjunto de arquivos ou links como evidência de conclusão.
- **THEN** o sistema SHALL mudar o status da tarefa diretamente para `completed`, armazenar todas as referências de evidência e executar o pagamento imediato aos executores.

#### Scenario: Completing task without evidence
- **WHEN** o executor conclui a tarefa sem anexar nenhuma evidência de trabalho.
- **THEN** o sistema SHALL mudar o status da tarefa diretamente para `completed` mesmo assim, sem exigir qualquer evidência, e executar o pagamento imediato aos executores.

#### Scenario: Viewing task evidence
- **WHEN** um usuário clica em uma evidência de trabalho na página de detalhes da tarefa ou no card de atividade.
- **THEN** o sistema SHALL exibir a evidência em um modal centralizado na mesma aba, sem abrir novas janelas ou abas.

### Requirement: Task State Change Events
O sistema SHALL emitir eventos de sistema rastreáveis sempre que o estado de uma tarefa for alterado.

#### Scenario: Emit event on claim
- **WHEN** um membro clica em "Assumir Tarefa".
- **THEN** o sistema SHALL garantir que a mudança de status dispare o gatilho de notificação para o solicitante.

#### Scenario: Emit event on completion
- **WHEN** o executor conclui a tarefa diretamente para `completed`.
- **THEN** o sistema SHALL garantir que os gatilhos de notificação e pagamento sejam disparados para as partes interessadas sem etapa de validação.

### Requirement: Conclusão em Passo Único
O sistema SHALL permitir que o executor conclua uma tarefa em execução diretamente para o status `completed` a partir do Mural de Trabalho e da página de detalhes da tarefa, sem etapa obrigatória de envio de prova e sem etapa intermediária de validação/confirmação. O sistema SHALL tratar a conclusão como um ato do executor (ou administrador) e SHALL rejeitar tentativas de conclusão por usuários não relacionados à atividade.

#### Scenario: Conclusão a partir do Mural de Trabalho
- **WHEN** o executor move uma tarefa em execução para a coluna de concluídas (`completed`) no Mural de Trabalho.
- **THEN** o sistema SHALL concluir a tarefa sem exigir anexo de evidência e sem etapa de validação.
- **AND** a tarefa SHALL aparecer diretamente na coluna `completed` e ter o pagamento executado.

#### Scenario: Conclusão a partir do detalhe da tarefa
- **WHEN** o executor de uma tarefa em execução aciona a ação de concluir na página de detalhes da tarefa.
- **THEN** o sistema SHALL concluir a tarefa diretamente para `completed` e executar o pagamento imediato, com ou sem evidência anexada.

#### Scenario: Conclusão por usuário não relacionado
- **WHEN** um usuário autenticado que não é executor nem administrador aciona a conclusão de uma tarefa em execução.
- **THEN** o sistema SHALL recusar a operação, mantendo a tarefa no estado de execução.

#### Scenario: Evidência posterior à conclusão
- **WHEN** o executor, solicitante ou administrador anexa evidência a uma tarefa que já foi concluída (`completed`).
- **THEN** o sistema SHALL armazenar a evidência e disponibilizá-la na visualização da atividade, sem alterar o estado `completed`.
