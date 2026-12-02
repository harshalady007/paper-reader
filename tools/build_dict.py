"""Build offline dictionary shards from WordNet 3.1 database files.
Usage: python3 -I tools/build_dict.py node_modules/wordnet-db/dict dict/
Output: dict/<letter>.json ({lemma: [[pos, gloss], ...]}) and dict/exc.json (irregular forms)."""
import json, os, re, sys

POS = [("noun", "n"), ("verb", "v"), ("adj", "adj"), ("adv", "adv")]
MAX_SENSES = 6

# wordnet-db ships no .exc files; common English irregular forms instead.
IRREGULAR = """
was:be were:be been:be am:be is:be are:be being:be had:have has:have did:do done:do does:do
went:go gone:go goes:go made:make said:say saw:see seen:see took:take taken:take came:come
knew:know known:know got:get gotten:get gave:give given:give found:find thought:think told:tell
became:become left:leave felt:feel brought:bring began:begin begun:begin kept:keep held:hold
wrote:write written:write stood:stand heard:hear meant:mean met:meet ran:run paid:pay sat:sit
spoke:speak spoken:speak lay:lie lain:lie led:lead grew:grow grown:grow lost:lose fell:fall
fallen:fall sent:send built:build understood:understand drew:draw drawn:draw broke:break
broken:break spent:spend rose:rise risen:rise drove:drive driven:drive bought:buy wore:wear
worn:wear chose:choose chosen:choose sought:seek threw:throw thrown:throw caught:catch dealt:deal
won:win fought:fight taught:teach ate:eat eaten:eat slept:sleep sold:sell flew:fly flown:fly
forgot:forget forgotten:forget sang:sing sung:sing swam:swim swum:swim rang:ring rung:ring
drank:drink drunk:drink struck:strike stricken:strike hung:hang shook:shake shaken:shake
hid:hide hidden:hide bit:bite bitten:bite blew:blow blown:blow froze:freeze frozen:freeze
stole:steal stolen:steal woke:wake woken:wake bore:bear borne:bear born:bear tore:tear torn:tear
swore:swear sworn:swear wept:weep crept:creep swept:sweep fled:flee fed:feed bled:bleed bred:breed
sped:speed slid:slide strode:stride stridden:stride rode:ride ridden:ride climbed:climb
smote:smite smitten:smite wove:weave woven:weave clung:cling flung:fling stung:sting swung:swing
sprang:spring sprung:spring sank:sink sunk:sink shrank:shrink shrunk:shrink stank:stink
dug:dig lit:light lent:lend bent:bend burnt:burn dreamt:dream leapt:leap learnt:learn spelt:spell
spilt:spill knelt:kneel dwelt:dwell forbade:forbid forbidden:forbid forgave:forgive forgiven:forgive
undertook:undertake undertaken:undertake overcame:overcome withdrew:withdraw withdrawn:withdraw
children:child men:man women:woman feet:foot teeth:tooth geese:goose mice:mouse lice:louse
oxen:ox people:person data:datum criteria:criterion phenomena:phenomenon analyses:analysis
crises:crisis theses:thesis knives:knife wives:wife lives:life leaves:leaf wolves:wolf halves:half
shelves:shelf loaves:loaf thieves:thief selves:self calves:calf elves:elf
better:good best:good worse:bad worst:bad more:much most:much less:little least:little
further:far furthest:far farther:far farthest:far elder:old eldest:old
"""

def load_glosses(d, f):
    out = {}
    with open(os.path.join(d, f"data.{f}"), encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if line.startswith(" "):
                continue
            off, _, rest = line.partition(" ")
            if "|" not in rest:
                continue
            gloss = rest.split("|", 1)[1].strip()
            gloss = re.split(r';\s*"', gloss)[0].strip().rstrip(";").strip()
            out[off] = gloss
    return out

def main(src, dst):
    entries = {}
    for f, pos in POS:
        glosses = load_glosses(src, f)
        with open(os.path.join(src, f"index.{f}"), encoding="utf-8", errors="replace") as fh:
            for line in fh:
                if line.startswith(" "):
                    continue
                t = line.split()
                lemma, n = t[0].replace("_", " ").lower(), int(t[2])
                offs, tagged = t[-n:], int(t[-n - 1])
                entries.setdefault(lemma, {})[pos] = (tagged, [glosses[o] for o in offs if o in glosses])
    os.makedirs(dst, exist_ok=True)
    shards = {}
    for lemma, by_pos in entries.items():
        # First sense of each part of speech, then the rest in WordNet (frequency) order.
        # Most-used part of speech first (by tagged-sense count), then the rest.
        order = sorted(by_pos, key=lambda p: -by_pos[p][0])
        senses = [[p, by_pos[p][1][0]] for p in order if by_pos[p][1]]
        for p in order:
            senses += [[p, g] for g in by_pos[p][1][1:]]
        key = lemma[0] if "a" <= lemma[0] <= "z" else "_"
        shards.setdefault(key, {})[lemma] = senses[:MAX_SENSES]
    for k, v in shards.items():
        with open(os.path.join(dst, f"{k}.json"), "w", encoding="utf-8") as fh:
            json.dump(v, fh, ensure_ascii=False, separators=(",", ":"))
    exc = {}
    for pair in IRREGULAR.split():
        form, base = pair.split(":")
        exc.setdefault(form, []).append(base)
    with open(os.path.join(dst, "exc.json"), "w", encoding="utf-8") as fh:
        json.dump(exc, fh, separators=(",", ":"))
    print(f"{len(entries)} lemmas in {len(shards)} shards")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
