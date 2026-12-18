require('dotenv').config();
const { DataSource } = require('typeorm');
const Categories = require('../entities/categories');
const SharePhotos = require('../entities/shared_photos');
const SharePhotosCategories = require('../entities/shared_photo_categories');
const Users = require('../entities/users');
const Collections = require('../entities/collections');
const Favorites = require('../entities/favorites');
const DeletedSharedPhotos = require('../entities/deleted_shared_photos');
const PhotoReports = require('../entities/photo_reports');
const UserIdentities = require('../entities/user_identities');

const dataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  synchronize: false,
  poolSize: Number(process.env.DATABASE_POOL_SIZE) || 10,
  entities: [
    Categories,
    SharePhotos,
    SharePhotosCategories,
    Users,
    Collections,
    Favorites,
    DeletedSharedPhotos,
    PhotoReports,
    UserIdentities
  ],
  migrations: ['db/migrations/*.js']
});

module.exports = { dataSource };
