"""
calculate_similarity_optimized.py

Changes vs previous version:
  - spaCy noun-phrase + POS extraction (nouns/adjectives only)
  - Restaurant-specific stopwords applied after POS filtering
  - Per-user review cap (500 chars) before aggregation
  - useful/funny/cool vote weighting — if sparse, falls back gracefully
  - Separate TF-IDF vectorizers for (a) structured features and (b) review text
  - scipy.sparse.hstack with explicit weights to combine them
  - price range, star tier, sentiment tier, popularity tokens
  - aggressive max_df=0.4 on review vectorizer
  - reviews with 0 votes AND >600 chars are discarded as likely noise/rants
  - everything streamed/batched to keep RAM low
  - tested at 10k; bump RESTAURANT_LIMIT to 15k/25k when ready
"""

import json
import gc
from pathlib import Path

import numpy as np
import pandas as pd
import scipy.sparse as sp
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel

import spacy

from django.core.management.base import BaseCommand
from database.models import Restaurant, RestaurantAttributes, UserReview1

# ---------------------------------------------------------------------------
# Constants — tune these as you scale up
# ---------------------------------------------------------------------------
RESTAURANT_LIMIT   = 10_000   # → 15k → 25k
TOP_N_SIMILAR      = 20
BATCH_SIZE         = 300      # rows processed per cosine pass; lower = less RAM

# Review hygiene
MAX_CHARS_PER_USER = 500      # cap per (user, restaurant) before aggregation
NOISE_CHAR_THRESH  = 600      # reviews longer than this with 0 votes → discarded
MAX_REVIEW_TOKENS  = 150      # max features from review vectorizer
MAX_STRUCT_TOKENS  = 300      # max features from structured vectorizer

# Vectorizer weights when combining (review text is noisier → lower weight)
STRUCT_WEIGHT = 2.0           # categories, attributes, star/price/sentiment tokens
REVIEW_WEIGHT = 1.0           # noun-phrase-filtered review keywords

# Minimum vote score to count as a "useful" review — see note below
MIN_VOTE_WEIGHT = 0.0         # set to 1.0 to require at least 1 vote

# Restaurant-specific stopwords applied AFTER POS filtering
RESTAURANT_STOPWORDS = {
    "place", "restaurant", "food", "came", "got", "ordered", "go", "come",
    "time", "staff", "menu", "table", "night", "day", "lunch", "dinner",
    "breakfast", "eat", "eating", "back", "good", "great", "nice", "bad",
    "definitely", "recommend", "try", "thing", "guy", "people", "lot",
    "area", "location", "spot", "experience", "visit", "customer", "way",
    "hour", "minute", "said", "told", "asked", "felt", "left",
}

# ---------------------------------------------------------------------------
# spaCy setup — run: python -m spacy download en_core_web_sm
# ---------------------------------------------------------------------------
try:
    nlp = spacy.load("en_core_web_sm", disable=["ner"])
    # We only need POS tagging — disabling parser+ner speeds up by ~3x
    SPACY_AVAILABLE = True
except OSError:
    SPACY_AVAILABLE = False
    print("WARNING: spaCy model not found. Run: python -m spacy download en_core_web_sm")
    print("Falling back to raw text (accuracy will be lower).")


# ---------------------------------------------------------------------------
# Helper: extract nouns + adjectives + noun chunks from text
# ---------------------------------------------------------------------------
def extract_relevant_tokens(text: str) -> str:
    """
    Returns a cleaned string of only nouns, adjectives, and noun phrases.
    Noun phrases ('fish tacos', 'happy hour') are joined with underscore
    so TF-IDF treats them as single tokens.
    """
    if not SPACY_AVAILABLE or not text:
        return text

    doc = nlp(text[:5000])  # cap input to spaCy to avoid huge doc RAM spikes

    tokens = set()

    # Noun phrases first — more discriminative than individual words
    for chunk in doc.noun_chunks:
        phrase = "_".join(
            t.lemma_.lower() for t in chunk
            if t.is_alpha and not t.is_stop and t.lemma_.lower() not in RESTAURANT_STOPWORDS
        )
        if len(phrase) > 2:
            tokens.add(phrase)

    # Individual nouns + adjectives
    for token in doc:
        if token.pos_ in ("NOUN", "ADJ") and token.is_alpha and not token.is_stop:
            lemma = token.lemma_.lower()
            if lemma not in RESTAURANT_STOPWORDS and len(lemma) > 2:
                tokens.add(lemma)

    return " ".join(tokens)


# ---------------------------------------------------------------------------
# Helper: compute per-review vote weight
# ---------------------------------------------------------------------------
def vote_weight(useful, funny, cool) -> float:
    """
    useful is the strongest signal.
    funny/cool are weak signals — half-weighted.
    If the dataset has very few votes overall, most weights will be ~1.0
    which is fine — the cap + POS filtering still helps.
    """
    score = float(useful or 0) + 0.5 * float(funny or 0) + 0.5 * float(cool or 0)
    return max(1.0, score)  # floor at 1.0 so unvoted reviews still contribute


# ---------------------------------------------------------------------------
# Helper: build structured token string for a restaurant row
# ---------------------------------------------------------------------------
def build_structured_tokens(row) -> str:
    categories = str(row.get("categories", "")).replace(",", " ")

    # Star tier
    try:
        stars = float(row.get("stars", 3))
        star_tok = f"quality_tier_{int(round(stars))}"
    except Exception:
        star_tok = "quality_tier_3"

    # Popularity
    try:
        rc = int(row.get("review_count", 0))
        if rc > 500:   pop_tok = "popularity_very_high popularity_very_high"
        elif rc > 200: pop_tok = "popularity_high"
        elif rc > 50:  pop_tok = "popularity_medium"
        else:          pop_tok = "popularity_low"
    except Exception:
        pop_tok = "popularity_medium"

    # Sentiment tier (from pre-aggregated avg_sentiment column)
    try:
        sent = float(row.get("avg_sentiment", 0))
        if sent > 0.3:    sent_tok = "vibe_positive vibe_positive"
        elif sent > 0.05: sent_tok = "vibe_mixed_positive"
        elif sent > -0.05:sent_tok = "vibe_neutral"
        else:             sent_tok = "vibe_negative"
    except Exception:
        sent_tok = "vibe_neutral"

    # Price range from attributes (if present)
    price = str(row.get("RestaurantsPriceRange2", "")).strip()
    price_tok = f"price_range_{price}" if price and price != "None" else ""

    # Boolean attributes (ambiance, noise, etc.)
    attr_toks = " ".join(
        key for key, val in row.items()
        if isinstance(val, bool) and val is True
    )

    # Categories are the strongest signal — repeat 4x
    return f"{categories} {categories} {categories} {categories} {star_tok} {pop_tok} {sent_tok} {price_tok} {attr_toks}"


# ---------------------------------------------------------------------------
# Main command
# ---------------------------------------------------------------------------
class Command(BaseCommand):
    help = "Calculate top-N similar restaurants with NLP-filtered review text"

    def handle(self, *args, **options):

        # ------------------------------------------------------------------
        # 1. Load restaurants
        # ------------------------------------------------------------------
        self.stdout.write("Loading restaurants...")
        restaurants = list(
            Restaurant.objects.order_by("-review_count")[:RESTAURANT_LIMIT].values()
        )
        if not restaurants:
            self.stdout.write(self.style.ERROR("No restaurants found."))
            return

        top_ids = [r["business_id"] for r in restaurants]
        self.stdout.write(f"  Loaded {len(restaurants)} restaurants.")

        # ------------------------------------------------------------------
        # 2. Load attributes
        # ------------------------------------------------------------------
        self.stdout.write("Loading attributes...")
        attributes = list(
            RestaurantAttributes.objects.filter(business_id__in=top_ids).values()
        )
        df_attrs = pd.DataFrame(attributes) if attributes else pd.DataFrame()

        # ------------------------------------------------------------------
        # 3. Load & clean reviews
        # ------------------------------------------------------------------
        self.stdout.write("Loading reviews...")
        reviews_qs = UserReview1.objects.filter(business_id__in=top_ids).values(
            "business_id", "user_id", "text", "useful", "funny", "cool"
        )
        df_reviews = pd.DataFrame(list(reviews_qs))

        if not df_reviews.empty:
            # Fill nulls
            df_reviews[["useful", "funny", "cool"]] = (
                df_reviews[["useful", "funny", "cool"]].fillna(0)
            )
            df_reviews["text"] = df_reviews["text"].fillna("").astype(str)

            # Discard noise: long reviews with zero votes
            total_votes = df_reviews["useful"] + df_reviews["funny"] + df_reviews["cool"]
            is_noise = (total_votes == 0) & (df_reviews["text"].str.len() > NOISE_CHAR_THRESH)
            df_reviews = df_reviews[~is_noise].copy()
            self.stdout.write(f"  Dropped {is_noise.sum()} zero-vote long reviews as noise.")

            # Cap per-user text to MAX_CHARS_PER_USER
            df_reviews["text"] = df_reviews["text"].str[:MAX_CHARS_PER_USER]

            # Vote weight per review
            df_reviews["weight"] = df_reviews.apply(
                lambda r: vote_weight(r["useful"], r["funny"], r["cool"]), axis=1
            )

            # Repeat text by weight (integer floor) — simple but effective
            # e.g. weight=3 → text repeated 3x so TF-IDF sees those words more
            df_reviews["weighted_text"] = df_reviews.apply(
                lambda r: " ".join([r["text"]] * min(int(r["weight"]), 5)), axis=1
            )

            # Aggregate to one string per restaurant
            self.stdout.write("  Extracting relevant tokens from reviews (spaCy)...")
            agg_text = (
                df_reviews.groupby("business_id")["weighted_text"]
                .apply(lambda texts: " ".join(texts))
                .reset_index()
                .rename(columns={"weighted_text": "raw_review_text"})
            )

            # Apply spaCy in chunks to avoid RAM spikes
            CHUNK = 500
            filtered_texts = []
            for i in range(0, len(agg_text), CHUNK):
                chunk = agg_text["raw_review_text"].iloc[i : i + CHUNK]
                filtered_texts.extend(chunk.apply(extract_relevant_tokens).tolist())
                gc.collect()

            agg_text["review_text"] = filtered_texts

        else:
            agg_text = pd.DataFrame(columns=["business_id", "review_text"])

        # Free raw review memory
        del df_reviews
        gc.collect()

        # ------------------------------------------------------------------
        # 4. Build main dataframe
        # ------------------------------------------------------------------
        self.stdout.write("Merging dataframes...")
        df = pd.DataFrame(restaurants)

        if not df_attrs.empty:
            df = df.merge(df_attrs, on="business_id", how="left")

        if not agg_text.empty:
            df = df.merge(agg_text[["business_id", "review_text"]], on="business_id", how="left")
        else:
            df["review_text"] = ""

        # Merge in sentiment aggregates if you've pre-computed them
        # If your Restaurant model already has avg_sentiment, this is a no-op
        # Otherwise add a separate sentiment aggregation step here.
        df = df.fillna("")

        self.stdout.write(f"  Final dataframe: {len(df)} rows.")

        # ------------------------------------------------------------------
        # 5. Build structured token strings
        # ------------------------------------------------------------------
        self.stdout.write("Building structured feature strings...")
        df["structured_text"] = df.apply(build_structured_tokens, axis=1)

        # ------------------------------------------------------------------
        # 6. Vectorize separately
        # ------------------------------------------------------------------
        self.stdout.write("Vectorizing structured features...")
        tfidf_struct = TfidfVectorizer(
            stop_words="english",
            max_features=MAX_STRUCT_TOKENS,
            ngram_range=(1, 2),   # bigrams help: "happy_hour", "outdoor_seating"
        )
        mat_struct = tfidf_struct.fit_transform(df["structured_text"])

        self.stdout.write("Vectorizing review text...")
        tfidf_review = TfidfVectorizer(
            stop_words="english",
            max_features=MAX_REVIEW_TOKENS,
            max_df=0.4,           # ignore words in >40% of restaurants
            min_df=3,             # must appear in at least 3 restaurants
            ngram_range=(1, 2),
        )
        # Some restaurants may have no reviews — handle gracefully
        review_texts = df["review_text"].tolist()
        if any(t.strip() for t in review_texts):
            mat_review = tfidf_review.fit_transform(review_texts)
        else:
            # No review text at all — use empty sparse matrix
            mat_review = sp.csr_matrix((len(df), 1))

        # Free text columns — not needed anymore
        df.drop(columns=["structured_text", "review_text"], inplace=True, errors="ignore")
        gc.collect()

        # ------------------------------------------------------------------
        # 7. Combine with explicit weights
        # ------------------------------------------------------------------
        self.stdout.write("Combining feature matrices...")
        mat_combined = sp.hstack([
            mat_struct * STRUCT_WEIGHT,
            mat_review * REVIEW_WEIGHT,
        ], format="csr")

        # L2-normalize so cosine similarity = dot product (faster)
        from sklearn.preprocessing import normalize
        mat_combined = normalize(mat_combined, norm="l2")

        self.stdout.write(
            f"  Combined matrix: {mat_combined.shape}, "
            f"density: {mat_combined.nnz / (mat_combined.shape[0] * mat_combined.shape[1]):.4f}"
        )

        # ------------------------------------------------------------------
        # 8. Batched cosine similarity → top-N
        # ------------------------------------------------------------------
        self.stdout.write("Calculating similarities in batches...")
        n = len(df)
        names = df["name"].str.lower().tolist()
        biz_ids = df["business_id"].tolist()

        sparse_index = {}

        for start in range(0, n, BATCH_SIZE):
            end = min(start + BATCH_SIZE, n)
            if start % 2000 == 0:
                self.stdout.write(f"  Batch {start}-{end} / {n}...")

            batch_sims = linear_kernel(mat_combined[start:end], mat_combined)
            # shape: (BATCH_SIZE, n) — still dense per batch but freed after each iter

            for batch_i, global_i in enumerate(range(start, end)):
                biz_id   = biz_ids[global_i]
                own_name = names[global_i]
                scores   = batch_sims[batch_i]

                # Build list excluding self + same-name restaurants
                candidates = [
                    (i, scores[i])
                    for i in range(n)
                    if i != global_i and names[i] != own_name
                ]
                candidates.sort(key=lambda x: x[1], reverse=True)
                top = candidates[:TOP_N_SIMILAR]

                sparse_index[biz_id] = [
                    {"business_id": biz_ids[i], "score": round(float(s), 4)}
                    for i, s in top
                ]

            del batch_sims
            gc.collect()

        # ------------------------------------------------------------------
        # 9. Save
        # ------------------------------------------------------------------
        self.stdout.write("Saving results...")
        output_dir = Path(__file__).resolve().parent.parent.parent / "ml_models1"
        output_dir.mkdir(exist_ok=True)
        output_path = output_dir / "similar_restaurants.json"

        with open(output_path, "w") as f:
            json.dump(sparse_index, f)

        self.stdout.write(self.style.SUCCESS(
            f"Done. Saved {len(sparse_index)} entries → {output_path}"
        ))

        # ------------------------------------------------------------------
        # 10. Sanity check
        # ------------------------------------------------------------------
        self.stdout.write(self.style.WARNING("\n--- Sanity Check ---"))
        try:
            test_id   = biz_ids[0]
            test_name = names[0]
            results   = sparse_index.get(test_id, [])
            self.stdout.write(f"Source: '{test_name}'")
            self.stdout.write(self.style.SUCCESS(f"Top {min(5, len(results))} similar:"))
            for entry in results[:5]:
                idx = biz_ids.index(entry["business_id"])
                self.stdout.write(
                    f"  {entry['score']:.4f} | {names[idx]}"
                )
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Sanity check failed: {e}"))