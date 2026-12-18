const { EntitySchema } = require('typeorm');
const { nameMaxLength, emailMaxLength } = require('../config/constants');

module.exports = new EntitySchema({
  name: 'Users',
  tableName: 'users',
  columns: {
    id: {
      primary: true,
      type: 'uuid',
      generated: 'uuid'
    },
    name: {
      type: 'varchar',
      length: nameMaxLength,
      nullable: false
    },
    email: {
      type: 'varchar',
      length: emailMaxLength,
      unique: true,
      nullable: false
    },
    // 只用第三方登入（如 Google）註冊的使用者沒有密碼，所以可以是 NULL
    password: {
      type: 'varchar',
      length: 100,
      nullable: true
    },
    // 註冊方式：password（Email + 密碼）或 google
    signup_method: {
      type: 'varchar',
      length: 20,
      nullable: false,
      default: 'password'
    },
    role: {
      type: 'varchar',
      length: 20,
      nullable: false,
      default: 'USER'
    },
    created_at: {
      type: 'timestamp',
      createDate: true
    },
    updated_at: {
      type: 'timestamp',
      updateDate: true
    },
    is_banned: {
      type: 'boolean',
      default: false
    }
  },
  checks: [
    {
      name: 'CHK_users_signup_method',
      expression: `"signup_method" IN ('password', 'google')`
    }
  ]
});
