const { EntitySchema } = require('typeorm');
const { reportDetailMaxLength } = require('../config/constants');

module.exports = new EntitySchema({
  name: 'PhotoReports',
  tableName: 'photo_reports',
  columns: {
    id: {
      primary: true,
      type: 'uuid',
      generated: 'uuid'
    },
    reason: {
      type: 'varchar',
      length: 20,
      nullable: false
    },
    detail: {
      type: 'varchar',
      length: reportDetailMaxLength,
      nullable: true
    },
    // open：待處理；dismissed：管理者駁回。照片下架時舉報紀錄會一起刪除，所以沒有「已下架」狀態
    status: {
      type: 'varchar',
      length: 20,
      nullable: false,
      default: 'open'
    },
    created_at: {
      type: 'timestamp',
      createDate: true
    }
  },
  relations: {
    // 照片或舉報者被刪除時，舉報紀錄由資料庫一起刪除，取消分享、刪帳號、管理者下架都不用另外處理
    sharedPhotos: {
      type: 'many-to-one',
      target: 'SharedPhotos',
      joinColumn: { name: 'shared_photo_id' },
      nullable: false,
      onDelete: 'CASCADE'
    },
    reporter: {
      type: 'many-to-one',
      target: 'Users',
      joinColumn: { name: 'reporter_id' },
      nullable: false,
      onDelete: 'CASCADE'
    }
  },
  uniques: [
    {
      // 同一個人對同一張照片只能舉報一次
      name: 'UQ_photo_reports_photo_reporter',
      columns: ['sharedPhotos', 'reporter']
    }
  ],
  checks: [
    {
      name: 'CHK_photo_reports_reason',
      expression: `"reason" IN ('copyright', 'inappropriate', 'other')`
    },
    {
      name: 'CHK_photo_reports_status',
      expression: `"status" IN ('open', 'dismissed')`
    }
  ]
});
