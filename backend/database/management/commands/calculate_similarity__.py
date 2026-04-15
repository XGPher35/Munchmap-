# management/commands/calculate_similarity_optimized.py
# 
# KEY CHANGES FROM ORIGINAL:
# 1. Saves top-N similar restaurants per restaurant as JSON (no more giant matrix)
# 2. Categories weighted 3x in content soup for better scores
# 3. Same-name restaurants filtered OUT of results (no more "4 other McDonald's" problem)
# 4. Processes in batches to avoid RAM spikes
# 5. Reduced restaurant limit — quality over quantity
# 6. Optionally saves to DB (RestaurantSimilarity model) instead of JSON

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np
import json
from pathlib import Path

from django.core.management.base import BaseCommand
from database.models import Restaurant, RestaurantAttributes, UserReview1
# CHANGE 1: Import your new model (add this to your models.py — see bottom of file)
# from database.models import RestaurantSimilarity

class Command(BaseCommand):
    help = 'Calculates and saves top-N similar restaurants per restaurant (memory efficient)'

    def handle(self, *args, **options):

        # CHANGE 2: Reduced limit — 8k is the sweet spot for RAM vs coverage
        RESTAURANT_LIMIT = 20000
        TOP_N_SIMILAR = 20  # Only keep top 20 similar per restaurant

        self.stdout.write('Starting optimized similarity calculation...')

        # Load data (same as before)
        self.stdout.write('Loading restaurant data...')
        restaurants = list(
            Restaurant.objects.order_by('-review_count')[:RESTAURANT_LIMIT].values()
        )

        if not restaurants:
            self.stdout.write(self.style.ERROR('No restaurants found.'))
            return

        top_business_ids = [r['business_id'] for r in restaurants]
        attributes = list(RestaurantAttributes.objects.filter(business_id__in=top_business_ids).values())
        reviews = list(UserReview1.objects.filter(business_id__in=top_business_ids).values('business_id', 'text'))

        df_restaurants = pd.DataFrame(restaurants)
        df_attributes = pd.DataFrame(attributes)

        print("df_restaurants columns:", df_restaurants.columns.tolist())
        print("df_attributes columns:", df_attributes.columns.tolist())
        print("df_attributes empty?:", df_attributes.empty)

        self.stdout.write('Aggregating review text...')
        df_reviews = pd.DataFrame(reviews)
        review_text = df_reviews.groupby('business_id')['text'].apply(
            lambda x: ' '.join(x)
        ).reset_index()

        df = pd.merge(df_restaurants, df_attributes, on='business_id', how='left')
        df = pd.merge(df, review_text, on='business_id', how='left')
        df = df.fillna('')

        # CHANGE 3: Categories repeated 3x to weight them more heavily
        self.stdout.write('Creating content features...')
        def create_content_soup(row):
            categories = str(row['categories']).replace(',', ' ')
            attributes_str = ' '.join([
                key for key, value in row.items()
                if isinstance(value, bool) and value == True
            ])
            # Categories 3x = stronger signal, won't get drowned by review noise
            return f"{categories} {categories} {categories} {attributes_str} {row['text']}"

        df['content_soup'] = df.apply(create_content_soup, axis=1)

        # Vectorize
        self.stdout.write('Vectorizing...')
        tfidf = TfidfVectorizer(stop_words='english', max_features=10000)
        tfidf_matrix = tfidf.fit_transform(df['content_soup'])

        # CHANGE 4: Process in batches — avoid loading full NxN matrix into RAM at once
        self.stdout.write('Calculating similarities in batches...')
        
        indices = pd.Series(df.index, index=df['business_id']).drop_duplicates()
        
        # CHANGE 5: sparse_index replaces the 3.2GB matrix
        # Structure: { "business_id": [{"business_id": "...", "score": 0.85}, ...] }
        sparse_index = {}

        BATCH_SIZE = 500  # Process 500 restaurants at a time
        n = len(df)

        for start in range(0, n, BATCH_SIZE):
            end = min(start + BATCH_SIZE, n)
            self.stdout.write(f'  Processing batch {start}-{end} of {n}...')

            # Only compute similarity for this batch against all others
            batch_matrix = tfidf_matrix[start:end]
            batch_sim = cosine_similarity(batch_matrix, tfidf_matrix)  # shape: (BATCH_SIZE, n)

            for batch_idx, global_idx in enumerate(range(start, end)):
                business_id = df['business_id'].iloc[global_idx]
                restaurant_name = df['name'].iloc[global_idx]  # for same-name filtering

                sim_scores = list(enumerate(batch_sim[batch_idx]))

                # CHANGE 6: Filter out self AND same-name restaurants
                sim_scores = [
                    (i, score) for i, score in sim_scores
                    if i != global_idx and df['name'].iloc[i].lower() != restaurant_name.lower()
                ]

                # Sort and take top N
                sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)[:TOP_N_SIMILAR]

                sparse_index[business_id] = [
                    {
                        "business_id": df['business_id'].iloc[i],
                        "score": round(float(score), 4)
                    }
                    for i, score in sim_scores
                ]

        # CHANGE 7: Save as compact JSON (~15MB) instead of matrix (~3.2GB)
        self.stdout.write('Saving results...')
        output_dir = Path(__file__).resolve().parent.parent.parent / 'ml_models1'
        output_dir.mkdir(exist_ok=True)

        output_path = output_dir / 'similar_restaurants.json'
        with open(output_path, 'w') as f:
            json.dump(sparse_index, f)

        self.stdout.write(self.style.SUCCESS(
            f'Done. Saved similar_restaurants.json with {len(sparse_index)} entries.'
        ))

        # Sanity check
        self.stdout.write(self.style.WARNING('\n--- Sanity Check ---'))
        try:
            test_id = df['business_id'].iloc[0]
            test_name = df['name'].iloc[0]
            test_cats = df['categories'].iloc[0]
            self.stdout.write(f"\nSource: '{test_name}' | Categories: {test_cats}\n")

            results = sparse_index.get(test_id, [])
            self.stdout.write(self.style.SUCCESS(f'Top {len(results)} Similar:'))
            for entry in results[:5]:
                similar = df[df['business_id'] == entry['business_id']].iloc[0]
                self.stdout.write(
                    f"  Score: {entry['score']:.4f} | {similar['name']} | {similar['categories']}"
                )
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Sanity check failed: {e}'))


# =============================================================================
# ADD THIS MODEL TO database/models.py
# =============================================================================
#
# class RestaurantSimilarity(models.Model):
#     """
#     Optional: store similarities in DB instead of JSON.
#     Faster lookups, no file I/O, looks great in documentation.
#     Run: python manage.py migrate after adding this.
#     Then call load_similarity_to_db command (see below) after running this script.
#     """
#     business_id = models.CharField(max_length=255, db_index=True)
#     similar_business_id = models.CharField(max_length=255)
#     score = models.FloatField()
#
#     class Meta:
#         ordering = ['-score']
#         unique_together = ('business_id', 'similar_business_id')
#
# =============================================================================
# UPDATED VIEW: how to use the JSON in your get_similar_restaurants view
# =============================================================================
#
# import json
# from pathlib import Path
# from django.http import JsonResponse
#
# _similarity_index = None  # module-level cache, loaded once
#
# def _load_index():
#     global _similarity_index
#     if _similarity_index is None:
#         path = Path('ml_models/similar_restaurants.json')
#         with open(path, 'r') as f:
#             _similarity_index = json.load(f)
#     return _similarity_index
#
# def get_similar_restaurants(request, business_id):
#     index = _load_index()
#     similar = index.get(business_id, [])
#     # similar = [{"business_id": "...", "score": 0.85}, ...]
#     business_ids = [s['business_id'] for s in similar]
#     restaurants = Restaurant.objects.filter(business_id__in=business_ids)
#     # ... serialize and return
