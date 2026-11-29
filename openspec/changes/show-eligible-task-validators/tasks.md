## 1. i18n and Confirm Requirements Utility

- [x] 1.1 Add translation keys for eligible validator messages in `src/locales/pt/translation.json` and `src/locales/en/translation.json` (distinguishing `requester_approval` with requester name vs `community_consensus`)
- [x] 1.2 Update `src/utils/confirmRequirements.ts` to accept optional parameters (such as `validationMethod`, `requesterName`) and return contextual requirements or parameters

## 2. UI Component Updates

- [x] 2.1 Update `src/components/work/ConfirmRequirementsList.tsx` to format requirement messages using translation parameters (or specific keys when validationMethod and requester name are provided)
- [x] 2.2 Update `src/pages/TaskDetail.tsx` to pass validationMethod and requester full name into `getConfirmRequirements` / `ConfirmRequirementsList`

## 3. Testing and Verification

- [x] 3.1 Update and add unit tests for `ConfirmRequirementsList` and `getConfirmRequirements` covering requester_approval and community_consensus cases
- [x] 3.2 Update and run `TaskDetail.confirmRequirements.test.tsx` and related tests
- [x] 3.3 Run build and typecheck (`npm run build`) to ensure technical integrity
