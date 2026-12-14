from django.urls import path

from . import customer, views

urlpatterns = [
    path("auth/csrf/", views.csrf),
    path("auth/login/", views.login_view),
    path("auth/logout/", views.logout_view),
    path("auth/me/", views.me),
    path("customer/auth/config/", customer.auth_config),
    path("customer/auth/nonce/", customer.auth_nonce),
    path("customer/auth/google/", customer.google_login),
    path("customer/auth/apple/", customer.apple_login),
    path("customer/auth/dev/", customer.dev_login),
    path("customer/auth/logout/", customer.customer_logout),
    path("customer/me/", customer.customer_me),
    path("customer/feedback/", customer.my_feedback),
    path("feedback-types/", views.feedback_types),
    path("categories/", views.CategoryList.as_view()),
    path("feedback/", views.FeedbackCreate.as_view()),
    path("admin/feedback/", views.AdminFeedbackList.as_view()),
    path("admin/feedback/<int:pk>/", views.AdminFeedbackDetail.as_view()),
    path("admin/feedback/<int:pk>/response/", views.add_response),
    path("admin/statuses/", views.statuses),
    path("admin/category-groups/", views.category_groups),
    path("admin/dashboard/", views.dashboard),
    path("admin/reports/", views.reports),
    path("admin/qr/", views.qr_code),
]
