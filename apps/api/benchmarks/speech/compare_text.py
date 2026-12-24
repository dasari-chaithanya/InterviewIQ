"""Finds where a transcript differs from what was said, and corrects chosen mistakes."""
import random
import re
from dataclasses import dataclass


@dataclass
class Mistake:
    said: tuple[int, int]
    heard: tuple[int, int]
    is_technical: bool
    word_errors: int


def plain(word: str) -> str:
    return re.sub(r"[^a-z0-9]", "", word.lower().replace("’", "'"))


def split(text: str) -> list[str]:
    return [word for word in re.split(r"[\s\-–—]+", text) if plain(word)]


def align(said: list[str], heard: list[str]) -> list[tuple[int, int]]:
    """Pairs of positions with the same word, on a path with the fewest word edits.

    A changed word costs slightly more than a missing or an extra one, so that among equal
    paths the one with more matching words wins.
    """
    edit, change = 100, 101
    rows, columns = len(said) + 1, len(heard) + 1
    cost = [[(i + j) * edit if i * j == 0 else 0 for j in range(columns)] for i in range(rows)]
    for i in range(1, rows):
        for j in range(1, columns):
            step = 0 if plain(said[i - 1]) == plain(heard[j - 1]) else change
            cost[i][j] = min(cost[i - 1][j - 1] + step, cost[i - 1][j] + edit, cost[i][j - 1] + edit)
    pairs, i, j = [], rows - 1, columns - 1
    while i and j:
        step = 0 if plain(said[i - 1]) == plain(heard[j - 1]) else change
        if cost[i][j] == cost[i - 1][j - 1] + step:
            i, j = i - 1, j - 1
            if step == 0:
                pairs.append((i, j))
        elif cost[i][j] == cost[i - 1][j] + edit:
            i -= 1
        else:
            j -= 1
    return pairs[::-1]


def term_positions(said: list[str], terms: list[str]) -> list[range]:
    """Every place where a technical term was said. A longer term wins over a shorter one inside it."""
    words, taken, found = [plain(w) for w in said], set(), []
    for term in sorted((split(t) for t in terms), key=len, reverse=True):
        target = [plain(w) for w in term]
        for start in range(len(words) - len(target) + 1):
            place = range(start, start + len(target))
            if words[start:place.stop] == target and not taken.intersection(place):
                taken.update(place)
                found.append(place)
    return found


def find_mistakes(said: list[str], heard: list[str], terms: list[str]) -> list[Mistake]:
    technical = {i for place in term_positions(said, terms) for i in place}
    mistakes, i, j = [], 0, 0
    for next_i, next_j in [*align(said, heard), (len(said), len(heard))]:
        original, transcript = said[i:next_i], heard[j:next_j]
        # "argon 2" for "argon2" is not a mistake.
        if "".join(map(plain, original)) != "".join(map(plain, transcript)):
            mistakes.append(Mistake(
                (i, next_i), (j, next_j), bool(technical.intersection(range(i, next_i))),
                max(len(original), len(transcript)),
            ))
        i, j = next_i + 1, next_j + 1
    return mistakes


def correct(said: list[str], heard: list[str], mistakes: list[Mistake]) -> str:
    result, position = [], 0
    for mistake in sorted(mistakes, key=lambda m: m.heard):
        result += heard[position:mistake.heard[0]] + said[slice(*mistake.said)]
        position = mistake.heard[1]
    return " ".join(result + heard[position:])


def measure(said_text: str, heard_text: str, terms: list[str]) -> dict:
    said, heard = split(said_text), split(heard_text)
    mistakes = find_mistakes(said, heard, terms)
    places = term_positions(said, terms)
    wrong = {i for m in mistakes for i in range(*m.said)}
    return {
        "words": len(said),
        "wordErrors": sum(m.word_errors for m in mistakes),
        "terms": len(places),
        "termsMissed": sum(1 for place in places if wrong.intersection(place)),
    }


def corrected_versions(said_text: str, heard_text: str, terms: list[str], seed: int) -> dict:
    """The transcript with all, only the technical, or as many everyday mistakes corrected."""
    said, heard = split(said_text), split(heard_text)
    mistakes = find_mistakes(said, heard, terms)
    technical = [m for m in mistakes if m.is_technical]
    everyday = [m for m in mistakes if not m.is_technical]
    chosen = random.Random(seed).sample(everyday, min(len(technical), len(everyday)))
    return {
        "allCorrected": correct(said, heard, mistakes),
        "technicalCorrected": correct(said, heard, technical), "technicalCount": len(technical),
        "everydayCorrected": correct(said, heard, chosen), "everydayCount": len(chosen),
    }
