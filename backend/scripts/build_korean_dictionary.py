#!/usr/bin/env python3
"""Builds src/main/resources/kodict.tsv, the Korean-English dictionary the
backend loads at startup, from the kaikki.org Wiktionary extract.

Usage:
    python build_korean_dictionary.py [path/to/kaikki.org-dictionary-Korean.jsonl]

Without a path, the extract (~200 MB) is downloaded from kaikki.org.
The data comes from Wiktionary and is licensed CC BY-SA 4.0; see
src/main/resources/KODICT-NOTICE.txt.

Output: one line per headword and part of speech, tab-separated:
    word <TAB> romanization <TAB> part of speech <TAB> gloss | gloss | ...
"""
import json
import pathlib
import sys
import urllib.request

SOURCE_URL = "https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl"
OUTPUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "main" / "resources" / "kodict.tsv"
HEADER = "# KODICT Korean-English dictionary from Wiktionary via kaikki.org (CC BY-SA 4.0)"

# Entries for single letters, syllables and symbols are not words a reader taps.
SKIPPED_POS = {"character", "syllable", "romanization", "punct", "symbol"}
MAX_GLOSSES = 12


def has_hangul(text):
    return any(0xAC00 <= ord(ch) <= 0xD7A3 for ch in text)


def clean(text):
    # Tabs and newlines separate fields and lines; "|" separates glosses.
    return " ".join(text.replace("|", "/").split())


def entry_line(record):
    word = record.get("word") or ""
    pos = record.get("pos") or ""
    # A reader taps one space-separated word, so phrases and proverbs never match.
    if not has_hangul(word) or pos in SKIPPED_POS or any(ch.isspace() for ch in word):
        return None
    glosses = []
    for sense in record.get("senses", []):
        # "hanja form of 학교" and inflection entries only point to another word.
        if "form_of" in sense or "form-of" in sense.get("tags", []):
            continue
        texts = sense.get("raw_glosses") or sense.get("glosses") or []
        if not texts:
            continue
        gloss = clean("; ".join(texts))
        if gloss and gloss not in glosses:
            glosses.append(gloss)
    if not glosses:
        return None
    romanization = next(
        (clean(form["form"]) for form in record.get("forms", [])
         if "romanization" in form.get("tags", []) and form.get("form")),
        "",
    )
    return "\t".join([clean(word), romanization, clean(pos), " | ".join(glosses[:MAX_GLOSSES])])


def read_lines(source):
    if source:
        with open(source, encoding="utf-8") as handle:
            yield from handle
        return
    with urllib.request.urlopen(SOURCE_URL) as response:
        for raw in response:
            yield raw.decode("utf-8")


def main():
    source = sys.argv[1] if len(sys.argv) > 1 else None
    lines = {}  # keeps Wiktionary's order, where a word's main sense comes first
    for raw in read_lines(source):
        if raw.strip():
            line = entry_line(json.loads(raw))
            if line:
                lines.setdefault(line, None)
    if not lines:
        sys.exit("No Korean entries with English glosses were found.")
    # Sorted by headword only; a stable sort keeps each word's entries in source order.
    ordered = sorted(lines, key=lambda line: line.split("\t", 1)[0])
    OUTPUT.write_text(HEADER + "\n" + "\n".join(ordered) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote {len(lines)} entries to {OUTPUT}")


if __name__ == "__main__":
    main()
