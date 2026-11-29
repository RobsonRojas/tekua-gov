## Why

Quando uma demanda ou tarefa registrada é concluída e aguarda validação (`pending_validation`), o executor e outros membros veem a mensagem ou regra de que outra pessoa precisa confirmar a demanda (especialmente se o usuário logado é o executor, ou se o método de validação exige pessoas específicas como beneficiário/requisitante ou membros da comunidade). No entanto, a interface não explicita com clareza **quem são as pessoas elegíveis para confirmar** a demanda registrada (por exemplo: o beneficiário/solicitante específico, administradores, ou qualquer membro da comunidade não executor em consenso comunitário).

Mostrar explicitamente quem pode confirmar elimina dúvidas do executor ("quem pode aprovar meu trabalho?"), orienta sobre quem contatar e dá transparência ao processo de validação social ou de aprovação da demanda.

## What Changes

- Exibir na seção de validação / requisitos de confirmação (em `TaskDetail` e no componente `ConfirmRequirementsList` ou bloco informativo associado) quem são as pessoas elegíveis para validar a demanda registrada:
  - No método `requester_approval`: exibir explicitamente o nome e identificação do solicitante/beneficiário que deve aprovar a demanda (e que administradores também podem intervir se necessário).
  - No método `community_consensus`: esclarecer e listar que qualquer membro da comunidade (exceto os executores) pode confirmar, podendo exibir sugestões/membros ativos ou indicação de quórum comunitário.
- Atualizar a mensagem informativa de bloqueio/requisito para indicar claramente o beneficiário/solicitante ou os validadores elegíveis quando o usuário logado não puder confirmar (ex.: "Outra pessoa que não executou a tarefa precisa confirmar: [Nome do Beneficiário/Comunidade]").
- Adicionar suporte a i18n (pt/en) para os novos textos e indicadores.

## Capabilities

### Modified Capabilities
- `community-validation`: Expandir os requisitos da lista de requisitos e informações de validação para indicar explicitamente quem são os validadores elegíveis para confirmar a demanda de acordo com o método de validação (`requester_approval` exibindo o beneficiário/requisitante e administradores; `community_consensus` exibindo membros da comunidade não executores).

## Impact

- `src/components/work/ConfirmRequirementsList.tsx`: suporte a receber contexto da demanda/atividade (método de validação, beneficiário/requisitante, etc.) ou mensagem contextualizada indicando quem pode confirmar.
- `src/pages/TaskDetail.tsx`: repassar os dados necessários da atividade para a indicação de quem pode confirmar a validação da demanda.
- `src/locales/pt/translation.json` e `src/locales/en/translation.json`: novos rótulos e chaves de tradução.
- Testes unitários de `ConfirmRequirementsList` e `TaskDetail`.
