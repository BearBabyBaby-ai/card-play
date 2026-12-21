# card-play（熊寶卡牌對戰）接手說明

- 修改前必讀雲端「熊熊綜合系統」資料夾的〈各系統總表 版本 進度 規格 命名〉：https://docs.google.com/document/d/17N-Wezr-6sV7zQcbIITkZcsy1E88XdRBzcF-VAFZckE
- 修改流程：先把要改的檔案原樣備份到「更新記錄」資料夾 → 修改 → 推上 GitHub → 更新總表與更新紀錄。
- 獨立專案，不可和 bear-ro 的檔案、程式庫混在一起。
- 雲端資料夾：https://drive.google.com/drive/folders/1KEDyzx2D6fcPLUST2-sqWzvLkqonRB0K
- 規格與檔案說明見 README.md。遊戲進度只存玩家自己的瀏覽器。
- 上線：推 main 後，再執行 git push origin main:gh-pages，兩個分支保持相同。
- 改規則或卡片後執行 node tests/sim.mjs 2000；改畫面後執行 python3 tests/browser.py 與 tests/screens.py（18 種手機、平板尺寸）。
