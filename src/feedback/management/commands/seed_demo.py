import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from feedback.models import (
    CustomerFeedback,
    FeedbackCategory,
    FeedbackResponse,
    FeedbackStatus,
    FeedbackType,
)

DEMO_TAG = "[demo]"
SUGGESTIONS = [
    "Please add masala lemon tea",
    "Ginger honey tea in winter would be great",
    "Add samosa and bun butter",
    "A small combo price for tea + biscuit",
    "More seating near the window",
    "Start UPI scanner at the counter",
]
COMPLAINTS = [
    "Waited 15 minutes for one tea",
    "Tea was too sweet today",
    "Table was not cleaned",
    "Cup was chipped",
    "Staff was rude at the counter",
]
COMMENTS = [
    "Lovely tea!",
    "Good place to relax",
    "Snacks were fresh",
    "Could be cleaner",
    "Best ginger tea nearby",
    "",
]


class Command(BaseCommand):
    help = (
        "Create demo feedback (tagged [demo] in customer_name). "
        "Use --delete to remove it."
    )

    def add_arguments(self, parser):
        parser.add_argument("--count", type=int, default=120)
        parser.add_argument("--delete", action="store_true")

    def handle(self, *args, count, delete, **opts):
        demo = CustomerFeedback.objects.filter(
            customer_name__startswith=DEMO_TAG
        )
        if delete:
            n = demo.count()
            demo.delete()
            self.stdout.write(
                self.style.SUCCESS(f"Deleted {n} demo feedback rows.")
            )
            return

        statuses = {s.slug: s for s in FeedbackStatus.objects.all()}
        types = {t.slug: t for t in FeedbackType.objects.all()}
        cats = {
            t: list(FeedbackCategory.objects.filter(feedback_type__slug=t))
            for t in ("suggestion", "complaint")
        }
        now = timezone.now()
        for i in range(count):
            ftype = random.choices(
                ["rating", "suggestion", "complaint"], weights=[6, 3, 2]
            )[0]
            fb = CustomerFeedback(
                feedback_type=types[ftype],
                customer_name=f"{DEMO_TAG} Guest {i + 1}",
            )
            if ftype == "rating":
                base = random.choice([3, 4, 4, 5, 5, 2])
                fb.rating = base
                for f in (
                    "tea_rating",
                    "food_rating",
                    "cleanliness_rating",
                    "service_rating",
                ):
                    setattr(
                        fb,
                        f,
                        max(1, min(5, base + random.choice([-1, 0, 0, 1]))),
                    )
                fb.message = random.choice(COMMENTS)
                fb.status = statuses["resolved"]
            else:
                fb.category = random.choice(cats[ftype])
                fb.message = random.choice(
                    SUGGESTIONS if ftype == "suggestion" else COMPLAINTS
                )
                fb.status = statuses[
                    random.choice(
                        [
                            "pending",
                            "pending",
                            "in-progress",
                            "resolved",
                            "rejected",
                        ]
                    )
                ]
            fb.save()
            created = now - timedelta(
                days=random.randint(0, 120), hours=random.randint(0, 12)
            )
            CustomerFeedback.objects.filter(pk=fb.pk).update(
                created_at=created
            )
            if fb.status.slug == "resolved" and ftype != "rating":
                FeedbackResponse.objects.create(
                    feedback=fb, response="Thanks! We've taken care of this."
                )
        self.stdout.write(
            self.style.SUCCESS(f"Created {count} demo feedback rows.")
        )
