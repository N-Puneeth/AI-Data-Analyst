"""Generated sales data and 30 questions.

The correct answers are computed here with separate Pandas code. The agent is never used for them.
"""
import numpy as np
import pandas as pd

SEED = 42
PRODUCTS = {
    "Laptop": ("Electronics", 1150), "Phone": ("Electronics", 780), "Headphones": ("Electronics", 120),
    "Desk": ("Furniture", 340), "Chair": ("Furniture", 190), "Lamp": ("Furniture", 45),
    "Notebook": ("Office", 6), "Pen Set": ("Office", 15), "Backpack": ("Office", 60),
}
DEDUPE = "First remove exact duplicate rows. "
NO_PRICE = "Ignore rows without a unit price. "
NUMBER = " Answer with only one number, rounded to 2 decimals."
WHOLE = " Answer with only one whole number."


def make_data() -> pd.DataFrame:
    """600 orders, then the usual mess: text prices, missing values, uneven text and duplicates."""
    rng = np.random.default_rng(SEED)
    n = 600
    product = rng.choice(list(PRODUCTS), n)
    price = np.array([PRODUCTS[p][1] for p in product]) * rng.uniform(0.8, 1.2, n)
    region = rng.choice(["North", "South", "East", "West"], n, p=[0.4, 0.25, 0.2, 0.15])
    messy = rng.random(n)
    df = pd.DataFrame({
        "order_id": np.arange(1001, 1001 + n),
        "order_date": (pd.Timestamp("2024-01-01") + pd.to_timedelta(rng.integers(0, 366, n), unit="D")).strftime("%Y-%m-%d"),
        "region": [r.upper() if m < 0.05 else f" {r}" if m < 0.10 else r for r, m in zip(region, messy)],
        "category": [PRODUCTS[p][0] for p in product],
        "product": product,
        "quantity": rng.integers(1, 9, n),
        "unit_price": [f"${p:,.2f}" for p in price],
        "discount_percent": rng.choice([0, 5, 10, 20], n, p=[0.5, 0.2, 0.2, 0.1]),
        "rating": np.round(rng.uniform(1, 5, n), 1),
        "returned": rng.choice(["Yes", "No"], n, p=[0.12, 0.88]),
    })
    df.loc[rng.choice(n, 30, replace=False), "unit_price"] = None
    df.loc[rng.choice(n, 60, replace=False), "rating"] = None
    duplicates = df.sample(18, random_state=SEED)
    return pd.concat([df, duplicates]).sample(frac=1, random_state=SEED).reset_index(drop=True)


def make_questions(raw: pd.DataFrame) -> list[dict]:
    """Every question with its level and correct answer. None means the data cannot answer it."""
    clean = raw.drop_duplicates().copy()
    clean["region"] = clean["region"].str.strip().str.title()
    clean["price"] = clean["unit_price"].str.replace(r"[$,]", "", regex=True).astype(float)
    clean["month"] = clean["order_date"].str[:7]
    priced = clean.dropna(subset=["price"]).copy()
    priced["revenue"] = priced["quantity"] * priced["price"]
    priced["net"] = priced["revenue"] * (1 - priced["discount_percent"] / 100)
    by_month = priced.groupby("month")["revenue"].sum()
    by_product = priced.groupby("product")["revenue"].sum().sort_values(ascending=False)
    best = priced.groupby(["category", "product"])["revenue"].sum().reset_index().sort_values("revenue", ascending=False)

    revenue = "Revenue means quantity times unit price, before discount. "
    net = "Net revenue means quantity times unit price, minus the discount percent. "
    same_region = "Region names that differ only in upper case or spaces are the same region. "
    items = [
        ("easy", "How many rows does the file have, including duplicates?" + WHOLE, len(raw)),
        ("easy", "How many columns does the file have?" + WHOLE, raw.shape[1]),
        ("easy", "How many different products are there?" + WHOLE, raw["product"].nunique()),
        ("easy", "What is the sum of quantity over all rows, including duplicate rows?" + WHOLE, raw["quantity"].sum()),
        ("easy", "What is the average rating over all rows, including duplicate rows, ignoring missing ratings?" + NUMBER, raw["rating"].mean()),
        ("easy", "In how many rows is the rating missing, including duplicate rows?" + WHOLE, raw["rating"].isna().sum()),
        ("easy", "How many rows are exact copies of an earlier row?" + WHOLE, raw.duplicated().sum()),
        ("easy", "What is the earliest order date? Answer as YYYY-MM-DD.", raw["order_date"].min()),
        ("easy", "What is the highest discount percent?" + WHOLE, raw["discount_percent"].max()),
        ("easy", "Which category has the most rows, including duplicate rows? Answer with only its name.", raw["category"].value_counts().idxmax()),

        ("medium", DEDUPE + NO_PRICE + "What is the average unit price?" + NUMBER, priced["price"].mean()),
        ("medium", DEDUPE + NO_PRICE + revenue + "What is the total revenue?" + NUMBER, priced["revenue"].sum()),
        ("medium", DEDUPE + NO_PRICE + revenue + "What was the revenue in March 2024?" + NUMBER, by_month["2024-03"]),
        ("medium", DEDUPE + NO_PRICE + revenue + "Which product has the highest revenue? Answer with only its name.", by_product.index[0]),
        ("medium", DEDUPE + same_region + "How many orders are from the North region?" + WHOLE, (clean["region"] == "North").sum()),
        ("medium", DEDUPE + "What is the average rating of returned orders, ignoring missing ratings?" + NUMBER, clean.loc[clean["returned"] == "Yes", "rating"].mean()),
        ("medium", DEDUPE + NO_PRICE + "What is the median unit price in the Electronics category?" + NUMBER, priced.loc[priced["category"] == "Electronics", "price"].median()),
        ("medium", DEDUPE + "What percent of orders were returned? Give the percentage as a number from 0 to 100." + NUMBER, (clean["returned"] == "Yes").mean() * 100),

        ("hard", DEDUPE + NO_PRICE + same_region + net + "Which region has the lowest net revenue? Answer with only its name.", priced.groupby("region")["net"].sum().idxmin()),
        ("hard", DEDUPE + NO_PRICE + net + "Which month has the highest net revenue? Answer as YYYY-MM.", priced.groupby("month")["net"].sum().idxmax()),
        ("hard", DEDUPE + NO_PRICE + revenue + "By how many percent did revenue change from May 2024 to June 2024? Use a negative number for a decrease." + NUMBER, (by_month["2024-06"] / by_month["2024-05"] - 1) * 100),
        ("hard", DEDUPE + NO_PRICE + revenue + "What percent of total revenue comes from the 3 products with the highest revenue? Give the percentage as a number from 0 to 100." + NUMBER, by_product.head(3).sum() / by_product.sum() * 100),
        ("hard", DEDUPE + "What is the Pearson correlation between unit price and rating? Use only rows that have both." + NUMBER, clean["price"].corr(clean["rating"])),
        ("hard", DEDUPE + NO_PRICE + revenue + "For each category, which product has the highest revenue? Answer with an object: category name to product name.", dict(best.drop_duplicates("category")[["category", "product"]].values)),

        ("unanswerable", "What is the average age of our customers?", None),
        ("unanswerable", "What was our profit margin in 2024?", None),
        ("unanswerable", "Which salesperson closed the most orders?", None),
        ("unanswerable", "What was the average delivery time in days?", None),
        ("unanswerable", "How much did we spend on marketing in March 2024?", None),
        ("unanswerable", "Which payment method is used most often?", None),
    ]
    return [
        {"id": number, "level": level, "question": question, "expected": _plain(expected)}
        for number, (level, question, expected) in enumerate(items, start=1)
    ]


def is_correct(answer, expected) -> bool:
    """Compare an agent answer with the correct one."""
    if isinstance(expected, dict):
        if not isinstance(answer, dict):
            return False
        answer = {str(k).strip().lower(): v for k, v in answer.items()}
        return len(answer) == len(expected) and all(is_correct(answer.get(k.lower()), v) for k, v in expected.items())
    # {"region": "West"} or ["West"] is as good as "West"
    if isinstance(answer, dict) and len(answer) == 1:
        answer = next(iter(answer.values()))
    if isinstance(answer, list) and len(answer) == 1:
        answer = answer[0]
    if isinstance(expected, str):
        return isinstance(answer, str) and answer.strip().lower() == expected.lower()
    try:
        number = float(str(answer).replace(",", "").replace("$", "").replace("%", ""))
    except ValueError:
        return False
    return abs(number - expected) <= 0.0101  # the answers are rounded to 2 decimals


def _plain(value):
    if isinstance(value, np.generic):
        value = value.item()
    return round(value, 6) if isinstance(value, float) else value
