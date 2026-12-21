require('dotenv').config();
const path = require('path');

const { getMissingEnvs } = require('./utils/env');
const { toSafeLog } = require('./utils/safeLog');

const missingEnvs = getMissingEnvs();
if (missingEnvs.length > 0) {
  console.error(`缺少必要環境變數：${missingEnvs.join('、')}`);
  process.exit(1);
}

const { dataSource } = require('./db/data-source');

async function main() {
  try {
    await dataSource.initialize();
    console.log('資料庫連線成功');
  } catch (error) {
    console.error('資料庫連線失敗：', toSafeLog(error));
    process.exit(1);
  }

  const googleAuth = require('./utils/googleAuth');
  if (googleAuth.isGoogleAuthEnabled()) {
    // 回呼網址必須和 Google Cloud Console 登記的一字不差，啟動時印出來方便對照
    console.log(`Google 登入：已啟用，回呼網址 ${googleAuth.getRedirectUri()}`);
  } else if (
    process.env.GOOGLE_AUTH_CLIENT_ID ||
    process.env.GOOGLE_AUTH_CLIENT_SECRET
  ) {
    console.warn(
      'Google 登入：未啟用，GOOGLE_AUTH_CLIENT_ID、GOOGLE_AUTH_CLIENT_SECRET 與 FRONTEND_URL 都要設定'
    );
  }

  const express = require('express');
  const cors = require('cors');
  const { globalLimiter } = require('./middlewares/limiter');
  const healthRouter = require('./routes/health');
  const pagesRouter = require('./routes/pages');
  const uploadsRouter = require('./routes/uploads');
  const sharedPhotosRouter = require('./routes/sharedPhotos');
  const apiRouter = require('./routes/api');
  const authRouter = require('./routes/auth');
  const collectionsRouter = require('./routes/collections');
  const userRouter = require('./routes/users');
  const adminRouter = require('./routes/admin');
  const rejectNullBytes = require('./middlewares/rejectNullBytes');
  const securityHeaders = require('./middlewares/securityHeaders');
  const errors = require('./config/errors');
  const errorBody = require('./utils/errorBody');

  const app = express();

  const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
  app.set('trust proxy', trustProxy);

  const allowedOrigins = process.env.FRONTEND_URL
    ? [new URL(process.env.FRONTEND_URL).origin]
    : [];

  // 安全標頭要放在最前面，靜態網頁、API、錯誤回應才都帶得到
  app.disable('x-powered-by');
  app.use(securityHeaders);

  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json());
  app.use((req, res, next) => {
    if (req.body === undefined) req.body = {};
    next();
  });
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/photos', pagesRouter);
  app.use('/uploads', uploadsRouter);

  app.use('/health', healthRouter);

  app.use(globalLimiter);
  app.use(rejectNullBytes);

  app.use('/api/v1/shared-photos', sharedPhotosRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users/me/collections', collectionsRouter);
  app.use('/api/v1/users', userRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1', apiRouter);

  app.use((req, res) => {
    const wantsPage =
      req.method === 'GET' &&
      !req.path.startsWith('/api/') &&
      req.accepts(['json', 'html']) === 'html';

    res.status(errors.ROUTE_NOT_FOUND.status);
    if (wantsPage) {
      return res.sendFile(path.join(__dirname, 'public', '404.html'));
    }
    res.json(errorBody('ROUTE_NOT_FOUND'));
  });

  app.use((err, req, res, next) => {
    if (err.isOperational) {
      return res.status(err.statusCode).json({
        status: 'error',
        code: err.errorCode,
        message: err.message
      });
    }

    if (err.type === 'entity.parse.failed') {
      return res
        .status(errors.INVALID_FIELDS.status)
        .json(errorBody('INVALID_FIELDS'));
    }

    if (err.type === 'entity.too.large') {
      return res
        .status(errors.PAYLOAD_TOO_LARGE.status)
        .json(errorBody('PAYLOAD_TOO_LARGE'));
    }

    console.error(toSafeLog(err));
    res
      .status(errors.SERVER_ERROR.status)
      .json(errorBody('SERVER_ERROR', 'failed'));
  });

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`伺服器啟動中：http://localhost:${PORT}`));
}

main();
