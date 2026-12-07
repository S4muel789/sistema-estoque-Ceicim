import { redirect } from "next/navigation";
import "./hangman.css";

import HangmanGame from "@/components/ceicim/hangman-game";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HangmanPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return <HangmanGame user={user} />;
}
