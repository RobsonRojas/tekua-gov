## Context

`ai-handler` atende o Oráculo e o assistente do mural com Gemini (`@google/generative-ai` 0.11.4). Ele trunca a última mensagem em 2000 caracteres, lê apenas a primeira parte da resposta e registra os argumentos das ferramentas em log, por isso o fluxo de conversa não serve para transcrições. A criação é feita por `api-work` / `createActivity`: `beneficiaryId` ausente significa Tekuá (tarefa); um id de membro significa demanda com reserva de saldo. Ambas usam `type: 'task'`.

## Goals / Non-Goals

**Goals:**
- Extrair vários rascunhos de um texto longo sem gravar nada no servidor.
- Reaproveitar as regras de criação existentes.

**Non-Goals:**
- Ver proposal.md. Também ficam de fora projeto, categoria, protocolo e anexos, que se definem depois na edição.

## Decisions

- **Novo modo `meeting-extract` no `ai-handler`, em módulo próprio (`meetingExtraction.ts`)**, com retorno antecipado e resposta JSON simples. Reaproveita autenticação, escolha de modelo e fallback. Alternativas: nova Edge Function (duplicaria esse código); usar o modo conversa (trunca e loga o conteúdo).
- **Saída estruturada por uma única chamada de ferramenta** `propose_meeting_activities({ items: [] })`, procurada em todas as partes da resposta. Function calling já funciona na versão atual do SDK; o modo JSON exigiria atualizá-lo. Sem chamada ou com formato inválido, é erro. O servidor valida cada item e corta em 30.
- **Transcrição em `<meeting_transcript>`**, com instrução de que é apenas dado; delimitadores presentes no texto são neutralizados. A ferramenta só devolve rascunhos.
- **Limite próprio** `ai:meeting:<user>`, 5 por 600 s.
- **Nenhum nome de membro vai para o modelo.** O casamento de nomes e a detecção de duplicatas são feitos no cliente, com `normalizeSearchText`.
- **Arquivo lido no navegador** (`File.text()`); o servidor recebe só texto e revalida o limite.
- **Componente `MeetingTranscriptDialog`** separado do assistente, que continua restrito a uma tarefa por conversa.
- **Criação sequencial** no cliente, uma chamada `createActivity` por item, para o resultado ser individual e a reserva de saldo ser avaliada item a item. Alternativa: endpoint em lote, desnecessário para até 30 itens.
- **Executores** só para quem já pode atribuí-los nos formulários (administrador ou conselho).

- **Origem gravada em `activities.origin`** (`meeting` ou nulo), definida pelo `api-work` após criar. Falha nessa gravação não desfaz a criação. Isso substitui a previsão de não haver mudança no banco nem no `api-work`. Roxo foi escolhido por não ser usado no mural.

## Risks / Trade-offs

- [Dados pessoais enviados a terceiro] → aviso com ciência obrigatória, sem armazenamento nem log.
- [Criação em lote facilita gerar muitas tarefas pagas pela Tesouraria] → item a item revisado, máximo de 30; o pagamento continua exigindo confirmação do trabalho.
- [IA omite ou inventa itens] → trecho de origem visível e revisão obrigatória.
- [Fechar durante a criação deixa o lote parcial] → bloquear o fechamento enquanto cria.
- [Transcrição longa pode exceder o tempo da função] → testar com 100.000 caracteres antes de publicar e reduzir o limite se necessário.

## Migration Plan

Publicar `ai-handler` antes do frontend. Reverter é remover o botão; não há mudança de dados.
