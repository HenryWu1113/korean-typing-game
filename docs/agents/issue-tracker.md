# Issue tracker：本機 Markdown

這個 repo 的 issue 與規格都是 `.scratch/` 裡的 markdown 檔案。

## 慣例

- 每個功能一個資料夾：`.scratch/<feature-slug>/`
- 規格放在 `.scratch/<feature-slug>/spec.md`
- 實作 issue 每張 ticket 一個檔案：`.scratch/<feature-slug>/issues/<NN>-<slug>.md`，從 `01` 開始編號，絕不把多張 ticket 合併成一個檔案
- Triage 狀態寫在每個 issue 檔案開頭附近的 `Status:` 行（可用的字串見 `triage-labels.md`）
- 留言與討論紀錄加在檔案最後的 `## Comments` 標題下

## 當 skill 說「publish to the issue tracker」（發布到 issue tracker）

在 `.scratch/<feature-slug>/` 下建立新檔案（資料夾不存在就先建立）。

## 當 skill 說「fetch the relevant ticket」（取得相關 ticket）

讀取指定路徑的檔案。使用者通常會直接提供路徑或 issue 編號。

## Wayfinding 操作

供 `/wayfinder` 使用。**Map** 是一個檔案，每張 ticket 各有一個**子檔案**。

- **Map**：`.scratch/<effort>/map.md`（內容為 Notes / Decisions-so-far / Fog）。
- **子 ticket**：`.scratch/<effort>/issues/NN-<slug>.md`，從 `01` 開始編號，問題寫在內文。`Type:` 行記錄 ticket 類型（`research`/`prototype`/`grilling`/`task`）；`Status:` 行記錄 `claimed`/`resolved`。
- **阻擋關係**：檔案開頭附近的 `Blocked by: NN, NN` 行。列出的檔案全部為 `resolved` 時，該 ticket 才算解除阻擋。
- **Frontier**：掃描 `.scratch/<effort>/issues/`，找出未結案、未被阻擋且無人認領的檔案；編號最小的優先。
- **認領**：開始任何工作前，先設定 `Status: claimed` 並存檔。
- **結案**：把答案加在 `## Answer` 標題下，設定 `Status: resolved`，再到 `map.md` 的 Decisions-so-far 加上一則脈絡指標（重點摘要 + 連結）。
