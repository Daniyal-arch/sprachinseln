"""
Pick native-speaker recordings from Tatoeba for every island and download them.

For each island it chooses German sentences that
  - have an audio recording under a CC BY or CC BY-NC licence,
  - have an English translation,
  - use the island's words and fit the island's level (sentence length),
and writes them to src/content/recordings.generated.ts plus assets/audio/rec/<id>.mp3.

Data: download these files from https://downloads.tatoeba.org/exports/per_language/
  deu/deu_sentences_with_audio.tsv.bz2, deu/deu_sentences.tsv.bz2,
  deu/deu-eng_links.tsv.bz2, eng/eng_sentences.tsv.bz2
and unpack them (bunzip2) into one folder.

Run from the project root:
  python -I scripts/content/recordings.py <tatoeba-data-folder> [--per-island 5]
"""

import argparse
import json
import os
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path.cwd()
ISLANDS_DIR = ROOT / "src" / "content" / "islands"
AUDIO_DIR = ROOT / "assets" / "audio" / "rec"
OUT_TS = ROOT / "src" / "content" / "recordings.generated.ts"

ALLOWED_LICENSES = {"CC BY 4.0", "CC BY-NC 4.0"}
AUDIO_URL = "https://audio.tatoeba.org/sentences/deu/{id}.mp3"

# Sentence length (words) per level: short sentences for beginners.
LENGTH = {"A1": (3, 8), "A2": (4, 11), "B1": (4, 16), "B2": (5, 22), "C1": (5, 28)}

STOPWORDS = set(
    """
    aber alle allem allen aller alles also auch auf aus bei beim bin bis bist bitte da dabei dafür damit
    danach dann daran darauf darum das dass dein deine deinem deinen deiner dem den denn der des dich die
    dies diese diesem diesen dieser dieses dir doch dort du durch ein eine einem einen einer eines einmal
    er es etwas euch euer eure für gegen gibt ganz gern gerne gewesen hab habe haben hast hat hatte hatten
    heute hier ich ihm ihn ihnen ihr ihre ihrem ihren ihrer im immer in ins ist ja jetzt kann kannst kein
    keine keinen keiner können könnte man mehr mein meine meinem meinen meiner mich mir mit muss musst
    müssen nach nicht nichts noch nun nur ob oder ohne schon sehr sein seine seinem seinen seiner seit
    sich sie sind so soll sollte sollten über um und uns unser unsere unter viel viele vom von vor war
    waren warum was weil wenn wer werde werden wie wieder will willst wir wird wo wollen worden wurde
    würde zu zum zur zwei drei tom maria mary john
    """.split()
)

WORD_RE = re.compile(r"[A-Za-zÄÖÜäöüß]+")


def tokens(text):
    return [t.lower() for t in WORD_RE.findall(text)]


# Endings that turn a noun or adjective into another form of the same word.
INFLECTIONS = {"e", "en", "er", "es", "n", "s", "ern", "em"}


def related(tok, target):
    """Same word or another form of it: Nachbar/Nachbarn, verbessern/verbessert, Umwelt/Umweltschutz."""
    if tok == target:
        return True
    if len(tok) < 5 or len(target) < 5:
        return False
    for longer, shorter in ((tok, target), (target, tok)):
        if longer.startswith(shorter):
            rest = longer[len(shorter):]
            # Inflection (Nachbar-n), or a compound of a longer word (Umwelt-schutz).
            return rest in INFLECTIONS or len(shorter) >= 6
    # Verb forms share the stem: verbesser-n / verbesser-t, spiel-en / spiel-te.
    common = len(os.path.commonprefix([tok, target]))
    return common >= 6 and common >= min(len(tok), len(target)) - 2


class Matcher:
    """Finds which targets a sentence's tokens hit, allowing related word forms."""

    def __init__(self, targets):
        self.exact = set(targets)
        self.by_prefix = {}
        for t in targets:
            if len(t) >= 5:
                self.by_prefix.setdefault(t[:5], []).append(t)

    def hits(self, toks):
        found = set()
        for tok in toks:
            if tok in self.exact:
                found.add(tok)
            elif len(tok) >= 5:
                for t in self.by_prefix.get(tok[:5], ()):
                    if related(tok, t):
                        found.add(t)
        return found


def load_islands():
    islands = []
    for path in sorted(ISLANDS_DIR.glob("*.json")):
        islands.append(json.loads(path.read_text(encoding="utf-8")))
    return islands


def island_targets(island):
    """Words to look for: the island's vocabulary (strong) and content words of its text (weak)."""
    strong = set()
    for word in island["words"]:
        for t in tokens(word["de"]):
            if len(t) >= 3 and t not in STOPWORDS:
                strong.add(t)
        plural = word.get("plural")
        if plural and plural != "–":
            strong.update(t for t in tokens(plural) if len(t) >= 3)
    weak = set()
    texts = [line["de"] for line in island["lines"]]
    texts += [line["de"] for d in island["dialogues"] for line in d["lines"]]
    for text in texts:
        for t in tokens(text):
            if len(t) >= 4 and t not in STOPWORDS:
                weak.add(t)
    return strong, weak - strong


def load_corpus(data):
    audio = {}
    for line in (data / "deu_sentences_with_audio.tsv").open(encoding="utf-8"):
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 4:
            continue
        sid, _audio_id, user, licence = parts[0], parts[1], parts[2], parts[3]
        if licence in ALLOWED_LICENSES and sid not in audio:
            audio[sid] = (user, licence)

    german = {}
    for line in (data / "deu_sentences.tsv").open(encoding="utf-8"):
        sid, _lang, text = line.rstrip("\n").split("\t", 2)
        if sid in audio:
            german[sid] = text

    links = {}
    for line in (data / "deu-eng_links.tsv").open(encoding="utf-8"):
        d, e = line.rstrip("\n").split("\t")[:2]
        if d in german and d not in links:
            links[d] = e

    wanted = set(links.values())
    english = {}
    for line in (data / "eng_sentences.tsv").open(encoding="utf-8"):
        sid, _lang, text = line.rstrip("\n").split("\t", 2)
        if sid in wanted:
            english[sid] = text

    corpus = []
    for sid, text in german.items():
        en = english.get(links.get(sid, ""))
        if not en:
            continue
        user, licence = audio[sid]
        toks = tokens(text)
        # Skip sentences about Tatoeba itself ("Ändert keine Sätze …").
        if any(t in toks for t in ("tatoeba", "satz", "sätze", "übersetzung", "übersetzungen")):
            continue
        corpus.append({"id": int(sid), "de": text, "en": en, "author": user, "license": licence, "tokens": toks})
    return corpus


def choose(island, corpus, used, per_island):
    strong, weak = island_targets(island)
    strong_m, weak_m = Matcher(strong), Matcher(weak)
    lo, hi = LENGTH[island["level"]]
    # Higher levels have rarer words, so one strong hit is enough there.
    min_score = 3
    scored = []
    for s in corpus:
        n = len(s["tokens"])
        if n < lo or n > hi or s["id"] in used:
            continue
        toks = [t for t in set(s["tokens"]) if t not in STOPWORDS]
        hits_strong = strong_m.hits(toks)
        if not hits_strong:
            continue
        score = 2 * len(hits_strong) + len(weak_m.hits(toks))
        if score < min_score:
            continue
        scored.append((score, -n, s, frozenset(hits_strong)))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)

    chosen, covered = [], set()
    for _score, _len, s, hits in scored:
        # Prefer sentences that bring in a word not covered yet.
        if hits <= covered and len(chosen) < per_island - 1:
            continue
        chosen.append(s)
        covered |= hits
        if len(chosen) == per_island:
            break
    return chosen


def download(sid):
    target = AUDIO_DIR / f"{sid}.mp3"
    if target.exists() and target.stat().st_size > 0:
        return True
    request = urllib.request.Request(AUDIO_URL.format(id=sid), headers={"User-Agent": "sprachinseln-content-script"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read()
    except Exception as error:  # network problem: skip this sentence
        print(f"  ! audio {sid}: {error}")
        return False
    if len(data) < 1000:
        return False
    target.write_bytes(data)
    time.sleep(0.15)
    return True


def write_ts(result):
    lines = [
        "// Generated by scripts/content/recordings.py. Do not edit by hand.",
        "// Sentences and recordings from Tatoeba (tatoeba.org). Texts: CC BY 2.0 FR.",
        "// Each recording: the licence and speaker given in the entry.",
        "import type { Recording } from './types';",
        "",
        "export const RECORDINGS: Record<string, Recording[]> = {",
    ]
    for island_id, items in result.items():
        lines.append(f"  {json.dumps(island_id)}: [")
        for s in items:
            lines.append(
                "    { id: %d, de: %s, en: %s, author: %s, license: %s, audio: require('../../assets/audio/rec/%d.mp3') },"
                % (
                    s["id"],
                    json.dumps(s["de"], ensure_ascii=False),
                    json.dumps(s["en"], ensure_ascii=False),
                    json.dumps(s["author"], ensure_ascii=False),
                    json.dumps(s["license"]),
                    s["id"],
                )
            )
        lines.append("  ],")
    lines.append("};")
    lines.append("")
    OUT_TS.write_text("\n".join(lines), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("data", type=Path)
    parser.add_argument("--per-island", type=int, default=5)
    args = parser.parse_args()

    corpus = load_corpus(args.data)
    print(f"Corpus: {len(corpus)} German sentences with licensed audio and English translation")
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    used, result = set(), {}
    for island in load_islands():
        picked = [s for s in choose(island, corpus, used, args.per_island) if download(s["id"])]
        used.update(s["id"] for s in picked)
        result[island["id"]] = picked
        print(f"{island['id']}: {len(picked)}")
        for s in picked:
            print(f"    {s['de']}")

    # Remove audio files that are no longer used.
    keep = {f"{sid}.mp3" for sid in used}
    for path in AUDIO_DIR.glob("*.mp3"):
        if path.name not in keep:
            path.unlink()

    write_ts(result)
    print(f"Wrote {OUT_TS} with {sum(len(v) for v in result.values())} recordings")


if __name__ == "__main__":
    main()
