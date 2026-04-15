from textblob import TextBlob
from .models import UserReview1, RestaurantAttributes, Restaurant
import numpy as np
from django.http import JsonResponse
from django.db import models


def calculate_sentiment(text):
    return TextBlob(text).sentiment.polarity

def calculate_quality_score(business_id, new_review=None):

    
    reviews = UserReview1.objects.filter(business_id=business_id)
    if new_review:
        reviews = list(reviews) + [new_review]
    
    data = {
        'sentiment': [r.sentiment for r in reviews],
        'stars': [r.stars for r in reviews],
        'review_count': [len(reviews)] * len(reviews),
        'cool': [r.cool for r in reviews],
        'useful': [r.useful for r in reviews],
        'funny': [r.funny for r in reviews],
    }
    
    stats = {
        'min_sentiment': min(data['sentiment']),
        'max_sentiment': max(data['sentiment']),
        'min_stars': min(data['stars']),
        'max_stars': max(data['stars']),
        'min_cool': min(data['cool']),
        'max_cool': max(data['cool']),
        'min_useful': min(data['useful']),
        'max_useful': max(data['useful']),
        'min_funny': min(data['funny']),
        'max_funny': max(data['funny']),
    }
    
    def normalize(col, min_val, max_val):
        arr = np.array(data[col])
        return (arr - min_val) / (max_val - min_val) if max_val > min_val else np.full_like(arr, 0.5, dtype=float)
    
    norms = {
        'sentiment_norm': normalize('sentiment', stats['min_sentiment'], stats['max_sentiment']),
        'stars_norm': normalize('stars', stats['min_stars'], stats['max_stars']),
        'review_count_norm': normalize('review_count', 1, stats.get('max_review_count', 1000)),
        'cool_norm': normalize('cool', stats['min_cool'], stats['max_cool']),
        'useful_norm': normalize('useful', stats['min_useful'], stats['max_useful']),
        'funny_norm': normalize('funny', stats['min_funny'], stats['max_funny']),
    }
    
    quality_scores = (
        0.40 * norms['sentiment_norm'] +
        0.25 * norms['stars_norm'] +
        0.15 * norms['review_count_norm'] +
        0.10 * norms['cool_norm'] +
        0.05 * norms['useful_norm'] -
        0.05 * norms['funny_norm']
    ) * 5  
    
    return {
        'quality_score': quality_scores[-1] if new_review else np.mean(quality_scores),
        'normalized_features': norms,
        'stats': stats
    }
    
    
    
def get_restaurant_attributes_dict(business_id):
    """Returns attributes for a single restaurant as a dictionary"""
    try:
        attributes = RestaurantAttributes.objects.filter(business_id=business_id).first()
        if not attributes:
            return None

        attributes_dict = {}
        
        # Get all field names and values
        fields = RestaurantAttributes._meta.get_fields()
        for field in fields:
            if field.name == 'business_id' or field.name == 'id':  # Skip these fields
                continue
                
            value = getattr(attributes, field.name)
            if value is None or value == '':
                continue
                
            if isinstance(field, models.BooleanField):
                attributes_dict[field.name] = value
            elif isinstance(field, models.CharField):
                attributes_dict[field.name] = value
            elif isinstance(field, models.JSONField):
                attributes_dict[field.name] = value
            elif isinstance(field, models.FloatField):
                attributes_dict[field.name] = value

        return attributes_dict

    except Exception as e:
        print(f"Error fetching attributes for business_id {business_id}: {str(e)}")
        return None


def get_restaurant_attributes(request, business_id):
    """View function to get attributes for a specific restaurant"""
    if not business_id:
        return JsonResponse({
            'success': False,
            'error': 'business_id parameter is required'
        }, status=400)

    try:
        attributes = get_restaurant_attributes_dict(business_id)
        
        if not attributes:
            return JsonResponse({
                'success': False,
                'error': f'No attributes found for business_id "{business_id}"'
            }, status=404)

        return JsonResponse({
            'success': True,
            'business_id': business_id,
            'attributes': attributes
        })

    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)