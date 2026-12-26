-- CreateEnum
CREATE TYPE "BookGenre" AS ENUM ('LITERATURE', 'HUMANITIES', 'HISTORY', 'SOCIETY', 'ECONOMY', 'SCIENCE', 'IT', 'ART', 'SELF_HELP', 'COMIC');

-- AlterTable
ALTER TABLE "Book" ADD COLUMN "genre" "BookGenre";
