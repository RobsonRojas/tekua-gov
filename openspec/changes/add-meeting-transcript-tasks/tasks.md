## 1. Backend de extração

- [ ] 1.1 Criar `supabase/functions/ai-handler/meetingExtraction.ts` com prompt, declaração da ferramenta, delimitação da transcrição e validação dos itens (máximo 30, sem recompensa inventada)
- [ ] 1.2 Criar `meetingExtraction.test.ts` cobrindo validação, limite de tamanho, delimitadores no texto e resposta sem chamada de ferramenta
- [ ] 1.3 Em `ai-handler/index.ts`, adicionar o modo `meeting-extract` com autenticação, limite `ai:meeting`, fallback de modelos, resposta JSON e sem log do conteúdo

## 2. Interface

- [ ] 2.1 Criar `src/components/workwall/MeetingTranscriptDialog.tsx` com colar ou enviar arquivo, contador de caracteres, aviso de privacidade e estados de carregamento, erro e vazio
- [ ] 2.2 Adicionar a revisão dos rascunhos: edição, seleção, tipo, beneficiário, executores e marcação de incompletos
- [ ] 2.3 Implementar o casamento de nomes com membros e o aviso de duplicata
- [ ] 2.4 Implementar a criação sequencial com resultado por item, sem recriar os já criados e sem fechar durante o envio
- [ ] 2.5 Em `src/pages/WorkWall.tsx`, adicionar o botão que abre a ferramenta e atualizar o mural após criar
- [ ] 2.6 Adicionar as traduções em `src/locales/pt` e `src/locales/en`

## 3. Verificação

- [ ] 3.1 Testes do componente: nada é criado sem confirmação, falha parcial, nova tentativa e nome ambíguo
- [ ] 3.2 Executar testes, lint dos arquivos alterados e build
- [ ] 3.3 Testar com uma transcrição real e uma de 100.000 caracteres, e conferir a tela no navegador
