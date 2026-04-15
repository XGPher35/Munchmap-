from django.test import TestCase
from django.conf import settings
from pathlib import Path
import json


class SimilarityTest(TestCase):
    def test_index_loads(self):
        path = (
            Path(settings.BASE_DIR)
            / "database"
            / "ml_models"
            / "similar_restaurants.json"
        )

        self.assertTrue(path.exists(), f"File not found: {path}")

        with open(path) as f:
            data = json.load(f)

        self.assertTrue(len(data) > 0)

    def test_random_entry_has_results(self):
        path = (
            Path(settings.BASE_DIR)
            / "database"
            / "ml_models"
            / "similar_restaurants.json"
        )

        with open(path) as f:
            data = json.load(f)

        import random

        key = random.choice(list(data.keys()))
        self.assertTrue(len(data[key]) > 0)
