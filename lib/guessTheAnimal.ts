import sets from "@/lib/data/guessTheAnimal.json";

// The nine animal names on each Guess the Animal sheet, in the order the pictures are numbered.
// Entry n is the sheet whose file name starts with n. The pictures are read from the sheet's own PDF.
export function guessTheAnimal(n: number): string[] | null {
  return (sets as string[][])[n - 1] ?? null;
}
