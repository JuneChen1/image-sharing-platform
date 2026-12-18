const { EntitySchema } = require('typeorm');

// 第三方登入用資料表（目前只有 google）。
module.exports = new EntitySchema({
  name: 'UserIdentities',
  tableName: 'user_identities',
  columns: {
    id: {
      primary: true,
      type: 'uuid',
      generated: 'uuid'
    },
    provider: {
      type: 'varchar',
      length: 20,
      nullable: false
    },
    // 提供者端的使用者唯一識別碼（Google 的 ID token 裡的 sub）
    provider_user_id: {
      type: 'varchar',
      length: 255,
      nullable: false
    },
    created_at: {
      type: 'timestamp',
      createDate: true
    }
  },
  relations: {
    // 使用者被刪除時，身分紀錄由資料庫一起刪除，刪帳號不用另外處理
    user: {
      type: 'many-to-one',
      target: 'Users',
      joinColumn: { name: 'user_id' },
      nullable: false,
      onDelete: 'CASCADE'
    }
  },
  uniques: [
    {
      // 同一個 Google 帳號只能對應一個使用者
      name: 'UQ_user_identities_provider_user',
      columns: ['provider', 'provider_user_id']
    },
    {
      // 同一個使用者每個提供者只能綁一個帳號
      name: 'UQ_user_identities_user_provider',
      columns: ['user', 'provider']
    }
  ],
  checks: [
    {
      name: 'CHK_user_identities_provider',
      expression: `"provider" IN ('google')`
    }
  ]
});
