"""Move feedback_type / group from text choices to FK lookup tables.

Existing rows are kept and linked to the new tables.
"""

import django.db.models.deletion
from django.db import migrations, models

TYPES = [
    ("rating", "Rating"),
    ("suggestion", "Suggestion"),
    ("complaint", "Complaint"),
]
GROUPS = [
    ("tea", "Tea"),
    ("snacks", "Snacks"),
    ("price", "Price"),
    ("service", "Service"),
    ("hygiene", "Hygiene"),
    ("general", "General"),
]


def lookup_fields():
    return [
        (
            "id",
            models.BigAutoField(
                auto_created=True,
                primary_key=True,
                serialize=False,
                verbose_name="ID",
            ),
        ),
        ("name", models.CharField(max_length=60)),
        ("slug", models.SlugField(max_length=40, unique=True)),
        ("is_active", models.BooleanField(default=True)),
        ("sort_order", models.PositiveSmallIntegerField(default=0)),
    ]


def forwards(apps, schema_editor):
    FeedbackType = apps.get_model("feedback", "FeedbackType")
    CategoryGroup = apps.get_model("feedback", "CategoryGroup")
    FeedbackCategory = apps.get_model("feedback", "FeedbackCategory")
    CustomerFeedback = apps.get_model("feedback", "CustomerFeedback")

    types = {
        slug: FeedbackType.objects.get_or_create(
            slug=slug, defaults={"name": name, "sort_order": i}
        )[0]
        for i, (slug, name) in enumerate(TYPES)
    }
    groups = {
        slug: CategoryGroup.objects.get_or_create(
            slug=slug, defaults={"name": name, "sort_order": i}
        )[0]
        for i, (slug, name) in enumerate(GROUPS)
    }

    for slug, t in types.items():
        FeedbackCategory.objects.filter(feedback_type=slug).update(
            feedback_type_fk=t
        )
        CustomerFeedback.objects.filter(feedback_type=slug).update(
            feedback_type_fk=t
        )
    for slug, g in groups.items():
        FeedbackCategory.objects.filter(group=slug).update(group_fk=g)
    # anything with an unknown group falls back to General
    FeedbackCategory.objects.filter(group_fk=None).update(
        group_fk=groups["general"]
    )


def backwards(apps, schema_editor):
    FeedbackCategory = apps.get_model("feedback", "FeedbackCategory")
    CustomerFeedback = apps.get_model("feedback", "CustomerFeedback")
    for c in FeedbackCategory.objects.select_related(
        "feedback_type_fk", "group_fk"
    ):
        c.feedback_type = c.feedback_type_fk.slug
        c.group = c.group_fk.slug
        c.save(update_fields=["feedback_type", "group"])
    for f in CustomerFeedback.objects.select_related("feedback_type_fk"):
        f.feedback_type = f.feedback_type_fk.slug
        f.save(update_fields=["feedback_type"])


class Migration(migrations.Migration):
    dependencies = [("feedback", "0002_seed_lookups")]

    operations = [
        migrations.CreateModel(
            name="FeedbackType",
            fields=lookup_fields(),
            options={"ordering": ["sort_order", "name"], "abstract": False},
        ),
        migrations.CreateModel(
            name="CategoryGroup",
            fields=lookup_fields(),
            options={"ordering": ["sort_order", "name"], "abstract": False},
        ),
        # temporary nullable FK columns next to the old text columns
        migrations.AddField(
            "feedbackcategory",
            "feedback_type_fk",
            models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="+",
                to="feedback.feedbacktype",
            ),
        ),
        migrations.AddField(
            "feedbackcategory",
            "group_fk",
            models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="+",
                to="feedback.categorygroup",
            ),
        ),
        migrations.AddField(
            "customerfeedback",
            "feedback_type_fk",
            models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="+",
                to="feedback.feedbacktype",
            ),
        ),
        migrations.RunPython(forwards, backwards),
        # Drop old text columns, then take over their names. The blank
        # defaults only let a reverse migration re-create these columns
        # before backwards() refills them.
        migrations.AlterField(
            "feedbackcategory",
            "feedback_type",
            models.CharField(max_length=20, default=""),
        ),
        migrations.AlterField(
            "feedbackcategory",
            "group",
            models.CharField(max_length=20, default=""),
        ),
        migrations.AlterField(
            "customerfeedback",
            "feedback_type",
            models.CharField(max_length=20, default=""),
        ),
        migrations.AlterModelOptions(
            "feedbackcategory",
            {
                "ordering": ["sort_order", "name"],
                "verbose_name_plural": "feedback categories",
            },
        ),
        migrations.RemoveField("feedbackcategory", "feedback_type"),
        migrations.RemoveField("feedbackcategory", "group"),
        migrations.RemoveField("customerfeedback", "feedback_type"),
        migrations.RenameField(
            "feedbackcategory", "feedback_type_fk", "feedback_type"
        ),
        migrations.RenameField("feedbackcategory", "group_fk", "group"),
        migrations.RenameField(
            "customerfeedback", "feedback_type_fk", "feedback_type"
        ),
        migrations.AlterField(
            "feedbackcategory",
            "feedback_type",
            models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="categories",
                to="feedback.feedbacktype",
            ),
        ),
        migrations.AlterField(
            "feedbackcategory",
            "group",
            models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="categories",
                to="feedback.categorygroup",
            ),
        ),
        migrations.AlterField(
            "customerfeedback",
            "feedback_type",
            models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="feedback",
                to="feedback.feedbacktype",
            ),
        ),
        migrations.AlterModelOptions(
            "feedbackcategory",
            {
                "ordering": [
                    "feedback_type__sort_order",
                    "sort_order",
                    "name",
                ],
                "verbose_name_plural": "feedback categories",
            },
        ),
    ]
