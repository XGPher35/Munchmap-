import pandas as pd
from django.core.management.base import BaseCommand
from django.utils.timezone import make_aware
from database.models import UserReview1, Restaurant
import pytz
import os
from django.conf import settings

class Command(BaseCommand):
    help = 'Imports reviews with duplicate handling'

    def handle(self, *args, **options):
        file_path = os.path.join(settings.BASE_DIR, 'database', 'files', 'cleaned_reviews_with_names.csv')
        df = pd.read_csv(file_path)
        df = df.where(pd.notnull(df), None)
        df['date'] = pd.to_datetime(df['date']).apply(
            lambda x: make_aware(x, timezone=pytz.UTC) if pd.notnull(x) else None
        )
        
        existing_business_ids = set(Restaurant.objects.values_list('business_id', flat=True))
        
        success_count = 0
        skip_count = 0
        update_count = 0
        
        for _, row in df.iterrows():
            if row['business_id'] not in existing_business_ids:
                skip_count += 1
                continue
                
            try:
                obj, created = UserReview1.objects.update_or_create(
                    review_id=row['review_id'],
                    defaults={
                        'user_id': row['user_id'],
                        'user_name': row['name'],
                        'business_id': row['business_id'],
                        'stars': row['stars'],
                        'useful': row['useful'],
                        'funny': row['funny'],
                        'cool': row['cool'],
                        'text': row['text'],
                        'date': row['date'],
                        'sentiment': row['sentiment'],
                        'review_count': row['review_count']
                    }
                )
                if created:
                    success_count += 1
                else:
                    update_count += 1
            except Exception as e:
                self.stdout.write(self.style.ERROR(
                    f"Error processing review {row['review_id']}: {str(e)}"
                ))
                skip_count += 1
        
        self.stdout.write(self.style.SUCCESS(
            f"Import complete: {success_count} new, {update_count} updated, {skip_count} skipped"
        ))