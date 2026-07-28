"""
Management command: seed_evaluations
Usage: python manage.py seed_evaluations [--clear]

Populates MongoDB with sample evaluation records from fixtures/sample_evaluations.json.
Pass --clear to drop existing Answer documents before seeding.
"""
import json
from pathlib import Path
from django.core.management.base import BaseCommand

FIXTURES_DIR = Path(__file__).resolve().parent.parent.parent.parent / 'fixtures'


class Command(BaseCommand):
    help = "Seed MongoDB with sample evaluation records."

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear',
            action='store_true',
            help='Drop all existing Answer documents before seeding.',
        )

    def handle(self, *args, **options):
        from apps.authentication.models import User
        from apps.interview.models import Interview
        from apps.evaluation.models import Answer

        if options['clear']:
            self.stdout.write("Clearing existing Answer documents...")
            Answer.drop_collection()
            self.stdout.write(self.style.WARNING("Answer collection cleared."))

        evals_file = FIXTURES_DIR / 'sample_evaluations.json'
        if not evals_file.exists():
            self.stdout.write(self.style.ERROR(f"Fixtures file not found: {evals_file}"))
            return

        evals_data = json.loads(evals_file.read_text())
        eval_count = 0
        skipped_count = 0

        # Load users map
        user_map = {u.email: u for u in User.objects()}

        # Load or create reference interviews per user
        user_to_interview = {}
        for interview in Interview.objects():
            if interview.user_id and interview.user_id.email:
                email = interview.user_id.email
                if email not in user_to_interview:
                    user_to_interview[email] = interview

        for e in evals_data:
            email = e.get('user_email')
            user = user_map.get(email)
            if not user:
                # Create user if missing
                import hashlib
                user = User(
                    email=email,
                    password_hash=hashlib.sha256('password123'.encode()).hexdigest(),
                    full_name=email.split('@')[0].capitalize(),
                    role='student',
                    is_verified=True,
                )
                user.save()
                user_map[email] = user
                self.stdout.write(f"  [created user] {email}")

            interview = user_to_interview.get(email)
            if not interview:
                interview = Interview(
                    user_id=user,
                    interview_type="text",
                    company_target="General Tech",
                    role_target="Software Engineer",
                    status="completed",
                )
                interview.save()
                user_to_interview[email] = interview

            # Check if answer already exists
            existing = Answer.objects(
                user_id=user,
                question_text=e['question_text']
            ).first()
            if existing:
                skipped_count += 1
                continue

            answer = Answer(
                interview_id=interview,
                user_id=user,
                question_text=e['question_text'],
                user_response=e.get('user_response', ''),
                gemini_qualitative_scores=e.get('gemini_qualitative_scores', {}),
                ml_final_score=e.get('ml_final_score'),
                feedback=e.get('feedback', ''),
                response_duration_seconds=e.get('response_duration_seconds', 0.0),
            )
            answer.save()
            eval_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"\n✅ Evaluation seeding completed! "
                f"Created: {eval_count} | Skipped existing: {skipped_count} | Total in fixtures: {len(evals_data)}"
            )
        )
