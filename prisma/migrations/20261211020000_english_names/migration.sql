-- English names for courses and members (Arabic stays the main name)
ALTER TABLE "Course" ADD COLUMN "nameEn" TEXT;

ALTER TABLE "Profile" ADD COLUMN "fullNameEn" TEXT;
