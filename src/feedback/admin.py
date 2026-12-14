from django.contrib import admin

from .models import (
    AuthProvider,
    CategoryGroup,
    Customer,
    CustomerFeedback,
    CustomerIdentity,
    FeedbackCategory,
    FeedbackResponse,
    FeedbackStatus,
    FeedbackType,
)


class ResponseInline(admin.TabularInline):
    model = FeedbackResponse
    extra = 0


@admin.register(CustomerFeedback)
class CustomerFeedbackAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "feedback_type",
        "category",
        "rating",
        "status",
        "created_at",
    ]
    list_filter = ["feedback_type", "status", "category__group", "created_at"]
    list_select_related = ["feedback_type", "category", "status"]
    raw_id_fields = ["customer"]
    search_fields = ["message", "customer_name", "customer_phone"]
    inlines = [ResponseInline]


@admin.register(FeedbackCategory)
class FeedbackCategoryAdmin(admin.ModelAdmin):
    list_display = [
        "name",
        "feedback_type",
        "group",
        "is_active",
        "sort_order",
    ]
    list_editable = ["is_active", "sort_order"]
    list_filter = ["feedback_type", "group"]


@admin.register(FeedbackType, CategoryGroup, AuthProvider)
class LookupAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "is_active", "sort_order"]
    list_editable = ["is_active", "sort_order"]
    prepopulated_fields = {"slug": ["name"]}


admin.site.register(FeedbackStatus)


class IdentityInline(admin.TabularInline):
    model = CustomerIdentity
    extra = 0
    readonly_fields = ["provider", "subject", "email", "created_at"]
    can_delete = False


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ["id", "name", "email", "is_active", "last_login_at"]
    list_filter = ["is_active", "identities__provider"]
    search_fields = ["name", "email"]
    readonly_fields = ["created_at", "last_login_at"]
    inlines = [IdentityInline]
