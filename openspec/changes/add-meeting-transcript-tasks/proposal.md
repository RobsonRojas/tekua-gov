## Why

Combinados feitos em reunião se perdem quando ninguém os registra no mural. Hoje é preciso cadastrar um a um, pelo formulário ou pelo assistente, que propõe uma tarefa por vez e limita a mensagem a 2000 caracteres.

## What Changes

- Nova ferramenta no work-wall: o membro cola ou envia a transcrição de uma reunião e a IA propõe uma lista de tarefas e demandas.
- Revisão obrigatória: o membro edita, escolhe e completa cada item (tipo, recompensa, beneficiário, executores) antes de criar.
- Criação em lote dos itens selecionados, pela mesma operação e com as mesmas regras dos formulários, com resultado por item.
- Aviso de privacidade antes do envio; a transcrição não é armazenada.
- Fora do escopo: gravar ou transcrever áudio e vídeo, integração com plataformas de reunião e editar atividades existentes.

## Capabilities

### New Capabilities

- `meeting-transcript-activities`: extrair de uma transcrição de reunião rascunhos de tarefas e demandas, revisá-los e criá-los no work-wall.

### Modified Capabilities

Nenhuma. O assistente do mural (`work-wall-assistant`) continua igual.

## Impact

- Frontend: `src/pages/WorkWall.tsx`, novo componente em `src/components/workwall/`, traduções pt e en.
- Backend: `supabase/functions/ai-handler/` (novo modo de extração). `api-work` passa a gravar a origem da atividade.
- Migração: coluna `activities.origin`. Sem novas dependências.
- A transcrição é enviada ao Google Gemini, já usado pelo sistema, e pode conter dados pessoais de participantes.
