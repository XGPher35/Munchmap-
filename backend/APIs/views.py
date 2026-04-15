import requests
from django.http import JsonResponse
from django.conf import settings
from rest_framework.decorators import api_view
from django.views.decorators.csrf import csrf_exempt


@csrf_exempt
@api_view(['GET'])
def get_business_photos(request, business_id):
    yelp_url = f'https://api.yelp.com/v3/businesses/{business_id}/photos'
    
    try:
        headers = {
            'Authorization': f'Bearer {settings.YELP_API_KEY}',
            'Accept': 'application/json'
        }
        
        response = requests.get(yelp_url, headers=headers)
        response.raise_for_status()
        return JsonResponse(response.json())
    
    except requests.exceptions.RequestException as e:
        return JsonResponse(
            {'error': str(e)},
            status=500
        )
        