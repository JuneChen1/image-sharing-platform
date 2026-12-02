/**
 * @typedef {import('typeorm').MigrationInterface} MigrationInterface
 * @typedef {import('typeorm').QueryRunner} QueryRunner
 */

/**
 * @class
 * @implements {MigrationInterface}
 */
module.exports = class AddPhotoReports1796187029922 {
    name = 'AddPhotoReports1796187029922'

    /**
     * @param {QueryRunner} queryRunner
     */
    async up(queryRunner) {
        await queryRunner.query(`CREATE TABLE "photo_reports" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "reason" character varying(20) NOT NULL, "detail" character varying(500), "status" character varying(20) NOT NULL DEFAULT 'open', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "shared_photo_id" uuid NOT NULL, "reporter_id" uuid NOT NULL, CONSTRAINT "UQ_photo_reports_photo_reporter" UNIQUE ("shared_photo_id", "reporter_id"), CONSTRAINT "CHK_photo_reports_reason" CHECK ("reason" IN ('copyright', 'inappropriate', 'other')), CONSTRAINT "CHK_photo_reports_status" CHECK ("status" IN ('open', 'dismissed')), CONSTRAINT "PK_7d37c17607a3c1d7312443a996e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "photo_reports" ADD CONSTRAINT "FK_9968fcea1574d78606ccafeaca6" FOREIGN KEY ("shared_photo_id") REFERENCES "shared_photos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "photo_reports" ADD CONSTRAINT "FK_87f5067195e177cb1bbd4fbc199" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    /**
     * @param {QueryRunner} queryRunner
     */
    async down(queryRunner) {
        await queryRunner.query(`ALTER TABLE "photo_reports" DROP CONSTRAINT "FK_87f5067195e177cb1bbd4fbc199"`);
        await queryRunner.query(`ALTER TABLE "photo_reports" DROP CONSTRAINT "FK_9968fcea1574d78606ccafeaca6"`);
        await queryRunner.query(`DROP TABLE "photo_reports"`);
    }
}
