import pandas as pd
from django.core.management.base import BaseCommand
from pathlib import Path


class Command(BaseCommand):
    help = 'Extracts all unique categories from CSV file and saves to new CSV'

    def handle(self, *args, **options):
        
        input_path = (
            Path(__file__).parent    
            .parent                 
            .parent                 
            / 'files'
            / 'filtered_restaurants1.csv'
        )

        df = pd.read_csv(input_path)
        
        all_categories = set()
        
        for categories_str in df['categories'].dropna():
            categories = [cat.strip() for cat in str(categories_str).split(',')]
            all_categories.update(categories)
        
        
        unique_categories = sorted(list(all_categories))
        
        
        output_df = pd.DataFrame({'category': unique_categories})
        output_path = (
            Path(__file__).parent  
            .parent                 
            .parent                
            / 'files'
            / 'unique_categories.csv'
        )
        output_df.to_csv(output_path, index=False)
        
        self.stdout.write(
            self.style.SUCCESS(f'Successfully extracted {len(unique_categories)} unique categories to {output_path}')
        )