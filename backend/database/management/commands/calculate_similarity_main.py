# management/commands/calculate_similarity.py

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np
import json
from pathlib import Path

from django.core.management.base import BaseCommand
from database.models import Restaurant, RestaurantAttributes, UserReview1

class Command(BaseCommand):
    help = 'Calculates and saves a restaurant similarity matrix'

    def handle(self, *args, **options):
        
        RESTAURANT_LIMIT = 20000
        
        self.stdout.write('Starting similarity calculation...')

        # 1. Load Data from Django Models
        self.stdout.write('Loading restaurant data...')
        restaurants = list(Restaurant.objects.order_by('-review_count')[:RESTAURANT_LIMIT].values())
        
        if not restaurants:
            self.stdout.write(self.style.ERROR('No restaurants found in the database.'))
            return
            
        # Get the business_ids of ONLY the top restaurants
        top_business_ids = [r['business_id'] for r in restaurants]

        # --- MODIFIED QUERIES: Filter attributes and reviews for ONLY these restaurants ---
        attributes = list(RestaurantAttributes.objects.filter(business_id__in=top_business_ids).values())
        reviews = list(UserReview1.objects.filter(business_id__in=top_business_ids).values('business_id', 'text'))
        
        df_restaurants = pd.DataFrame(restaurants)
        df_attributes = pd.DataFrame(attributes)
        
        # Aggregate all reviews for each business
        self.stdout.write('Aggregating review text...')
        df_reviews = pd.DataFrame(reviews)
        review_text = df_reviews.groupby('business_id')['text'].apply(lambda x: ' '.join(x)).reset_index()

        # Merge dataframes
        df = pd.merge(df_restaurants, df_attributes, on='business_id', how='left')
        df = pd.merge(df, review_text, on='business_id', how='left')
        df = df.fillna('') # Fill NaN values with empty strings

        # 2. Feature Engineering: Create a "Content Soup" for each restaurant
        self.stdout.write('Creating content features...')
        def create_content_soup(row):
            # Clean and combine categories
            categories = str(row['categories']).replace(',', ' ')
            
            # Combine all other text and boolean attributes
            # This is a simplified example; you can be more selective
            attributes_str = ' '.join([
                key for key, value in row.items() 
                if isinstance(value, bool) and value == True
            ])
            
            # Combine everything into a single string
            return f"{categories} {attributes_str} {row['text']}"

        df['content_soup'] = df.apply(create_content_soup, axis=1)

        # 3. Vectorization using TF-IDF
        self.stdout.write('Vectorizing content with TF-IDF...')
        tfidf = TfidfVectorizer(stop_words='english', max_features=5000) # Limit features to prevent memory issues
        tfidf_matrix = tfidf.fit_transform(df['content_soup'])
        
        # 4. Calculate Cosine Similarity
        self.stdout.write('Calculating cosine similarity matrix...')
        cosine_sim = cosine_similarity(tfidf_matrix, tfidf_matrix)

        # 5. Save the Similarity Matrix and the Index Mapping
        self.stdout.write('Saving results...')
        
        # Create a mapping from business_id to its index in the matrix
        indices = pd.Series(df.index, index=df['business_id']).drop_duplicates()
        
        output_dir = Path(__file__).resolve().parent.parent.parent / 'ml_models1'
        output_dir.mkdir(exist_ok=True)
        np.save(output_dir / 'cosine_similarity_matrix.npy', cosine_sim)
        with open(output_dir / 'restaurant_indices.json', 'w') as f:
            json.dump(indices.to_dict(), f)
        self.stdout.write(self.style.SUCCESS(
            f'Successfully created and saved similarity model for {len(df)} restaurants.'
        ))
        
        # --- MODIFIED SANITY CHECK (NOW INCLUDES SCORES) ---
        self.stdout.write(self.style.WARNING('\n--- Running Model Sanity Check ---'))
        
        try:
            # Pick a restaurant to test (e.g., the first one in the list)
            test_business_id = df['business_id'].iloc[0]
            test_restaurant_details = df[df['business_id'] == test_business_id].iloc[0]
            
            self.stdout.write(f"\nOriginal Restaurant: '{test_restaurant_details['name']}'")
            self.stdout.write(f"Categories: {test_restaurant_details['categories']}\n")
            
            # Find its index and get its similarity scores against all others
            idx = indices[test_business_id]
            sim_scores = list(enumerate(cosine_sim[idx]))
            
            # Sort the scores in descending order
            sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)
            
            # Get the top 5 most similar (item 0 is the restaurant itself, so we take 1 to 6)
            sim_scores_top_5 = sim_scores[1:6]
            
            self.stdout.write(self.style.SUCCESS('Top 5 Most Similar Restaurants Found by Model (with scores):'))
            
            # Loop through the results and print the score for each one
            for index, score in sim_scores_top_5:
                # Find the details of the similar restaurant
                similar_restaurant = df.iloc[index]
                
                # Print the score (formatted to 4 decimal places) along with the details
                self.stdout.write(
                    f"  - Score: {score:.4f} | "
                    f"Name: {similar_restaurant['name']}, "
                    f"Categories: {similar_restaurant['categories']}"
                    # f"Attributes: {similar_restaurant['attributes']}"
                )
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Could not run sanity check. Error: {e}"))