"""Suggests what to search for. Asks nobody: nothing leaves before the user agrees."""

from pertune.fields.model import slug

MOST = 5

# Most sources are in English. Other trades: the user types the English name.
ENGLISH = {
    "ke-toan": "accounting", "kiem-toan": "auditing", "giao-duc": "education",
    "day-hoc": "teaching", "y-te": "healthcare", "bac-si": "clinical practice",
    "dieu-duong": "nursing", "duoc": "pharmacy", "luat": "law", "phap-ly": "legal",
    "nong-nghiep": "agriculture", "chan-nuoi": "livestock farming", "ban-hang": "sales",
    "ban-hang-online": "e-commerce", "ban-le": "retail", "thuong-mai-dien-tu": "e-commerce",
    "marketing": "marketing", "nhan-su": "human resources", "tuyen-dung": "recruiting",
    "ngan-hang": "banking", "tai-chinh": "finance", "bao-hiem": "insurance",
    "bat-dong-san": "real estate", "logistics": "logistics", "van-tai": "freight transport",
    "san-xuat": "manufacturing", "co-khi": "mechanical engineering", "dien": "power systems",
    "du-lich": "tourism", "khach-san": "hotel", "nha-hang": "restaurant",
    "bao-chi": "journalism", "viet-lach": "writing", "dich-thuat": "translation",
    "thiet-ke": "graphic design", "kien-truc": "architecture", "noi-that": "interior design",
    "lap-trinh": "software development", "kiem-thu": "software testing",
    "xay-dung": "construction", "van-phong": "office work", "may-mac": "garment",
    "det-may": "textile", "thu-y": "veterinary", "thuy-san": "aquaculture",
    "cham-soc-khach-hang": "customer support", "bao-tri": "maintenance", "nha-khoa": "dentistry",
}  # fmt: skip


def english_name(name: str) -> str:
    """Empty when the name is Vietnamese and not known here."""
    if known := ENGLISH.get(slug(name)):
        return known
    return name.strip().lower() if name.isascii() else ""


def suggest(english: str) -> list[str]:
    english = " ".join(english.split())
    return [f"{english} AI", f"{english} LLM benchmark", f"{english} automation"] if english else []
