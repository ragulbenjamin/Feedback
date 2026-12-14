from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

RATING_VALIDATORS = [MinValueValidator(1), MaxValueValidator(5)]


class LookupModel(models.Model):
    """Small admin-editable lookup table (name + slug)."""

    name = models.CharField(max_length=60)
    slug = models.SlugField(max_length=40, unique=True)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        abstract = True
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name


class FeedbackType(LookupModel):
    """Rating / Suggestion / Complaint.

    Code relies on these three slugs, so keep them.
    """

    RATING = "rating"
    SUGGESTION = "suggestion"
    COMPLAINT = "complaint"

    class Meta(LookupModel.Meta):
        pass


class CategoryGroup(LookupModel):
    """Reporting group for categories.

    e.g. Tea, Snacks, Price, Service, Hygiene, General.
    """

    class Meta(LookupModel.Meta):
        pass


class FeedbackCategory(models.Model):
    name = models.CharField(max_length=80)
    feedback_type = models.ForeignKey(
        FeedbackType, on_delete=models.PROTECT, related_name="categories"
    )
    group = models.ForeignKey(
        CategoryGroup, on_delete=models.PROTECT, related_name="categories"
    )
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["feedback_type__sort_order", "sort_order", "name"]
        verbose_name_plural = "feedback categories"

    def __str__(self):
        return f"{self.feedback_type}: {self.name}"


class FeedbackStatus(models.Model):
    name = models.CharField(max_length=40, unique=True)
    slug = models.SlugField(max_length=40, unique=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order"]
        verbose_name_plural = "feedback statuses"

    def __str__(self):
        return self.name

    @classmethod
    def default(cls):
        return cls.objects.filter(slug="pending").first()


class AuthProvider(LookupModel):
    """Customer sign-in providers: Google, Apple.

    Code relies on these slugs, so keep them.
    """

    GOOGLE = "google"
    APPLE = "apple"

    class Meta(LookupModel.Meta):
        pass


class Customer(models.Model):
    """A customer who signed in with Google or Apple.

    Separate from Django users: customers never get admin access.
    """

    name = models.CharField(max_length=120, blank=True)
    email = models.EmailField(blank=True, db_index=True)
    avatar_url = models.URLField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_login_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name or self.email or f"Customer #{self.pk}"


class CustomerIdentity(models.Model):
    """One Google/Apple account linked to a customer."""

    customer = models.ForeignKey(
        Customer, on_delete=models.CASCADE, related_name="identities"
    )
    provider = models.ForeignKey(
        AuthProvider, on_delete=models.PROTECT, related_name="identities"
    )
    subject = models.CharField(max_length=255)  # provider's user id ("sub")
    email = models.EmailField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "customer identities"
        constraints = [
            models.UniqueConstraint(
                fields=["provider", "subject"], name="unique_provider_subject"
            )
        ]

    def __str__(self):
        return f"{self.provider}: {self.email or self.subject}"


class CustomerFeedback(models.Model):
    feedback_type = models.ForeignKey(
        FeedbackType, on_delete=models.PROTECT, related_name="feedback"
    )
    category = models.ForeignKey(
        FeedbackCategory,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="feedback",
    )
    customer = models.ForeignKey(
        Customer,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="feedback",
    )
    status = models.ForeignKey(
        FeedbackStatus,
        null=True,
        on_delete=models.SET_NULL,
        related_name="feedback",
    )

    rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=RATING_VALIDATORS
    )
    tea_rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=RATING_VALIDATORS
    )
    food_rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=RATING_VALIDATORS
    )
    cleanliness_rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=RATING_VALIDATORS
    )
    service_rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=RATING_VALIDATORS
    )

    message = models.TextField(blank=True)
    photo = models.ImageField(
        upload_to="feedback/%Y/%m/", null=True, blank=True
    )
    customer_name = models.CharField(max_length=100, blank=True)
    customer_phone = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"#{self.pk} {self.feedback_type}"

    def save(self, *args, **kwargs):
        if self.status_id is None:
            self.status = FeedbackStatus.default()
        super().save(*args, **kwargs)


class FeedbackResponse(models.Model):
    feedback = models.ForeignKey(
        CustomerFeedback, on_delete=models.CASCADE, related_name="responses"
    )
    response = models.TextField()
    responded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL
    )
    responded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["responded_at"]

    def __str__(self):
        return f"Response to #{self.feedback_id}"
