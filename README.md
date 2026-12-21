# 圖個方便 | PicShare - 圖片分享網站

[![Test](https://github.com/JuneChen1/image-sharing-platform/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/JuneChen1/image-sharing-platform/actions/workflows/test.yml?query=branch%3Amain)

🔗 前往網頁：<https://picshare.junenaga.com>

一個讓使用者上傳、分享與收藏照片的社群網站。從需求設計到 AWS 雲端部署皆與 Claude Code 協作完成（個人主導架構決策、安全性把關與驗證），重點實踐了安全的檔案處理管線、版權友善的來源標示機制、可抽換的儲存層架構與完整的 API 測試。

---

## 畫面

| 首頁 |
| --- |
|![首頁：瀑布流照片牆、搜尋框與分類篩選](docs/screenshots/home.jpg)|

| 照片詳情頁 | 分享照片視窗 |
| --- | --- |
| ![照片詳情頁：作者、原創標示、分類、收藏與下載](docs/screenshots/photo.jpg) | ![分享視窗：上傳圖片、原創聲明、來源連結、備註與分類](docs/screenshots/share.jpg) |

| 我的收藏庫 |
| --- |
|![我的收藏庫](docs/screenshots/collections.jpg)|

---

## 專案特點

- **上傳圖片的安全處理**：以檔案內容（而非副檔名）判斷格式、限制檔案大小與像素、重新編碼為 WebP 並移除 EXIF（含拍攝位置）。
- **版權友善設計**：上傳時須標示是否為原創，非原創必須填寫來源連結並確認已取得授權；使用者條款載明著作權通知與取下方式，管理者可強制下架並留下稽核紀錄。
- **可替換的儲存層**：圖片儲存包成獨立模組，開發時存本機磁碟，線上存私有的 Amazon S3，透過修改環境變數進行切換。
- **快取與下架兼顧**：圖片由後端代為讀取並設定快取標頭與 ETag，前面由 Cloudflare 快取；快取時間刻意設短，下架的圖片能在合理時間內消失。
- **容器化與雲端部署**：以 Docker Compose 打包，部署在 AWS（EC2＋RDS＋S3），透過 Cloudflare Tunnel 對外提供 HTTPS。

---

## 功能清單

- **上傳分享**：登入後以拖放或選擇檔案上傳一張圖片（JPEG／PNG／WebP，最大 5 MB），設定分類（可用空白一次輸入多個，最多 10 個）、是否原創、來源連結與備註後分享。每人每天最多上傳 10 張、總量 100 張。
- **首頁瀏覽與篩選**：首頁提供標籤選單，依分類瀏覽照片；搜尋框可搜尋分享者或分類，並可切換「最新／熱門」排序。分類、排序與頁碼會記在網址上，從詳情頁返回時停在原本的位置。
- **照片詳情頁**：每張照片有自己的網址，顯示作者、來源、分類與備註，可收藏、下載，自己的照片可編輯來源連結、備註與分類，或取消分享。
- **帳號系統**：註冊、登入、登出、修改個人資料、忘記密碼和刪除帳號，也可以用 Google 帳號註冊與登入（選用，有設定才會顯示按鈕）。Google 帳號沒有密碼，刪除帳號時改用寄到 Email 的確認連結。刪除帳號或取消分享時，上傳的圖片檔案會一併刪除。
- **收藏庫**：可新增、改名、刪除。同一張照片可放進多個收藏庫，每人最多 10 個收藏庫。
- **分享紀錄**：查看自己（或其他使用者）分享過的照片。
- **管理後台**：僅管理員可進入，可搜尋與篩選使用者、停權／解除停權、強制刪除照片與匯出刪除紀錄 CSV 等。
- **中英雙語介面**：繁體中文與英語可隨時切換。
- **隱私權政策與使用者條款**：說明收集的資料、上傳內容的處理、著作權規範與取下方式。

---

## 安全設計

- **帳號安全**：密碼只存 bcrypt 雜湊值，以 JWT 驗證登入，並對登入、註冊、上傳等操作做請求限流。
- **Google 登入**：採伺服器端 OAuth 授權碼流程，Client Secret 只在後端；用放在短效 HttpOnly Cookie 的 `state` 擋偽造登入，並要求 Google 回傳的 Email 已驗證。不會自動合併同 Email 的既有帳號，避免被冒用 Email 接管帳號。
- **上傳檔案**：只接受特定圖片格式（不收 SVG），限制大小與像素，由伺服器重新編碼；儲存檔名由系統產生，讀取時嚴格檢查路徑。
- **輸入與輸出**：後端做輸入驗證，前端輸出做 escape，降低注入與 XSS 風險；使用者填寫的連結只接受 `https://`。
- **安全標頭**：設定 CSP（只允許載入列出的來源）、HSTS、`X-Content-Type-Options`、`X-Frame-Options` 與 `Referrer-Policy`。
- **機密與雲端權限**：機密只放在後端環境變數，S3 為私有 bucket，前端載入的 CDN 檔案加上 SRI 完整性檢查。
- **日誌**：錯誤寫入日誌前先整理，不記錄資料庫查詢參數，Email 會遮蔽；線上的 App 日誌送到 CloudWatch Logs。

---

## 專案技術

- **後端與資料庫**：Node.js (v24)、Express、TypeORM、PostgreSQL
- **檔案與圖片處理**：Multer、Sharp、AWS SDK (S3)
- **安全與認證**：bcrypt、JWT、google-auth-library (OAuth 2.0)、express-rate-limit
- **前端**：Vanilla JavaScript、Bootstrap 5
- **基礎設施與部署**：Docker / Docker Compose、AWS、Cloudflare

---

## 第三方服務

| 服務 | 用途 |
| --- | --- |
| **AWS** | 應用程式託管 (EC2)、資料庫 (RDS)、私有圖片儲存 (S3)、日誌 (CloudWatch Logs) |
| **Cloudflare** | DNS 解析、HTTPS 通道 (Tunnel)、圖片邊緣快取與流量統計 (Web Analytics) |
| **Brevo (SMTP)** | 寄送密碼重設連結與 Google 帳號刪除確認信（自訂網域） |
| **Google OAuth 2.0** | 第三方帳號註冊與登入（選用） |

```mermaid
flowchart LR
    User["使用者"] --> CF["Cloudflare<br/>(DNS / Tunnel / Cache)"]
    CF --> EC2["AWS EC2<br/>(Docker: Node.js + Express)"]
    EC2 --> RDS["AWS RDS<br/>(PostgreSQL)"]
    EC2 --> S3["AWS S3<br/>(私有圖片 Bucket)"]
    EC2 --> CW["CloudWatch Logs"]
    EC2 --> Brevo["Brevo SMTP"]
```

---

## 本地開發環境架設

1. 複製專案：

```bash
git clone https://github.com/JuneChen1/image-sharing-platform.git
```

2. 移動到專案資料夾：

```bash
cd image-sharing-platform
```

3. 環境變數設定：
- 複製 `.env` 檔案
```bash
cp .env.example .env
```
- 填入相關欄位（各欄位的說明、必填與選填、範例值請見 `.env.example` 裡的註解；部署用的變數如 `DATABASE_SSL`、`TRUST_PROXY`、`TUNNEL_TOKEN` 也在裡面，本機開發不用設）

> Google 登入是選用的：不設定 `GOOGLE_AUTH_CLIENT_ID`／`GOOGLE_AUTH_CLIENT_SECRET` 時，登入頁不會顯示 Google 按鈕，其他功能不受影響。

> 上傳的圖片預設存在專案根目錄的 `uploads/`（不進版控），不需要任何雲端帳號。要改存 S3 時設定 `STORAGE_DRIVER=s3`、`S3_BUCKET`、`S3_REGION`，憑證由 AWS CLI profile 或 IAM Role 提供。

4. 安裝套件：

```bash
npm install
```

5. 建立資料表：

```bash
npm run migration:run
```

6. （選用）種子資料與管理員帳號：

```bash
npm run seed
npm run seed:admin
```

> ⚠️ `npm run seed` 會**先清空所有資料表**，再寫入示範用的分類、帳號與照片，**只能在空的開發資料庫執行**。`npm run seed:admin` 會用 `.env` 的 `ADMIN_USERNAME`、`ADMIN_EMAIL`、`ADMIN_PASSWORD` 建立管理員，對已存在的帳號只會設定角色，不會清空資料或改密碼。

7. 啟動專案：

```bash
npm start
```

---

## 使用 Docker 執行（選用）

資料庫放在容器外面（本機或雲端的 PostgreSQL），Compose 只啟動後端。

1. 依上方步驟設定好 `.env`。資料庫在**本機**時，另外在 `.env` 加 `DOCKER_DATABASE_URL`（主機名要用 `host.docker.internal`，說明見 `.env.example`）；連雲端資料庫（例如 RDS）直接用 `DATABASE_URL` 即可。

2. 建立映像檔並啟動：

```bash
docker compose up --build
```

3. 建立資料表（不會自動執行）：

```bash
docker compose run --rm app npm run migration:run
```

4. 開啟 <http://localhost:3000>，健康檢查在 <http://localhost:3000/health>。

> 容器內的程式沒有權限寫入本機磁碟，用 Docker 執行時要上傳圖片，請使用 S3（`STORAGE_DRIVER=s3`）。

---

## 執行測試

使用 Node.js 內建的測試執行器（`node:test`），不需要額外安裝套件。

```bash
npm test          # 全部：單元測試 + API 測試
npm run test:unit # 只跑單元測試（不需要資料庫）
npm run test:api  # 只跑 API 測試
```

開 PR 或推送到 `main` 時，GitHub Actions 會用 PostgreSQL 服務容器自動執行 `npm test`（設定在 `.github/workflows/test.yml`）。

- **單元測試**：驗證輸入檢查、儲存層（本機磁碟與 S3，用假的 S3 客戶端）、寄信內容、環境變數解析、錯誤碼一致性。
- **API 測試**：在測試資料庫上啟動真正的伺服器，用 HTTP 打 API（帳號與登入、Google 登入、上傳與讀取、編輯照片、檢舉與後台處理、稽核紀錄）。Google 登入用假的 Google 伺服器回應、確認信用假的 SMTP 收信，測試不會連到真的 Google 或寄出真的信。每個測試檔各自啟動伺服器，寄信與圖片儲存都被隔離（不會真的寄信、圖片存在暫存資料夾）。
- **測試資料庫**：`npm test` 會自動建立並套用遷移。預設是 `.env` 的 `DATABASE_URL` 加上 `_test` 後綴（例如 `picshare` → `picshare_test`），也可以用 `TEST_DATABASE_URL` 指定。為了避免誤清資料，**只允許連到本機、且名稱以 `_test` 結尾的資料庫**，否則直接拒絕執行。

---

### ⚖️ 著作權與免責聲明

使用者上傳的圖片，著作權屬上傳者或原著作權人，上傳者需保證擁有權利或已取得授權，著作權通知與取下方式請見網站的使用者條款。
