from rest_framework import serializers

from .models import (
    Customer,
    CustomerFeedback,
    FeedbackCategory,
    FeedbackResponse,
    FeedbackStatus,
    FeedbackType,
)

RATING_FIELDS = [
    "rating",
    "tea_rating",
    "food_rating",
    "cleanliness_rating",
    "service_rating",
]
MAX_PHOTO_BYTES = 5 * 1024 * 1024


class RelativePhotoMixin:
    """Return photo as a site-relative /media/ URL.

    This works behind any proxy or domain.
    """

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if "photo" in data:
            data["photo"] = instance.photo.url if instance.photo else None
        return data


class LookupSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(read_only=True)
    slug = serializers.CharField(read_only=True)


class CategorySerializer(serializers.ModelSerializer):
    feedback_type = serializers.SlugRelatedField(
        slug_field="slug", read_only=True
    )
    group = serializers.SlugRelatedField(slug_field="slug", read_only=True)
    group_name = serializers.CharField(source="group.name", read_only=True)

    class Meta:
        model = FeedbackCategory
        fields = ["id", "name", "feedback_type", "group", "group_name"]


class StatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = FeedbackStatus
        fields = ["id", "name", "slug"]


class FeedbackSubmitSerializer(
    RelativePhotoMixin, serializers.ModelSerializer
):
    """Public serializer used by the customer form.

    feedback_type is sent as its slug.
    """

    feedback_type = serializers.SlugRelatedField(
        slug_field="slug", queryset=FeedbackType.objects.filter(is_active=True)
    )

    class Meta:
        model = CustomerFeedback
        fields = [
            "id",
            "feedback_type",
            "category",
            *RATING_FIELDS,
            "message",
            "photo",
            "customer_name",
            "customer_phone",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_photo(self, photo):
        if photo and photo.size > MAX_PHOTO_BYTES:
            raise serializers.ValidationError("Photo must be 5 MB or smaller.")
        return photo

    def validate(self, data):
        ftype = data.get("feedback_type")
        category = data.get("category")
        if category and (
            not category.is_active or category.feedback_type_id != ftype.id
        ):
            raise serializers.ValidationError(
                {"category": "Invalid category for this feedback type."}
            )
        if ftype.slug == FeedbackType.RATING:
            if not data.get("rating"):
                raise serializers.ValidationError(
                    {"rating": "Please give an overall star rating."}
                )
            data["category"] = None
            data["photo"] = None
        else:
            if not category:
                raise serializers.ValidationError(
                    {"category": "Please choose a category."}
                )
            if not data.get("message", "").strip():
                raise serializers.ValidationError(
                    {"message": "Please write a few words."}
                )
            for f in RATING_FIELDS:
                data[f] = None
            if ftype.slug == FeedbackType.SUGGESTION:
                data["photo"] = None
        return data


class ResponseSerializer(serializers.ModelSerializer):
    responded_by = serializers.CharField(
        source="responded_by.username", read_only=True, default=None
    )

    class Meta:
        model = FeedbackResponse
        fields = ["id", "response", "responded_by", "responded_at"]
        read_only_fields = ["id", "responded_by", "responded_at"]


class AdminFeedbackSerializer(RelativePhotoMixin, serializers.ModelSerializer):
    feedback_type = serializers.SlugRelatedField(
        slug_field="slug", read_only=True
    )
    feedback_type_name = serializers.CharField(
        source="feedback_type.name", read_only=True
    )
    category_name = serializers.CharField(
        source="category.name", read_only=True, default=None
    )
    category_group = serializers.CharField(
        source="category.group.slug", read_only=True, default=None
    )
    category_group_name = serializers.CharField(
        source="category.group.name", read_only=True, default=None
    )
    status_name = serializers.CharField(
        source="status.name", read_only=True, default=None
    )
    status_slug = serializers.CharField(
        source="status.slug", read_only=True, default=None
    )
    customer_account = serializers.SerializerMethodField()
    responses = ResponseSerializer(many=True, read_only=True)

    class Meta:
        model = CustomerFeedback
        fields = [
            "id",
            "feedback_type",
            "feedback_type_name",
            "category",
            "category_name",
            "category_group",
            "category_group_name",
            "status",
            "status_name",
            "status_slug",
            *RATING_FIELDS,
            "message",
            "photo",
            "customer_name",
            "customer_phone",
            "customer_account",
            "created_at",
            "updated_at",
            "responses",
        ]
        read_only_fields = [f for f in fields if f != "status"]

    def get_customer_account(self, obj):
        """Signed-in customer (Google/Apple) who sent this, if any."""
        c = obj.customer
        return {"id": c.id, "name": c.name, "email": c.email} if c else None


class CustomerSerializer(serializers.ModelSerializer):
    providers = serializers.SerializerMethodField()

    class Meta:
        model = Customer
        fields = ["id", "name", "email", "avatar_url", "providers"]

    def get_providers(self, obj):
        return sorted({i.provider.name for i in obj.identities.all()})


class PublicResponseSerializer(serializers.ModelSerializer):
    """Owner reply as the customer sees it (no staff username)."""

    class Meta:
        model = FeedbackResponse
        fields = ["id", "response", "responded_at"]


class CustomerFeedbackSerializer(
    RelativePhotoMixin, serializers.ModelSerializer
):
    """A customer's own feedback, for their dashboard."""

    feedback_type = serializers.SlugRelatedField(
        slug_field="slug", read_only=True
    )
    feedback_type_name = serializers.CharField(
        source="feedback_type.name", read_only=True
    )
    category_name = serializers.CharField(
        source="category.name", read_only=True, default=None
    )
    status_name = serializers.CharField(
        source="status.name", read_only=True, default=None
    )
    status_slug = serializers.CharField(
        source="status.slug", read_only=True, default=None
    )
    responses = PublicResponseSerializer(many=True, read_only=True)

    class Meta:
        model = CustomerFeedback
        fields = [
            "id",
            "feedback_type",
            "feedback_type_name",
            "category_name",
            "status_name",
            "status_slug",
            *RATING_FIELDS,
            "message",
            "photo",
            "created_at",
            "responses",
        ]
        read_only_fields = fields
