## 1. Backend Notification and Work API

- [x] 1.1 Add event `activity.confirmation_requested` to `supabase/functions/notify-engine/index.ts` with email, push, and in-app notification templates
- [x] 1.2 Implement `requestConfirmation` action in `supabase/functions/api-work/index.ts` with permission check, eligible recipient resolution, and invocation of `notify-engine`

## 2. Frontend UI and i18n

- [x] 2.1 Add translation keys in `src/locales/pt/translation.json` and `src/locales/en/translation.json` for "Pedir confirmação", feedback toast de sucesso e avisos
- [x] 2.2 Add "Pedir confirmação" button in `src/pages/TaskDetail.tsx` when task is in `pending_validation` and user is worker or requester, with loading state and success feedback

## 3. Testing and Verification

- [x] 3.1 Add unit tests for `requestConfirmation` in `api-work` / `notify-engine` test suite
- [x] 3.2 Add unit tests for the "Pedir confirmação" button and flow in `src/pages/TaskDetail.test.tsx`
- [x] 3.3 Run build and typecheck (`npm run build`) to ensure technical integrity
