# 領域文件

說明各 engineering skill 在探索程式碼時，該如何使用這個 repo 的領域文件。

## 探索之前，先讀這些

- repo 根目錄的 **`GLOSSARY.md`**
- **`docs/adr/`**：閱讀與即將處理的範圍相關的 ADR。

如果這些檔案不存在，**直接繼續，不必提起**。不要指出缺少檔案，也不要一開始就建議建立。`/domain-modeling` skill（透過 `/grill-with-docs` 與 `/improve-codebase-architecture` 觸發）會在詞彙或決策真正確定時才建立它們。

## 檔案結構

這是 single-context repo（以下 ADR 檔名僅為示意）：

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

## 使用詞彙表的用語

當輸出內容提到領域概念時（issue 標題、重構提案、假設、測試名稱），使用 `GLOSSARY.md` 定義的詞彙。不要改用詞彙表明確避免的同義詞。

如果需要的概念還不在詞彙表裡，這是一個訊號：可能是你在發明專案沒有使用的說法（請重新考慮），也可能是真的有缺口（記下來交給 `/domain-modeling`）。

## 標明 ADR 衝突

如果輸出內容與既有 ADR 牴觸，要明確指出，不要默默推翻：

> _與 ADR-0007（event-sourced orders）牴觸，但值得重新討論，因為……_
