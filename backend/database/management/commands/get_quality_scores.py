import pandas as pd
from django.core.management.base import BaseCommand
from database.models import RestaurantQualityScore
import os
from django.conf import settings

class Command(BaseCommand):
    help = 'Calculates and imports restaurant quality scores to database'

    def handle(self, *args, **options):
        # Load your cleaned data (with sentiment, stars, etc.)
        self.stdout.write('Loading data...')
        file_path = os.path.join(settings.BASE_DIR, 'database', 'files', 'cleaned_reviews_with_count.csv')
        df = pd.read_csv(file_path, low_memory=False)
        
        # Group by business_id to get per-restaurant averages
        self.stdout.write('Calculating restaurant statistics...')
        business_stats = df.groupby('business_id').agg({
            'sentiment': 'mean',
            'stars': 'mean',
            'review_count': 'first',  # Assuming review_count is already per-business
            'useful': 'mean',
            'funny': 'mean',
            'cool': 'mean'
        }).reset_index()
        
        # Normalize features (0 to 1)
        self.stdout.write('Normalizing features...')
        for col in ['sentiment', 'stars', 'review_count', 'useful', 'funny', 'cool']:
            min_val = business_stats[col].min()
            max_val = business_stats[col].max()
            if max_val > min_val:  # Avoid division by zero
                business_stats[f'{col}_norm'] = (
                    (business_stats[col] - min_val) / (max_val - min_val)
                )
            else:
                business_stats[f'{col}_norm'] = 0  # Default if all values are the same
        
        # Weighted quality score (using correlations as weights)
        self.stdout.write('Calculating quality scores...')
        business_stats['quality_score'] = (
            0.40 * business_stats['sentiment_norm'] +   # Strongest correlation
            0.25 * business_stats['stars_norm'] +       # Direct measure
            0.15 * business_stats['review_count_norm'] +  
            0.10 * business_stats['cool_norm'] +        # High correlation
            0.05 * business_stats['useful_norm'] -      # Low correlation
            0.05 * business_stats['funny_norm']         # Negative correlation
        )
        
        # Scale to 0-5 for interpretability (like star ratings)
        business_stats['quality_score'] = business_stats['quality_score'] * 5
        
        # Convert review_count to integer if it's not already
        business_stats['review_count'] = business_stats['review_count'].astype(int)
        
        
        business_stats.to_csv("restaurant_quality_scores.csv", columns=[
        'business_id', 'quality_score', 'stars', 'sentiment', 'review_count'
        ], index=False)
        # Save to database
        self.stdout.write('Saving to database...')
        
        # First delete existing records to avoid conflicts with primary key
        RestaurantQualityScore.objects.all().delete()
        
        # Create new records
        records_to_create = []
        for _, row in business_stats.iterrows():
            records_to_create.append(
                RestaurantQualityScore(
                    business_id=row['business_id'],
                    quality_score=row['quality_score'],
                    stars=row['stars'],
                    sentiment=row['sentiment'],
                    review_count=row['review_count']
                )
            )
            
        # Bulk create for better performance
        RestaurantQualityScore.objects.bulk_create(
            records_to_create, 
            batch_size=1000  # Adjust batch size based on your data size
        )
        
        self.stdout.write(
            self.style.SUCCESS(f'Successfully imported {len(records_to_create)} restaurant quality scores')
        )