"""
Ingredient normalization and YOLO bahanku01.pt (74 classes) alignment for BahanKu.

Maps messy scraped ingredient lines (e.g. "2 cloves garlic, finely minced ($0.10)")
into clean canonical ingredient names aligned with the 74 classes in
backend/models/bahanku01.pt, and provides Indonesian display translations.
"""

from __future__ import annotations

import html
import re
from typing import Iterable, List, Set, Tuple

# Exact 74 classes from backend/models/bahanku01.pt
YOLO_CLASSES: Tuple[str, ...] = (
    "almond",
    "apple",
    "artichoke",
    "asparagus",
    "avocado",
    "banana",
    "basil",
    "beef",
    "bell_pepper",
    "blackberry",
    "blueberry",
    "bread",
    "broccoli",
    "brussels_sprouts",
    "butter",
    "cabbage",
    "carrot",
    "cauliflower",
    "celery",
    "cheese",
    "cherry",
    "chicken",
    "chickpea",
    "chili",
    "chocolate",
    "coconut",
    "coriander",
    "corn",
    "cucumber",
    "egg",
    "eggplant",
    "fish",
    "flour",
    "fresh_cream",
    "garlic",
    "ginger",
    "grape",
    "green_bean",
    "green_onion",
    "instant_noodle",
    "juice",
    "kiwi",
    "lemon",
    "lettuce",
    "lime",
    "meatball",
    "melon",
    "milk",
    "mushroom",
    "olive",
    "onion",
    "orange",
    "pea",
    "peach",
    "pear",
    "pickle",
    "pineapple",
    "pork",
    "potato",
    "pumpkin",
    "radish",
    "raspberry",
    "sauce",
    "sausage",
    "shallot",
    "shrimp",
    "spinach",
    "strawberry",
    "sweet_potato",
    "tempeh",
    "tofu",
    "tomato",
    "watermelon",
    "zucchini",
)

YOLO_CLASS_SET: Set[str] = set(YOLO_CLASSES)

# Unique Indonesian display names for all 74 YOLO classes
CLASS_TRANSLATIONS: dict[str, str] = {
    "almond": "almond",
    "apple": "apel",
    "artichoke": "artichoke",
    "asparagus": "asparagus",
    "avocado": "alpukat",
    "banana": "pisang",
    "basil": "kemangi",
    "beef": "daging sapi",
    "bell_pepper": "paprika",
    "blackberry": "blackberry",
    "blueberry": "blueberry",
    "bread": "roti",
    "broccoli": "brokoli",
    "brussels_sprouts": "kubis brussel",
    "butter": "mentega",
    "cabbage": "kol",
    "carrot": "wortel",
    "cauliflower": "kembang kol",
    "celery": "seledri",
    "cheese": "keju",
    "cherry": "ceri",
    "chicken": "ayam",
    "chickpea": "kacang arab",
    "chili": "cabai",
    "chocolate": "cokelat",
    "coconut": "kelapa",
    "coriander": "ketumbar",
    "corn": "jagung",
    "cucumber": "timun",
    "egg": "telur",
    "eggplant": "terong",
    "fish": "ikan",
    "flour": "tepung",
    "fresh_cream": "krim segar",
    "garlic": "bawang putih",
    "ginger": "jahe",
    "grape": "anggur",
    "green_bean": "kacang panjang",
    "green_onion": "daun bawang",
    "instant_noodle": "mi instan",
    "juice": "jus",
    "kiwi": "kiwi",
    "lemon": "lemon",
    "lettuce": "selada",
    "lime": "jeruk nipis",
    "meatball": "bakso",
    "melon": "melon",
    "milk": "susu",
    "mushroom": "jamur",
    "olive": "zaitun",
    "onion": "bawang bombay",
    "orange": "jeruk",
    "pea": "kacang polong",
    "peach": "persik",
    "pear": "pir",
    "pickle": "acar",
    "pineapple": "nanas",
    "pork": "daging babi",
    "potato": "kentang",
    "pumpkin": "labu",
    "radish": "lobak",
    "raspberry": "raspberry",
    "sauce": "saus",
    "sausage": "sosis",
    "shallot": "bawang merah",
    "shrimp": "udang",
    "spinach": "bayam",
    "strawberry": "stroberi",
    "sweet_potato": "ubi jalar",
    "tempeh": "tempe",
    "tofu": "tahu",
    "tomato": "tomat",
    "watermelon": "semangka",
    "zucchini": "zukini",
}

# Display labels (English title case for UI/debugging)
YOLO_DISPLAY_NAMES: dict[str, str] = {
    cls: cls.replace("_", " ").title() for cls in YOLO_CLASSES
}

# Indonesian user-input overrides checked BEFORE CANONICAL_ALIASES in normalize_user_ingredient
# (e.g. Indonesian "paprika" means bell_pepper, whereas English scraped "paprika" is spice)
USER_INPUT_ALIASES: dict[str, str] = {
    "paprika": "bell_pepper",
    "paprika merah": "bell_pepper",
    "paprika hijau": "bell_pepper",
    "paprika kuning": "bell_pepper",
}

# English / Indonesian / culinary synonym mapping -> canonical ingredient
CANONICAL_ALIASES: dict[str, str] = {
    # --- 1. almond ---
    "almond": "almond",
    "almonds": "almond",
    "sliced almonds": "almond",
    "slivered almonds": "almond",
    "blanched almonds": "almond",
    "kacang almond": "almond",

    # --- 2. apple ---
    "apple": "apple",
    "apples": "apple",
    "green apple": "apple",
    "red apple": "apple",
    "granny smith apple": "apple",
    "fuji apple": "apple",
    "apel": "apple",

    # --- 3. artichoke ---
    "artichoke": "artichoke",
    "artichokes": "artichoke",
    "artichoke heart": "artichoke",
    "artichoke hearts": "artichoke",

    # --- 4. asparagus ---
    "asparagus": "asparagus",
    "asparagus spear": "asparagus",
    "asparagus spears": "asparagus",

    # --- 5. avocado ---
    "avocado": "avocado",
    "avocados": "avocado",
    "hass avocado": "avocado",
    "alpukat": "avocado",

    # --- 6. banana ---
    "banana": "banana",
    "bananas": "banana",
    "ripe banana": "banana",
    "ripe bananas": "banana",
    "pisang": "banana",

    # --- 7. basil ---
    "basil": "basil",
    "basil leaf": "basil",
    "basil leaves": "basil",
    "sweet basil": "basil",
    "thai basil": "basil",
    "holy basil": "basil",
    "kemangi": "basil",
    "daun kemangi": "basil",

    # --- 8. beef ---
    "beef": "beef",
    "ground beef": "beef",
    "beef mince": "beef",
    "minced beef": "beef",
    "steak": "beef",
    "beef chuck": "beef",
    "beef brisket": "beef",
    "beef sirloin": "beef",
    "sirloin": "beef",
    "flank steak": "beef",
    "beef tenderloin": "beef",
    "stew beef": "beef",
    "daging sapi": "beef",
    "sapi": "beef",
    "daging cincang": "beef",

    # --- 9. bell_pepper ---
    "bell_pepper": "bell_pepper",
    "bell pepper": "bell_pepper",
    "bell peppers": "bell_pepper",
    "red bell pepper": "bell_pepper",
    "red bell peppers": "bell_pepper",
    "green bell pepper": "bell_pepper",
    "green bell peppers": "bell_pepper",
    "yellow bell pepper": "bell_pepper",
    "yellow bell peppers": "bell_pepper",
    "orange bell pepper": "bell_pepper",
    "capsicum": "bell_pepper",
    "red capsicum": "bell_pepper",
    "green capsicum": "bell_pepper",
    "sweet pepper": "bell_pepper",
    "sweet peppers": "bell_pepper",

    # --- 10. blackberry ---
    "blackberry": "blackberry",
    "blackberries": "blackberry",

    # --- 11. blueberry ---
    "blueberry": "blueberry",
    "blueberries": "blueberry",

    # --- 12. bread ---
    "bread": "bread",
    "white bread": "bread",
    "sandwich bread": "bread",
    "sourdough": "bread",
    "sourdough bread": "bread",
    "baguette": "bread",
    "toast": "bread",
    "breadcrumbs": "breadcrumbs",
    "roti": "bread",
    "roti tawar": "bread",

    # --- 13. broccoli ---
    "broccoli": "broccoli",
    "broccoli floret": "broccoli",
    "broccoli florets": "broccoli",
    "broccolini": "broccoli",
    "brokoli": "broccoli",

    # --- 14. brussels_sprouts ---
    "brussels_sprouts": "brussels_sprouts",
    "brussels sprout": "brussels_sprouts",
    "brussels sprouts": "brussels_sprouts",
    "brussel sprout": "brussels_sprouts",
    "brussel sprouts": "brussels_sprouts",
    "kubis brussel": "brussels_sprouts",

    # --- 15. butter ---
    "butter": "butter",
    "unsalted butter": "butter",
    "salted butter": "butter",
    "mentega": "butter",

    # --- 16. cabbage ---
    "cabbage": "cabbage",
    "cabbages": "cabbage",
    "green cabbage": "cabbage",
    "white cabbage": "cabbage",
    "red cabbage": "cabbage",
    "purple cabbage": "cabbage",
    "napa cabbage": "cabbage",
    "chinese cabbage": "cabbage",
    "savoy cabbage": "cabbage",
    "wombok": "cabbage",
    "pointed cabbage": "cabbage",
    "hispi cabbage": "cabbage",
    "kol": "cabbage",
    "kol putih": "cabbage",
    "kubis": "cabbage",

    # --- 17. carrot ---
    "carrot": "carrot",
    "carrots": "carrot",
    "baby carrot": "carrot",
    "baby carrots": "carrot",
    "wortel": "carrot",
    "wortel import": "carrot",

    # --- 18. cauliflower ---
    "cauliflower": "cauliflower",
    "cauliflower floret": "cauliflower",
    "cauliflower florets": "cauliflower",
    "kembang kol": "cauliflower",
    "bunga kol": "cauliflower",

    # --- 19. celery ---
    "celery": "celery",
    "celery stalk": "celery",
    "celery stalks": "celery",
    "celery rib": "celery",
    "celery ribs": "celery",
    "seledri": "celery",
    "daun seledri": "celery",

    # --- 20. cheese ---
    "cheese": "cheese",
    "cheddar": "cheese",
    "cheddar cheese": "cheese",
    "parmesan": "cheese",
    "parmesan cheese": "cheese",
    "parmigiano": "cheese",
    "mozzarella": "cheese",
    "mozzarella cheese": "cheese",
    "cream cheese": "cheese",
    "feta": "cheese",
    "feta cheese": "cheese",
    "goat cheese": "cheese",
    "keju": "cheese",

    # --- 21. cherry ---
    "cherry": "cherry",
    "cherries": "cherry",
    "sweet cherries": "cherry",
    "sour cherries": "cherry",
    "ceri": "cherry",

    # --- 22. chicken ---
    "chicken": "chicken",
    "chicken breast": "chicken",
    "chicken breasts": "chicken",
    "chicken thigh": "chicken",
    "chicken thighs": "chicken",
    "chicken drumstick": "chicken",
    "chicken drumsticks": "chicken",
    "chicken wing": "chicken",
    "chicken wings": "chicken",
    "chicken tenderloins": "chicken",
    "chicken leg": "chicken",
    "chicken legs": "chicken",
    "ground chicken": "chicken",
    "chicken mince": "chicken",
    "rotisserie chicken": "chicken",
    "ayam": "chicken",
    "ayam potong": "chicken",
    "daging ayam": "chicken",
    "ayam fillet": "chicken",
    "dada ayam": "chicken",
    "paha ayam": "chicken",
    "sayap ayam": "chicken",

    # --- 23. chickpea ---
    "chickpea": "chickpea",
    "chickpeas": "chickpea",
    "garbanzo bean": "chickpea",
    "garbanzo beans": "chickpea",
    "kacang arab": "chickpea",

    # --- 24. chili ---
    "chili": "chili",
    "chilli": "chili",
    "chilies": "chili",
    "chillies": "chili",
    "chili pepper": "chili",
    "chili peppers": "chili",
    "chilli pepper": "chili",
    "chilli peppers": "chili",
    "red chili": "chili",
    "red chilli": "chili",
    "red chilies": "chili",
    "red chillies": "chili",
    "green chili": "chili",
    "green chilli": "chili",
    "green chilies": "chili",
    "green chillies": "chili",
    "thai chili": "chili",
    "thai chilies": "chili",
    "bird's eye chili": "chili",
    "birds eye chili": "chili",
    "bird eye chili": "chili",
    "bird's eye chilli": "chili",
    "jalapeno": "chili",
    "jalapenos": "chili",
    "jalapeño": "chili",
    "jalapeños": "chili",
    "serrano": "chili",
    "serrano pepper": "chili",
    "habanero": "chili",
    "fresno chili": "chili",
    "cayenne": "chili",
    "cayenne pepper": "chili",
    "red pepper flakes": "chili",
    "chili flakes": "chili",
    "chilli flakes": "chili",
    "crushed red pepper": "chili",
    "cabai": "chili",
    "cabe": "chili",
    "cabai merah": "chili",
    "cabe merah": "chili",
    "cabai rawit": "chili",
    "cabe rawit": "chili",
    "cabai keriting": "chili",
    "cabe keriting": "chili",
    "cabai hijau": "chili",
    "cabe hijau": "chili",
    "lombok": "chili",

    # --- 25. chocolate ---
    "chocolate": "chocolate",
    "dark chocolate": "chocolate",
    "milk chocolate": "chocolate",
    "white chocolate": "chocolate",
    "chocolate chips": "chocolate",
    "cocoa": "chocolate",
    "cocoa powder": "chocolate",
    "cokelat": "chocolate",
    "coklat": "chocolate",

    # --- 26. coconut ---
    "coconut": "coconut",
    "grated coconut": "coconut",
    "shredded coconut": "coconut",
    "desiccated coconut": "coconut",
    "coconut flakes": "coconut",
    "kelapa": "coconut",
    "kelapa parut": "coconut",

    # --- 27. coriander ---
    "coriander": "coriander",
    "coriander leaf": "coriander",
    "coriander leaves": "coriander",
    "cilantro": "coriander",
    "cilantro leaves": "coriander",
    "ketumbar": "coriander",
    "ketumbar bubuk": "coriander",
    "daun ketumbar": "coriander",

    # --- 28. corn ---
    "corn": "corn",
    "sweet corn": "corn",
    "corn kernels": "corn",
    "corn on the cob": "corn",
    "baby corn": "corn",
    "jagung": "corn",
    "jagung manis": "corn",

    # --- 29. cucumber ---
    "cucumber": "cucumber",
    "cucumbers": "cucumber",
    "english cucumber": "cucumber",
    "persian cucumber": "cucumber",
    "timun": "cucumber",
    "mentimun": "cucumber",

    # --- 30. egg ---
    "egg": "egg",
    "eggs": "egg",
    "egg yolk": "egg",
    "egg yolks": "egg",
    "egg white": "egg",
    "egg whites": "egg",
    "hen egg": "egg",
    "free range egg": "egg",
    "free-range egg": "egg",
    "telur": "egg",
    "telur ayam": "egg",
    "telur bebek": "egg",

    # --- 31. eggplant ---
    "eggplant": "eggplant",
    "eggplants": "eggplant",
    "aubergine": "eggplant",
    "aubergines": "eggplant",
    "japanese eggplant": "eggplant",
    "chinese eggplant": "eggplant",
    "thai eggplant": "eggplant",
    "terong": "eggplant",
    "terung": "eggplant",

    # --- 32. fish ---
    "fish": "fish",
    "fish fillet": "fish",
    "fish fillets": "fish",
    "white fish": "fish",
    "salmon": "fish",
    "salmon fillet": "fish",
    "tuna": "fish",
    "cod": "fish",
    "tilapia": "fish",
    "snapper": "fish",
    "mackerel": "fish",
    "catfish": "fish",
    "ikan": "fish",
    "ikan kembung": "fish",
    "ikan nila": "fish",
    "ikan lele": "fish",
    "ikan tongkol": "fish",
    "ikan mas": "fish",
    "ikan gurame": "fish",

    # --- 33. flour ---
    "flour": "flour",
    "all-purpose flour": "flour",
    "all purpose flour": "flour",
    "plain flour": "flour",
    "wheat flour": "flour",
    "bread flour": "flour",
    "cake flour": "flour",
    "rice flour": "flour",
    "tapioca flour": "flour",
    "tepung": "flour",
    "tepung terigu": "flour",
    "tepung beras": "flour",

    # --- 34. fresh_cream ---
    "fresh_cream": "fresh_cream",
    "fresh cream": "fresh_cream",
    "cream": "fresh_cream",
    "heavy cream": "fresh_cream",
    "heavy whipping cream": "fresh_cream",
    "whipping cream": "fresh_cream",
    "double cream": "fresh_cream",
    "single cream": "fresh_cream",
    "sour cream": "fresh_cream",
    "krim": "fresh_cream",
    "krim segar": "fresh_cream",

    # --- 35. garlic ---
    "garlic": "garlic",
    "garlics": "garlic",
    "garlic clove": "garlic",
    "garlic cloves": "garlic",
    "garlic bulb": "garlic",
    "garlic head": "garlic",
    "garlic paste": "garlic",
    "garlic puree": "garlic",
    "bawang putih": "garlic",
    "baput": "garlic",

    # --- 36. ginger ---
    "ginger": "ginger",
    "ginger root": "ginger",
    "young ginger": "ginger",
    "jahe": "ginger",
    "jahe parut": "ginger",

    # --- 37. grape ---
    "grape": "grape",
    "grapes": "grape",
    "red grapes": "grape",
    "green grapes": "grape",
    "anggur": "grape",

    # --- 38. green_bean ---
    "green_bean": "green_bean",
    "green bean": "green_bean",
    "green beans": "green_bean",
    "long_beans": "green_bean",
    "long bean": "green_bean",
    "long beans": "green_bean",
    "yardlong bean": "green_bean",
    "yardlong beans": "green_bean",
    "yard long bean": "green_bean",
    "yard long beans": "green_bean",
    "chinese long bean": "green_bean",
    "chinese long beans": "green_bean",
    "snake bean": "green_bean",
    "snake beans": "green_bean",
    "string bean": "green_bean",
    "string beans": "green_bean",
    "french bean": "green_bean",
    "french beans": "green_bean",
    "runner bean": "green_bean",
    "runner beans": "green_bean",
    "kacang panjang": "green_bean",
    "buncis": "green_bean",
    "buncis muda": "green_bean",

    # --- 39. green_onion ---
    "green_onion": "green_onion",
    "green onion": "green_onion",
    "green onions": "green_onion",
    "scallion": "green_onion",
    "scallions": "green_onion",
    "spring onion": "green_onion",
    "spring onions": "green_onion",
    "daun bawang": "green_onion",
    "bawang prei": "green_onion",

    # --- 40. instant_noodle ---
    "instant_noodle": "instant_noodle",
    "instant noodle": "instant_noodle",
    "instant noodles": "instant_noodle",
    "instant ramen": "instant_noodle",
    "ramen": "instant_noodle",
    "ramen noodles": "instant_noodle",
    "indomie": "instant_noodle",
    "mi instan": "instant_noodle",
    "mie instan": "instant_noodle",

    # --- 41. juice ---
    "juice": "juice",
    "fruit juice": "juice",
    "orange juice": "juice",
    "apple juice": "juice",
    "pineapple juice": "juice",
    "cranberry juice": "juice",
    "jus": "juice",

    # --- 42. kiwi ---
    "kiwi": "kiwi",
    "kiwis": "kiwi",
    "kiwifruit": "kiwi",

    # --- 43. lemon ---
    "lemon": "lemon",
    "lemons": "lemon",
    "lemon juice": "lemon",
    "lemon zest": "lemon",

    # --- 44. lettuce ---
    "lettuce": "lettuce",
    "romaine lettuce": "lettuce",
    "iceberg lettuce": "lettuce",
    "butter lettuce": "lettuce",
    "little gem lettuce": "lettuce",
    "lettuce leaves": "lettuce",
    "selada": "lettuce",

    # --- 45. lime ---
    "lime": "lime",
    "limes": "lime",
    "lime juice": "lime",
    "lime zest": "lime",
    "key lime": "lime",
    "jeruk nipis": "lime",
    "jeruk limau": "lime",

    # --- 46. meatball ---
    "meatball": "meatball",
    "meatballs": "meatball",
    "beef meatballs": "meatball",
    "chicken meatballs": "meatball",
    "bakso": "meatball",

    # --- 47. melon ---
    "melon": "melon",
    "melons": "melon",
    "cantaloupe": "melon",
    "honeydew": "melon",
    "honeydew melon": "melon",

    # --- 48. milk ---
    "milk": "milk",
    "whole milk": "milk",
    "skim milk": "milk",
    "evaporated milk": "milk",
    "condensed milk": "milk",
    "sweetened condensed milk": "milk",
    "buttermilk": "milk",
    "susu": "milk",
    "susu cair": "milk",

    # --- 49. mushroom ---
    "mushroom": "mushroom",
    "mushrooms": "mushroom",
    "shiitake": "mushroom",
    "shiitake mushroom": "mushroom",
    "shiitake mushrooms": "mushroom",
    "button mushroom": "mushroom",
    "button mushrooms": "mushroom",
    "cremini mushroom": "mushroom",
    "cremini mushrooms": "mushroom",
    "oyster mushroom": "mushroom",
    "oyster mushrooms": "mushroom",
    "enoki mushroom": "mushroom",
    "enoki mushrooms": "mushroom",
    "portobello mushroom": "mushroom",
    "portobello mushrooms": "mushroom",
    "wood ear mushroom": "mushroom",
    "jamur": "mushroom",
    "jamur kancing": "mushroom",
    "jamur tiram": "mushroom",

    # --- 50. olive ---
    "olive": "olive",
    "olives": "olive",
    "black olives": "olive",
    "green olives": "olive",
    "kalamata olives": "olive",
    "zaitun": "olive",
    "buah zaitun": "olive",

    # --- 51. onion ---
    "onion": "onion",
    "onions": "onion",
    "yellow onion": "onion",
    "brown onion": "onion",
    "white onion": "onion",
    "red onion": "onion",
    "red onions": "onion",
    "sweet onion": "onion",
    "bawang bombay": "onion",
    "bawang bombai": "onion",

    # --- 52. orange ---
    "orange": "orange",
    "oranges": "orange",
    "mandarin": "orange",
    "tangerine": "orange",
    "orange zest": "orange",
    "jeruk": "orange",
    "jeruk manis": "orange",

    # --- 53. pea ---
    "pea": "pea",
    "peas": "pea",
    "green pea": "pea",
    "green peas": "pea",
    "sweet peas": "pea",
    "snow pea": "pea",
    "snow peas": "pea",
    "sugar snap pea": "pea",
    "sugar snap peas": "pea",
    "snap peas": "pea",
    "kacang polong": "pea",

    # --- 54. peach ---
    "peach": "peach",
    "peaches": "peach",
    "persik": "peach",
    "buah persik": "peach",

    # --- 55. pear ---
    "pear": "pear",
    "pears": "pear",
    "asian pear": "pear",
    "pir": "pear",
    "buah pir": "pear",

    # --- 56. pickle ---
    "pickle": "pickle",
    "pickles": "pickle",
    "dill pickle": "pickle",
    "dill pickles": "pickle",
    "gherkin": "pickle",
    "gherkins": "pickle",
    "acar": "pickle",

    # --- 57. pineapple ---
    "pineapple": "pineapple",
    "pineapples": "pineapple",
    "pineapple chunks": "pineapple",
    "nanas": "pineapple",

    # --- 58. pork ---
    "pork": "pork",
    "ground pork": "pork",
    "minced pork": "pork",
    "pork mince": "pork",
    "pork belly": "pork",
    "pork shoulder": "pork",
    "pork loin": "pork",
    "pork tenderloin": "pork",
    "pork chop": "pork",
    "pork chops": "pork",
    "bacon": "pork",
    "ham": "pork",
    "daging babi": "pork",
    "babi": "pork",

    # --- 59. potato ---
    "potato": "potato",
    "potatoes": "potato",
    "russet potato": "potato",
    "russet potatoes": "potato",
    "yukon gold potato": "potato",
    "yukon gold potatoes": "potato",
    "baby potato": "potato",
    "baby potatoes": "potato",
    "new potato": "potato",
    "new potatoes": "potato",
    "red potato": "potato",
    "red potatoes": "potato",
    "white potato": "potato",
    "white potatoes": "potato",
    "baking potato": "potato",
    "baking potatoes": "potato",
    "idaho potato": "potato",
    "idaho potatoes": "potato",
    "maris piper potato": "potato",
    "maris piper potatoes": "potato",
    "kentang": "potato",
    "kentang kuning": "potato",

    # --- 60. pumpkin ---
    "pumpkin": "pumpkin",
    "pumpkins": "pumpkin",
    "butternut squash": "pumpkin",
    "kabocha": "pumpkin",
    "kabocha squash": "pumpkin",
    "labu": "pumpkin",
    "labu kuning": "pumpkin",

    # --- 61. radish ---
    "radish": "radish",
    "radishes": "radish",
    "daikon": "radish",
    "daikon radish": "radish",
    "white radish": "radish",
    "lobak": "radish",

    # --- 62. raspberry ---
    "raspberry": "raspberry",
    "raspberries": "raspberry",

    # --- 63. sauce ---
    "sauce": "sauce",
    "saus": "sauce",

    # --- 64. sausage ---
    "sausage": "sausage",
    "sausages": "sausage",
    "pork sausage": "sausage",
    "chicken sausage": "sausage",
    "italian sausage": "sausage",
    "lap cheong": "sausage",
    "chinese sausage": "sausage",
    "sosis": "sausage",

    # --- 65. shallot ---
    "shallot": "shallot",
    "shallots": "shallot",
    "eschalot": "shallot",
    "eschalots": "shallot",
    "french shallot": "shallot",
    "french shallots": "shallot",
    "asian shallot": "shallot",
    "asian shallots": "shallot",
    "thai shallot": "shallot",
    "thai shallots": "shallot",
    "banana shallot": "shallot",
    "banana shallots": "shallot",
    "bawang merah": "shallot",
    "bamer": "shallot",

    # --- 66. shrimp ---
    "shrimp": "shrimp",
    "shrimps": "shrimp",
    "prawn": "shrimp",
    "prawns": "shrimp",
    "king prawn": "shrimp",
    "king prawns": "shrimp",
    "tiger prawn": "shrimp",
    "tiger prawns": "shrimp",
    "udang": "shrimp",
    "udang vaname": "shrimp",
    "udang basah": "shrimp",

    # --- 67. spinach ---
    "spinach": "spinach",
    "baby spinach": "spinach",
    "spinach leaves": "spinach",
    "bayam": "spinach",
    "bayam hijau": "spinach",

    # --- 68. strawberry ---
    "strawberry": "strawberry",
    "strawberries": "strawberry",
    "stroberi": "strawberry",

    # --- 69. sweet_potato ---
    "sweet_potato": "sweet_potato",
    "sweet potato": "sweet_potato",
    "sweet potatoes": "sweet_potato",
    "yam": "sweet_potato",
    "yams": "sweet_potato",
    "ubi": "sweet_potato",
    "ubi jalar": "sweet_potato",

    # --- 70. tempeh ---
    "tempeh": "tempeh",
    "tempe": "tempeh",
    "soy tempeh": "tempeh",
    "tempe kedelai": "tempeh",
    "tempe papan": "tempeh",

    # --- 71. tofu ---
    "tofu": "tofu",
    "firm tofu": "tofu",
    "extra firm tofu": "tofu",
    "extra-firm tofu": "tofu",
    "super firm tofu": "tofu",
    "silken tofu": "tofu",
    "soft tofu": "tofu",
    "medium tofu": "tofu",
    "smoked tofu": "tofu",
    "fried tofu": "tofu",
    "tofu puff": "tofu",
    "tofu puffs": "tofu",
    "bean curd": "tofu",
    "beancurd": "tofu",
    "tahu": "tofu",
    "tahu putih": "tofu",
    "tahu kuning": "tofu",
    "tahu pong": "tofu",

    # --- 72. tomato ---
    "tomato": "tomato",
    "tomatoes": "tomato",
    "cherry tomato": "tomato",
    "cherry tomatoes": "tomato",
    "grape tomato": "tomato",
    "grape tomatoes": "tomato",
    "roma tomato": "tomato",
    "roma tomatoes": "tomato",
    "plum tomato": "tomato",
    "plum tomatoes": "tomato",
    "vine tomato": "tomato",
    "vine tomatoes": "tomato",
    "beefsteak tomato": "tomato",
    "beefsteak tomatoes": "tomato",
    "heirloom tomato": "tomato",
    "heirloom tomatoes": "tomato",
    "tomat": "tomato",
    "tomat merah": "tomato",
    "tomat hijau": "tomato",

    # --- 73. watermelon ---
    "watermelon": "watermelon",
    "watermelons": "watermelon",
    "semangka": "watermelon",

    # --- 74. zucchini ---
    "zucchini": "zucchini",
    "zucchinis": "zucchini",
    "courgette": "zucchini",
    "courgettes": "zucchini",
    "zukini": "zucchini",

    # --- Common non-YOLO supporting ingredients (English + Indonesian) ---
    "galangal": "galangal",
    "lengkuas": "galangal",
    "lengkuas geprek": "galangal",
    "lemongrass": "lemongrass",
    "serai": "lemongrass",
    "serai geprek": "lemongrass",
    "sereh": "lemongrass",
    "parsley": "parsley",
    "water spinach": "water spinach",
    "kangkung": "water spinach",
    "kangkung segar": "water spinach",
    "paprika": "paprika",
    "smoked paprika": "paprika",
    "sweet paprika": "paprika",
    "squid": "squid",
    "calamari": "squid",
    "cumi": "squid",
    "cumi basah": "squid",
    "rice": "rice",
    "white rice": "rice",
    "jasmine rice": "rice",
    "basmati rice": "rice",
    "brown rice": "rice",
    "cooked rice": "rice",
    "nasi": "rice",
    "beras": "rice",
    "noodle": "noodles",
    "noodles": "noodles",
    "egg noodles": "egg noodles",
    "rice noodles": "rice noodles",
    "mie": "noodles",
    "mi": "noodles",
    "pasta": "pasta",
    "spaghetti": "pasta",
    "penne": "pasta",
    "macaroni": "pasta",
    "cornstarch": "cornstarch",
    "cornflour": "cornstarch",
    "salt": "salt",
    "kosher salt": "salt",
    "sea salt": "salt",
    "table salt": "salt",
    "fine salt": "salt",
    "garam": "salt",
    "garam dapur": "salt",
    "pepper": "black pepper",
    "black pepper": "black pepper",
    "white pepper": "white pepper",
    "merica": "black pepper",
    "lada": "black pepper",
    "lada bubuk": "black pepper",
    "oil": "cooking oil",
    "cooking oil": "cooking oil",
    "vegetable oil": "cooking oil",
    "canola oil": "cooking oil",
    "sunflower oil": "cooking oil",
    "neutral oil": "cooking oil",
    "olive oil": "olive oil",
    "extra virgin olive oil": "olive oil",
    "sesame oil": "sesame oil",
    "minyak": "cooking oil",
    "minyak goreng": "cooking oil",
    "soy sauce": "soy sauce",
    "light soy sauce": "soy sauce",
    "dark soy sauce": "soy sauce",
    "sweet soy sauce": "sweet soy sauce",
    "kecap manis": "sweet soy sauce",
    "kecap": "sweet soy sauce",
    "kecap asin": "soy sauce",
    "oyster sauce": "oyster sauce",
    "saus tiram": "oyster sauce",
    "saos tiram": "oyster sauce",
    "saus sambal": "chili sauce",
    "fish sauce": "fish sauce",
    "sesame seeds": "sesame seeds",
    "sugar": "sugar",
    "white sugar": "sugar",
    "granulated sugar": "sugar",
    "brown sugar": "brown sugar",
    "gula": "sugar",
    "honey": "honey",
    "madu": "honey",
    "vinegar": "vinegar",
    "rice vinegar": "rice vinegar",
    "apple cider vinegar": "vinegar",
    "cuka": "vinegar",
    "coconut milk": "coconut milk",
    "santan": "coconut milk",
    "santan kelapa": "coconut milk",
    "santan instan": "coconut milk",
    "water": "water",
    "air": "water",
    "chicken broth": "broth",
    "chicken stock": "broth",
    "vegetable broth": "broth",
    "vegetable stock": "broth",
    "beef broth": "broth",
    "beef stock": "broth",
    "tomato paste": "tomato paste",
    "tomato puree": "tomato paste",
    "tomato sauce": "tomato sauce",
    "bay leaf": "bay leaf",
    "bay leaves": "bay leaf",
    "daun salam": "bay leaf",
    "cumin": "cumin",
    "ground cumin": "cumin",
    "turmeric": "turmeric",
    "kunyit": "turmeric",
    "kunyit bubuk": "turmeric",
    "peanut butter": "peanut butter",
    "peanuts": "peanuts",
    "kacang tanah": "peanuts",

    # --- Indonesian / SEA pantry aliases (common in English SEA blogs) ---
    "terasi": "shrimp paste",
    "belacan": "shrimp paste",
    "trassi": "shrimp paste",
    "shrimp paste": "shrimp paste",
    "kemiri": "candlenut",
    "candlenut": "candlenut",
    "candlenuts": "candlenut",
    "gula merah": "palm sugar",
    "gula jawa": "palm sugar",
    "gula melaka": "palm sugar",
    "palm sugar": "palm sugar",
    "asam jawa": "tamarind",
    "tamarind": "tamarind",
    "tamarind paste": "tamarind",
    "tamarind pulp": "tamarind",
    "daun jeruk": "kaffir lime leaf",
    "kaffir lime leaf": "kaffir lime leaf",
    "kaffir lime leaves": "kaffir lime leaf",
    "makrut lime leaf": "kaffir lime leaf",
    "makrut lime leaves": "kaffir lime leaf",
    "tauge": "bean sprouts",
    "taugeh": "bean sprouts",
    "bean sprout": "bean sprouts",
    "bean sprouts": "bean sprouts",
    "bawang goreng": "fried shallot",
    "fried shallots": "fried shallot",
    "crispy shallots": "fried shallot",
    "sambal oelek": "sambal",
    "sambal ulek": "sambal",
    "sambal": "sambal",
    "nuoc mam": "fish sauce",
    "nam pla": "fish sauce",
    "bihun": "rice noodles",
    "rice vermicelli": "rice noodles",
    "vermicelli": "rice noodles",
    "rice paper": "rice paper",
    "pandan leaf": "pandan",
    "pandan leaves": "pandan",
    "daun pandan": "pandan",
    "pandan": "pandan",
}

# Substring/pattern rules checked only if exact alias did not hit.
# Ordered with compound classes BEFORE shorter ones (e.g. sweet_potato before potato).
YOLO_PATTERNS: Tuple[Tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\bsweet\s+potato(es)?\b"), "sweet_potato"),
    (re.compile(r"\b(russet|yukon\s*gold|baby|new|red|white|baking|idaho)?\s*potato(es)?\b"), "potato"),
    (re.compile(r"\b(japanese|chinese|thai)?\s*(eggplant|aubergine)s?\b"), "eggplant"),
    (re.compile(r"\b(red|green|yellow|orange|sweet)?\s*(bell\s+peppers?|capsicums?)\b"), "bell_pepper"),
    (re.compile(r"\b(green\s+onions?|spring\s+onions?|scallions?)\b"), "green_onion"),
    (re.compile(r"\b(red|yellow|white|brown|sweet)?\s*onions?\b"), "onion"),
    (re.compile(r"\b(yard\s*long|long|snake|string|green|french|runner)\s+beans?\b"), "green_bean"),
    (re.compile(r"\bbrussels?\s+sprouts?\b"), "brussels_sprouts"),
    (re.compile(r"\b(napa|savoy|red|green|white|purple|chinese|pointed|hispi)?\s*cabbage\b"), "cabbage"),
    (re.compile(r"\bcauliflowers?\b"), "cauliflower"),
    (re.compile(r"\bpineapples?\b"), "pineapple"),
    (re.compile(r"\bwatermelons?\b"), "watermelon"),
    (re.compile(r"\b(cherry|grape|roma|plum|vine|beefsteak|heirloom)?\s*tomato(es)?\b"), "tomato"),
    (re.compile(r"\bcherries\b|\bcherry\b"), "cherry"),
    (re.compile(r"\b(eschalot|shallot)s?\b"), "shallot"),
    (re.compile(r"\btempeh?\b"), "tempeh"),
    (re.compile(r"\btofu(\s+puffs?)?\b|\bbean\s*curd\b"), "tofu"),
    (re.compile(r"\bgarlic(\s+(cloves?|bulbs?|heads?))?\b"), "garlic"),
    (re.compile(r"\b(red|green|thai|bird'?s?\s*eye|fresno|serrano|habanero)?\s*(chill?i(es)?|jalape[nñ]os?|cayenne)\b"), "chili"),
    (re.compile(r"\beggs?(\s+(yolks?|whites?))?\b"), "egg"),
    (re.compile(r"\b(heavy|whipping|double|single|fresh)\s+cream\b"), "fresh_cream"),
    (re.compile(r"\binstant\s+(ramen|noodles?)\b"), "instant_noodle"),
    (re.compile(r"\b(shiitake|button|cremini|oyster|enoki|portobello)?\s*mushrooms?\b"), "mushroom"),
    (re.compile(r"\b(snow|sugar\s+snap|green|sweet)?\s*peas?\b"), "pea"),
    (re.compile(r"\b(king|tiger)?\s*(shrimps?|prawns?)\b"), "shrimp"),
    (re.compile(r"\bbroccoli(\s+florets?)?\b"), "broccoli"),
    (re.compile(r"\bcarrots?\b"), "carrot"),
    (re.compile(r"\bspinach\b"), "spinach"),
    (re.compile(r"\bcucumbers?\b"), "cucumber"),
    (re.compile(r"\b(zucchini|courgette)s?\b"), "zucchini"),
    (re.compile(r"\blettuce\b"), "lettuce"),
    (re.compile(r"\bcelery\b"), "celery"),
    (re.compile(r"\basparagus\b"), "asparagus"),
    (re.compile(r"\bartichokes?\b"), "artichoke"),
    (re.compile(r"\bchickpeas?\b|\bgarbanzo\s+beans?\b"), "chickpea"),
    (re.compile(r"\bavocados?\b"), "avocado"),
    (re.compile(r"\balmonds?\b"), "almond"),
    (re.compile(r"\bapples?\b"), "apple"),
    (re.compile(r"\bbananas?\b"), "banana"),
    (re.compile(r"\bmelons?\b"), "melon"),
    (re.compile(r"\bstrawberries\b|\bstrawberry\b"), "strawberry"),
    (re.compile(r"\bblueberries\b|\bblueberry\b"), "blueberry"),
    (re.compile(r"\bblackberries\b|\bblackberry\b"), "blackberry"),
    (re.compile(r"\braspberries\b|\braspberry\b"), "raspberry"),
    (re.compile(r"\b(cheddar|mozzarella|parmesan|feta|goat|cream)?\s*cheese\b"), "cheese"),
    (re.compile(r"\bsausages?\b"), "sausage"),
    (re.compile(r"\bmeatballs?\b"), "meatball"),
    (re.compile(r"\bpumpkins?\b"), "pumpkin"),
    (re.compile(r"\bradishes\b|\bradish\b|\bdaikon\b"), "radish"),
    (re.compile(r"\b(cilantro|coriander)\b"), "coriander"),
    (re.compile(r"\bbasil\b"), "basil"),
    (re.compile(r"\bginger\b"), "ginger"),
    (re.compile(r"\bchicken\b"), "chicken"),
    (re.compile(r"\b(beef|steak)\b"), "beef"),
    (re.compile(r"\bpork\b"), "pork"),
    (re.compile(r"\bfish\b"), "fish"),
)

# Guard phrases that should NOT be collapsed to a bare YOLO fresh ingredient via YOLO_PATTERNS
# (Exact CANONICAL_ALIASES matches run BEFORE this guard.)
NON_FRESH_MODIFIERS = (
    "powder",
    "paste",
    "puree",
    "purée",
    "ketchup",
    "oil",
    "starch",
    "soup",
    "broth",
    "stock",
    "extract",
    "seasoning",
    "jam",
    "chutney",
    "glaze",
    "mayo",
    "mayonnaise",
    "dressing",
    "salt",
    "chips",
    "crisps",
    "sun-dried",
    "sundried",
    "nutmeg",
    "milk",
    "juice",
    "vinegar",
    "syrup",
    "water",
    "seed",
    "seeds",
)

UNITS = {
    "cup", "cups", "c",
    "tbsp", "tbs", "tablespoon", "tablespoons",
    "tsp", "teaspoon", "teaspoons",
    "g", "gram", "grams", "gr",
    "kg", "kilogram", "kilograms",
    "mg",
    "ml", "milliliter", "milliliters", "millilitre", "millilitres",
    "l", "liter", "liters", "litre", "litres",
    "oz", "ounce", "ounces",
    "lb", "lbs", "pound", "pounds",
    "clove", "cloves",
    "head", "heads",
    "bunch", "bunches",
    "stalk", "stalks",
    "sprig", "sprigs",
    "leaf", "leaves",
    "slice", "slices",
    "piece", "pieces", "pc", "pcs",
    "can", "cans", "tin", "tins",
    "jar", "jars",
    "bottle", "bottles",
    "pack", "packs", "packet", "packets", "package", "packages", "pkg",
    "bag", "bags",
    "box", "boxes",
    "block", "blocks",
    "sheet", "sheets",
    "stick", "sticks",
    "handful", "handfuls",
    "pinch", "pinches",
    "dash", "dashes",
    "drop", "drops",
    "knob", "knobs",
    "strip", "strips",
    "wedge", "wedges",
    "ear", "ears",
    "inch", "inches", "cm", "mm",
    "pt", "pint", "pints", "qt", "quart", "quarts",
    "buah", "siung", "butir", "batang", "lembar", "ikat", "potong",
    "sdm", "sdt", "sendok makan", "sendok teh",
}

PREP_WORDS = {
    "fresh", "freshly", "dried", "dry", "ground", "minced", "chopped", "diced",
    "sliced", "crushed", "grated", "shredded", "julienned", "cubed", "mashed",
    "peeled", "unpeeled", "seeded", "deseeded", "halved", "quartered", "trimmed",
    "rinsed", "washed", "drained", "patted", "pressed", "squeezed",
    "finely", "roughly", "coarsely", "thinly", "thickly", "lightly", "loosely",
    "tightly", "packed", "heaping", "heaped", "level", "generous", "scant",
    "large", "medium", "medium-sized", "small", "tiny", "extra", "extra-large",
    "jumbo", "whole", "half", "raw", "cooked", "uncooked", "frozen", "thawed",
    "canned", "tinned", "bottled", "jarred", "roasted", "toasted", "fried",
    "boiled", "steamed", "blanched", "grilled", "baked", "smoked", "pickled",
    "beaten", "whisked", "scrambled", "melted", "softened", "chilled", "cold",
    "warm", "hot", "boiling", "room", "temperature", "organic", "good",
    "quality", "good-quality", "best", "pure", "unsweetened", "sweetened",
    "salted", "unsalted", "low-sodium", "reduced-sodium", "boneless",
    "skinless", "bone-in", "skin-on", "lean", "fat-free", "low-fat",
    "optional", "divided", "plus", "more", "needed", "desired",
    "taste", "serving", "serve", "garnish", "garnishing", "about", "approx",
    "approximately", "around",
}

UNICODE_FRACTIONS = "½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞"
LEADING_QTY_RE = re.compile(
    rf"^(?:[\d\s.,/\-–—x×~{UNICODE_FRACTIONS}]+)+"
)


def _strip_parentheticals(text: str) -> str:
    prev = None
    while prev != text:
        prev = text
        text = re.sub(r"\([^()]*\)", " ", text)
        text = re.sub(r"\[[^\[\]]*\]", " ", text)
    return text


def _strip_trailing_notes(text: str) -> str:
    text = re.split(r"\s*[;,]\s*", text, maxsplit=1)[0]
    text = re.split(r"\s+[-–—]\s+", text, maxsplit=1)[0]
    text = re.sub(
        r"\b(to taste|for serving|for garnish(ing)?|as needed|if desired|optional|divided|plus more.*)\b.*$",
        "",
        text,
    )
    return text


def _strip_qty_and_units(text: str) -> str:
    text = re.sub(r"^[\d\s./\-–—½⅓⅔¼¾⅛⅜⅝⅞]+(?:/[\d\s./\-–—]+)?", "", text).strip()
    text = re.sub(
        r"^(?:[\d.,/]+\s*(?:g|kg|ml|l|oz|lb|lbs|cup|cups|tbsp|tsp)\b\s*/?\s*)+",
        "",
        text,
    ).strip()

    tokens = text.split()
    while tokens:
        head = tokens[0].strip(".,:;!?")
        if not head:
            tokens.pop(0)
            continue
        if head in UNITS or re.fullmatch(rf"[\d.,/\-–—{UNICODE_FRACTIONS}]+", head):
            tokens.pop(0)
            continue
        if head == "of" and len(tokens) > 1:
            tokens.pop(0)
            continue
        break
    return " ".join(tokens)


def _strip_prep_words(text: str) -> str:
    tokens = [t.strip(".,:;!?\"'") for t in text.split()]
    cleaned = [t for t in tokens if t and t not in PREP_WORDS]
    return " ".join(cleaned)


def clean_ingredient(raw: str) -> str:
    """
    Normalize a raw ingredient line into a clean canonical ingredient name.
    Returns "" if the string carries no meaningful ingredient.
    """
    if not raw:
        return ""

    text = html.unescape(raw).lower().strip()
    if text.endswith(":") and len(text.split()) <= 5:
        return ""
    if text.startswith("for the ") and ":" in text:
        return ""

    text = _strip_parentheticals(text)
    text = text.replace("*", " ").replace("®", " ").replace("™", " ")
    text = _strip_trailing_notes(text)

    if " or " in text:
        parts = [p.strip() for p in text.split(" or ") if p.strip()]
        best_part = parts[0]
        for p in parts:
            p_clean = _strip_prep_words(_strip_qty_and_units(p))
            if p_clean in CANONICAL_ALIASES and CANONICAL_ALIASES[p_clean] in YOLO_CLASS_SET:
                best_part = p
                break
        text = best_part

    text = _strip_qty_and_units(text)
    text = _strip_prep_words(text)
    text = re.sub(r"[^a-z0-9\s_'-]", " ", text)
    text = re.sub(r"\s+", " ", text).strip(" '-_")

    if not text or len(text) < 2:
        return ""

    if text in CANONICAL_ALIASES:
        return CANONICAL_ALIASES[text]

    if any(mod in text for mod in NON_FRESH_MODIFIERS):
        return text

    for pattern, yolo_cls in YOLO_PATTERNS:
        if pattern.search(text):
            return yolo_cls

    return text


def clean_ingredients_list(raw_ingredients: Iterable[str]) -> List[str]:
    """Clean and deduplicate a list of raw ingredient strings, preserving order."""
    seen: Set[str] = set()
    result: List[str] = []
    for item in raw_ingredients:
        norm = clean_ingredient(item)
        if norm and norm not in seen:
            seen.add(norm)
            result.append(norm)
    return result


def extract_matched_yolo_classes(cleaned_ingredients: Iterable[str]) -> List[str]:
    """Return sorted list of bahanku01.pt classes present in cleaned_ingredients."""
    found = {ing for ing in cleaned_ingredients if ing in YOLO_CLASS_SET}
    return sorted(found)


def normalize_user_ingredient(raw: str) -> str:
    """
    Normalize user-provided ingredient input (English or Indonesian) to canonical English.
    """
    if not raw:
        return ""
    text = html.unescape(raw).lower().strip()
    text = re.sub(r"\s+", " ", text)
    if text in USER_INPUT_ALIASES:
        return USER_INPUT_ALIASES[text]
    if text in CANONICAL_ALIASES:
        return CANONICAL_ALIASES[text]
    cleaned = clean_ingredient(text)
    if cleaned in USER_INPUT_ALIASES:
        return USER_INPUT_ALIASES[cleaned]
    return cleaned or text
