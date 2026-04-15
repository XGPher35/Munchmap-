from django.db import models
from django.utils import timezone
from django.contrib.auth.models import User
from django.db.models.signals import post_save
from django.dispatch import receiver


class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    profile_image = models.ImageField(
        upload_to="profile_images/",
        null=True,
        blank=True,
        help_text="User's profile picture",
    )
    bio = models.TextField(
        default="An avid foodie!",
        blank=True,
        help_text="Short bio/description of the user",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "User Profile"
        verbose_name_plural = "User Profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.username}'s Profile"

    @property
    def initials(self):
        """Returns the first letter of the username in uppercase"""
        return self.user.username[0].upper()

    @property
    def profile_image_url(self):
        """Returns the URL of the profile image or None if not set"""
        if self.profile_image:
            return self.profile_image.url
        return None

    def get_post_count(self):
        """Returns the number of posts by this user"""
        return self.user.communitypost_set.count()

    def get_favorite_restaurants(self):
        """Returns list of favorite restaurant business IDs"""
        try:
            preferences = UserRestaurantPreferences.objects.get(user=self.user)
            return preferences.favorite_restaurants
        except UserRestaurantPreferences.DoesNotExist:
            return []


# Signal to automatically create profile when new user signs up
@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        UserProfile.objects.create(user=instance)


# Signal to save profile when user is saved
@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):
    instance.profile.save()


class CommunityPost(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    username = models.CharField(max_length=150, default="")
    content = models.TextField()
    image = models.ImageField(upload_to="community_posts/", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Post by {self.user.username}"


class PostLike(models.Model):
    post = models.ForeignKey(
        CommunityPost, on_delete=models.CASCADE, related_name="likes"
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("post", "user")


class Comment(models.Model):
    post = models.ForeignKey(
        CommunityPost, on_delete=models.CASCADE, related_name="comments"
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Comment by {self.user.username}"


class CommentLike(models.Model):
    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="likes")
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("comment", "user")


class UserRestaurantPreferences(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    username = models.CharField(max_length=150, default="")
    selected_categories = models.JSONField()
    favorite_restaurants = models.JSONField(default=list)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "User Restaurant Preferences"


class BusinessAdmin(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    username = models.CharField(max_length=150, default="")
    business_id = models.CharField(max_length=255)
    reviews = models.JSONField(default=list)
    review_id = models.CharField(max_length=255, blank=True)
    photos = models.JSONField(default=list)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "Business Admins"

    def __str__(self):
        return f"{self.username} - {self.business_id}"


class Restaurant(models.Model):
    business_id = models.CharField(max_length=255, unique=True)
    name = models.CharField(max_length=255)
    address = models.CharField(max_length=255, blank=True, null=True)
    city = models.CharField(max_length=255)
    state = models.CharField(max_length=255)
    postal_code = models.CharField(max_length=255)
    latitude = models.FloatField()
    longitude = models.FloatField()
    stars = models.FloatField()
    review_count = models.IntegerField()
    categories = models.TextField()
    hours_monday = models.TextField(blank=True, null=True)
    hours_tuesday = models.TextField(blank=True, null=True)
    hours_wednesday = models.TextField(blank=True, null=True)
    hours_thursday = models.TextField(blank=True, null=True)
    hours_friday = models.TextField(blank=True, null=True)
    hours_saturday = models.TextField(blank=True, null=True)
    hours_sunday = models.TextField(blank=True, null=True)
    open_all_week = models.BooleanField()
    category_count = models.IntegerField()
    full_address = models.TextField()


class UserReview1(models.Model):
    review_id = models.CharField(max_length=255, unique=True, primary_key=True)
    user_id = models.CharField(max_length=255)
    user_name = models.CharField(max_length=255)
    business = models.ForeignKey(
        Restaurant,
        on_delete=models.CASCADE,
        to_field="business_id",
        db_column="business_id",
    )
    stars = models.FloatField()
    useful = models.IntegerField()
    funny = models.IntegerField()
    cool = models.IntegerField()
    text = models.TextField()
    date = models.DateTimeField(default=timezone.now)  # Timezone-aware default
    sentiment = models.FloatField(null=True, blank=True)
    review_count = models.IntegerField()
    quality_score = models.FloatField(null=True, blank=True)

    class Meta:
        ordering = ["-date"]
        verbose_name = "User Review"
        verbose_name_plural = "User Reviews"

    def __str__(self):
        return f"Review by {self.user_name} ({self.user_id}) for {self.business.name}"


class RestaurantQualityScore(models.Model):
    business_id = models.CharField(max_length=50, primary_key=True)
    quality_score = models.FloatField()
    stars = models.FloatField()
    sentiment = models.FloatField()
    review_count = models.IntegerField()


class RestaurantAttributes(models.Model):
    business_id = models.CharField(max_length=255, unique=True)

    accepts_insurance = models.BooleanField(null=True)
    alcohol = models.CharField(max_length=50, null=True, blank=True)

    ambience = models.JSONField(null=True, blank=True)
    byob = models.BooleanField(null=True)
    byob_corkage = models.CharField(max_length=100, null=True, blank=True)
    best_nights = models.JSONField(null=True, blank=True)
    bike_parking = models.BooleanField(null=True)

    business_accepts_bitcoin = models.BooleanField(null=True)
    business_accepts_credit_cards = models.BooleanField(null=True)

    business_parking = models.JSONField(null=True, blank=True)
    business_parking_garage = models.BooleanField(null=True)
    business_parking_lot = models.BooleanField(null=True)
    business_parking_street = models.BooleanField(null=True)
    business_parking_valet = models.BooleanField(null=True)
    business_parking_validated = models.BooleanField(null=True)

    by_appointment_only = models.BooleanField(null=True)
    caters = models.BooleanField(null=True)
    coat_check = models.BooleanField(null=True)
    corkage = models.CharField(max_length=100, null=True, blank=True)

    dietary_restrictions = models.JSONField(null=True, blank=True)
    dogs_allowed = models.BooleanField(null=True)
    drive_thru = models.BooleanField(null=True)
    good_for_dancing = models.BooleanField(null=True)
    good_for_kids = models.BooleanField(null=True)
    good_for_meal = models.JSONField(null=True, blank=True)
    happy_hour = models.BooleanField(null=True)
    has_tv = models.BooleanField(null=True)
    music = models.JSONField(null=True, blank=True)

    noise_level = models.CharField(max_length=50, null=True, blank=True)
    open_24_hours = models.BooleanField(null=True)
    outdoor_seating = models.BooleanField(null=True)
    restaurants_attire = models.CharField(max_length=50, null=True, blank=True)
    restaurants_counter_service = models.BooleanField(null=True)
    restaurants_delivery = models.BooleanField(null=True)
    restaurants_good_for_groups = models.BooleanField(null=True)
    restaurants_price_range_2 = models.FloatField(null=True)
    restaurants_reservations = models.BooleanField(null=True)
    restaurants_table_service = models.BooleanField(null=True)
    restaurants_take_out = models.BooleanField(null=True)

    smoking = models.CharField(max_length=50, null=True, blank=True)
    wheelchair_accessible = models.BooleanField(null=True)
    wifi = models.CharField(max_length=50, null=True, blank=True)

    def __str__(self):
        return self.business_id


class UserReviewReaction(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    review = models.ForeignKey(UserReview1, on_delete=models.CASCADE)
    reaction_type = models.CharField(max_length=10)  # 'useful', 'funny', 'cool'
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "review", "reaction_type")


class BusinessEvent(models.Model):
    business = models.ForeignKey(
        Restaurant,
        on_delete=models.CASCADE,
        to_field="business_id",
        db_column="business_id",
        related_name="events",
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    date = models.DateField()
    time = models.TimeField()
    picture = models.ImageField(upload_to="event_pictures/", null=True, blank=True)
    interested_users = models.ManyToManyField(User, related_name="interested_events", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "time"]

    def __str__(self):
        return f"{self.title} at {self.business.name}"

