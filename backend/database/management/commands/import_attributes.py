import pandas as pd
import ast
import numpy as np
import math
from django.core.management.base import BaseCommand
from database.models import RestaurantAttributes
import os
from django.conf import settings

class Command(BaseCommand):
    help = 'Imports restaurant attributes from CSV to Django model'

    def handle(self, *args, **options):
        file_path = os.path.join(settings.BASE_DIR, 'database', 'files', 'attributes_restaurants.csv')
        df = pd.read_csv(
            file_path,
            low_memory=False
        )

        df = df[df['business_id'] != '#NAME?']
        df = df.drop_duplicates(subset='business_id')

        # Parse dict columns
        dict_columns = ['Ambience', 'BestNights', 'BusinessParking', 'DietaryRestrictions', 'GoodForMeal', 'Music']
        for col in dict_columns:
            if col in df.columns:
                df[col] = df[col].apply(lambda x: ast.literal_eval(x) if pd.notnull(x) else None)

        bool_columns = [
            'AcceptsInsurance', 'BYOB', 'BikeParking', 'BusinessAcceptsBitcoin', 'BusinessAcceptsCreditCards',
            'BusinessParking_garage', 'BusinessParking_lot', 'BusinessParking_street',
            'BusinessParking_valet', 'BusinessParking_validated', 'ByAppointmentOnly', 'Caters', 'CoatCheck',
            'DogsAllowed', 'DriveThru', 'GoodForDancing', 'GoodForKids', 'HappyHour', 'HasTV',
            'Open24Hours', 'OutdoorSeating', 'RestaurantsCounterService', 'RestaurantsDelivery',
            'RestaurantsGoodForGroups', 'RestaurantsReservations', 'RestaurantsTableService',
            'RestaurantsTakeOut', 'WheelchairAccessible'
        ]

        def to_bool(val):
            if val is None:
                return None
            if isinstance(val, bool):
                return val
            if isinstance(val, float) and math.isnan(val):
                return None
            s = str(val).strip().upper()
            if s == 'TRUE':
                return True
            if s == 'FALSE':
                return False
            return None  # catches 'NAN', 'NONE', '', etc.

        def clean(val):
            """For non-bool fields: turn NaN/float-nan into None."""
            if val is None:
                return None
            if isinstance(val, float) and math.isnan(val):
                return None
            return val

        for col in bool_columns:
            if col in df.columns:
                df[col] = df[col].apply(to_bool)

        for _, row in df.iterrows():
            obj, created = RestaurantAttributes.objects.update_or_create(
                business_id=row['business_id'],
                defaults={
                    'accepts_insurance':              to_bool(row.get('AcceptsInsurance')),
                    'alcohol':                        clean(row.get('Alcohol')),
                    'ambience':                       clean(row.get('Ambience')),
                    'byob':                           to_bool(row.get('BYOB')),
                    'byob_corkage':                   clean(row.get('BYOBCorkage')),
                    'best_nights':                    clean(row.get('BestNights')),
                    'bike_parking':                   to_bool(row.get('BikeParking')),
                    'business_accepts_bitcoin':       to_bool(row.get('BusinessAcceptsBitcoin')),
                    'business_accepts_credit_cards':  to_bool(row.get('BusinessAcceptsCreditCards')),
                    'business_parking':               clean(row.get('BusinessParking')),
                    'business_parking_garage':        to_bool(row.get('BusinessParking_garage')),
                    'business_parking_lot':           to_bool(row.get('BusinessParking_lot')),
                    'business_parking_street':        to_bool(row.get('BusinessParking_street')),
                    'business_parking_valet':         to_bool(row.get('BusinessParking_valet')),
                    'business_parking_validated':     to_bool(row.get('BusinessParking_validated')),
                    'by_appointment_only':            to_bool(row.get('ByAppointmentOnly')),
                    'caters':                         to_bool(row.get('Caters')),
                    'coat_check':                     to_bool(row.get('CoatCheck')),
                    'corkage':                        clean(row.get('Corkage')),
                    'dietary_restrictions':           clean(row.get('DietaryRestrictions')),
                    'dogs_allowed':                   to_bool(row.get('DogsAllowed')),
                    'drive_thru':                     to_bool(row.get('DriveThru')),
                    'good_for_dancing':               to_bool(row.get('GoodForDancing')),
                    'good_for_kids':                  to_bool(row.get('GoodForKids')),
                    'good_for_meal':                  clean(row.get('GoodForMeal')),
                    'happy_hour':                     to_bool(row.get('HappyHour')),
                    'has_tv':                         to_bool(row.get('HasTV')),
                    'music':                          clean(row.get('Music')),
                    'noise_level':                    clean(row.get('NoiseLevel')),
                    'open_24_hours':                  to_bool(row.get('Open24Hours')),
                    'outdoor_seating':                to_bool(row.get('OutdoorSeating')),
                    'restaurants_attire':             clean(row.get('RestaurantsAttire')),
                    'restaurants_counter_service':    to_bool(row.get('RestaurantsCounterService')),
                    'restaurants_delivery':           to_bool(row.get('RestaurantsDelivery')),
                    'restaurants_good_for_groups':    to_bool(row.get('RestaurantsGoodForGroups')),
                    'restaurants_price_range_2':      clean(row.get('RestaurantsPriceRange2')),
                    'restaurants_reservations':       to_bool(row.get('RestaurantsReservations')),
                    'restaurants_table_service':      to_bool(row.get('RestaurantsTableService')),
                    'restaurants_take_out':           to_bool(row.get('RestaurantsTakeOut')),
                    'smoking':                        clean(row.get('Smoking')),
                    'wheelchair_accessible':          to_bool(row.get('WheelchairAccessible')),
                    'wifi':                           clean(row.get('WiFi')),
                }
            )

        self.stdout.write(self.style.SUCCESS('Successfully imported restaurant attributes'))