-- CreateEnum
CREATE TYPE "ThemeColor" AS ENUM ('GREEN', 'BLUE', 'VIOLET');

-- CreateEnum
CREATE TYPE "ThemeMode" AS ENUM ('LIGHT', 'DARK', 'SYSTEM');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "themeColor" "ThemeColor" NOT NULL DEFAULT 'GREEN',
ADD COLUMN     "themeMode" "ThemeMode" NOT NULL DEFAULT 'SYSTEM';
