/**
 * @typedef {import('typeorm').MigrationInterface} MigrationInterface
 * @typedef {import('typeorm').QueryRunner} QueryRunner
 */

/**
 * @class
 * @implements {MigrationInterface}
 */
module.exports = class AddReportInfoToDeletedSharedPhotos1796189630097 {
    name = 'AddReportInfoToDeletedSharedPhotos1796189630097'

    /**
     * @param {QueryRunner} queryRunner
     */
    async up(queryRunner) {
        await queryRunner.query(`ALTER TABLE "deleted_shared_photos" ADD "report_count" integer NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "deleted_shared_photos" ADD "report_reasons" character varying(100)`);
    }

    /**
     * @param {QueryRunner} queryRunner
     */
    async down(queryRunner) {
        await queryRunner.query(`ALTER TABLE "deleted_shared_photos" DROP COLUMN "report_reasons"`);
        await queryRunner.query(`ALTER TABLE "deleted_shared_photos" DROP COLUMN "report_count"`);
    }
}
