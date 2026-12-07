## MODIFIED Requirements

### Requirement: Economia Surreal e Provas
O sistema SHALL garantir o reconhecimento do valor do trabalho através da moeda Surreal, com evidências físicas opcionais, estendendo as recompensas a todos os executores envolvidos. O envio de prova (foto) é opcional para concluir a tarefa, e a conclusão ou registro do trabalho efetua o pagamento imediatamente sem etapa de aprovação ou confirmação.

#### Scenario: Envio de Prova Georreferenciada
- **WHEN** o executor clica em "Concluir Tarefa" e, opcionalmente, anexa uma foto.
- **THEN** quando uma foto é anexada, o sistema SHALL capturar as coordenadas de GPS no momento do upload, concluir a tarefa diretamente como `completed` e efetuar o pagamento; quando nenhuma prova é anexada, o sistema SHALL concluir a tarefa e efetuar o pagamento mesmo assim.

#### Scenario: Pagamento Virtual (Wallet)
- **WHEN** o executor conclui uma tarefa em execução ou um membro registra um trabalho realizado.
- **THEN** o sistema SHALL marcar a atividade como `completed` imediatamente e creditar o valor TOTAL em Surreais correspondente na carteira (Wallet) de **CADA UM** dos executores vinculados à atividade (via reserva de Surreais do beneficiário membro ou emissão da Tesouraria), registrando as transações no ledger de forma vinculada ao ID da atividade correspondente, sem aguardar confirmação ou aprovação.
