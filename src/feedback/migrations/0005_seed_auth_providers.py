from django.db import migrations

PROVIDERS = [("google", "Google"), ("apple", "Apple")]


def seed(apps, schema_editor):
    AuthProvider = apps.get_model("feedback", "AuthProvider")
    for i, (slug, name) in enumerate(PROVIDERS):
        AuthProvider.objects.get_or_create(
            slug=slug, defaults={"name": name, "sort_order": i}
        )


class Migration(migrations.Migration):
    dependencies = [("feedback", "0004_customer_accounts")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
