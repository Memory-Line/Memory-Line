import Link from "next/link";

export default function WaitingPage() {
  return (
    <main className="max-w-md mx-auto px-4 py-10">
      <h1 className="font-serif text-3xl">Not open to you yet</h1>
      <p className="mt-3">Your manager needs to approve you, or your access has been removed. Please speak to your manager.</p>
      <p className="mt-4"><Link href="/dashboard" className="underline font-semibold">Try again</Link></p>
    </main>
  );
}
