import { Metadata } from "next";
import { ProgramLibraryClient } from "@/components/program-library/ProgramLibraryClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Library Program & Function Block (FB) PLC | PT Twintech Precision",
  description:
    "Pusat download template Function Block PLC siap import (Misumi Servo, Oriental AZ, MR-J4, Pneumatic, Safety G9SA, Vision Keyence) dan arsip file tim.",
};

export default function ProgramLibraryPage() {
  return <ProgramLibraryClient />;
}
