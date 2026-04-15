"""
URL configuration for backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

from django.contrib import admin
from django.urls import path, include
from accounts import views as account_views
from database import views as database_views
from APIs import views as api_views
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path("admin/", admin.site.urls),
    path("signup/", account_views.signup, name="signup"),
    path("login/", account_views.user_login, name="login"),
    path("logout/", account_views.user_logout, name="logout"),
    path('api/verify-email/<str:uidb64>/<str:token>/', account_views.verify_email, name='verify_email'),
    path("password-reset/", account_views.password_reset, name="password_reset"),
    path(
        "password-reset-confirm/<str:uidb64>/<str:token>/",
        account_views.password_reset_confirm,
        name="password_reset_confirm",
    ),
    path("auth/", account_views.check_auth_status, name="auth-status"),
    path(
        "api/restaurantSearch/", database_views.get_restaurants, name="get-restaurants"
    ),
    path(
        "api/restaurants/<str:name>/<str:address>/",
        database_views.get_restaurant_by_name_and_address,
        name="get-restaurant-by-name",
    ),
    path(
        "api/user_favorites/<str:username>/",
        database_views.user_favorites,
        name="user_favorites",
    ),
    path(
        "api/recommendations/",
        database_views.get_recommendations,
        name="get-recommendations",
    ),
    path("api/nearby/", database_views.get_nearby, name="get_nearby"),
    path("api/underrated/", database_views.get_underrated, name="get_underrated"),
    path(
        "api/weather-based/", database_views.get_weather_based, name="get_weather_based"
    ),
    path("posts/", database_views.get_posts, name="get_posts"),
    path("posts/create/", database_views.create_post, name="create_post"),
    path(
        "getselectedcategories/",
        database_views.get_selected_categories,
        name="get_selected_categories",
    ),
    path("posts/<str:username>/", database_views.get_user_posts, name="get_user_posts"),
    path(
        "posts/<int:post_id>/like/",
        database_views.toggle_post_like,
        name="toggle_post_like",
    ),
    path(
        "posts/<int:post_id>/addcomments/",
        database_views.add_comment,
        name="add_comment",
    ),
    path(
        "comments/<int:comment_id>/like/",
        database_views.toggle_comment_like,
        name="toggle_comment_like",
    ),
    path(
        "posts/<int:post_id>/comments/",
        database_views.get_comments,
        name="get_comments",
    ),
    path("posts/<int:post_id>/", database_views.delete_post, name="delete_post"),
    path(
        "comments/<int:comment_id>/",
        database_views.delete_comment,
        name="delete_comment",
    ),
    path(
        "api/yelp/photos/<str:business_id>/",
        api_views.get_business_photos,
        name="business-photos",
    ),
    path("api/events/create/", database_views.create_event, name="create_event"),
    path(
        "api/events/upcoming/",
        database_views.get_upcoming_events,
        name="get_upcoming_events",
    ),
    path(
        "api/events/<int:event_id>/toggle_interest/",
        database_views.toggle_event_interest,
        name="toggle_event_interest",
    ),
    path(
        "api/events/<str:business_id>/",
        database_views.get_business_events,
        name="get_business_events",
    ),
    path("api/add-restaurant/", database_views.add_restaurant, name="add_restaurant"),
    path(
        "api/search-categories/",
        database_views.search_categories,
        name="search_categories",
    ),
    path("api/reviews/", database_views.get_reviews, name="get_reviews"),
    path("api/user_reviews/", database_views.get_user_reviews, name="get_user_reviews"),
    path("api/createreview", database_views.create_review, name="create_review"),
    path(
        "api/reviews/<str:review_id>/react/",
        database_views.react_to_review,
        name="react_to_review",
    ),
    path(
        "api/editreview/<str:review_id>/",
        database_views.update_review,
        name="update_review",
    ),
    path(
        "api/businessdashboard/<str:user_id>",
        database_views.business_dashboard,
        name="business_dashboard",
    ),
    path(
        "api/deletereviews/<str:review_id>/",
        database_views.delete_review,
        name="delete_review",
    ),
    path("api/upload-photos/", database_views.upload_photos, name="upload_photos"),
    path("api/delete-photo/", database_views.delete_photo, name="delete_photo"),
    path(
        "api/toggle_favorite/",
        database_views.toggle_favorite_restaurant,
        name="toggle_favorite",
    ),
    path("api/check_favorite/", database_views.check_favorite, name="check_favorite"),
    path(
        "api/user/<str:username>/",
        database_views.get_user_profile,
        name="get_user_profile",
    ),
    path("api/update_profile/", database_views.update_profile, name="update_profile"),
    path(
        "api/upload_profile_image/",
        database_views.upload_profile_image,
        name="upload_profile_image",
    ),
    path(
        "api/user_posts/<str:username>/",
        database_views.user_posts,
        name="get_user_posts",
    ),
    path(
        "api/user_reviews/<str:username>/",
        database_views.user_reviews,
        name="get_user_reviews",
    ),
    path(
        "api/similarrestaurants/<str:business_id>/",
        database_views.get_similar_restaurants,
        name="get_similar_restaurants",
    ),
    path(
        "api/personalized-nearby/",
        database_views.get_personalized_nearby,
        name="personalized_nearby",
    ),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
