const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'DeletedSharedPhotos',
  tableName: 'deleted_shared_photos',
  columns: {
    id: {
      primary: true,
      type: 'uuid',
      generated: 'uuid'
    },
    unsplash_id: {
      type: 'varchar',
      length: 100,
      nullable: true
    },
    unsplash_page_url: {
      type: 'varchar',
      length: 2048,
      nullable: true
    },
    photographer_name: {
      type: 'varchar',
      length: 255,
      nullable: true
    },
    original_sharer_id: {
      type: 'uuid',
      nullable: false
    },
    original_sharer_name: {
      type: 'varchar',
      length: 50,
      nullable: false
    },
    deleted_by_admin_id: {
      type: 'uuid',
      nullable: false
    },
    deleted_by_admin_name: {
      type: 'varchar',
      length: 50,
      nullable: false
    },
    reason: {
      type: 'text',
      nullable: true
    },
    source_type: {
      type: 'varchar',
      length: 20,
      nullable: false,
      default: 'unsplash'
    },
    // 下架當下這張照片被檢舉過幾次（含已駁回的），以及檢舉原因的種類（例如 "copyright, other"）。
    // 沒被檢舉過就是 0 和 NULL，可以看出這次下架是管理者自己發現的，還是來自檢舉
    report_count: {
      type: 'int',
      nullable: false,
      default: 0
    },
    report_reasons: {
      type: 'varchar',
      length: 100,
      nullable: true
    },
    deleted_at: {
      type: 'timestamp',
      createDate: true
    }
  },
  checks: [
    {
      name: 'CHK_deleted_shared_photos_source_type',
      expression: `"source_type" IN ('unsplash', 'upload')`
    },
    {
      name: 'CHK_deleted_shared_photos_unsplash_fields',
      expression: `"source_type" <> 'unsplash' OR ("unsplash_id" IS NOT NULL AND "unsplash_page_url" IS NOT NULL AND "photographer_name" IS NOT NULL)`
    }
  ]
});
