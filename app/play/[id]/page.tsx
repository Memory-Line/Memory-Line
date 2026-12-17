import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { displayTitle } from "@/lib/titles";
import { PLAYABLE_CATEGORIES } from "@/lib/play";
import { getSession, getViewer } from "@/lib/viewer";
import { ownerIsActive } from "@/lib/ownerAccess";
import { COMING_SOON } from "@/lib/launch";
import { isSudokuLevel, SUDOKU_LEVELS, sudokuPuzzle } from "@/lib/sudoku";
import { wordSearch } from "@/lib/wordSearch";
import { crossword } from "@/lib/crossword";
import { guessTheWord } from "@/lib/guessTheWord";
import { guessTheAnimal } from "@/lib/guessTheAnimal";
import { triviaQuiz } from "@/lib/trivia";
import { snakesAndLaddersBoard } from "@/lib/snakesAndLadders";
import { colouringPage } from "@/lib/colouring";
import { matchingPairsSet } from "@/lib/matchingPairs";
import { spotDifference } from "@/lib/spotDifference";
import SudokuPlayer from "@/components/SudokuPlayer";
import WordSearchPlayer from "@/components/WordSearchPlayer";
import CrosswordPlayer from "@/components/CrosswordPlayer";
import GuessTheWordPlayer from "@/components/GuessTheWordPlayer";
import TriviaPlayer from "@/components/TriviaPlayer";
import GuessTheAnimalPlayer from "@/components/GuessTheAnimalPlayer";
import SnakesAndLaddersPlayer from "@/components/SnakesAndLaddersPlayer";
import ColouringPlayer from "@/components/ColouringPlayer";
import MatchingPairsPlayer from "@/components/MatchingPairsPlayer";
import SpotDifferencePlayer from "@/components/SpotDifferencePlayer";

export const dynamic = "force-dynamic";

// A free, public, no-signup taste of one activity per playable category —
// linked from the homepage's free-samples section. Not a general "play any
// activity without an account" route: it only ever renders whichever
// activity is *currently* that category's official free sample (the same
// lookup the homepage uses), so it can't be used to play the rest of the
// library for free by guessing an id.
export default async function PublicSamplePlayPage({ params }: { params: { id: string } }) {
  // Anyone signed in with a working account (paid, trialling, free access, or the admin) gets the
  // full player on the dashboard instead: no "Free sample" label, no sign-up prompt. This is the
  // same active-account check the rest of the site uses (lib/ownerAccess.ts, as in the dashboard layout).
  const session = await getSession();
  if (session?.user?.email) {
    const viewer = await getViewer();
    if (ownerIsActive({ plan: viewer.plan, email: session.user.email, subscriptionStatus: session.user.subscriptionStatus })) {
      redirect(`/dashboard/play/${params.id}`);
    }
  }

  const template = await prisma.template.findUnique({ where: { id: params.id } });
  if (!template || !PLAYABLE_CATEGORIES.has(template.category)) notFound();

  const officialSample = await prisma.template.findFirst({
    where: {
      category: template.category,
      occasion: null,
      language: null,
      ...(template.category === "Sudoku" ? { subcategory: "beginner" } : {}),
    },
    orderBy: { fileName: "asc" },
    select: { id: true },
  });
  if (officialSample?.id !== template.id) notFound();

  const number = parseInt(template.fileName.split(/[\/]/).pop()?.match(/^(\d+)/)?.[1] ?? "", 10);
  const common = {
    templateId: template.id,
    tracking: false,
    initiallyCompleted: false,
    hasLargePrint: false,
    isPremium: false,
  };

  let player: React.ReactNode = null;

  if (template.category === "Sudoku" && isSudokuLevel(template.subcategory)) {
    const level = template.subcategory;
    const data = sudokuPuzzle(level, number);
    if (data) {
      player = (
        <SudokuPlayer {...common} puzzle={data.puzzle} solution={data.solution} {...SUDOKU_LEVELS[level]} maxLives={2} />
      );
    }
  } else if (template.category === "Word Searches") {
    const data = wordSearch(number, template.subcategory);
    if (data) player = <WordSearchPlayer {...common} grid={data.grid} words={data.words} />;
  } else if (template.category === "Crosswords") {
    const data = crossword(number, template.subcategory);
    if (data) {
      player = (
        <CrosswordPlayer
          {...common}
          rows={data.rows}
          cols={data.cols}
          solution={data.solution}
          numbers={data.numbers}
          across={data.across}
          down={data.down}
        />
      );
    }
  } else if (template.category === "Guess the Word") {
    const data = guessTheWord(number, template.subcategory);
    if (data) player = <GuessTheWordPlayer {...common} clue={data.clue} answer={data.answer} tries={data.tries} />;
  } else if (template.category === "Guess the Animal") {
    const names = guessTheAnimal(number);
    if (names) player = <GuessTheAnimalPlayer {...common} pdfUrl={template.fileUrl ?? undefined} names={names} />;
  } else if (template.category === "Trivia") {
    const data = triviaQuiz(number, template.subcategory);
    if (data) player = <TriviaPlayer {...common} questions={data.questions} />;
  } else if (template.category === "Snakes and Ladders") {
    const data = snakesAndLaddersBoard(number);
    if (data) player = <SnakesAndLaddersPlayer {...common} moves={data.moves} />;
  } else if (template.category === "Colouring Pages") {
    const data = colouringPage(number, template.subcategory);
    if (data) player = <ColouringPlayer {...common} pdfUrl={template.fileUrl ?? undefined} frame={data.frame} />;
  } else if (template.category === "Matching Pairs") {
    const data = matchingPairsSet(number, template.subcategory);
    if (data) player = <MatchingPairsPlayer {...common} pdfUrl={template.fileUrl ?? undefined} theme={data.theme} pictures={data.pictures} />;
  } else if (template.category === "Spot the Difference") {
    const data = spotDifference(number);
    if (data) player = <SpotDifferencePlayer {...common} pdfUrl={template.fileUrl ?? undefined} pictureA={data.pictureA} pictureB={data.pictureB} />;
  }

  if (!player) notFound();

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
      <Link href="/" className="text-xs text-inkSoft">
        ← Activity Central
      </Link>
      <p className="text-clay font-semibold text-xs tracking-wide uppercase mt-3 mb-1">
        Free sample — {template.category}
      </p>
      <h1 className="font-serif text-[26px] mb-4">{displayTitle(template)}</h1>
      {player}

      <div className="mt-8 rounded-2xl border border-sage bg-card p-5 sm:p-6 text-center">
        <p className="font-serif text-lg mb-1">{COMING_SOON ? "Coming soon" : "Like what you see?"}</p>
        <p className="text-sm text-inkSoft mb-4">
          This is one of {template.category} — there are more like it across 18 categories.
        </p>
        {COMING_SOON ? (
          <Link
            href="/login"
            className="inline-block rounded-xl bg-sage text-white px-6 py-3 font-semibold hover:bg-sageDeep transition-colors"
          >
            Members: log in
          </Link>
        ) : (
          <Link
            href="/signup"
            className="inline-block rounded-xl bg-sage text-white px-6 py-3 font-semibold hover:bg-sageDeep transition-colors"
          >
            Sign up
          </Link>
        )}
      </div>
    </div>
  );
}
