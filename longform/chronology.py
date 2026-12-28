"""Flag possible actions outside a character's lifetime for editorial review."""
import re
from functools import lru_cache

from .craft import require

_DIGITS = "không một hai ba bốn năm sáu bảy tám chín".split()


def _year_words(year):
    thousands, rest = divmod(year, 1000)
    hundreds, rest = divmod(rest, 100)
    tens, ones = divmod(rest, 10)
    words = [_DIGITS[thousands], "nghìn"]
    if hundreds:
        words.extend([_DIGITS[hundreds], "trăm"])
    if tens >= 2:
        words.extend([_DIGITS[tens], "mươi"])
    elif tens:
        words.append("mười")
    elif ones:
        words.append("lẻ")
    if ones:
        words.append("mốt" if ones == 1 and tens >= 2 else "lăm" if ones == 5 and tens else _DIGITS[ones])
    return " ".join(words)


@lru_cache(maxsize=1)
def _year_pattern():
    mapping = {_year_words(n): n for n in range(1000, 3000)}
    pattern = r"\b(?:năm\s+(" + "|".join(sorted(mapping, key=len, reverse=True)) + r")|([12]\d{3}))\b"
    return re.compile(pattern), mapping


def check_lifespans(text, limits):
    """Conservative hints only. A retrospective mention need not be an action."""
    require(isinstance(limits, dict), "lifespans must map actor ids to dated boundaries")
    names = []
    for actor, rule in limits.items():
        aliases = rule.get("aliases")
        require(isinstance(aliases, list) and aliases and all(isinstance(a, str) and a.strip() for a in aliases),
                f"missing aliases for {actor}")
        born, died = rule.get("born", 0), rule.get("died", 9999)
        require(type(born) is int and type(died) is int and born <= died and ("born" in rule or "died" in rule),
                f"invalid lifespan for {actor}")
        names.append((actor, born, died, re.compile(r"\b(?:" + "|".join(re.escape(a.lower()) for a in aliases) + r")\b")))
    if not names:
        return []
    regex, years = _year_pattern()
    hits = []
    for i, line in enumerate(text.splitlines(), 1):
        norm = " ".join(line.lower().split()).replace("ngàn", "nghìn")
        norm = norm.replace("nghìn không trăm ", "nghìn ")
        norm = re.sub(r"(nghìn|trăm) linh ", r"\1 lẻ ", norm)
        for match in regex.finditer(norm):
            year = int(match[2]) if match[2] else years[match[1]]
            for actor, born, died, alias in names:
                if born <= year <= died:
                    continue
                # Keep the year and a plausible action in the same short passage.
                passage = norm[match.end():match.end()+180]
                for mention in alias.finditer(passage):
                    # An explicit statement of prior death does not assign a later action.
                    if year > died and re.match(
                        r"\s+(?:đã\s+)?(?:mất|qua đời|chết)\s+(?:từ |trước đó |trước đấy |trước khi )",
                        passage[mention.end():],
                    ):
                        continue
                    hits.append({"code": "CHECK_LIFESPAN", "line": i, "actor": actor, "year": year,
                                 "bound": born if year < born else died, "excerpt": line[:320]})
                    break
    return hits
