// 測試用的圖片：用 sharp 現場產生，不放二進位檔進版控
const sharp = require('sharp');

const solid = (width, height, color = '#3b82f6') => ({
  create: { width, height, channels: 3, background: color }
});

const png = (width = 120, height = 80, color) => sharp(solid(width, height, color)).png().toBuffer();
const jpeg = (width = 120, height = 80, color) => sharp(solid(width, height, color)).jpeg().toBuffer();
const webp = (width = 120, height = 80, color) => sharp(solid(width, height, color)).webp().toBuffer();

// 帶 EXIF 的 JPEG：旋轉標記 6（要順時針轉 90 度）、拍攝裝置、GPS 位置。
// 注意方向要用 withMetadata({ orientation })，withExif 裡的 Orientation 會被 sharp 忽略
const jpegWithExif = (width = 200, height = 100) =>
  sharp(solid(width, height, '#c33'))
    .withMetadata({
      orientation: 6,
      exif: {
        IFD0: { Make: 'TestCam' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '25/1 2/1 3/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '121/1 30/1 0/1'
        }
      }
    })
    .jpeg()
    .toBuffer();

// 檔案很小、解開來像素超多的 PNG（像素炸彈）
const pixelBomb = (side = 7000) =>
  sharp(solid(side, side, '#fff')).png({ compressionLevel: 9 }).toBuffer();

const svg = () =>
  Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');

module.exports = { png, jpeg, webp, jpegWithExif, pixelBomb, svg };
