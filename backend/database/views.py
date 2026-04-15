from django.shortcuts import render
from django.http import JsonResponse
from django.db.models import Q, F, Avg
from django.contrib.auth.models import User
from django.forms.models import model_to_dict
from .models import (
    Restaurant,
    RestaurantQualityScore,
    RestaurantAttributes,
    UserReviewReaction,
    UserRestaurantPreferences,
    UserReview1,
    CommunityPost,
    PostLike,
    Comment,
    CommentLike,
    BusinessAdmin,
    BusinessEvent,
)
from django.views.decorators.csrf import csrf_exempt
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_http_methods
from collections import defaultdict
import json, csv, os, math
from django.utils import timezone
from pathlib import Path
import uuid
from django.core.files.storage import default_storage
from .utils import calculate_quality_score, calculate_sentiment
import numpy as np
from django.forms.models import model_to_dict
from math import radians, cos, sin, asin, sqrt


BASE_DIR = Path(__file__).resolve().parent
ML_MODELS_DIR = BASE_DIR / "ml_models"

_similarity_index = None


def _load_similarity_index():
    global _similarity_index
    if _similarity_index is None:
        path = ML_MODELS_DIR / "similar_restaurants.json"
        if not path.exists():
            print("WARNING: similar_restaurants.json not found.")
            return None
        with open(path, "r") as f:
            _similarity_index = json.load(f)
    return _similarity_index


# Path to your categories CSV file
CATEGORIES_CSV = os.path.join(BASE_DIR, "files", "unique_categories.csv")

ATTRIBUTE_FIELD_MAP_KEYS = [
    "outdoor_seating",
    "good_for_kids",
    "restaurants_good_for_groups",
    "dogs_allowed",
    "restaurants_take_out",
    "restaurants_delivery",
    "restaurants_reservations",
    "restaurants_table_service",
    "restaurants_counter_service",
    "bike_parking",
    "business_accepts_credit_cards",
    "business_accepts_bitcoin",
    "has_tv",
    "happy_hour",
    "wheelchair_accessible",
    "caters",
    "drive_thru",
    "good_for_dancing",
    "coat_check",
    "byob",
    "open_24_hours",
    "by_appointment_only",
    "accepts_insurance",
    "business_parking_garage",
    "business_parking_lot",
    "business_parking_street",
    "business_parking_valet",
]


@require_http_methods(["GET"])
def get_similar_restaurants(request, business_id):
    index = _load_similarity_index()
    if index is None:
        return JsonResponse({"error": "Similarity model is not loaded."}, status=503)

    if business_id not in index:
        return JsonResponse(
            {"error": "Restaurant not found in similarity model."}, status=404
        )

    try:
        candidates = index[business_id]  # [{"business_id": "...", "score": 0.85}, ...]

        # --- optional distance decay (Phase 3 hook — leave for later) ---
        # user_lat = request.GET.get('lat')
        # user_lon = request.GET.get('lon')
        # if user_lat and user_lon:
        #     candidates = apply_distance_decay(candidates, float(user_lat), float(user_lon))

        similar_ids = [c["business_id"] for c in candidates]
        score_map = {c["business_id"]: c["score"] for c in candidates}

        qs = Restaurant.objects.filter(business_id__in=similar_ids)
        restaurant_map = {r.business_id: r for r in qs}
        
        photos_map = {
            a.business_id: a.photos
            for a in BusinessAdmin.objects.filter(business_id__in=similar_ids)
        }

        source = Restaurant.objects.filter(business_id=business_id).first()
        print(
            f"\n=== Similar restaurants for: {source.name if source else business_id} ==="
        )

        restaurants_data = []
        for c in candidates:
            r = restaurant_map.get(c["business_id"])
            if not r:
                continue

            score = score_map[r.business_id]
            print(f"  {r.name} (ID: {r.business_id})")
            print(
                f"  Score: {score:.4f} | Stars: {r.stars} | Reviews: {r.review_count}"
            )
            print(f"  Address: {r.address}")
            print(f"  Categories: {r.categories}")
            print("-" * 50)

            restaurants_data.append(
                {
                    "business_id": r.business_id,
                    "name": r.name,
                    "full_address": r.full_address,
                    "address": r.address,
                    "stars": r.stars,
                    "review_count": r.review_count,
                    "categories": r.categories,
                    "hours": {
                        "monday": r.hours_monday,
                        "tuesday": r.hours_tuesday,
                        "wednesday": r.hours_wednesday,
                        "thursday": r.hours_thursday,
                        "friday": r.hours_friday,
                        "saturday": r.hours_saturday,
                        "sunday": r.hours_sunday,
                    },
                    "similarity_score": score,
                    "photos": photos_map.get(r.business_id, []),
                }
            )

        return JsonResponse({"similar_restaurants": restaurants_data})

    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


NEARBY_RADIUS_KM = 5.0
SIGMA_KM = 3.0
MAX_RESULTS = 20
MIN_ACTIVITY = 3  # min favorites to personalize; else quality × distance only

W_CUISINE_MATCH = 1.5
W_FAVORITE_BOOST = 2.0
W_CUISINE_PENALTY = -2.0


def distance_decay(distance_km, sigma=SIGMA_KM):
    return math.exp(-(distance_km**2) / (2 * sigma**2))


def build_user_taste_profile(user):
    """
    Returns:
        liked_categories    — set of category strings from favorites + good reviews
        disliked_categories — set of category strings from poor reviews
        favorite_ids        — set of business_id strings
        has_enough_data     — bool
    """
    liked = set()
    disliked = set()
    fav_ids = set()

    # --- Favorites ---
    try:
        prefs = (
            UserRestaurantPreferences.objects.filter(user=user)
            .order_by("-timestamp")
            .first()
        )
        if prefs and prefs.favorite_restaurants:
            fav_ids = set(prefs.favorite_restaurants)
            fav_cats = Restaurant.objects.filter(business_id__in=fav_ids).values_list(
                "categories", flat=True
            )
            for cats in fav_cats:
                liked.update(c.strip() for c in cats.split(","))
    except Exception:
        pass

    # --- Reviews left by this user ---
    # Note: user_name in UserReview1 is the Yelp username, not Django username.
    # This will only fire if they've written reviews through MunchMap itself.
    try:
        user_reviews = UserReview1.objects.filter(user_name=user.username).values(
            "stars", "business__categories"
        )

        for review in user_reviews:
            cats = [c.strip() for c in review["business__categories"].split(",")]
            if review["stars"] >= 4:
                liked.update(cats)
            elif review["stars"] <= 2:
                disliked.update(cats)
    except Exception:
        pass

    # If a category appears in both, liked wins
    disliked -= liked

    has_enough = len(fav_ids) + len(liked) >= MIN_ACTIVITY

    return {
        "liked_categories": liked,
        "disliked_categories": disliked,
        "favorite_ids": fav_ids,
        "has_enough_data": has_enough,
    }


def compute_personalized_score(
    business_id, categories_str, quality_score, distance_km, taste
):
    cats = {c.strip() for c in categories_str.split(",")}
    boost = 0.0

    if business_id in taste["favorite_ids"]:
        boost += W_FAVORITE_BOOST

    if taste["liked_categories"] & cats:
        boost += W_CUISINE_MATCH

    if taste["disliked_categories"] & cats:
        boost += W_CUISINE_PENALTY

    return round((quality_score + boost) * distance_decay(distance_km), 4)


@csrf_exempt
@login_required
def get_personalized_nearby(request):
    if request.method != "GET":
        return JsonResponse({"success": False, "error": "GET only"}, status=405)

    try:
        user_lat = float(request.GET.get("lat"))
        user_lng = float(request.GET.get("lng"))
    except (TypeError, ValueError):
        return JsonResponse(
            {"success": False, "error": "lat and lng query params required"},
            status=400,
        )

    try:
        taste = build_user_taste_profile(request.user)

        # Pull top restaurants by quality score (same pool as get_nearby)
        top_qs = RestaurantQualityScore.objects.order_by("-quality_score")[:200]
        cand_ids = [q.business_id for q in top_qs]
        quality_map = {q.business_id: q.quality_score for q in top_qs}
    
        candidates = Restaurant.objects.filter(
            business_id__in=cand_ids,
            latitude__isnull=False,
            longitude__isnull=False,
        ).values(
            "business_id",
            "name",
            "address",
            "city",
            "state",
            "postal_code",
            "latitude",
            "longitude",
            "stars",
            "review_count",
            "categories",
            "full_address",
            "hours_monday",
            "hours_tuesday",
            "hours_wednesday",
            "hours_thursday",
            "hours_friday",
            "hours_saturday",
            "hours_sunday",
            "open_all_week",
            "category_count",
        )

        scored = []
        for r in candidates:
            dist = haversine(user_lat, user_lng, r["latitude"], r["longitude"])
            q = quality_map.get(r["business_id"], 0.0)

            if taste["has_enough_data"]:
                final_score = compute_personalized_score(
                    r["business_id"], r["categories"], q, dist, taste
                )
            else:
                # Cold start — quality × distance only, same as get_nearby
                final_score = q * distance_decay(dist)

            scored.append((r, dist, final_score))

        scored.sort(key=lambda x: x[2], reverse=True)

        print(
            f"[personalized_nearby] found {len(scored)} candidates, top score: {scored[0][2] if scored else 'none'}"
        )

        results = []
        
        top_business_ids = [r["business_id"] for r, _, _ in scored[:MAX_RESULTS]]
        photos_map = {
            a.business_id: a.photos
            for a in BusinessAdmin.objects.filter(business_id__in=top_business_ids)
        }
        
        for r, dist, score in scored[:MAX_RESULTS]:
            results.append(
                {
                    "business_id": r["business_id"],
                    "name": r["name"],
                    "address": r["address"],
                    "city": r["city"],
                    "state": r["state"],
                    "postal_code": r["postal_code"],
                    "latitude": r["latitude"],
                    "longitude": r["longitude"],
                    "stars": r["stars"],
                    "review_count": r["review_count"],
                    "categories": r["categories"],
                    "full_address": r["full_address"],
                    "distance_km": round(dist, 2),
                    "personalized_score": score,
                    "is_favorite": r["business_id"] in taste["favorite_ids"],
                    "hours": {
                        "monday": r["hours_monday"],
                        "tuesday": r["hours_tuesday"],
                        "wednesday": r["hours_wednesday"],
                        "thursday": r["hours_thursday"],
                        "friday": r["hours_friday"],
                        "saturday": r["hours_saturday"],
                        "sunday": r["hours_sunday"],
                    },
                    "open_all_week": r["open_all_week"],
                    "category_count": r["category_count"],
                    "photos": photos_map.get(r["business_id"], []),
                }
            )

        return JsonResponse(
            {
                "success": True,
                "count": len(results),
                "personalized": taste["has_enough_data"],
                "restaurants": results,
            }
        )

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_user_profile(request, username):
    try:
        user = User.objects.get(username=username)
        profile = user.profile

        post_count = CommunityPost.objects.filter(user=user).count()

        favorites = []
        try:
            preferences = UserRestaurantPreferences.objects.get(user=user)
            favorites = preferences.favorite_restaurants
        except UserRestaurantPreferences.DoesNotExist:
            pass

        response_data = {
            "username": user.username,
            "profile_image": profile.profile_image.url
            if profile.profile_image
            else None,
            "initials": user.username[0].upper(),
            "bio": profile.bio,
            "post_count": post_count,
            "favorite_restaurants": favorites,
            "date_joined": user.date_joined.strftime("%Y-%m-%d"),
            "is_current_user": request.user.is_authenticated
            and request.user.username == username,
        }

        return JsonResponse(response_data)

    except User.DoesNotExist:
        return JsonResponse({"error": "User not found"}, status=404)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@require_http_methods(["GET"])
def user_posts(request, username):
    print(f"--- Received request for username: '{username}' ---")

    if not username:
        return JsonResponse({"error": "username is required"}, status=400)

    try:
        posts = CommunityPost.objects.filter(
            user__username=username, is_deleted=False
        ).order_by("-created_at")

        posts_data = [
            {
                "id": post.id,
                "username": post.username,
                "content": post.content,
                "image": post.image.url if post.image else None,
                "created_at": post.created_at.isoformat(),
                "like_count": post.likes.count(),
                "comment_count": post.comments.count(),
            }
            for post in posts
        ]

        return JsonResponse({"posts": posts_data})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@require_http_methods(["GET"])
def user_reviews(request, username):

    if not username:
        return JsonResponse({"error": "username is required"}, status=400)

    try:
        reviews = (
            UserReview1.objects.select_related("business")
            .filter(user_name=username)
            .order_by("-date")
        )

        reviews_data = [
            {
                "review_id": review.review_id,
                "business_id": review.business_id,
                "restaurant_name": review.business.name if review.business else None,
                "restaurant_address": review.business.address
                if review.business
                else None,
                "stars": review.stars,
                "text": review.text,
                "date": review.date.isoformat(),
                "useful": review.useful,
                "funny": review.funny,
                "cool": review.cool,
                "photos": [],  # For later: Test for photos
            }
            for review in reviews
        ]

        return JsonResponse({"reviews": reviews_data})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@require_http_methods(["GET"])
def user_favorites(request, username):
    try:
        prefs = UserRestaurantPreferences.objects.filter(username=username).first()
        if not prefs or not prefs.favorite_restaurants:
            return JsonResponse({"favorites": []})

        favorite_ids = prefs.favorite_restaurants
        restaurants = Restaurant.objects.filter(business_id__in=favorite_ids)
        
        photos_map = {
            a.business_id: a.photos
            for a in BusinessAdmin.objects.filter(business_id__in=favorite_ids)
        }

        data = [
            {
                "business_id": r.business_id,
                "address": r.address,
                "name": r.name,
                "city": r.city,
                "stars": r.stars,
                "review_count": r.review_count,
                "categories": r.categories,
                "hours": {
                    "monday": r.hours_monday,
                    "tuesday": r.hours_tuesday,
                    "wednesday": r.hours_wednesday,
                    "thursday": r.hours_thursday,
                    "friday": r.hours_friday,
                    "saturday": r.hours_saturday,
                    "sunday": r.hours_sunday,
                },
                "photos": photos_map.get(r.business_id, []),
            }
            for r in restaurants
        ]

        return JsonResponse({"favorites": data})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
@require_http_methods(["PUT"])
def update_profile(request):
    try:
        data = json.loads(request.body)
        profile = request.user.profile

        if "bio" in data:
            profile.bio = data["bio"]
            profile.save()

        return JsonResponse({"success": True, "bio": profile.bio})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
@require_http_methods(["POST"])
def upload_profile_image(request):
    try:
        profile = request.user.profile
        if "profile_image" not in request.FILES:
            return JsonResponse({"error": "No image provided"}, status=400)

        profile.profile_image = request.FILES["profile_image"]
        profile.save()

        return JsonResponse(
            {"success": True, "profile_image": profile.profile_image.url}
        )
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@csrf_exempt
def add_restaurant(request):
    if request.method == "POST":
        try:
            if hasattr(request.user, "businessadmin"):
                return JsonResponse(
                    {
                        "status": "error",
                        "message": "You can only register one business per account",
                    },
                    status=400,
                )

            data = json.loads(request.body)
            attrs_data = data.get("attributes", {})

            categories = data.get("categories", "")
            category_count = len(categories.split(",")) if categories else 0
            full_address = f"{data.get('address', '')}, {data.get('city', '')}, {data.get('state', '')} {data.get('postal_code', '')}"

            if data.get("open_all_week", False):
                monday_hours = data.get("hours_monday", "")
                for day in [
                    "tuesday",
                    "wednesday",
                    "thursday",
                    "friday",
                    "saturday",
                    "sunday",
                ]:
                    data[f"hours_{day}"] = monday_hours

            # --- Create Restaurant ---
            restaurant = Restaurant.objects.create(
                business_id=data["business_id"],
                name=data["name"],
                address=data.get("address", ""),
                city=data.get("city", ""),
                state=data.get("state", ""),
                postal_code=data.get("postal_code", ""),
                latitude=float(data.get("latitude", 0)),
                longitude=float(data.get("longitude", 0)),
                stars=0,
                review_count=0,
                categories=categories,
                hours_monday=data.get("hours_monday", ""),
                hours_tuesday=data.get("hours_tuesday", ""),
                hours_wednesday=data.get("hours_wednesday", ""),
                hours_thursday=data.get("hours_thursday", ""),
                hours_friday=data.get("hours_friday", ""),
                hours_saturday=data.get("hours_saturday", ""),
                hours_sunday=data.get("hours_sunday", ""),
                open_all_week=data.get("open_all_week", False),
                category_count=category_count,
                full_address=full_address,
            )

            price_range = attrs_data.get("restaurants_price_range_2")
            if price_range == "" or price_range is None:
                price_range = None
            else:
                price_range = float(price_range)

            RestaurantAttributes.objects.create(
                business_id=data["business_id"],
                accepts_insurance=attrs_data.get("accepts_insurance"),
                alcohol=attrs_data.get("alcohol"),
                ambience=attrs_data.get("ambience"),
                byob=attrs_data.get("byob"),
                byob_corkage=attrs_data.get("byob_corkage"),
                best_nights=attrs_data.get("best_nights"),
                bike_parking=attrs_data.get("bike_parking"),
                business_accepts_bitcoin=attrs_data.get("business_accepts_bitcoin"),
                business_accepts_credit_cards=attrs_data.get(
                    "business_accepts_credit_cards"
                ),
                business_parking=attrs_data.get("business_parking"),
                business_parking_garage=attrs_data.get("business_parking", {}).get(
                    "garage"
                ),
                business_parking_lot=attrs_data.get("business_parking", {}).get("lot"),
                business_parking_street=attrs_data.get("business_parking", {}).get(
                    "street"
                ),
                business_parking_valet=attrs_data.get("business_parking", {}).get(
                    "valet"
                ),
                business_parking_validated=attrs_data.get("business_parking", {}).get(
                    "validated"
                ),
                by_appointment_only=attrs_data.get("by_appointment_only"),
                caters=attrs_data.get("caters"),
                coat_check=attrs_data.get("coat_check"),
                corkage=attrs_data.get("corkage"),
                dietary_restrictions=attrs_data.get("dietary_restrictions"),
                dogs_allowed=attrs_data.get("dogs_allowed"),
                drive_thru=attrs_data.get("drive_thru"),
                good_for_dancing=attrs_data.get("good_for_dancing"),
                good_for_kids=attrs_data.get("good_for_kids"),
                good_for_meal=attrs_data.get("good_for_meal"),
                happy_hour=attrs_data.get("happy_hour"),
                has_tv=attrs_data.get("has_tv"),
                music=attrs_data.get("music"),
                noise_level=attrs_data.get("noise_level"),
                open_24_hours=attrs_data.get("open_24_hours"),
                outdoor_seating=attrs_data.get("outdoor_seating"),
                restaurants_attire=attrs_data.get("restaurants_attire"),
                restaurants_counter_service=attrs_data.get(
                    "restaurants_counter_service"
                ),
                restaurants_delivery=attrs_data.get("restaurants_delivery"),
                restaurants_good_for_groups=attrs_data.get(
                    "restaurants_good_for_groups"
                ),
                restaurants_price_range_2=price_range,
                restaurants_reservations=attrs_data.get("restaurants_reservations"),
                restaurants_table_service=attrs_data.get("restaurants_table_service"),
                restaurants_take_out=attrs_data.get("restaurants_take_out"),
                smoking=attrs_data.get("smoking"),
                wheelchair_accessible=attrs_data.get("wheelchair_accessible"),
                wifi=attrs_data.get("wifi"),
            )

            # --- Create BusinessAdmin ---
            business_admin = BusinessAdmin.objects.create(
                user=request.user,
                username=request.user.username,
                business_id=data["business_id"],
                reviews=[],
                review_id="",
                photos=[],
            )

            return JsonResponse(
                {
                    "status": "success",
                    "business_id": restaurant.business_id,
                    "admin_id": business_admin.id,
                }
            )

        except Exception as e:
            return JsonResponse({"status": "error", "message": str(e)}, status=400)

    return JsonResponse(
        {"status": "error", "message": "Invalid request method"}, status=405
    )


@csrf_exempt
@login_required
def toggle_favorite_restaurant(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            business_id = data.get("business_id")

            if not business_id:
                return JsonResponse(
                    {"success": False, "error": "Business ID is required"}
                )

            preferences, created = UserRestaurantPreferences.objects.get_or_create(
                user=request.user,
                defaults={
                    "username": request.user.username,
                    "selected_categories": request.user.selected_categories
                    if hasattr(request.user, "selected_categories")
                    else [],
                    "favorite_restaurants": [],
                },
            )

            if business_id in preferences.favorite_restaurants:
                preferences.favorite_restaurants.remove(business_id)
                action = "removed"
            else:
                preferences.favorite_restaurants.append(business_id)
                action = "added"

            preferences.save()

            return JsonResponse(
                {
                    "success": True,
                    "action": action,
                    "favorites": preferences.favorite_restaurants,
                }
            )

        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)})
    return JsonResponse({"success": False, "error": "Invalid method"})


@csrf_exempt
@login_required
def check_favorite(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            business_id = data.get("business_id")

            preferences = UserRestaurantPreferences.objects.filter(
                user=request.user
            ).first()

            is_favorite = False
            if preferences and business_id in preferences.favorite_restaurants:
                is_favorite = True

            return JsonResponse({"success": True, "is_favorite": is_favorite})

        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)})
    return JsonResponse({"success": False, "error": "Invalid method"})


@csrf_exempt
@require_http_methods(["GET"])
def get_reviews(request):
    business_id = request.GET.get("business_id")
    sort_by = request.GET.get("sort", "-date")

    if not business_id:
        return JsonResponse({"error": "business_id is required"}, status=400)

    try:
        reviews = UserReview1.objects.filter(business_id=business_id).order_by(sort_by)
        user_reactions = {}

        if request.user.is_authenticated:
            # Get all reactions by this user for these reviews
            user_reactions_qs = UserReviewReaction.objects.filter(
                user=request.user, review__in=reviews
            )
            user_reactions = {
                r.review_id: {r.reaction_type: True} for r in user_reactions_qs
            }

        reviews_data = []
        for review in reviews:
            review_data = {
                "review_id": review.review_id,
                "user_id": review.user_id,
                "user_name": review.user_name,
                "stars": review.stars,
                "useful": review.useful,
                "funny": review.funny,
                "cool": review.cool,
                "text": review.text,
                "date": review.date.isoformat(),
                "user_has_reacted": user_reactions.get(review.review_id, {}),
            }
            reviews_data.append(review_data)

        return JsonResponse({"reviews": reviews_data})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@require_http_methods(["GET"])
def get_user_reviews(request, username):
    try:
        reviews = UserReview1.objects.filter(user_name=username).order_by("-date")
        reviews_data = []
        for review in reviews:
            reviews_data.append(
                {
                    "review_id": review.review_id,
                    "user_id": review.user_id,
                    "user_name": review.user_name,
                    "stars": review.stars,
                    "useful": review.useful,
                    "funny": review.funny,
                    "cool": review.cool,
                    "text": review.text,
                    "date": review.date.isoformat(),
                    "business_id": review.business_id,
                    "restaurant_name": review.business.name,  # adjust if field differs
                }
            )
        return JsonResponse({"reviews": reviews_data})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
@require_http_methods(["POST"])
def create_review(request):
    try:
        data = json.loads(request.body)
        business_id = data.get("business_id")
        stars = data.get("stars")
        text = data.get("text")

        if not all([business_id, stars, text]):
            return JsonResponse({"error": "Missing required fields"}, status=400)

        sentiment = calculate_sentiment(text)

        review = UserReview1(
            review_id=str(uuid.uuid4()),
            user_id=str(request.user.id),
            user_name=request.user.username,
            business_id=business_id,
            stars=stars,
            text=text,
            useful=0,
            funny=0,
            cool=0,
            sentiment=sentiment,
            review_count=UserReview1.objects.filter(user_id=request.user.id).count()
            + 1,
        )

        quality_data = calculate_quality_score(business_id, review)
        review.quality_score = quality_data["quality_score"]

        # Save everything
        review.save()

        # Update restaurant stats
        restaurant = Restaurant.objects.get(business_id=business_id)
        current_total = restaurant.stars * restaurant.review_count
        restaurant.stars = (current_total + stars) / (restaurant.review_count + 1)
        restaurant.review_count += 1
        restaurant.save()

        return JsonResponse(
            {
                "status": "success",
                "review": {
                    "review_id": review.review_id,
                    "quality_score": review.quality_score,
                    "sentiment": review.sentiment,
                    "user_id": review.user_id,
                    "user_name": review.user_name,
                    "stars": review.stars,
                    "text": review.text,
                    "date": review.date.isoformat(),
                    "useful": 0,
                    "funny": 0,
                    "cool": 0,
                    "user_has_reacted": {},
                },
                "restaurant": {
                    "review_count": restaurant.review_count,
                    "stars": restaurant.stars,
                },
            }
        )

    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
@require_http_methods(["PUT"])
def update_review(request, review_id):
    try:
        review = UserReview1.objects.select_related("business").get(
            review_id=review_id, user_id=request.user.id
        )
        data = json.loads(request.body)

        # Track if we need to update business stats
        update_business = False

        if "text" in data:
            review.text = data["text"]
            review.sentiment = calculate_sentiment(data["text"])
            update_business = True

        if "stars" in data:
            review.stars = data["stars"]
            update_business = True

        # Recalculate quality score with current business reviews
        current_business_reviews = UserReview1.objects.filter(
            business_id=review.business_id
        ).exclude(review_id=review_id)

        quality_data = calculate_quality_score(review.business_id, review)
        review.quality_score = quality_data["quality_score"]
        review.save()

        # Update business stats if needed
        if update_business:
            business = review.business
            all_business_reviews = UserReview1.objects.filter(
                business_id=business.business_id
            )

            new_avgs = all_business_reviews.aggregate(
                avg_stars=Avg("stars"), avg_sentiment=Avg("sentiment")
            )
            business.stars = new_avgs["avg_stars"] or 0
            business.sentiment = new_avgs["avg_sentiment"] or 0
            business.save()

        return JsonResponse(
            {
                "status": "success",
                "review": {
                    "review_id": review.review_id,
                    "quality_score": review.quality_score,
                    "sentiment": review.sentiment,
                    "stars": review.stars,
                },
                "business": {
                    "review_count": review.business.review_count,
                    "stars": review.business.stars,
                    "sentiment": review.business.sentiment,
                }
                if update_business
                else None,
            }
        )

    except UserReview1.DoesNotExist:
        return JsonResponse(
            {"error": "Review not found or not owned by user"}, status=404
        )
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
@require_http_methods(["POST"])
def react_to_review(request, review_id):
    try:
        data = json.loads(request.body)
        reaction_type = data.get("reaction_type")
        action = data.get("action", "increment")  # Default to increment

        if reaction_type not in ["useful", "funny", "cool"]:
            return JsonResponse({"error": "Invalid reaction type"}, status=400)

        review = UserReview1.objects.get(review_id=review_id)
        reaction, created = UserReviewReaction.objects.get_or_create(
            user=request.user, review=review, reaction_type=reaction_type
        )

        if not created:  # If reaction exists, we're toggling (undoing)
            reaction.delete()
            # Decrement count
            UserReview1.objects.filter(review_id=review_id).update(
                **{reaction_type: F(reaction_type) - 1}
            )
            has_reacted = False
        else:
            # Increment count
            UserReview1.objects.filter(review_id=review_id).update(
                **{reaction_type: F(reaction_type) + 1}
            )
            has_reacted = True

        # Get updated count
        updated_review = UserReview1.objects.get(review_id=review_id)

        return JsonResponse(
            {
                "status": "success",
                "new_count": getattr(updated_review, reaction_type),
                "has_reacted": has_reacted,
            }
        )

    except UserReview1.DoesNotExist:
        return JsonResponse({"error": "Review not found"}, status=404)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
def search_categories(request):
    if request.method == "GET":
        query = request.GET.get("query", "").lower()

        try:
            with open(CATEGORIES_CSV, "r") as f:
                reader = csv.reader(f)
                # Assuming categories are in the first column
                categories = [row[0] for row in reader if query in row[0].lower()]

            return JsonResponse({"categories": categories})

        except Exception as e:
            return JsonResponse({"error": str(e)}, status=500)

    return JsonResponse({"error": "Invalid request method"}, status=405)


@csrf_exempt
@login_required
def create_post(request):
    if request.method == "POST":
        try:
            data = request.POST
            files = request.FILES

            post = CommunityPost.objects.create(
                user=request.user,
                username=request.user.username,
                content=data.get("content"),
                image=files.get("image"),
            )

            return JsonResponse(
                {
                    "success": True,
                    "post": {
                        "id": post.id,
                        "content": post.content,
                        "image": post.image.url if post.image else None,
                        "username": post.user.username,
                        "created_at": post.created_at,
                    },
                }
            )
        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=400)


@csrf_exempt
@login_required
def toggle_post_like(request, post_id):
    try:
        post = CommunityPost.objects.get(id=post_id)
        like, created = PostLike.objects.get_or_create(post=post, user=request.user)
        if not created:
            like.delete()

        return JsonResponse(
            {"success": True, "liked": created, "like_count": post.likes.count()}
        )
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


@csrf_exempt
@login_required
def add_comment(request, post_id):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            post = CommunityPost.objects.get(id=post_id)

            comment = Comment.objects.create(
                post=post, user=request.user, content=data.get("content")
            )

            return JsonResponse(
                {
                    "success": True,
                    "comment": {
                        "id": comment.id,
                        "content": comment.content,
                        "user": {
                            "username": comment.user.username,
                            "id": comment.user.id,
                        },
                        "created_at": comment.created_at,
                    },
                }
            )
        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=400)


@csrf_exempt
@login_required
def toggle_comment_like(request, comment_id):
    try:
        comment = Comment.objects.get(id=comment_id)
        like, created = CommentLike.objects.get_or_create(
            comment=comment, user=request.user
        )
        if not created:
            like.delete()

        return JsonResponse(
            {"success": True, "liked": created, "like_count": comment.likes.count()}
        )
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


def get_user_posts(request, username):
    try:
        posts = CommunityPost.objects.filter(
            user__username=username, is_deleted=False
        ).order_by("-created_at")

        posts_data = []
        for post in posts:
            posts_data.append(
                {
                    "id": post.id,
                    "content": post.content,
                    "image": post.image.url if post.image else None,
                    "username": post.user.username,
                    "created_at": post.created_at,
                    "like_count": post.likes.count(),
                    "comment_count": post.comments.count(),
                    "user_has_liked": post.likes.filter(user=request.user).exists()
                    if request.user.is_authenticated
                    else False,
                }
            )

        return JsonResponse({"success": True, "posts": posts_data})
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


def get_posts(request):
    try:
        posts = CommunityPost.objects.filter(is_deleted=False).order_by("-created_at")
        posts_data = []

        for post in posts:
            posts_data.append(
                {
                    "id": post.id,
                    "content": post.content,
                    "image": post.image.url if post.image else None,
                    "username": post.user.username,
                    "created_at": post.created_at,
                    "like_count": post.likes.count(),
                    "comment_count": post.comments.count(),
                    "user_has_liked": post.likes.filter(user=request.user).exists()
                    if request.user.is_authenticated
                    else False,
                }
            )

        return JsonResponse({"success": True, "posts": posts_data})
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


@csrf_exempt
def get_comments(request, post_id):
    try:
        post = CommunityPost.objects.get(id=post_id)
        comments = post.comments.all().order_by("-created_at")

        comments_data = []
        for comment in comments:
            comments_data.append(
                {
                    "id": comment.id,
                    "content": comment.content,
                    "user": {"username": comment.user.username, "id": comment.user.id},
                    "created_at": comment.created_at,
                    "like_count": comment.likes.count(),
                    "user_has_liked": comment.likes.filter(user=request.user).exists()
                    if request.user.is_authenticated
                    else False,
                }
            )

        return JsonResponse({"success": True, "comments": comments_data})
    except CommunityPost.DoesNotExist:
        return JsonResponse({"success": False, "error": "Post not found"}, status=404)
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=500)


@csrf_exempt
@login_required
def delete_post(request, post_id):
    try:
        post = CommunityPost.objects.get(id=post_id)

        # Only allow post owner or admin to delete
        if request.user != post.user and not request.user.is_staff:
            return JsonResponse(
                {"success": False, "error": "Unauthorized to delete this post"},
                status=403,
            )

        # Soft delete
        post.is_deleted = True
        post.deleted_at = timezone.now()
        post.save()

        return JsonResponse({"success": True})

    except CommunityPost.DoesNotExist:
        return JsonResponse({"success": False, "error": "Post not found"}, status=404)
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


@csrf_exempt
@login_required
def delete_comment(request, comment_id):
    try:
        comment = Comment.objects.get(id=comment_id)

        # Only allow comment owner, post owner, or admin to delete
        if (
            request.user != comment.user
            and request.user != comment.post.user
            and not request.user.is_staff
        ):
            return JsonResponse(
                {"success": False, "error": "Unauthorized to delete this comment"},
                status=403,
            )

        comment.delete()

        return JsonResponse({"success": True})

    except Comment.DoesNotExist:
        return JsonResponse(
            {"success": False, "error": "Comment not found"}, status=404
        )
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=400)


def get_restaurants(request):
    search_query = request.GET.get("search", "")
    # include_attributes = request.GET.get('include_attributes', '').lower() == 'true'

    print("Received: ", search_query)
    restaurants = Restaurant.objects.all()

    # Apply search filter
    if search_query:
        restaurants = restaurants.filter(
            Q(name__icontains=search_query)
            | Q(address__icontains=search_query)
            | Q(city__icontains=search_query)
            | Q(state__icontains=search_query)
            | Q(categories__icontains=search_query)
        )
    
    business_ids = restaurants.values_list("business_id", flat=True)
    attrs_map = {
        a.business_id: a
        for a in RestaurantAttributes.objects.filter(business_id__in=business_ids)
    }
    photos_map = {
        a.business_id: a.photos
        for a in BusinessAdmin.objects.filter(business_id__in=business_ids)
    }

    # Get unique categories and attributes from the filtered results
    category_counter = defaultdict(int)
    attribute_counter = defaultdict(int)

    restaurant_data = []

    for restaurant in restaurants:
        # Process categories
        restaurant_categories = [
            c.strip() for c in restaurant.categories.split(",") if c.strip()
        ]
        for category in restaurant_categories:
            category_counter[category] += 1

        try:
            attrs = attrs_map.get(restaurant.business_id)
            attributes = (
                model_to_dict(attrs, exclude=["id", "business_id"]) if attrs else {}
            )
            if attrs:
                for field in ATTRIBUTE_FIELD_MAP_KEYS:  # just list the bool fields
                    if getattr(attrs, field, None) == True:
                        attribute_counter[field] += 1

        except RestaurantAttributes.DoesNotExist:
            attributes = {}

        restaurant_data.append(
            {
                "business_id": restaurant.business_id,
                "name": restaurant.name,
                "address": restaurant.address,
                "city": restaurant.city,
                "state": restaurant.state,
                "postal_code": restaurant.postal_code,
                "latitude": restaurant.latitude,
                "longitude": restaurant.longitude,
                "stars": restaurant.stars,
                "review_count": restaurant.review_count,
                "categories": restaurant.categories,
                "hours": {
                    "monday": restaurant.hours_monday,
                    "tuesday": restaurant.hours_tuesday,
                    "wednesday": restaurant.hours_wednesday,
                    "thursday": restaurant.hours_thursday,
                    "friday": restaurant.hours_friday,
                    "saturday": restaurant.hours_saturday,
                    "sunday": restaurant.hours_sunday,
                },
                "open_all_week": restaurant.open_all_week,
                "category_count": restaurant.category_count,
                "full_address": restaurant.full_address,
                "attributes": attributes,
                "attribute_counts": dict(attribute_counter),
                "photos": photos_map.get(restaurant.business_id, []),
             }
        )

    # Get sorted categories (most common first, then alphabetical)
    sorted_categories = sorted(
        category_counter.items(),
        key=lambda item: (-item[1], item[0]),  # -item[1] for descending count
    )
    # Convert to the structure you want
    sorted_category_dict = dict(sorted_categories)
    unique_categories = [category for category, count in sorted_categories]

    response_data = {
        "success": True,
        "count": len(restaurant_data),
        "restaurants": restaurant_data,
        "metadata": {
            "unique_categories": unique_categories,
            "category_counts": sorted_category_dict,
            "attribute_counts": dict(attribute_counter),
        },
    }

    try:
        json.dumps(response_data)
    except TypeError as e:
        print(f"Response serialization error: {e}")
        return JsonResponse({"success": False, "error": "Data serialization error"})

    return JsonResponse(response_data)


def get_restaurant_by_name_and_address(request, name, address):
    print(f"Received name: {name}, address: {address}")

    if not name or not address:
        return JsonResponse(
            {
                "success": False,
                "error": "Both restaurant name and address parameters are required",
            },
            status=400,
        )

    try:
        # Filter restaurants based on both name and address
        restaurants = Restaurant.objects.filter(
            name__iexact=name, address__iexact=address
        )

        if not restaurants.exists():
            return JsonResponse(
                {
                    "success": False,
                    "error": f'No restaurant found with name "{name}" and address "{address}"',
                },
                status=404,
            )

        attrs_map = {
            a.business_id: a
            for a in RestaurantAttributes.objects.filter(
                business_id__in=restaurants.values_list("business_id", flat=True)
            )
        }
        
        photos_map = {
            a.business_id: a.photos
            for a in BusinessAdmin.objects.filter(
                business_id__in=restaurants.values_list("business_id", flat=True)
            )
        }

        # Iterate over the queryset and extract data from each restaurant
        restaurant_data = [
            {
                "business_id": r.business_id,
                "name": r.name,
                "address": r.address,
                "city": r.city,
                "state": r.state,
                "postal_code": r.postal_code,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "stars": r.stars,
                "review_count": r.review_count,
                "categories": r.categories,
                "hours": {
                    "monday": r.hours_monday,
                    "tuesday": r.hours_tuesday,
                    "wednesday": r.hours_wednesday,
                    "thursday": r.hours_thursday,
                    "friday": r.hours_friday,
                    "saturday": r.hours_saturday,
                    "sunday": r.hours_sunday,
                },
                "open_all_week": r.open_all_week,
                "category_count": r.category_count,
                "full_address": r.full_address,
                "attributes": model_to_dict(
                    attrs_map[r.business_id], exclude=["id", "business_id"]
                )
                if r.business_id in attrs_map
                else {},
                "photos": photos_map.get(r.business_id, []),
            }
            for r in restaurants
        ]

        return JsonResponse(
            {
                "success": True,
                "count": len(restaurant_data),
                "restaurants": restaurant_data,
            }
        )

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)}, status=500)


@csrf_exempt
def get_recommendations(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            selected_categories = data.get("categories", [])
            print("Selected this: ", selected_categories)

            if request.user.is_authenticated:
                print("User is authenticated!!!!!!")
                try:
                    user_prefs = (
                        UserRestaurantPreferences.objects.filter(user=request.user)
                        .order_by("-id")
                        .first()
                    )  # Get most recent preferences

                    if user_prefs and not selected_categories:
                        selected_categories = user_prefs.selected_categories

                    elif selected_categories:
                        UserRestaurantPreferences.objects.update_or_create(
                            user=request.user,
                            defaults={
                                "username": request.user.username,
                                "selected_categories": selected_categories,
                            },
                        )

                except UserRestaurantPreferences.DoesNotExist:
                    if selected_categories:
                        UserRestaurantPreferences.objects.create(
                            user=request.user,
                            username=request.user.username,
                            selected_categories=selected_categories,
                        )

            restaurant_query = Restaurant.objects.all()
            if selected_categories:
                category_query = Q()
                for category in selected_categories:
                    category_query |= Q(categories__icontains=category)
                restaurant_query = restaurant_query.filter(category_query)

            business_ids = restaurant_query.values_list("business_id", flat=True)
            recommendations = RestaurantQualityScore.objects.filter(
                business_id__in=business_ids
            ).order_by("-quality_score")[:10]
            
            rec_business_ids = [rec.business_id for rec in recommendations]
            photos_map = {
                a.business_id: a.photos
                for a in BusinessAdmin.objects.filter(business_id__in=rec_business_ids)
            }

            restaurant_data = []
            for rec in recommendations:
                restaurant = Restaurant.objects.get(business_id=rec.business_id)
                restaurant_data.append(
                    {
                        "business_id": restaurant.business_id,
                        "name": restaurant.name,
                        "address": restaurant.address,
                        "city": restaurant.city,
                        "state": restaurant.state,
                        "postal_code": restaurant.postal_code,
                        "latitude": restaurant.latitude,
                        "longitude": restaurant.longitude,
                        "stars": restaurant.stars,
                        "review_count": restaurant.review_count,
                        "categories": restaurant.categories,
                        "hours": {
                            "monday": restaurant.hours_monday,
                            "tuesday": restaurant.hours_tuesday,
                            "wednesday": restaurant.hours_wednesday,
                            "thursday": restaurant.hours_thursday,
                            "friday": restaurant.hours_friday,
                            "saturday": restaurant.hours_saturday,
                            "sunday": restaurant.hours_sunday,
                        },
                        "open_all_week": restaurant.open_all_week,
                        "category_count": restaurant.category_count,
                        "full_address": restaurant.full_address,
                        "photos": photos_map.get(restaurant.business_id, []),
                    }
                )

            return JsonResponse(
                {
                    "success": True,
                    "count": len(restaurant_data),
                    "restaurants": restaurant_data,
                }
            )

        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=500)


def haversine(lat1, lon1, lat2, lon2):
    """Calculate distance in km between two coordinates."""
    R = 6371
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return R * 2 * asin(sqrt(a))


@csrf_exempt
def get_nearby(request):
    if request.method == "GET":
        try:
            lat = float(request.GET.get("lat"))
            lng = float(request.GET.get("lng"))
        except (TypeError, ValueError):
            return JsonResponse(
                {"success": False, "error": "Invalid or missing lat/lng"}, status=400
            )

        try:
            top_qs = RestaurantQualityScore.objects.order_by("-quality_score")[:200]

            results = []
            # for rec in top_qs:
            #     try:
            #         r = Restaurant.objects.get(business_id=rec.business_id)
            #         if r.latitude and r.longitude:
            #             dist = haversine(lat, lng, float(r.latitude), float(r.longitude))
            #             results.append({'dist': dist, 'restaurant': r})
            #     except Restaurant.DoesNotExist:
            #         continue

            all_restaurants = Restaurant.objects.filter(
                latitude__isnull=False, longitude__isnull=False
            )

            results = []
            for r in all_restaurants:
                dist = haversine(lat, lng, float(r.latitude), float(r.longitude))
                results.append({"dist": dist, "restaurant": r})

            results.sort(key=lambda x: x["dist"])
            top_results = [results[i] for i in range(min(10, len(results)))]
            
            top_business_ids = [item["restaurant"].business_id for item in top_results]
            photos_map = {
                a.business_id: a.photos
                for a in BusinessAdmin.objects.filter(business_id__in=top_business_ids)
            }

            restaurant_data = []
            for item in top_results:
                r = item["restaurant"]
                dist = item["dist"]
                restaurant_data.append(
                    {
                        "business_id": r.business_id,
                        "name": r.name,
                        "address": r.address,
                        "stars": r.stars,
                        "review_count": r.review_count,
                        "categories": r.categories,
                        "latitude": r.latitude,
                        "longitude": r.longitude,
                        "distance_km": round(dist, 2),
                        "hours": {
                            "monday": r.hours_monday,
                            "tuesday": r.hours_tuesday,
                            "wednesday": r.hours_wednesday,
                            "thursday": r.hours_thursday,
                            "friday": r.hours_friday,
                            "saturday": r.hours_saturday,
                            "sunday": r.hours_sunday,
                        },
                        "photos": photos_map.get(r.business_id, []),
                    }
                )

            return JsonResponse({"success": True, "restaurants": restaurant_data})

        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=500)


@csrf_exempt
def get_underrated(request):
    if request.method == "GET":
        try:
            REVIEW_THRESHOLD = 100

            # Add a limit so we're not scanning the entire table
            top_qs = RestaurantQualityScore.objects.order_by("-quality_score")[:500]

            restaurant_data = []
            
            top_business_ids = [rec.business_id for rec in top_qs[:10]]
            photos_map = {
                a.business_id: a.photos
                for a in BusinessAdmin.objects.filter(business_id__in=top_business_ids)
            }
            
            for rec in top_qs:
                if len(restaurant_data) >= 10:
                    break
                try:
                    r = Restaurant.objects.get(business_id=rec.business_id)
                    if r.review_count is not None and r.review_count < REVIEW_THRESHOLD:
                        restaurant_data.append(
                            {
                                "business_id": r.business_id,
                                "name": r.name,
                                "address": r.address,
                                "stars": r.stars,
                                "review_count": r.review_count,
                                "categories": r.categories,
                                "hours": {
                                    "monday": r.hours_monday,
                                    "tuesday": r.hours_tuesday,
                                    "wednesday": r.hours_wednesday,
                                    "thursday": r.hours_thursday,
                                    "friday": r.hours_friday,
                                    "saturday": r.hours_saturday,
                                    "sunday": r.hours_sunday,
                                },
                                "photos": photos_map.get(r.business_id, []),
                            }
                        )
                except Restaurant.DoesNotExist:
                    continue

            print(f"Underrated: found {len(restaurant_data)} restaurants")  # debug
            return JsonResponse({"success": True, "restaurants": restaurant_data})

        except Exception as e:
            print(f"Underrated error: {e}")  # debug
            return JsonResponse({"success": False, "error": str(e)}, status=500)

    return JsonResponse({"success": False, "error": "Method not allowed"}, status=405)


@csrf_exempt
def get_weather_based(request):
    if request.method == "GET":
        try:
            category = request.GET.get("category", "")
            if not category:
                return JsonResponse(
                    {"success": False, "error": "Missing category"}, status=400
                )

            # Filter restaurants by category, ordered by QS
            matching = Restaurant.objects.filter(
                categories__icontains=category
            ).values_list("business_id", flat=True)

            recommendations = RestaurantQualityScore.objects.filter(
                business_id__in=matching
            ).order_by("-quality_score")[:10]
            
            rec_business_ids = [rec.business_id for rec in recommendations]
            photos_map = {
                a.business_id: a.photos
                for a in BusinessAdmin.objects.filter(business_id__in=rec_business_ids)
            }

            restaurant_data = []
            for rec in recommendations:
                try:
                    r = Restaurant.objects.get(business_id=rec.business_id)
                    restaurant_data.append(
                        {
                            "business_id": r.business_id,
                            "name": r.name,
                            "address": r.address,
                            "stars": r.stars,
                            "review_count": r.review_count,
                            "categories": r.categories,
                            "hours": {
                                "monday": r.hours_monday,
                                "tuesday": r.hours_tuesday,
                                "wednesday": r.hours_wednesday,
                                "thursday": r.hours_thursday,
                                "friday": r.hours_friday,
                                "saturday": r.hours_saturday,
                                "sunday": r.hours_sunday,
                            },
                            "photos": photos_map.get(r.business_id, []),
                        }
                    )
                except Restaurant.DoesNotExist:
                    continue

            return JsonResponse({"success": True, "restaurants": restaurant_data})

        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=500)


@csrf_exempt
def get_selected_categories(request):
    if request.method == "GET":
        preferences = UserRestaurantPreferences.objects.all()

        data = []
        for pref in preferences:
            data.append(
                {
                    "user_id": pref.user.id,
                    "username": pref.username,
                    "selected_categories": pref.selected_categories,
                    "timestamp": pref.timestamp.isoformat(),  # Convert to ISO format for easy parsing
                }
            )

        return JsonResponse({"user_restaurant_preferences": data})  # JSON data returned


@login_required
def business_dashboard(request, user_id):
    try:
        print("FOR USER: ", request.user)
        print("GOT USER: ", user_id)
        business_admin = BusinessAdmin.objects.get(user=request.user)

        restaurant = Restaurant.objects.get(business_id=business_admin.business_id)

        reviews = UserReview1.objects.filter(
            business_id=business_admin.business_id
        ).order_by("-date")

        photos = business_admin.photos if hasattr(business_admin, "photos") else []

        try:
            attrs = RestaurantAttributes.objects.get(
                business_id=business_admin.business_id
            )
            attributes = model_to_dict(attrs, exclude=["id", "business_id"])
        except RestaurantAttributes.DoesNotExist:
            attributes = {}

        # Prepare response data
        data = {
            "business_id": business_admin.business_id,
            "name": restaurant.name,
            "full_address": restaurant.full_address,
            "stars": float(restaurant.stars),
            "review_count": restaurant.review_count,
            "categories": restaurant.categories,
            "hours_monday": restaurant.hours_monday,
            "hours_tuesday": restaurant.hours_tuesday,
            "hours_wednesday": restaurant.hours_wednesday,
            "hours_thursday": restaurant.hours_thursday,
            "hours_friday": restaurant.hours_friday,
            "hours_saturday": restaurant.hours_saturday,
            "hours_sunday": restaurant.hours_sunday,
            "photos": photos,
            "attributes": attributes,
            "reviews": [
                {
                    "review_id": review.review_id,
                    "user_name": review.user_name,
                    "stars": float(review.stars),
                    "text": review.text,
                    "date": review.date.isoformat(),
                    "sentiment": float(review.sentiment) if review.sentiment else 0.5,
                }
                for review in reviews
            ],
        }

        return JsonResponse(data)

    except BusinessAdmin.DoesNotExist:
        return JsonResponse({"error": "No business found for this user"}, status=404)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
def upload_photos(request):
    if request.method == "POST":
        try:
            business_id = request.POST.get("business_id")
            business_admin = BusinessAdmin.objects.get(
                business_id=business_id, user=request.user
            )

            new_photos = []
            for file in request.FILES.getlist("photos"):
                # Save file to media storage
                file_path = default_storage.save(
                    f"business_photos/{business_id}/{file.name}", file
                )
                file_url = default_storage.url(file_path)

                # Update BusinessAdmin photos JSONField
                current_photos = business_admin.photos
                current_photos.append(
                    {"url": file_url, "uploaded_at": timezone.now().isoformat()}
                )
                business_admin.photos = current_photos
                business_admin.save()

                new_photos.append(
                    {"url": file_url, "uploaded_at": timezone.now().isoformat()}
                )

            return JsonResponse({"success": True, "new_photos": new_photos})

        except BusinessAdmin.DoesNotExist:
            return JsonResponse(
                {"error": "Business not found or not owned by user"}, status=403
            )
        except Exception as e:
            return JsonResponse({"error": str(e)}, status=400)

    return JsonResponse({"error": "Invalid request method"}, status=405)


@csrf_exempt
@login_required
def delete_photo(request):
    if request.method == "POST":
        import json

        data = json.loads(request.body)
        photo_url = data.get("url")

        business_admin = BusinessAdmin.objects.get(user=request.user)
        business_admin.photos = [
            p for p in business_admin.photos if p["url"] != photo_url
        ]
        business_admin.save()

        # Also delete from storage
        try:
            relative_path = photo_url.replace("/media/", "", 1)
            default_storage.delete(relative_path)
        except Exception:
            pass

        return JsonResponse({"success": True})
    return JsonResponse({"error": "Invalid method"}, status=405)


@csrf_exempt
@login_required
@require_http_methods(["DELETE"])
def delete_review(request, review_id):
    try:
        # Get the review with related business
        review = UserReview1.objects.select_related("business").get(
            review_id=review_id, user_id=request.user.id
        )
        business = review.business

        deleted_stars = review.stars
        deleted_sentiment = review.sentiment

        review.delete()

        remaining_reviews = UserReview1.objects.filter(business_id=business.business_id)

        if remaining_reviews.exists():
            business.review_count = remaining_reviews.count()

            new_avgs = remaining_reviews.aggregate(
                avg_stars=Avg("stars"), avg_sentiment=Avg("sentiment")
            )

            business.stars = new_avgs["avg_stars"] or 0
            business.sentiment = new_avgs["avg_sentiment"] or 0
        else:
            business.review_count = 0
            business.stars = 0
            business.sentiment = 0

        business.save()

        return JsonResponse(
            {
                "status": "success",
                "business": {
                    "review_count": business.review_count,
                    "stars": business.stars,
                    "sentiment": business.sentiment,
                },
            }
        )

    except UserReview1.DoesNotExist:
        return JsonResponse({"error": "Review not owned by user"}, status=404)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
@require_http_methods(["POST"])
def create_event(request):
    try:
        business_id = request.POST.get("business_id")
        title = request.POST.get("title")
        description = request.POST.get("description", "")
        date = request.POST.get("date")
        time = request.POST.get("time")
        picture = request.FILES.get("picture")

        restaurant = Restaurant.objects.filter(business_id=business_id).first()
        if not restaurant:
            return JsonResponse({"error": "Restaurant not found"}, status=404)

        is_admin = BusinessAdmin.objects.filter(
            user=request.user, business_id=business_id
        ).exists()
        if not is_admin:
            return JsonResponse(
                {"error": "Not authorized. You are not the admin for this business."},
                status=403,
            )

        event = BusinessEvent.objects.create(
            business=restaurant,
            title=title,
            description=description,
            date=date,
            time=time,
            picture=picture,
        )

        return JsonResponse({"success": True, "event_id": event.id})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@require_http_methods(["GET"])
def get_business_events(request, business_id):
    try:
        events = BusinessEvent.objects.filter(business_id=business_id).order_by(
            "date", "time"
        )
        data = []
        user_id = request.user.id if request.user.is_authenticated else None

        for e in events:
            interested = False
            if user_id and e.interested_users.filter(id=user_id).exists():
                interested = True

            data.append(
                {
                    "id": e.id,
                    "title": e.title,
                    "description": e.description,
                    "date": e.date.isoformat(),
                    "time": e.time.isoformat(),
                    "picture": e.picture.url if e.picture else None,
                    "interested_count": e.interested_users.count(),
                    "user_interested": interested,
                }
            )
        return JsonResponse({"events": data})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@require_http_methods(["GET"])
def get_upcoming_events(request):
    try:
        # Prevent accessing frontend endpoints, ensuring we just render future events.
        today = timezone.now().date()
        events = (
            BusinessEvent.objects.filter(date__gte=today)
            .select_related("business")
            .order_by("date", "time")
        )
        data = []
        user_id = request.user.id if request.user.is_authenticated else None

        for e in events:
            interested = False
            if user_id and e.interested_users.filter(id=user_id).exists():
                interested = True

            data.append(
                {
                    "id": e.id,
                    "business_id": e.business.business_id,
                    "restaurant_name": e.business.name,
                    "restaurant_address": e.business.address,
                    "title": e.title,
                    "description": e.description,
                    "date": e.date.isoformat(),
                    "time": e.time.isoformat(),
                    "picture": e.picture.url if e.picture else None,
                    "interested_count": e.interested_users.count(),
                    "user_interested": interested,
                }
            )
        return JsonResponse({"events": data})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
@login_required
@require_http_methods(["POST"])
def toggle_event_interest(request, event_id):
    try:
        event = BusinessEvent.objects.filter(id=event_id).first()
        if not event:
            return JsonResponse({"error": "Event not found"}, status=404)

        # Optional: Prevent business admins of this business from tracking their own event
        if BusinessAdmin.objects.filter(
            user=request.user, business_id=event.business.business_id
        ).exists():
            return JsonResponse(
                {"error": "Business owner cannot mark interest in their own event."},
                status=400,
            )

        if event.interested_users.filter(id=request.user.id).exists():
            event.interested_users.remove(request.user)
            interested = False
        else:
            event.interested_users.add(request.user)
            interested = True

        return JsonResponse(
            {
                "success": True,
                "interested": interested,
                "interested_count": event.interested_users.count(),
            }
        )
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)
