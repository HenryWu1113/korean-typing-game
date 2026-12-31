## 語言

規格、ticket、詞彙表與 ADR 一律用繁體中文撰寫。程式碼識別字、檔名，以及 skills 會比對的固定字串（標籤、`Status:` 等欄位、`## Comments` 等標題）維持英文。

## Agent skills

### Issue tracker

Issue 與規格以本機 markdown 檔案存放在 `.scratch/<feature>/`。詳見 `docs/agents/issue-tracker.md`。

### Triage labels

沿用預設標籤：`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`。詳見 `docs/agents/triage-labels.md`。

### Domain docs

Single-context：repo 根目錄放一份 `GLOSSARY.md` 與 `docs/adr/`。詳見 `docs/agents/domain.md`。
