from django.db import migrations

STATUSES = [
    ("Pending", "pending"),
    ("In Progress", "in-progress"),
    ("Resolved", "resolved"),
    ("Rejected", "rejected"),
]

CATEGORIES = [
    # (name, feedback_type, group)
    ("New tea varieties", "suggestion", "tea"),
    ("New snacks", "suggestion", "snacks"),
    ("Price suggestion", "suggestion", "price"),
    ("Shop improvement ideas", "suggestion", "general"),
    ("General feedback", "suggestion", "general"),
    ("Poor service", "complaint", "service"),
    ("Quality problems", "complaint", "tea"),
    ("Hygiene issues", "complaint", "hygiene"),
    ("Other complaints", "complaint", "general"),
]


def seed(apps, schema_editor):
    FeedbackStatus = apps.get_model("feedback", "FeedbackStatus")
    FeedbackCategory = apps.get_model("feedback", "FeedbackCategory")
    for i, (name, slug) in enumerate(STATUSES):
        FeedbackStatus.objects.get_or_create(
            slug=slug, defaults={"name": name, "sort_order": i}
        )
    for i, (name, ftype, group) in enumerate(CATEGORIES):
        FeedbackCategory.objects.get_or_create(
            name=name,
            feedback_type=ftype,
            defaults={"group": group, "sort_order": i},
        )


class Migration(migrations.Migration):
    dependencies = [("feedback", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
