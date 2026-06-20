-- CreateTable
CREATE TABLE "Gye" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "round_count" INTEGER NOT NULL,
    "total_amount" INTEGER NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "unit_amount" INTEGER NOT NULL,
    "interest_amount" INTEGER NOT NULL DEFAULT 100000,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Gye_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" SERIAL NOT NULL,
    "gye_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "share_count" INTEGER NOT NULL,
    "is_owner" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReceiptRecord" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "received_date" TIMESTAMP(3) NOT NULL,
    "is_owner_first_share" BOOLEAN NOT NULL DEFAULT false,
    "memo" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceiptRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentRecord" (
    "id" SERIAL NOT NULL,
    "gye_id" INTEGER NOT NULL,
    "round_no" INTEGER NOT NULL,
    "member_id" INTEGER NOT NULL,
    "due_principal" INTEGER NOT NULL,
    "due_interest" INTEGER NOT NULL,
    "is_paid" BOOLEAN NOT NULL DEFAULT false,
    "actual_amount" INTEGER,
    "receive_principal" INTEGER NOT NULL DEFAULT 0,
    "receive_interest" INTEGER NOT NULL DEFAULT 0,
    "is_received" BOOLEAN NOT NULL DEFAULT false,
    "actual_receive_amount" INTEGER,
    "memo" TEXT,

    CONSTRAINT "PaymentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRecord_gye_id_round_no_member_id_key" ON "PaymentRecord"("gye_id", "round_no", "member_id");

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_gye_id_fkey" FOREIGN KEY ("gye_id") REFERENCES "Gye"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceiptRecord" ADD CONSTRAINT "ReceiptRecord_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_gye_id_fkey" FOREIGN KEY ("gye_id") REFERENCES "Gye"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
