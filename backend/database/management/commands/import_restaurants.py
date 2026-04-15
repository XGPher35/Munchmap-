import pandas as pd
from django.core.management.base import BaseCommand
from database.models import Restaurant
import os
from django.conf import settings

class Command(BaseCommand):
    help = 'Imports restaurants from CSV to Django model'

    def handle(self, *args, **options):
        file_path = os.path.join(settings.BASE_DIR, 'database', 'files', 'filtered_restaurants1.csv')
        df = pd.read_csv(file_path)
        
        #cleaning
        df['address'] = df['address'].fillna('Unknown Address')
        df = df[df['business_id'] != '#NAME?']  
        df = df.drop_duplicates(subset=['business_id'])
        df = df.drop(columns=['attributes'])
        df['postal_code'] = df['postal_code'].fillna('00000') 
        
        # Open_all_Week values are converted to Boolean
        if 'open_all_week' in df.columns:
            df['open_all_week'] = df['open_all_week'].astype(str) #convert all the values to strings
            df['open_all_week'] = df['open_all_week'].str.upper().map({'TRUE': True, 'FALSE': False})
        
        # Convert NaN to None 
        df = df.where(pd.notnull(df), None)
        
        for _, row in df.iterrows():
            Restaurant.objects.create(
                business_id=row['business_id'],
                name=row['name'],
                address=row['address'],
                city=row['city'],
                state=row['state'],
                postal_code=row['postal_code'],
                latitude=row['latitude'],
                longitude=row['longitude'],
                stars=row['stars'],
                review_count=row['review_count'],
                categories=row['categories'],
                hours_monday=row.get('hours_Monday'),
                hours_tuesday=row.get('hours_Tuesday'),
                hours_wednesday=row.get('hours_Wednesday'),
                hours_thursday=row.get('hours_Thursday'),
                hours_friday=row.get('hours_Friday'),
                hours_saturday=row.get('hours_Saturday'),
                hours_sunday=row.get('hours_Sunday'),
                open_all_week=row['open_all_week'],
                category_count=row['category_count'],
                full_address=row['full_address']
            )
        
        self.stdout.write(self.style.SUCCESS('Successfully imported restaurants'))