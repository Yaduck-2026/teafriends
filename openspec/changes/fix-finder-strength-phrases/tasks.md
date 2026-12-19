# Tasks

## 1. 重現問題

- [x] 1.1 在 `tests/browser/checks/base.mjs` 加入強度說法的檢查：想要回甘強（回甘「很高」，Top 1 不是四季春烏龍茶）、回甘強一點（回甘「偏高」）、香氣強（有推薦結果，香氣「很高」）、苦一點／澀一點（苦度／澀度「偏高」）、少苦一點（苦度「偏低」）；驗證：修正前執行 `npm run test:browser -- base`，這些新檢查都失敗，原有檢查全部通過

## 2. 補口味規則

- [x] 2.1 在 `index.html` 的 `finderKnowledge.colloquialTasteRules` 補上規格列出的說法（回甘、香氣、苦度、澀度），不改 `rules`、解析流程、相似度與茶款資料；驗證：`npm run test:browser -- base` 全部通過，包含 1.1 的新檢查與原本和原站逐字比對的 7 組輸入

## 3. 整體確認

- [x] 3.1 跑完整檢查；驗證：`npm test` 與 `npm run test:browser` 全部通過
- [x] 3.2 更新 README「瀏覽器檢查」表格中 `base` 的說明，加上強度說法；驗證：README 的說明和 base.mjs 實際檢查的項目一致

## Workflow follow-up

- 使用者確認後再 commit；推送前先問使用者。
- 歸檔 change，並把 delta spec 同步到 `openspec/specs/tea-finder-site/spec.md`。
