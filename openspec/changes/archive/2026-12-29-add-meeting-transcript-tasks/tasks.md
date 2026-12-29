## 1. Backend de extração

- [x] 1.1 Criar `supabase/functions/ai-handler/meetingExtraction.ts` com prompt, declaração da ferramenta, delimitação da transcrição e validação dos itens (máximo 30, sem recompensa inventada)
- [x] 1.2 Criar `meetingExtraction.test.ts` cobrindo validação, limite de tamanho, delimitadores no texto e resposta sem chamada de ferramenta
- [x] 1.3 Em `ai-handler/index.ts`, adicionar o modo `meeting-extract` com autenticação, limite `ai:meeting`, fallback de modelos, resposta JSON e sem log do conteúdo

## 2. Interface

- [x] 2.1 Criar `src/components/workwall/MeetingTranscriptDialog.tsx` com colar ou enviar arquivo, contador de caracteres, aviso de privacidade e estados de carregamento, erro e vazio
- [x] 2.2 Adicionar a revisão dos rascunhos: edição, seleção, tipo, beneficiário, executores e marcação de incompletos
- [x] 2.3 Implementar o casamento de nomes com membros e o aviso de duplicata
- [x] 2.4 Implementar a criação sequencial com resultado por item, sem recriar os já criados e sem fechar durante o envio
- [x] 2.5 Em `src/pages/WorkWall.tsx`, adicionar o botão que abre a ferramenta e atualizar o mural após criar
- [x] 2.6 Adicionar as traduções em `src/locales/pt` e `src/locales/en`

## 3. Verificação

- [x] 3.1 Testes do componente: nada é criado sem confirmação, falha parcial, nova tentativa e nome ambíguo
- [x] 3.2 Executar testes, lint dos arquivos alterados e build
- [x] 3.3 Testar com uma transcrição real e uma de 100.000 caracteres, e conferir a tela no navegador

## 4. Destaque e legenda

- [x] 4.1 Migração `activities.origin` e gravação em `api-work`
- [x] 4.2 Cartão destacado em roxo com etiqueta, e legenda de cores no mural
- [x] 4.3 Publicar a migração e o `api-work`, e conferir no navegador
